from contextlib import contextmanager

from sqlalchemy import delete, select

from app.auth import LOCAL_USER_ID
from app.db import SessionLocal
from app.models import LearningEvent, PatternGuess, Progress
from app.services import patterns
from app.services.prep_sets import resolved
from app.services.progress_service import get_or_create_progress


@contextmanager
def _clean_user_state():
    with SessionLocal() as db:
        saved_solved = {
            p.question_slug: (p.solved, p.solved_at, p.next_review_at)
            for p in db.scalars(select(Progress).where(Progress.user_id == LOCAL_USER_ID))
        }
        for p in db.scalars(select(Progress).where(Progress.user_id == LOCAL_USER_ID)):
            p.solved = False
        db.commit()
    try:
        yield
    finally:
        with SessionLocal() as db:
            db.execute(delete(PatternGuess).where(PatternGuess.user_id == LOCAL_USER_ID))
            db.execute(delete(LearningEvent).where(LearningEvent.user_id == LOCAL_USER_ID))
            for p in db.scalars(select(Progress).where(Progress.user_id == LOCAL_USER_ID)):
                if p.question_slug in saved_solved:
                    p.solved, p.solved_at, p.next_review_at = saved_solved[p.question_slug]
                else:
                    db.delete(p)
            db.commit()


def _solve(*slugs: str) -> None:
    with SessionLocal() as db:
        for slug in slugs:
            get_or_create_progress(db, slug, LOCAL_USER_ID).solved = True
        db.commit()


def test_not_ready_with_one_pattern(client):
    with _clean_user_state():
        _solve("two-sum")
        res = client.get("/api/mixed-review/dsa?seed=7")
        assert res.status_code == 200
        data = res.json()
        assert data["ready"] is False
        assert data["items"] == []


def test_round_shape(client):
    with _clean_user_state():
        _solve("two-sum", "valid-palindrome", "valid-parentheses")
        res = client.get("/api/mixed-review/dsa?seed=7")
        assert res.status_code == 200
        data = res.json()
        assert data["ready"] is True
        items = data["items"]
        assert len(items) == 5

        item_patterns = []
        for it in items:
            assert set(it.keys()) == {"slug", "title", "lc", "difficulty", "choices"}
            assert len(it["choices"]) == 4
            choice_ids = [c["id"] for c in it["choices"]]
            assert len(set(choice_ids)) == 4
            right_pattern = patterns.tag("dsa", it["slug"]).pattern
            assert right_pattern in choice_ids
            item_patterns.append(right_pattern)

        for prev_p, next_p in zip(item_patterns, item_patterns[1:]):
            assert prev_p != next_p


def test_timed_mode(client):
    with _clean_user_state():
        _solve("two-sum", "valid-palindrome", "valid-parentheses")
        res = client.get("/api/mixed-review/dsa?timed=true&seed=7")
        assert res.status_code == 200
        data = res.json()
        assert data["ready"] is True
        assert data["time_limit_seconds"] == 1200
        assert all(it["difficulty"] in ("Easy", "Medium") for it in data["items"])


def test_set_filter(client):
    with _clean_user_state():
        _solve("two-sum", "valid-palindrome", "valid-parentheses")
        top30_slugs = {e.slug for e in resolved("dsa")["top-30"]}
        res = client.get("/api/mixed-review/dsa?set=top-30&seed=7")
        assert res.status_code == 200
        data = res.json()
        assert data["ready"] is True
        assert len(data["items"]) == 5
        assert all(it["slug"] in top30_slugs for it in data["items"])


def test_same_seed_same_round(client):
    with _clean_user_state():
        _solve("two-sum", "valid-palindrome", "valid-parentheses")
        r1 = client.get("/api/mixed-review/dsa?seed=7").json()
        r2 = client.get("/api/mixed-review/dsa?seed=7").json()
        assert r1["items"] == r2["items"]


def test_guess_records_and_mastery(client):
    with _clean_user_state():
        _solve("contains-duplicate", "two-sum", "valid-anagram")
        for slug in ("contains-duplicate", "two-sum", "valid-anagram"):
            g = client.post(
                "/api/mixed-review/dsa/guess",
                json={"slug": slug, "guessed": "hash-map"},
            )
            assert g.status_code == 200
            assert g.json()["correct"] is True

        pat = next(
            p for p in client.get("/api/patterns/dsa").json()["patterns"] if p["id"] == "hash-map"
        )
        assert pat["level"] in ("spotted", "strong")
        assert pat["spotting"]["last3_correct"] == 3
        assert pat["spotting"]["last3_total"] == 3


def test_not_sure_counts_wrong(client):
    with _clean_user_state():
        res = client.post(
            "/api/mixed-review/dsa/guess",
            json={"slug": "two-sum", "guessed": "not-sure"},
        )
        assert res.status_code == 200
        assert res.json()["correct"] is False


def test_events_allow_list(client):
    with _clean_user_state():
        bad = client.post("/api/events", json={"name": "not_an_event", "props": {}})
        assert bad.status_code == 422

        ok = client.post(
            "/api/events",
            json={"name": "mixed_review_started", "props": {"timed": False}},
        )
        assert ok.status_code == 204

        with SessionLocal() as db:
            rows = db.scalars(
                select(LearningEvent).where(LearningEvent.user_id == LOCAL_USER_ID)
            ).all()
            assert len(rows) == 1
            assert rows[0].name == "mixed_review_started"
