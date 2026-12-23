"""content/dsa/problem_lessons.yaml must stay valid (rules L01-L04 in scripts/validate_problem_lessons.py)."""
import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts/validate_problem_lessons.py"


def test_problem_lesson_tags_are_valid():
    spec = importlib.util.spec_from_file_location("validate_problem_lessons", SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    errs, _warns = mod.check()
    assert errs == []


def test_question_detail_carries_lesson_tags(client):
    q = client.get("/api/questions/contains-duplicate").json()
    assert [t["id"] for t in q["lesson_tags"]] == ["dsa-m3-arrays", "dsa-m3-hash-map-set"]
    assert all(set(t) == {"id", "title", "mastered", "known"} for t in q["lesson_tags"])
    assert isinstance(q["python_basics_started"], bool)


def test_non_dsa_question_has_no_lesson_tags(client):
    q = client.get("/api/questions/asyncio-event-loop-semaphore").json()
    assert q["lesson_tags"] == [] and q["python_basics_started"] is True


def test_i_know_this_marks_known_not_mastered(client):
    assert client.post("/api/lesson-known", json={"lesson_ids": ["no-such-lesson"]}).status_code == 404
    assert client.post("/api/lesson-known", json={"lesson_ids": []}).status_code == 422
    r = client.post("/api/lesson-known", json={"lesson_ids": ["dsa-m10-bits", "dsa-m10-bits"]})
    assert r.status_code == 200 and r.json() == {"known": ["dsa-m10-bits"]}
    assert client.post("/api/lesson-known", json={"lesson_ids": ["dsa-m10-bits"]}).status_code == 200  # repeat is fine
    tag = client.get("/api/questions/counting-bits").json()["lesson_tags"][0]
    assert tag["id"] == "dsa-m10-bits" and tag["known"] is True and tag["mastered"] is False


def test_topic_lessons_per_world(client):
    topics = client.get("/api/topic-lessons/dsa").json()["topics"]
    from app.db import SessionLocal
    from app.models import World
    with SessionLocal() as s:
        trees = s.query(World).filter(World.slug == "trees").one().id
    ids = [t["id"] for t in topics[str(trees)]]
    assert "dsa-m7-tree-dfs" in ids and 1 <= len(ids) <= 4


def test_dsa_question_outside_sets_is_not_locked(client):
    # count-inversions is in no interview set and its lessons are not mastered: it used to answer 409.
    r = client.post("/api/questions/count-inversions/run", json={"code": "pass"})
    assert r.status_code != 409


def test_lesson_known_migration_is_registered():
    from app.migrations import MIGRATION_TABLES, MIGRATIONS
    assert "0002_lesson_known" in [m.version for m in MIGRATIONS] and "lesson_known" in MIGRATION_TABLES
