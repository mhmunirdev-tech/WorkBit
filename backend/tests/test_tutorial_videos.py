from app.services.rate_limit import _hits


def admin_login(client):
    _hits.clear()
    return client.post(
        "/api/v1/auth/admin/login",
        json={"email": "workbit-admin@example.com", "password": "WorkBitDev123!"},
    )


def tutorial_payload(title, sort_order=0, is_active=True):
    return {
        "title": title,
        "description": "A short tutorial description.",
        "video_url": f"https://media.example.com/{title.lower().replace(' ', '-')}.mp4",
        "sort_order": sort_order,
        "is_active": is_active,
    }


def test_tutorial_videos_are_admin_managed_and_public_list_only_includes_three_active(client):
    assert client.get("/api/v1/admin/tutorial-videos").status_code == 401
    assert admin_login(client).status_code == 200
    assert client.get("/api/v1/admin/tutorial-videos").json() == []

    created = [
        client.post(
            "/api/v1/admin/tutorial-videos",
            json=tutorial_payload(f"Guide {number}", number),
        )
        for number in range(1, 4)
    ]
    assert [response.status_code for response in created] == [201, 201, 201]
    assert [item["title"] for item in client.get("/api/v1/public/tutorial-videos").json()] == [
        "Guide 1",
        "Guide 2",
        "Guide 3",
    ]

    fourth = client.post(
        "/api/v1/admin/tutorial-videos",
        json=tutorial_payload("Guide 4"),
    )
    assert fourth.status_code == 409

    first_id = created[0].json()["id"]
    updated = client.put(
        f"/api/v1/admin/tutorial-videos/{first_id}",
        json=tutorial_payload("Guide 1 updated", 4, False),
    )
    assert updated.status_code == 200
    assert [item["title"] for item in client.get("/api/v1/public/tutorial-videos").json()] == [
        "Guide 2",
        "Guide 3",
    ]
    assert client.post(f"/api/v1/admin/tutorial-videos/{first_id}/delete").status_code == 204


def test_tutorial_video_urls_and_uploads_are_validated(client, monkeypatch):
    assert admin_login(client).status_code == 200
    invalid_url = client.post(
        "/api/v1/admin/tutorial-videos",
        json={**tutorial_payload("Unsafe URL"), "video_url": "http://example.com/tutorial.mp4"},
    )
    assert invalid_url.status_code == 422
    non_video_url = client.post(
        "/api/v1/admin/tutorial-videos",
        json={**tutorial_payload("Unsupported URL"), "video_url": "https://youtube.com/watch?v=demo"},
    )
    assert non_video_url.status_code == 422

    monkeypatch.setattr(
        "app.api.tutorials.upload_video",
        lambda *_args: "https://res.cloudinary.com/workbit/tutorial.mp4",
    )
    uploaded = client.post(
        "/api/v1/admin/tutorial-videos/upload-video",
        files={"file": ("tutorial.mp4", b"\x00\x00\x00\x18ftypisomvideo", "video/mp4")},
    )
    assert uploaded.status_code == 200
    assert uploaded.json()["video_url"] == "https://res.cloudinary.com/workbit/tutorial.mp4"

    invalid_video = client.post(
        "/api/v1/admin/tutorial-videos/upload-video",
        files={"file": ("tutorial.mp4", b"not a video", "video/mp4")},
    )
    assert invalid_video.status_code == 415
