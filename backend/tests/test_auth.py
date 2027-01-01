import asyncio

from sqlalchemy import select
from starlette.requests import Request

from app.core.errors import unexpected_exception_handler
from app.database.session import get_db
from app.main import fastapi_app
from app.models import PendingRegistration, Role, User
from app.services import auth as auth_service
from app.services.email import EmailDeliveryError
from conftest import verify_registration


def registration():
    return {"full_name":"Taylor Test","email":"taylor@example.com","password":"StrongPassword123","confirm_password":"StrongPassword123","country":"US","phone_number":"+12025550123","terms_accepted":True}

def test_registration_creates_wallet(client):
    response = client.post("/api/v1/auth/register", json=registration())
    assert response.status_code == 202
    assert response.json()["email"] == "taylor@example.com"
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
        assert db.scalar(
            select(PendingRegistration).where(
                PendingRegistration.email == "taylor@example.com"
            )
        ) is not None
    finally:
        db.close()
    login_before_verification = client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": "StrongPassword123"},
    )
    assert login_before_verification.status_code == 401

    verified = verify_registration(client, "taylor@example.com")
    assert verified.status_code == 200
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "taylor@example.com"))
        assert user is not None
        assert user.phone_number == "+12025550123"
        assert user.terms_accepted_at is not None
        assert user.terms_version == auth_service.TERMS_VERSION
        assert user.email_verified is True
        assert user.status == "ACTIVE"
        assert user.wallet is not None
        assert [role.name for role in user.roles] == ["USER"]
    finally:
        db.close()

def test_registration_assigns_sequential_referral_codes(client):
    response = client.post("/api/v1/auth/register", json=registration())
    assert response.status_code == 202
    assert verify_registration(client, "taylor@example.com").status_code == 200

    second_registration = {
        **registration(),
        "email": "morgan@example.com",
    }
    second_response = client.post(
        "/api/v1/auth/register",
        json=second_registration,
    )
    assert second_response.status_code == 202
    assert verify_registration(client, "morgan@example.com").status_code == 200

    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "taylor@example.com"))
        assert user is not None
        assert user.referral_code == "WB01"
        second_user = db.scalar(
            select(User).where(User.email == "morgan@example.com")
        )
        assert second_user is not None
        assert second_user.referral_code == "WB02"
    finally:
        db.close()


def test_registration_accepts_legacy_referral_code(client):
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        referrer = db.scalar(select(User).where(User.email == "workbit-user@example.com"))
        assert referrer is not None
        referrer.legacy_referral_code = "WBLEGACY9"
        db.commit()
        referrer_id = referrer.id
    finally:
        db.close()

    payload = {**registration(), "referral_code": "wblegacy9"}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 202
    assert verify_registration(client, "taylor@example.com").status_code == 200

    db = SessionLocal()
    try:
        referred_user = db.scalar(
            select(User).where(User.email == "taylor@example.com")
        )
        assert referred_user is not None
        assert referred_user.referred_by == referrer_id
    finally:
        db.close()


def test_registration_phone_number_is_optional_for_existing_api_clients(client, monkeypatch):
    monkeypatch.setattr(auth_service.email_service, "send_verification", lambda *_args: None)
    payload = registration()
    payload.pop("phone_number")
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 202
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        pending = db.scalar(
            select(PendingRegistration).where(
                PendingRegistration.email == "taylor@example.com"
            )
        )
        assert pending is not None
        assert pending.phone_number is None
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
    finally:
        db.close()

def test_registration_cannot_assign_admin_role(client):
    response = client.post(
        "/api/v1/auth/register",
        json={**registration(), "roles": ["ADMIN"], "role": "ADMIN"},
    )
    assert response.status_code == 202
    assert verify_registration(client, "taylor@example.com").status_code == 200
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "taylor@example.com"))
        assert user is not None
        assert [role.name for role in user.roles] == ["USER"]
    finally:
        db.close()


def test_admin_and_user_login_are_separate(client):
    user_login_as_admin = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert user_login_as_admin.status_code == 403

    admin_login_as_user = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )
    assert admin_login_as_user.status_code == 403

    admin_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )
    assert admin_login.status_code == 200
    assert admin_login.json()["roles"] == ["ADMIN"]
    assert "workbit_admin_session=" in admin_login.headers["set-cookie"]
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/dashboard").status_code == 401
    assert client.get("/api/v1/auth/admin/me").json()["roles"] == ["ADMIN"]


