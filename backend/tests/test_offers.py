from decimal import Decimal
import hashlib
import hmac

from sqlalchemy import select

from app.models import AdNetwork, Offer, OfferNetwork, User
from app.core.config import settings
from app.integrations.offer_providers.moonetix import (
    MoonetixCallbackError,
    moonetix_adapter,
)
from app.services.rate_limit import _hits
from conftest import activate_package


def test_public_offer_providers_lists_only_enabled_providers_without_login(client, monkeypatch):
    provider_flags = (
        "theoremreach_enabled",
        "timewall_enabled",
        "moonetix_enabled",
        "offerwall_me_enabled",
        "offerwall_gg_enabled",
        "cpx_research_enabled",
        "bitcotasks_enabled",
        "offerwall_ad_postback_enabled",
    )
    for flag in provider_flags:
        monkeypatch.setattr(settings, flag, False)
    monkeypatch.setattr(settings, "offerwall_gg_enabled", True)
    monkeypatch.setattr(settings, "timewall_enabled", True)

    response = client.get("/api/v1/offers/providers/public")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    providers = response.json()
    assert [provider["id"] for provider in providers] == ["timewall", "offerwall-gg"]
    assert [provider["category"] for provider in providers] == ["Surveys", "Games"]
    assert all(set(provider) == {"id", "name", "category", "description"} for provider in providers)


def test_public_offer_providers_reports_theoremreach_survey_api_availability(client, monkeypatch):
    for flag in (
        "theoremreach_enabled",
        "timewall_enabled",
        "moonetix_enabled",
        "offerwall_me_enabled",
        "offerwall_gg_enabled",
        "cpx_research_enabled",
        "bitcotasks_enabled",
        "offerwall_ad_postback_enabled",
    ):
        monkeypatch.setattr(settings, flag, False)
    monkeypatch.setattr(settings, "theoremreach_enabled", True)
    monkeypatch.setattr(settings, "theoremreach_surveys_api_enabled", False)

    response = client.get("/api/v1/offers/providers/public")

    assert response.status_code == 200
    assert response.json()[0]["surveys_api_enabled"] is False


def test_removed_partner_store_routes_are_not_registered(client):
    retired_routes = (
        "/api/v1/offers/providers/admitad/catalog",
        "/api/v1/offers/providers/admitad/campaigns/42/link",
        "/api/v1/offers/providers/takeads/catalog",
        "/api/v1/offers/providers/takeads/merchants/123/link",
    )

    for route in retired_routes:
        assert client.get(route).status_code == 404


def login(client):
    response = client.post("/api/v1/auth/login", json={"email":"workbit-user@example.com", "password":"WorkBitDev123!"})
    assert response.status_code == 200

def test_offer_listing_and_filters(client):
    offers = client.get("/api/v1/offers?country=US").json()
    assert len(offers) == 6 and all(item["is_demo"] for item in offers)
    assert {item["source_name"] for item in offers} == {
        "Demo Games API",
        "Demo Surveys API",
        "Demo Apps API",
    }
    surveys = client.get("/api/v1/offers?country=US&category=SURVEY").json()
    assert len(surveys) == 2 and all(item["category"] == "SURVEY" for item in surveys)
    mobile = client.get("/api/v1/offers?country=US&device=MOBILE").json()
    assert len(mobile) == 2 and all(item["device_type"] == "MOBILE" for item in mobile)

def test_offer_detail_and_invalid_offer(client):
    response = client.get("/api/v1/offers/mock-game?country=US")
    assert response.status_code == 200
    data = response.json()
    assert data["requirements"]
    assert Decimal(data["estimated_user_reward"]) == Decimal(data["user_reward"]) * Decimal("0.70")
    assert client.get("/api/v1/offers/not-real?country=US").status_code == 404


def test_development_offer_content_is_loaded_from_database(client):
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        offer = db.get(Offer, "mock-game")
        assert offer is not None
        offer.title = "Database-managed offer"
        db.commit()
    finally:
        db.close()

    response = client.get("/api/v1/offers/mock-game?country=US")
    assert response.status_code == 200
    assert response.json()["title"] == "Database-managed offer"


