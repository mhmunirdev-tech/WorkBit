import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ["DATABASE_URL"] = "sqlite:///./test-workbit.db"
from app.database.base import Base
from app.database.session import get_db
from app.main import app, fastapi_app
from app.services import auth as auth_service
from app.services.seed import seed

security_codes = []
verification_codes = []

engine = create_engine("sqlite:///./test-workbit.db", connect_args={"check_same_thread": False})
TestingSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)

@pytest.fixture(autouse=True)
def database(monkeypatch):
    verification_codes.clear()
    monkeypatch.setattr(
        auth_service.email_service,
        "send_verification",
        lambda recipient, code: verification_codes.append((recipient, code)),
    )
    monkeypatch.setattr(auth_service.email_service, "send_password_reset", lambda recipient, token: None)
    security_codes.clear()
    monkeypatch.setattr(
        auth_service.email_service,
        "send_security_code",
        lambda recipient, code, action: security_codes.append((recipient, code, action)),
    )
    Base.metadata.drop_all(engine); Base.metadata.create_all(engine)
    def override():
        db = TestingSession()
        try: yield db
        finally: db.close()
    fastapi_app.dependency_overrides[get_db] = override
    import app.services.seed as seed_module
    old = seed_module.SessionLocal; seed_module.SessionLocal = TestingSession
    seed(); seed_module.SessionLocal = old
    yield
    fastapi_app.dependency_overrides.clear(); Base.metadata.drop_all(engine)

@pytest.fixture
def client():
    with TestClient(app) as client:
        yield client


def verify_registration(client, email, password="StrongPassword123"):
    code = next(
        code
        for recipient, code in reversed(verification_codes)
        if recipient.lower() == email.lower()
    )
    return client.post(
        "/api/v1/auth/verify-email",
        json={
            "email": email,
            "code": code,
            "password": password,
            "confirm_password": password,
        },
    )


def activate_package(client, payment_reference="PYTESTPAY001"):
    configure_payout_rate(client)
    user_login = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert user_login.status_code == 200
    purchase = client.post(
        "/api/v1/package-purchases",
        json={
            "package_code": "BASIC",
            "payment_method": "BKASH",
            "payment_reference": payment_reference,
        },
    )
    assert purchase.status_code == 201
    admin_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )
    assert admin_login.status_code == 200
    approved = client.post(
        f"/api/v1/admin/package-purchases/{purchase.json()['id']}/approve",
        json={"note": "Test payment confirmed."},
    )
    assert approved.status_code == 200
    user_login = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert user_login.status_code == 200
    return purchase.json()


def configure_payout_rate(client, rate="120.00"):
    admin_login = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )
    assert admin_login.status_code == 200
    response = client.put(
        "/api/v1/admin/payout-settings",
        json={"usd_bdt_rate": rate},
    )
    assert response.status_code == 200
    user_login = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert user_login.status_code == 200
    return response.json()
