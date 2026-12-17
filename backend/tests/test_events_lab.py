"""WO-B03b event names: the lab UI posts these, so they must be accepted (and bad ones still refused)."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_lab_ui_events_are_accepted():
    for name, props in [
        ("docs_opened", {"slug": "wallet-create"}),
        ("lifecycle_predicted", {"lesson_id": "backend-m4-cors", "guess": "routing", "correct": False}),
        ("pr_marks", {"slug": "wallet-balance-pr", "lines": "6,10", "classes": "cors,blocking"}),
        ("ladder_rung", {"slug": "wallet-create", "rung": 2}),
    ]:
        assert client.post("/api/events", json={"name": name, "props": props}).status_code == 204, name


def test_unknown_event_and_long_value_still_refused():
    assert client.post("/api/events", json={"name": "nope", "props": {}}).status_code == 422
    assert client.post("/api/events", json={"name": "pr_marks", "props": {"lines": "x" * 121}}).status_code == 422