def test_demo_offers_are_available_for_the_account_country(client):
    offers = client.get("/api/v1/offers?country=BD").json()

    assert len(offers) == 6
    assert all(item["country"] == "BD" for item in offers)
    detail = client.get("/api/v1/offers/mock-game?country=BD")
    assert detail.status_code == 200
    assert detail.json()["country"] == "BD"


def test_click_requires_authentication(client):
    assert client.post("/api/v1/offers/mock-game/click").status_code == 401
    assert client.post("/api/v1/offers/mock-game/redirect").status_code == 401

def test_unverified_user_cannot_start_an_offer_task(client):
    from app.database.session import SessionLocal

    login(client)
    _hits.clear()
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == "workbit-user@example.com"))
        assert user is not None
        user.email_verified = False
        user.status = "PENDING_VERIFICATION"
        db.commit()
    finally:
        db.close()

    response = client.post("/api/v1/offers/mock-game/click")

    assert response.status_code == 403

def test_unconfigured_provider_never_redirects(client):
    login(client)
    activate_package(client, "TESTOFFERPAY01")
    assert client.post("/api/v1/offers/mock-game/redirect").status_code == 503

def test_mock_click_is_recorded_without_reward(client):
    activate_package(client, "TESTOFFERPAY02"); _hits.clear()
    response = client.post("/api/v1/offers/mock-game/click", headers={"user-agent":"pytest"})
    assert response.status_code == 202
    assert response.json()["status"] == "recorded"
    assert "No reward" in response.json()["message"]


def test_simulated_ad_completion_credits_available_balance_immediately(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "enable_mock_rewards", True)
    login(client)
    _hits.clear()

    click = client.post("/api/v1/offers/mock-game/click")
    assert click.status_code == 202

    response = client.post("/api/v1/offers/mock-game/simulate-completion")

    assert response.status_code == 200
    assert response.json()["reward_status"] == "APPROVED"
    offer_details = client.get("/api/v1/offers/mock-game?country=US").json()
    gross_ad_reward = Decimal(offer_details["user_reward"])
    expected_user_reward = Decimal(offer_details["estimated_user_reward"])
    expected_platform_share = gross_ad_reward - expected_user_reward
    assert Decimal(response.json()["reward_amount"]) == expected_user_reward
    assert Decimal(response.json()["platform_share_amount"]) == expected_platform_share
    assert Decimal(response.json()["available_balance"]) == expected_user_reward
    assert "was retained as the platform share" in response.json()["message"]
    assert Decimal(response.json()["pending_balance"]) == Decimal("0")
    assert "available balance" in response.json()["message"]
    assert client.get("/api/v1/packages").json()["package_active"] is False
    wallet = client.get("/api/v1/wallet").json()
    assert Decimal(wallet["available_balance"]) == expected_user_reward
    assert Decimal(wallet["pending_balance"]) == Decimal("0")

    repeated = client.post("/api/v1/offers/mock-game/simulate-completion")
    assert repeated.status_code == 429
    assert repeated.json()["error"]["message"] == "Please wait before starting this offer again."


def test_simulated_ad_completion_splits_gross_rewards_and_reports_platform_share(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "enable_mock_rewards", True)
    activate_package(client, "TESTOFFER-SIMULATED-AMOUNTS")
    _hits.clear()

    offers = client.get("/api/v1/offers?country=US").json()
    expected_user_total = Decimal("0")
    expected_platform_total = Decimal("0")
    for offer in offers:
        response = client.post(f"/api/v1/offers/{offer['id']}/simulate-completion")
        gross_ad_reward = Decimal(offer["user_reward"])
        estimated_user_reward = Decimal(offer["estimated_user_reward"])

        assert response.status_code == 200
        assert Decimal(response.json()["reward_amount"]) == estimated_user_reward
        assert Decimal(response.json()["platform_share_amount"]) == gross_ad_reward - estimated_user_reward
        expected_user_total += estimated_user_reward
        expected_platform_total += gross_ad_reward - estimated_user_reward

    wallet = client.get("/api/v1/wallet").json()
    assert Decimal(wallet["available_balance"]) == expected_user_total
    assert Decimal(wallet["pending_balance"]) == Decimal("0")

    assert client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    ).status_code == 200
    admin_dashboard = client.get("/api/v1/admin/dashboard")
    assert admin_dashboard.status_code == 200
    assert Decimal(admin_dashboard.json()["approved_ad_payout"]) == sum(
        (Decimal(offer["user_reward"]) for offer in offers),
        Decimal("0"),
    )
    assert Decimal(admin_dashboard.json()["platform_ad_revenue"]) == expected_platform_total