def test_admin_and_public_sessions_are_isolated(client):
    public_login = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert public_login.status_code == 200
    assert "workbit_session=" in public_login.headers["set-cookie"]
    assert client.get("/api/v1/admin/dashboard").status_code == 401

    admin_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )
    assert admin_login.status_code == 200
    assert client.get("/api/v1/auth/me").json()["roles"] == ["USER"]
    assert client.get("/api/v1/auth/admin/me").json()["roles"] == ["ADMIN"]
    assert client.get("/api/v1/admin/dashboard").status_code == 200

    client.post("/api/v1/auth/admin/logout")
    assert client.get("/api/v1/auth/admin/me").status_code == 401
    assert client.get("/api/v1/auth/me").status_code == 200

    assert client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    ).status_code == 200
    client.post("/api/v1/auth/logout")
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/admin/me").status_code == 200

def test_registration_verification_otp_activates_account(client, monkeypatch):
    issued_codes = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, code: issued_codes.append(code),
    )
    created = client.post("/api/v1/auth/register", json=registration())
    assert created.status_code == 202
    assert len(issued_codes) == 1
    assert len(issued_codes[0]) == 6
    assert issued_codes[0].isdigit()
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
    finally:
        db.close()

    verified = client.post(
        "/api/v1/auth/verify-email",
        json={
            "email": "taylor@example.com",
            "code": issued_codes[0],
            "password": "StrongPassword123",
            "confirm_password": "StrongPassword123",
        },
    )
    assert verified.status_code == 200
    assert verified.json()["message"] == "Email verified."
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "taylor@example.com"))
        assert user is not None
        assert user.email_verified is True
        assert user.status == "ACTIVE"
    finally:
        db.close()
    reused = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "taylor@example.com", "code": issued_codes[0]},
    )
    assert reused.status_code == 400
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    assert login.json()["email_verified"] is True


def test_registration_password_is_chosen_after_email_verification(client, monkeypatch):
    codes = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, code: codes.append(code),
    )
    attacker_password = "AttackerPassword123"
    payload = {
        **registration(),
        "password": attacker_password,
        "confirm_password": attacker_password,
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 202

    missing_password = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "taylor@example.com", "code": codes[0]},
    )
    assert missing_password.status_code == 400
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": attacker_password},
    ).status_code == 401

    chosen_password = "TaylorChosenPassword456"
    verified = client.post(
        "/api/v1/auth/verify-email",
        json={
            "email": "taylor@example.com",
            "code": codes[0],
            "password": chosen_password,
            "confirm_password": chosen_password,
        },
    )
    assert verified.status_code == 200
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": chosen_password},
    ).status_code == 200
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": attacker_password},
    ).status_code == 401


def test_verification_otp_rejects_wrong_code_and_locks_after_five_attempts(client, monkeypatch):
    codes = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, code: codes.append(code),
    )
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 202
    for _ in range(5):
        response = client.post(
            "/api/v1/auth/verify-email",
            json={"email": "taylor@example.com", "code": "000000" if codes[0] != "000000" else "000001"},
        )
        assert response.status_code == 400
    locked = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "taylor@example.com", "code": codes[0]},
    )
    assert locked.status_code == 400
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
    finally:
        db.close()

def test_resend_verification_replaces_old_otp_and_is_rate_limited(client, monkeypatch):
    from app.services.rate_limit import _hits

    codes = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, code: codes.append(code),
    )
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 202
    _hits.clear()
    first = client.post(
        "/api/v1/auth/request-verification",
        json={"email": "taylor@example.com"},
    )
    assert first.status_code == 202
    assert len(codes) == 2
    cooldown = client.post(
        "/api/v1/auth/request-verification",
        json={"email": "taylor@example.com"},
    )
    assert cooldown.status_code == 429

    old_code = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "taylor@example.com", "code": codes[0]},
    )
    assert old_code.status_code == 400
    new_code = client.post(
        "/api/v1/auth/verify-email",
        json={
            "email": "taylor@example.com",
            "code": codes[1],
            "password": "StrongPassword123",
            "confirm_password": "StrongPassword123",
        },
    )
    assert new_code.status_code == 200


def test_request_verification_removes_expired_pending_registration(client, monkeypatch):
    from datetime import datetime, timedelta, timezone

    from app.database.session import SessionLocal
    from app.models import PendingRegistration
    from app.services.rate_limit import _hits

    codes = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, code: codes.append(code),
    )
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 202
    _hits.clear()

    db = SessionLocal()
    try:
        pending = db.scalar(
            select(PendingRegistration).where(
                PendingRegistration.email == "taylor@example.com"
            )
        )
        assert pending is not None
        pending.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    finally:
        db.close()

    response = client.post(
        "/api/v1/auth/request-verification",
        json={"email": "taylor@example.com"},
    )
    assert response.status_code == 202
    assert len(codes) == 1

    db = SessionLocal()
    try:
        assert db.scalar(
            select(PendingRegistration.id).where(
                PendingRegistration.email == "taylor@example.com"
            )
        ) is None
    finally:
        db.close()


