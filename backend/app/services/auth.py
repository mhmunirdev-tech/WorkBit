import logging
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models import AuthToken, PendingRegistration, Profile, Role, User, Wallet
from app.schemas.auth import RegisterRequest
from app.security.passwords import hash_password, verify_password
from app.security.tokens import generate_token, token_hash
from app.services.email import EmailDeliveryError, email_service
from app.services.fraud import fraud_service

TERMS_VERSION = "1"

def user_response(user: User) -> dict:
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "country": user.country, "status": user.status, "email_verified": user.email_verified, "roles": [role.name for role in user.roles], "avatar_url": user.profile.avatar_url if user.profile else None}
def referral_code(db: Session) -> str:
    used_codes = set()
    for current_code, legacy_code in db.execute(
        select(User.referral_code, User.legacy_referral_code)
    ):
        used_codes.add(current_code.upper())
        if legacy_code:
            used_codes.add(legacy_code.upper())

    number = 1
    while True:
        candidate = f"WB{number:02d}"
        if candidate not in used_codes:
            return candidate
        number += 1
def issue_token(db: Session, user: User, purpose: str) -> str:
    raw = generate_token()
    db.add(AuthToken(user_id=user.id, purpose=purpose, token_hash=token_hash(raw), expires_at=datetime.now(timezone.utc)+timedelta(minutes=settings.token_ttl_minutes)))
    return raw

def _verification_code_hash(user_id: str, code: str) -> str:
    message = f"VERIFY_EMAIL:{user_id}:{code}".encode("utf-8")
    return hmac.digest(settings.secret_key.encode("utf-8"), message, "sha256").hex()


def _pending_registration_code_hash(email: str, code: str) -> str:
    message = f"PENDING_REGISTRATION:{email}:{code}".encode("utf-8")
    return hmac.digest(settings.secret_key.encode("utf-8"), message, "sha256").hex()


def _action_code_hash(user_id: str, purpose: str, context: str, code: str) -> str:
    message = f"{purpose}:{user_id}:{context}:{code}".encode("utf-8")
    return hmac.digest(settings.secret_key.encode("utf-8"), message, "sha256").hex()


def issue_action_code(db: Session, user: User, purpose: str, context: str) -> str:
    db.query(AuthToken).filter(
        AuthToken.user_id == user.id,
        AuthToken.purpose == purpose,
    ).delete(synchronize_session=False)
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthToken(
            user_id=user.id,
            purpose=purpose,
            token_hash=_action_code_hash(user.id, purpose, context, code),
            expires_at=datetime.now(timezone.utc)
            + timedelta(minutes=settings.email_verification_otp_ttl_minutes),
        )
    )
    return code


def consume_action_code(
    db: Session,
    user: User,
    purpose: str,
    context: str,
    code: str,
) -> None:
    record = db.scalar(
        select(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.purpose == purpose,
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
    )
    now = datetime.now(timezone.utc)
    if record is None:
        raise HTTPException(400, "The verification code is invalid or expired.")

    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now or record.attempt_count >= 5:
        record.used_at = now
        db.commit()
        raise HTTPException(400, "The verification code is invalid or expired.")

    candidate_hash = _action_code_hash(user.id, purpose, context, code)
    if not hmac.compare_digest(record.token_hash, candidate_hash):
        record.attempt_count += 1
        if record.attempt_count >= 5:
            record.used_at = now
        db.commit()
        raise HTTPException(400, "The verification code is invalid or expired.")

    record.used_at = now


def issue_verification_code(db: Session, user: User) -> str:
    db.query(AuthToken).filter(
        AuthToken.user_id == user.id,
        AuthToken.purpose == "VERIFY_EMAIL",
    ).delete(synchronize_session=False)
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthToken(
            user_id=user.id,
            purpose="VERIFY_EMAIL",
            token_hash=_verification_code_hash(user.id, code),
            expires_at=datetime.now(timezone.utc)
            + timedelta(minutes=settings.email_verification_otp_ttl_minutes),
        )
    )
    return code


def issue_pending_registration_code(pending: PendingRegistration) -> str:
    code = f"{secrets.randbelow(1_000_000):06d}"
    pending.code_hash = _pending_registration_code_hash(pending.email, code)
    pending.expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.email_verification_otp_ttl_minutes
    )
    pending.attempt_count = 0
    return code


def purge_expired_pending_registrations(db: Session) -> None:
    statement = delete(PendingRegistration).where(
        PendingRegistration.expires_at <= datetime.now(timezone.utc)
    )
    result = db.execute(statement)
    if result.rowcount:
        db.commit()


def _create_verified_user(
    db: Session,
    pending: PendingRegistration,
    ip_address: str | None,
    password: str,
) -> User:
    normalized_referral_code = (
        pending.referral_code.strip().upper() if pending.referral_code else None
    )
    referrer = (
        db.scalar(
            select(User).where(
                or_(
                    User.referral_code == normalized_referral_code,
                    User.legacy_referral_code == normalized_referral_code,
                )
            )
        )
        if normalized_referral_code
        else None
    )
    if normalized_referral_code and referrer is None:
        raise HTTPException(400, "The referral code is no longer valid.")

    role = db.scalar(select(Role).where(Role.name == "USER"))
    if role is None:
        logging.error("registration is unavailable because the USER role has not been seeded")
        raise HTTPException(
            503,
            "Registration is unavailable because required roles are missing. "
            "Run the seed command against the configured database.",
        )

    user = User(
        email=pending.email,
        password_hash=hash_password(password),
        full_name=pending.full_name,
        country=pending.country,
        phone_number=pending.phone_number,
        referral_code=referral_code(db),
        referred_by=referrer.id if referrer else None,
        status="ACTIVE",
        email_verified=True,
        terms_accepted_at=pending.terms_accepted_at,
        terms_version=pending.terms_version,
    )
    user.roles.append(role)
    user.profile = Profile()
    user.wallet = Wallet()
    db.add(user)
    db.flush()
    fraud_service.record_registration(db, user.id, ip_address)
    db.delete(pending)
    db.commit()
    db.refresh(user)
    return user