def test_simulated_ad_completion_requires_development_mock_rewards(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "enable_mock_rewards", False)
    login(client)
    _hits.clear()
    disabled = client.post("/api/v1/offers/mock-game/simulate-completion")
    assert disabled.status_code == 503

    monkeypatch.setattr(settings, "enable_mock_rewards", True)
    monkeypatch.setattr(settings, "environment", "production")
    production = client.post("/api/v1/offers/mock-game/simulate-completion")
    assert production.status_code == 503


def test_duplicate_click_is_rate_limited(client):
    activate_package(client, "TESTOFFERPAY03"); _hits.clear()
    assert client.post("/api/v1/offers/mock-game/click").status_code == 202
    limited = client.post("/api/v1/offers/mock-game/click")
    assert limited.status_code == 429
    assert limited.json()["error"]["message"] == "Please wait before starting this offer again."


def test_offers_are_available_without_purchasing_a_package(client):
    login(client)
    response = client.post("/api/v1/offers/mock-game/click")
    assert response.status_code == 202
    assert response.json()["status"] == "recorded"


def test_offer_filters_support_reward_and_time_limits(client):
    minimum_reward = client.get("/api/v1/offers?country=US&minimum_reward=0.60").json()
    assert minimum_reward
    assert all(Decimal(item["estimated_user_reward"]) >= Decimal("0.60") for item in minimum_reward)

    quick_offers = client.get("/api/v1/offers?country=US&maximum_time=10").json()
    assert quick_offers
    assert all(item["estimated_time_minutes"] <= 10 for item in quick_offers)


def test_seeded_offer_networks_are_disabled_and_secrets_are_env_references(database):
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        networks = db.scalars(select(OfferNetwork)).all()
        provider_networks = [network for network in networks if network.provider != "MOCK"]
        assert len(provider_networks) == 9
        assert {network.slug for network in provider_networks} == {
            "lootably", "adgem", "cpalead", "offerwall-gg", "monlix",
            "adgate", "torox", "adswedmedia", "revu",
        }
        assert all(not network.enabled and network.status == "NOT_CONFIGURED" for network in provider_networks)
        assert all(network.api_key_env and network.secret_key_env for network in provider_networks)
        mock_networks = [network for network in networks if network.provider == "MOCK"]
        assert {network.name for network in mock_networks} == {
            "Demo Games API",
            "Demo Surveys API",
            "Demo Apps API",
        }
        assert all(not network.enabled and network.status == "DEVELOPMENT_ONLY" for network in mock_networks)
        assert not hasattr(OfferNetwork, "api_key")
        assert not hasattr(OfferNetwork, "secret_key")
    finally:
        db.close()


def test_production_seed_does_not_create_development_users(monkeypatch):
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from app.database.base import Base
    from app.models import Role, User
    import app.services.seed as seed_module

    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    test_session = sessionmaker(bind=engine)
    monkeypatch.setattr(seed_module, "SessionLocal", test_session)
    monkeypatch.setattr(settings, "environment", "production")
    try:
        seed_module.seed()
        with test_session() as db:
            assert db.scalar(select(User).where(User.email == "workbit-admin@example.com")) is None
            assert db.scalar(select(User).where(User.email == "workbit-user@example.com")) is None
            assert db.scalar(select(Role).where(Role.name == "ADMIN")) is not None
    finally:
        engine.dispose()


