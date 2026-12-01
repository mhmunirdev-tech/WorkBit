import asyncio
import httpx

from app.core.config import settings
from app.integrations.offer_providers.takeads import TAKEADS_API_BASE
import app.services.takeads_catalog as takeads_catalog_module

PUBLIC_KEY = "test-takeads-public-key"
MERCHANT = {
    "merchantId": 123,
    "name": "Partner store",
    "imageUri": "https://cdn.example/store.png",
    "trackingLink": "https://tatrck.com/h/merchant123",
    "defaultDomain": "store.example",
    "description": "Offers from this store.",
    "currencyCode": "USD",
    "countryCodes": ["BD"],
    "isActive": True,
    "deeplinkAllowed": True,
}


def login(client):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "workbit-user@example.com", "password": "WorkBitDev123!"},
    )
    assert response.status_code == 200


def configure_takeads(monkeypatch):
    monkeypatch.setattr(settings, "takeads_enabled", True)
    monkeypatch.setattr(settings, "takeads_public_key", PUBLIC_KEY)


class MockTakeadsClient:
    merchants = []
    links = []
    requests = []
    delay_seconds = 0.0

    def __init__(self, **_kwargs):
        pass

    async def __aenter__(self):
        type(self).requests = []
        return self

    async def __aexit__(self, *_args):
        return None

    async def get(self, url, params, headers):
        self.requests.append(
            {"method": "GET", "url": url, "params": params, "headers": headers}
        )
        await asyncio.sleep(type(self).delay_seconds)
        return httpx.Response(
            200,
            json={"meta": {"next": None}, "data": self.merchants},
            request=httpx.Request("GET", url),
        )

    async def put(self, url, json, headers):
        self.requests.append(
            {"method": "PUT", "url": url, "json": json, "headers": headers}
        )
        return httpx.Response(
            200,
            json={"data": self.links},
            request=httpx.Request("PUT", url),
        )


def mock_takeads(monkeypatch, merchants, links=None):
    MockTakeadsClient.merchants = merchants
    MockTakeadsClient.links = links or [
        {
            "iri": "https://store.example/",
            "trackingLink": "https://tatrck.com/h/abc123?url=https%3A%2F%2Fstore.example",
            "imageUrl": "https://cdn.example/store.png",
        }
    ]
    MockTakeadsClient.delay_seconds = 0.0
    monkeypatch.setattr(httpx, "AsyncClient", MockTakeadsClient)


def test_takeads_catalog_filters_merchants_and_keeps_key_server_side(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(
        monkeypatch,
        [
            MERCHANT,
            {**MERCHANT, "merchantId": 124, "countryCodes": ["US"]},
            {**MERCHANT, "merchantId": 125, "isActive": False},
            {**MERCHANT, "merchantId": 126, "deeplinkAllowed": False},
        ],
    )

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert [item["id"] for item in response.json()["merchants"]] == [123]
    assert response.json()["merchants"][0]["image_url"] == "https://cdn.example/store.png"
    assert response.json()["merchants"][0]["link_url"] == (
        "https://tatrck.com/h/merchant123?s=workbit-offers"
    )
    assert PUBLIC_KEY not in response.text

    request = MockTakeadsClient.requests[0]
    assert request["url"] == f"{TAKEADS_API_BASE}/merchant"
    assert request["params"] == {
        "limit": 100,
        "isActive": "true",
        "deeplinkAllowed": "true",
    }
    assert request["headers"]["Authorization"] == f"Bearer {PUBLIC_KEY}"


def test_takeads_catalog_deadline_returns_service_error(client, monkeypatch):
    configure_takeads(monkeypatch)
    monkeypatch.setattr(takeads_catalog_module, "UPSTREAM_DEADLINE_SECONDS", 0.001)
    login(client)
    mock_takeads(monkeypatch, [MERCHANT])
    MockTakeadsClient.delay_seconds = 0.02

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 503
    assert response.json()["error"]["message"] == (
        "Takeads stores are taking too long to load."
    )


def test_takeads_catalog_accepts_nullable_optional_merchant_fields(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(
        monkeypatch,
        [
            {
                **MERCHANT,
                "imageUri": None,
                "description": None,
                "currencyCode": None,
                "countryCodes": None,
            }
        ],
    )

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 200
    assert response.json()["merchants"][0]["description"] == ""
    assert response.json()["merchants"][0]["currency"] == ""
    assert response.json()["merchants"][0]["image_url"] is None


def test_takeads_catalog_keeps_valid_records_when_another_record_is_malformed(
    client, monkeypatch
):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(monkeypatch, [{"merchantId": "invalid"}, MERCHANT])

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 200
    assert [item["id"] for item in response.json()["merchants"]] == [123]


def test_takeads_catalog_surfaces_safe_upstream_parse_error(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(monkeypatch, None)

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 502
    assert response.json()["error"]["message"] == (
        "Takeads returned an invalid merchant catalogue."
    )


def test_takeads_link_is_resolved_for_eligible_store(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(monkeypatch, [MERCHANT])

    response = client.get(
        "/api/v1/offers/providers/takeads/merchants/123/link",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["link_url"].startswith("https://tatrck.com/")
    resolve_request = MockTakeadsClient.requests[-1]
    assert resolve_request["method"] == "PUT"
    assert resolve_request["url"] == f"{TAKEADS_API_BASE}/resolve"
    assert resolve_request["json"] == {
        "iris": ["https://store.example/"],
        "subId": "workbit-offers",
        "withImages": True,
    }
    assert resolve_request["headers"]["Authorization"] == f"Bearer {PUBLIC_KEY}"


def test_takeads_link_rejects_ineligible_store_and_unsafe_tracker(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(monkeypatch, [{**MERCHANT, "countryCodes": ["US"]}])

    ineligible = client.get(
        "/api/v1/offers/providers/takeads/merchants/123/link",
        headers={"x-vercel-ip-country": "BD"},
    )
    assert ineligible.status_code == 404
    assert all(request["method"] != "PUT" for request in MockTakeadsClient.requests)

    mock_takeads(
        monkeypatch,
        [MERCHANT],
        links=[
            {
                "iri": "https://store.example/",
                "trackingLink": "https://evil.example/track",
            }
        ],
    )
    unsafe_link = client.get(
        "/api/v1/offers/providers/takeads/merchants/123/link",
        headers={"x-vercel-ip-country": "BD"},
    )
    assert unsafe_link.status_code == 502


def test_takeads_catalog_does_not_expose_untrusted_tracking_link(client, monkeypatch):
    configure_takeads(monkeypatch)
    login(client)
    mock_takeads(
        monkeypatch,
        [{**MERCHANT, "trackingLink": "https://evil.example/track"}],
    )

    response = client.get(
        "/api/v1/offers/providers/takeads/catalog",
        headers={"x-vercel-ip-country": "BD"},
    )

    assert response.status_code == 200
    assert response.json()["merchants"][0]["link_url"] is None


def test_takeads_requires_platform_public_key(client, monkeypatch):
    monkeypatch.setattr(settings, "takeads_enabled", True)
    monkeypatch.setattr(settings, "takeads_public_key", None)
    login(client)

    response = client.get("/api/v1/offers/providers/takeads/catalog")

    assert response.status_code == 503
    assert PUBLIC_KEY not in response.text