def test_verification_otp_expires(client, monkeypatch):
    from datetime import datetime, timedelta, timezone

    from app.database.session import get_db
    from app.models import PendingRegistration

    code = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda _recipient, value: code.append(value),
    )
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 202

    session_generator = fastapi_app.dependency_overrides[get_db]()
    db = next(session_generator)
    try:
        pending = db.query(PendingRegistration).filter(
            PendingRegistration.email == "taylor@example.com"
        ).one()
        pending.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()
    finally:
        session_generator.close()

    response = client.post(
        "/api/v1/auth/verify-email",
        json={"email": "taylor@example.com", "code": code[0]},
    )
    assert response.status_code == 400
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
    finally:
        db.close()

def test_duplicate_email(client):
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 202
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 409
    assert verify_registration(client, "taylor@example.com").status_code == 200
    assert client.post("/api/v1/auth/register", json=registration()).status_code == 400

def test_registration_reports_missing_seeded_user_role(client):
    session_generator = fastapi_app.dependency_overrides[get_db]()
    db = next(session_generator)
    try:
        role = db.scalar(select(Role).where(Role.name == "USER"))
        assert role is not None
        role.name = "MISSING_USER_ROLE"
        db.commit()
    finally:
        session_generator.close()

    response = client.post("/api/v1/auth/register", json=registration())
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert "Run the seed command" in response.json()["error"]["message"]

def test_registration_reports_resend_failure_and_rolls_back(client, monkeypatch):
    def fail_delivery(_recipient, _token):
        raise EmailDeliveryError("provider unavailable")

    monkeypatch.setattr(auth_service.email_service, "send_verification", fail_delivery)
    response = client.post("/api/v1/auth/register", json=registration())
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
    assert "provider unavailable" not in response.text

    session_generator = fastapi_app.dependency_overrides[get_db]()
    db = next(session_generator)
    try:
        assert db.scalar(select(Role).where(Role.name == "USER")) is not None
        assert db.scalar(select(User).where(User.email == "taylor@example.com")) is None
        assert db.scalar(
            select(PendingRegistration).where(
                PendingRegistration.email == "taylor@example.com"
            )
        ) is None
    finally:
        session_generator.close()

def test_unexpected_errors_return_safe_internal_server_error():
    request = Request({
        "type": "http",
        "method": "POST",
        "path": "/api/v1/auth/register",
        "headers": [],
        "query_string": b"",
        "server": ("testserver", 80),
        "client": ("testclient", 80),
        "scheme": "http",
    })
    response = asyncio.run(
        unexpected_exception_handler(request, RuntimeError("internal detail"))
    )
    assert response.status_code == 500
    assert b"internal detail" not in response.body
    assert b"INTERNAL_SERVER_ERROR" in response.body

def test_login_me_and_logout(client):
    session = client.get("/api/v1/auth/session")
    assert session.status_code == 200
    assert session.json() == {"authenticated": False}
    assert session.headers["cache-control"] == "no-store"

    response = client.post("/api/v1/auth/login", json={"email":"workbit-user@example.com","password":"WorkBitDev123!"})
    assert response.status_code == 200
    assert client.get("/api/v1/auth/session").json() == {"authenticated": True}
    assert client.get("/api/v1/auth/me").status_code == 200
    client.post("/api/v1/auth/logout")
    assert client.get("/api/v1/auth/session").json() == {"authenticated": False}
    assert client.get("/api/v1/auth/me").status_code == 401


def test_unverified_legacy_user_cannot_login_or_use_existing_session(client):
    from app.database.session import SessionLocal
    from app.security.tokens import create_session

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "workbit-user@example.com"))
        assert user is not None
        user.email_verified = False
        user.status = "PENDING_VERIFICATION"
        user_id = user.id
        db.commit()
    finally:
        db.close()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert login.status_code == 403
    assert client.get("/api/v1/auth/session").json() == {"authenticated": False}

    client.cookies.set(auth_service.settings.session_cookie_name, create_session(user_id))
    assert client.get("/api/v1/auth/me").status_code == 403


def test_admin_permission(client):
    client.post("/api/v1/auth/login", json={"email":"workbit-user@example.com","password":"WorkBitDev123!"})
    assert client.get("/api/v1/admin/dashboard").status_code == 401
    client.post("/api/v1/auth/admin/login", json={"email":"workbit-admin@example.com","password":"WorkBitDev123!"})
    assert client.get("/api/v1/admin/dashboard").status_code == 200

