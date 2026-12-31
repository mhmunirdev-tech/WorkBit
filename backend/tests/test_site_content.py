from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

from test_tutorial_videos import admin_login


def test_unexpected_site_content_error_keeps_cors_headers(monkeypatch):
    def fail_read(_db):
        raise RuntimeError("site content storage unavailable")

    monkeypatch.setattr("app.api.site_content._read_site_content", fail_read)

    with TestClient(app, raise_server_exceptions=False) as error_client:
        response = error_client.get(
            "/api/v1/public/site-content",
            headers={"Origin": settings.frontend_origin},
        )

    assert response.status_code == 500
    assert response.headers["access-control-allow-origin"] == settings.frontend_origin


def test_site_content_defaults_are_public_and_updates_require_admin(client):
    defaults = client.get("/api/v1/public/site-content")
    assert defaults.status_code == 200
    assert defaults.headers["cache-control"] == "no-store"
    assert defaults.json()["sections"]["hero"]["title_line_one"] == "Make your"
    assert client.get("/api/v1/admin/site-content").status_code == 401

    assert admin_login(client).status_code == 200
    editable = client.get("/api/v1/admin/site-content")
    assert editable.status_code == 200
    content = editable.json()
    content["brand"]["site_name"] = "WorkBit Studio"
    content["sections"]["hero"]["description"] = "Updated homepage message."
    content["sections"]["tutorials"]["visible"] = False
    content["sections"]["tutorials"]["sort_order"] = 65

    updated = client.put("/api/v1/admin/site-content", json=content)

    assert updated.status_code == 200
    public_content = client.get("/api/v1/public/site-content").json()
    assert public_content["brand"]["site_name"] == "WorkBit Studio"
    assert public_content["sections"]["hero"]["description"] == "Updated homepage message."
    assert public_content["sections"]["tutorials"]["visible"] is False
    assert public_content["sections"]["tutorials"]["sort_order"] == 65


def test_site_content_validates_urls_and_fixed_hero_points(client):
    assert admin_login(client).status_code == 200
    content = client.get("/api/v1/admin/site-content").json()
    content["brand"]["favicon_url"] = "javascript:alert(1)"
    assert client.put("/api/v1/admin/site-content", json=content).status_code == 422

    content["brand"]["favicon_url"] = None
    content["sections"]["hero"]["trust_points"] = ["Only two", "Points"]
    assert client.put("/api/v1/admin/site-content", json=content).status_code == 422


def test_site_image_uploads_validate_type_size_and_favicon_format(client, monkeypatch):
    assert client.post(
        "/api/v1/admin/site-content/upload-image?purpose=header-logo",
        files={"file": ("logo.svg", b"<svg></svg>", "image/svg+xml")},
    ).status_code == 401
    assert admin_login(client).status_code == 200

    unsupported = client.post(
        "/api/v1/admin/site-content/upload-image?purpose=header-logo",
        files={"file": ("logo.svg", b"<svg></svg>", "image/svg+xml")},
    )
    assert unsupported.status_code == 415

    invalid_favicon = client.post(
        "/api/v1/admin/site-content/upload-image?purpose=favicon",
        files={"file": ("favicon.jpg", b"\xff\xd8\xffdata", "image/jpeg")},
    )
    assert invalid_favicon.status_code == 415

    monkeypatch.setattr(
        "app.api.site_content.upload_image",
        lambda *_args: "https://media.example.com/workbit-logo.png",
    )
    uploaded = client.post(
        "/api/v1/admin/site-content/upload-image?purpose=header-logo",
        files={"file": ("logo.png", b"\x89PNG\r\n\x1a\nimage", "image/png")},
    )
    assert uploaded.status_code == 200
    assert uploaded.json()["image_url"] == "https://media.example.com/workbit-logo.png"

    too_large = client.post(
        "/api/v1/admin/site-content/upload-image?purpose=header-logo",
        files={"file": ("large.png", b"\x89PNG\r\n\x1a\n" + b"x" * (5 * 1024 * 1024 + 1), "image/png")},
    )
    assert too_large.status_code == 413
