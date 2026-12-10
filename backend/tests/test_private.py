"""Owner-only tools (UI_UX_PLAN § 8.1): Resume Grill data and the archived W38 module."""

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app


def test_private_tools_hidden_unless_owner(client, monkeypatch):
    monkeypatch.setattr(settings, "private_tools_owner", "")
    assert client.get("/api/private/status").json() == {"resume": False}
    assert client.get("/api/private/resume").status_code == 404
    assert all(w["status"] != "archived" for w in client.get("/api/worlds").json())
    assert client.get("/api/questions/resume-bullet-architecture-grill").status_code == 404

    # Guests are never owners, even when an owner is configured.
    monkeypatch.setattr(settings, "private_tools_owner", "test-student")
    guest = TestClient(app)
    assert guest.get("/api/private/status").json() == {"resume": False}
    assert guest.get("/api/private/resume").status_code == 404


def test_owner_sees_private_tools(client, monkeypatch):
    # Matched by local username, case-insensitively, from a comma-separated list.
    monkeypatch.setattr(settings, "private_tools_owner", "someone-else, Test-Student")
    assert client.get("/api/private/status").json() == {"resume": True}
    data = client.get("/api/private/resume").json()
    assert data["stack_playbooks"] and data["defense_scenarios"]
    assert all(isinstance(s["icon"], str) for s in data["defense_scenarios"])
    assert any(w["id"] == 38 for w in client.get("/api/worlds").json())
    assert client.get("/api/questions/resume-bullet-architecture-grill").status_code == 200


def test_archived_world_never_counts(client, monkeypatch):
    monkeypatch.setattr(settings, "private_tools_owner", "test-student")
    total = client.get("/api/stats").json()["total_questions"]
    public = sum(len(w["questions"]) for w in client.get("/api/worlds").json() if w["status"] != "archived")
    assert total == public