def test_ad_network_registry_is_separate(database):
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        ad_networks = db.scalars(select(AdNetwork)).all()
        assert {network.slug for network in ad_networks} == {
            "workbit-ad-manager",
            "a-ads",
            "coinzilla",
            "cointraffic",
            "propellerads",
            "monetag",
            "bitmedia",
            "other-ads",
        }
        assert all(not network.enabled and network.status == "NOT_CONFIGURED" for network in ad_networks)
    finally:
        db.close()


def test_non_mock_offer_postbacks_are_unavailable_without_assuming_a_payload(client):
    response = client.post("/api/v1/postbacks/adgem", json={"some": "unverified fields"})
    assert response.status_code == 503
    assert "not configured" in response.json()["error"]["message"].lower()


def test_moonetix_signed_callback_and_wall_url(monkeypatch):
    monkeypatch.setattr(settings, "moonetix_enabled", True)
    monkeypatch.setattr(settings, "moonetix_app_id", "test-app-id")
    monkeypatch.setattr(settings, "moonetix_link_hash_salt", "test-link-salt")
    monkeypatch.setattr(settings, "moonetix_postback_secret", "test-postback-secret")
    monkeypatch.setattr(settings, "moonetix_currency_name", "WBC")
    monkeypatch.setattr(settings, "moonetix_exchange_rate", Decimal("1000"))

    user_id = "11111111-1111-1111-1111-111111111111"
    wall_url = moonetix_adapter.build_wall_url(user_id)
    assert wall_url.startswith("https://wall.moonetix.com/test-app-id?")
    assert "user_id=" in wall_url
    assert "hash=" in wall_url

    transaction_id = "moon-tx-1"
    reward = "1000"
    status = "1"
    signature = hmac.new(
        b"test-postback-secret",
        f"{transaction_id}:{user_id}:{reward}:{status}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    callback = moonetix_adapter.verify_callback(
        {
            "user_id": user_id,
            "transaction_id": transaction_id,
            "reward": reward,
            "payout": "1.00000000",
            "status": status,
            "hash": signature,
        }
    )
    assert callback.amount_usd == Decimal("1.00000000")

    bad = {
        "user_id": user_id,
        "transaction_id": transaction_id,
        "reward": reward,
        "payout": "1.00000000",
        "status": status,
        "hash": "0" * 64,
    }
    try:
        moonetix_adapter.verify_callback(bad)
    except MoonetixCallbackError:
        pass
    else:
        raise AssertionError("Invalid Moonetix callback signature was accepted.")


def test_moonetix_test_postback_is_acknowledged_without_wallet_credit(client):
    get_response = client.get(
        "/api/v1/postbacks/moonetix",
        params={
            "user_id": "test_user",
            "transaction_id": "test_get_transaction",
            "status": "1",
            "reward": "1.00",
        },
    )
    assert get_response.status_code == 200
    assert get_response.text == "ok"

    response = client.post(
        "/api/v1/postbacks/moonetix",
        data={
            "user_id": "test_user",
            "transaction_id": "test_transaction",
            "status": "1",
            "reward": "1.00",
        },
    )
    assert response.status_code == 200
    assert response.text == "ok"

    json_response = client.post(
        "/api/v1/postbacks/moonetix",
        json={
            "userId": "test_user",
            "transactionId": "test_json_transaction",
            "status": "1",
            "reward": "1.00",
        },
    )
    assert json_response.status_code == 200
    assert json_response.text == "ok"

    live_response = client.post(
        "/api/v1/postbacks/moonetix",
        data={
            "user_id": "11111111-1111-1111-1111-111111111111",
            "transaction_id": "live-transaction",
            "status": "1",
            "reward": "1.00",
        },
    )
    assert live_response.status_code == 503


def test_mock_offer_catalog_is_unavailable_outside_development(client, monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "environment", "production")
    assert client.get("/api/v1/offers?country=US").status_code == 503