def test_user_dashboard_is_authenticated_and_returns_own_summary(client):
    assert client.get("/api/v1/dashboard").status_code == 401
    login = client.post("/api/v1/auth/login", json={"email":"workbit-user@example.com", "password":"WorkBitDev123!"})
    assert login.status_code == 200

    invited_user = registration()
    invited_user["referral_code"] = "WBUSER001"
    assert client.post("/api/v1/auth/register", json=invited_user).status_code == 202
    assert verify_registration(client, invited_user["email"]).status_code == 200

    response = client.get("/api/v1/dashboard")
    assert response.status_code == 200
    dashboard = response.json()
    assert dashboard["user"]["email"] == "workbit-user@example.com"
    assert dashboard["user"]["referral_code"] == "WBUSER001"
    assert dashboard["user"]["referral_url"].endswith("/register?referral=WBUSER001")
    assert dashboard["currency"] == "USD"
    assert dashboard["stats"]["completed_offers"] == 0
    assert dashboard["stats"]["referrals"] == 1
    assert dashboard["stats"]["active_referrals"] == 0
    assert len(dashboard["earnings_chart"]) == 90
    assert dashboard["recent_transactions"] == []
    assert dashboard["withdrawal_summary"]["enabled"] is False
    assert dashboard["withdrawal_summary"]["pending_request"] is None
    assert "password_hash" not in dashboard["user"]


def test_dashboard_counts_only_active_referred_users_with_completed_package(client):
    from datetime import datetime, timedelta, timezone
    from decimal import Decimal

    from sqlalchemy import select

    from app.database.session import SessionLocal
    from app.models import PackagePurchase, User

    assert client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    ).status_code == 200
    invited_user = registration()
    invited_user["email"] = "package-referral@example.com"
    invited_user["referral_code"] = "WBUSER001"
    assert client.post("/api/v1/auth/register", json=invited_user).status_code == 202
    assert verify_registration(client, invited_user["email"]).status_code == 200

    db = SessionLocal()
    try:
        referrer = db.scalar(select(User).where(User.email == "workbit-user@example.com"))
        referred = db.scalar(select(User).where(User.email == "package-referral@example.com"))
        assert referrer is not None and referred is not None
        referred.status = "ACTIVE"
        referred.email_verified = True
        purchase = PackagePurchase(
            user_id=referred.id,
            package_code="STARTER",
            package_name="Starter",
            amount=Decimal("10"),
            currency="USD",
            payment_method="BKASH",
            payment_reference="REFERRAL-PENDING-001",
            status="PENDING",
        )
        db.add(purchase)
        db.commit()
    finally:
        db.close()

    pending_purchase = client.get("/api/v1/dashboard")
    assert pending_purchase.status_code == 200
    assert pending_purchase.json()["stats"]["active_referrals"] == 0

    db = SessionLocal()
    try:
        referred = db.scalar(
            select(User).where(User.email == "package-referral@example.com")
        )
        assert referred is not None
        db.add(
            PackagePurchase(
                user_id=referred.id,
                package_code="STARTER",
                package_name="Starter",
                amount=Decimal("10"),
                currency="USD",
                payment_method="BKASH",
                payment_reference="REFERRAL-APPROVED-001",
                status="APPROVED",
                starts_at=datetime.now(timezone.utc),
                expires_at=datetime.now(timezone.utc) + timedelta(days=30),
            )
        )
        db.commit()
    finally:
        db.close()

    completed_purchase = client.get("/api/v1/dashboard")
    assert completed_purchase.status_code == 200
    assert completed_purchase.json()["stats"]["active_referrals"] == 1


def test_reset_password_requires_strong_password_and_updates_login(client, monkeypatch):
    issued_tokens = []
    monkeypatch.setattr(
        auth_service.email_service,
        "send_password_reset",
        lambda _recipient, token: issued_tokens.append(token),
    )

    created = client.post("/api/v1/auth/register", json=registration())
    assert created.status_code == 202
    assert verify_registration(client, "taylor@example.com").status_code == 200

    weak = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "1234567890abcdef1234567890abcdef",
            "password": "weakpass",
            "confirm_password": "weakpass",
        },
    )
    assert weak.status_code == 422

    reset = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "taylor@example.com"},
    )
    assert reset.status_code == 202
    assert len(issued_tokens) == 1

    response = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": issued_tokens[0],
            "password": "NewStrongPassword456",
            "confirm_password": "NewStrongPassword456",
        },
    )
    assert response.status_code == 200
    assert response.json()["message"] == "Password updated."

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": "StrongPassword123"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "taylor@example.com", "password": "NewStrongPassword456"},
    )
    assert new_login.status_code == 200


def test_forgot_password_is_non_enumerating(client):
    response = client.post("/api/v1/auth/forgot-password", json={"email":"nobody@example.com"})
    assert response.status_code == 202
    assert "If the account exists" in response.json()["message"]
