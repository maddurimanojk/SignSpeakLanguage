import os
from fastapi.testclient import TestClient

os.environ["SIGNSPEAK_DISABLE_CLOUD_MIRROR"] = "1"

from app.main import app  # noqa: E402

client = TestClient(app)


def test_history_sync_lifecycle():
    room = "pytest_sync_room"

    # Clear first
    clear_res = client.delete(f"/history?room={room}&all=true")
    assert clear_res.status_code == 200
    assert clear_res.json()["count"] == 0

    # Push a record
    push_res = client.post(
        "/history",
        json={
            "room": room,
            "source": "localhost",
            "record": {
                "id": "rec_test_sync_1",
                "sentence": "HELLO WATER",
                "confidence": 0.91,
                "durationSeconds": 4,
                "signCount": 2,
                "dateTime": "2026-12-18T12:00:00Z",
            },
        },
    )
    assert push_res.status_code == 200
    body = push_res.json()
    assert body["synced"] is True
    assert body["count"] == 1
    assert body["records"][0]["sentence"] == "HELLO WATER"
    assert body["records"][0]["source"] == "localhost"

    # Fetch verifies persistence
    get_res = client.get(f"/history?room={room}")
    assert get_res.status_code == 200
    assert get_res.json()["count"] == 1

    # Delete tombstone prevents stale re-upload
    del_res = client.delete(f"/history?room={room}&id=rec_test_sync_1")
    assert del_res.status_code == 200
    assert del_res.json()["count"] == 0
    assert "rec_test_sync_1" in del_res.json()["deletedIds"]


def test_manifest_endpoint():
    res = client.get("/manifest")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["wirelessSyncEnabled"] is True
