from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database.session import get_db
from app.models import User
from app.security.tokens import read_session

def optional_current_user(session: str | None = Cookie(default=None, alias=settings.session_cookie_name), db: Session = Depends(get_db)) -> User | None:
    user_id = read_session(session) if session else None
    user = db.get(User, user_id) if user_id else None
    if user and not user.email_verified:
        return None
    if user and user.status in {"SUSPENDED", "BANNED", "PENDING_REVIEW"}:
        raise HTTPException(403, "This account is unavailable.")
    return user

def current_user(session: str | None = Cookie(default=None, alias=settings.session_cookie_name), db: Session = Depends(get_db)) -> User:
    user_id = read_session(session) if session else None
    user = db.get(User, user_id) if user_id else None
    if not user: raise HTTPException(401)
    if not user.email_verified:
        raise HTTPException(403, "Verify your email address before using this account.")
    if user.status in {"SUSPENDED", "BANNED", "PENDING_REVIEW"}:
        raise HTTPException(403, "This account is unavailable.")
    return user

def current_earning_user(user: User = Depends(current_user)) -> User:
    """Require a verified, active account before exposing task and earning routes."""
    if user.status != "ACTIVE" or not user.email_verified:
        raise HTTPException(403, "An active, verified account is required to complete tasks.")
    return user

def current_admin(session: str | None = Cookie(default=None, alias=settings.admin_session_cookie_name), db: Session = Depends(get_db)) -> User:
    user_id = read_session(session) if session else None
    user = db.get(User, user_id) if user_id else None
    if not user: raise HTTPException(401)
    if not user.email_verified:
        raise HTTPException(403, "Verify your email address before using this account.")
    if user.status in {"SUSPENDED", "BANNED", "PENDING_REVIEW"}:
        raise HTTPException(403, "This account is unavailable.")
    if not {"ADMIN", "SUPER_ADMIN"}.intersection(role.name for role in user.roles):
        raise HTTPException(403, "Administrator access is required.")
    return user

def require_permission(permission: str):
    def dependency(user: User = Depends(current_admin)) -> User:
        permissions = {p.name for role in user.roles for p in role.permissions}
        if permission not in permissions: raise HTTPException(403)
        return user
    return dependency