def verify_email_code(
    db: Session,
    email: str,
    code: str,
    ip_address: str | None = None,
    password: str | None = None,
) -> User | None:
    normalized_email = email.lower()
    purge_expired_pending_registrations(db)
    pending = db.scalar(
        select(PendingRegistration).where(PendingRegistration.email == normalized_email)
    )
    if pending is not None:
        now = datetime.now(timezone.utc)
        expires_at = pending.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < now or pending.attempt_count >= 5:
            if expires_at < now:
                db.delete(pending)
                db.commit()
            raise HTTPException(400, "The verification code is invalid or expired.")

        candidate_hash = _pending_registration_code_hash(normalized_email, code)
        if not hmac.compare_digest(pending.code_hash, candidate_hash):
            pending.attempt_count += 1
            db.commit()
            raise HTTPException(400, "The verification code is invalid or expired.")

        if password is None:
            raise HTTPException(400, "Choose a password to finish creating your account.")
        return _create_verified_user(db, pending, ip_address, password)

    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or user.email_verified:
        raise HTTPException(400, "The verification code is invalid or expired.")

    record = db.scalar(
        select(AuthToken)
        .where(
            AuthToken.user_id == user.id,
            AuthToken.purpose == "VERIFY_EMAIL",
            AuthToken.used_at.is_(None),
        )
        .order_by(AuthToken.created_at.desc())
    )
    now = datetime.now(timezone.utc)
    if record is None:
        raise HTTPException(400, "The verification code is invalid or expired.")

    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now or record.attempt_count >= 5:
        record.used_at = now
        db.commit()
        raise HTTPException(400, "The verification code is invalid or expired.")

    candidate_hash = _verification_code_hash(user.id, code)
    if not hmac.compare_digest(record.token_hash, candidate_hash):
        record.attempt_count += 1
        if record.attempt_count >= 5:
            record.used_at = now
        db.commit()
        raise HTTPException(400, "The verification code is invalid or expired.")

    record.used_at = now
    user.email_verified = True
    if user.status == "PENDING_VERIFICATION":
        user.status = "ACTIVE"
    db.commit()
    return user

def register(
    db: Session,
    data: RegisterRequest,
) -> PendingRegistration:
    purge_expired_pending_registrations(db)
    now = datetime.now(timezone.utc)
    email = str(data.email).lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(400, "An account with this email already exists.")
    if db.scalar(select(PendingRegistration.id).where(PendingRegistration.email == email)):
        raise HTTPException(
            409,
            "Registration is already awaiting email verification. Enter the code or request another.",
        )
    normalized_referral_code = data.referral_code.strip().upper() if data.referral_code else None
    referrer = (
        db.scalar(
            select(User).where(
                or_(
                    User.referral_code == normalized_referral_code,
                    User.legacy_referral_code == normalized_referral_code,
                )
            )
        )
        if normalized_referral_code
        else None
    )
    if data.referral_code and not referrer: raise HTTPException(400, "The referral code is invalid.")
    if db.scalar(select(Role.id).where(Role.name == "USER")) is None:
        logging.error("registration is unavailable because the USER role has not been seeded")
        raise HTTPException(
            503,
            "Registration is unavailable because required roles are missing. "
            "Run the seed command against the configured database.",
        )
    pending = PendingRegistration(
        email=email,
        full_name=data.full_name.strip(),
        country=data.country,
        phone_number=data.phone_number,
        referral_code=normalized_referral_code,
        terms_accepted_at=now,
        terms_version=TERMS_VERSION,
        code_hash="",
        expires_at=now,
    )
    code = issue_pending_registration_code(pending)
    db.add(pending)
    try:
        email_service.send_verification(email, code)
    except EmailDeliveryError as error:
        db.rollback()
        raise HTTPException(
            503,
            "Account creation is temporarily unavailable because verification email "
            "could not be delivered. Check the email provider configuration and try again.",
        ) from error
    db.commit()
    return pending
def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if not user or not verify_password(password, user.password_hash): raise HTTPException(401, "Invalid email or password.")
    if not user.email_verified:
        raise HTTPException(403, "Verify your email address before signing in.")
    if user.status in {"PENDING_REVIEW", "SUSPENDED", "BANNED"}:
        raise HTTPException(403, "This account is unavailable.")
    return user
def consume_token(db: Session, raw: str, purpose: str) -> User:
    record = db.scalar(select(AuthToken).where(AuthToken.token_hash == token_hash(raw), AuthToken.purpose == purpose, AuthToken.used_at.is_(None)))
    if not record:
        raise HTTPException(400, "The token is invalid or expired.")
    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(400, "The token is invalid or expired.")
    user = db.get(User, record.user_id)
    if not user: raise HTTPException(400, "The token is invalid or expired.")
    record.used_at = datetime.now(timezone.utc); return user
