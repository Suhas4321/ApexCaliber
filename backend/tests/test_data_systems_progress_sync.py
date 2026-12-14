"""WO-D02: one tick, every view. Mastering a lesson through the existing check endpoint shows up in all paces, its pattern and the summary."""
from pathlib import Path
from uuid import uuid4

import yaml

from app.auth import optional_student, require_student
from app.db import SessionLocal
from app.main import app
from app.models import LessonProgress

ROOT = Path(__file__).resolve().parents[2]


def lesson_file(lesson_id):
    for f in (ROOT / "content/dbms").glob("m*/*.lesson.yaml"):
        y = yaml.safe_load(f.read_text())
        if y["id"] == lesson_id:
            return y
    raise AssertionError(lesson_id)


def master_chain(client, lesson_id, done):
    """Master a lesson and (first) everything it needs, through the real endpoint."""
    if lesson_id in done:
        return
    y = lesson_file(lesson_id)
    for parent in y.get("prereqs") or []:
        master_chain(client, parent, done)
    for i, check in enumerate(y["checks"]):
        r = client.post(f"/api/lessons/{lesson_id}/checks/{i}", json={"answer": check["answer"]})
        assert r.status_code == 200 and r.json()["correct"], (lesson_id, r.text)
    done.add(lesson_id)


def views(client, lesson_id):
    out = {}
    for pace in ("fast7", "core30", "deep"):
        body = client.get(f"/api/data-systems/paces/{pace}").json()
        for x in body["lessons"]:
            if x["id"] == lesson_id:
                out[pace] = (x["state"], body["mastered_count"])
    return out


def test_one_tick_shows_in_every_view(client):
    """Uses its own throwaway user so the shared test student's progress is not changed for other tests."""
    user = str(uuid4())
    app.dependency_overrides[optional_student] = lambda: user
    app.dependency_overrides[require_student] = lambda: user
    try:
        target = "dbms-m5-btree"  # in fast7, core30 and deep; pattern storage-indexing-query
        before = views(client, target)
        assert set(before) == {"fast7", "core30", "deep"} and all(s != "mastered" for s, _ in before.values())
        pat_before = client.get("/api/data-systems/patterns/storage-indexing-query").json()
        master_chain(client, target, set())
        after = views(client, target)
        for pace in ("fast7", "core30", "deep"):
            assert after[pace][0] == "mastered"
            assert after[pace][1] >= before[pace][1] + 1
        pat = client.get("/api/data-systems/patterns/storage-indexing-query").json()
        assert next(x for x in pat["lessons"] if x["id"] == target)["state"] == "mastered"
        assert pat["mastered_count"] >= pat_before["mastered_count"] + 1
        assert pat["mastery"] == "practised"  # review labs do not exist yet, so practised is the top level today
    finally:
        app.dependency_overrides.pop(optional_student, None)
        app.dependency_overrides.pop(require_student, None)
        with SessionLocal() as s:
            for lp in s.query(LessonProgress).filter_by(user_id=user):
                s.delete(lp)
            s.commit()


def test_locked_and_available_agree_with_the_lesson_endpoint(client):
    """The views reuse the existing unlock rule: locked <=> the lesson endpoint says not ready."""
    live = [x for x in client.get("/api/data-systems/paces/deep").json()["lessons"] if x["status"] == "live"]
    assert len(live) >= 37  # grows as backend lessons go live
    seen = set()
    for x in live:
        ready = client.get(f"/api/lessons/{x['id']}").json()["ready"]
        if x["state"] == "locked":
            assert not ready, x["id"]
        elif x["state"] == "available":
            assert ready, x["id"]
        seen.add(x["state"])
    assert "locked" in seen  # a fresh test user has many lessons waiting on prerequisites
