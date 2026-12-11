from datetime import timedelta

from app.auth import LOCAL_USER_ID
from app.db import SessionLocal
from app.models import Progress, utcnow
from app.services.progress_service import get_or_create_progress, is_review_due, progress_out


def _save_progress(db, slug: str):
    row = db.get(Progress, (LOCAL_USER_ID, slug))
    if row is None:
        return None
    return (row.solved, row.solved_at, row.next_review_at)


def _restore_progress(db, slug: str, prev) -> None:
    row = db.get(Progress, (LOCAL_USER_ID, slug))
    if prev is None:
        if row is not None:
            db.delete(row)
    elif row is not None:
        row.solved, row.solved_at, row.next_review_at = prev
    db.commit()


def test_unrated_solve_due_after_7_days(client):
    slug = "contains-duplicate"
    now = utcnow()
    with SessionLocal() as db:
        prev = _save_progress(db, slug)
        try:
            p = get_or_create_progress(db, slug, LOCAL_USER_ID)
            p.solved = True
            p.solved_at = now - timedelta(days=8)
            p.next_review_at = None
            db.commit()

            assert progress_out(p, now).status == "review_due"
            assert is_review_due(p, now) is True

            review = client.get("/api/review").json()
            due_slugs = [it["slug"] for it in review["due"]]
            upcoming_slugs = [it["slug"] for it in review["upcoming"]]
            assert slug in due_slugs
            assert slug not in upcoming_slugs
            due_item = next(it for it in review["due"] if it["slug"] == slug)
            assert due_item["overdue_days"] >= 0.9
        finally:
            _restore_progress(db, slug, prev)


def test_unrated_solve_not_due_at_6_days(client):
    slug = "contains-duplicate"
    now = utcnow()
    with SessionLocal() as db:
        prev = _save_progress(db, slug)
        try:
            p = get_or_create_progress(db, slug, LOCAL_USER_ID)
            p.solved = True
            p.solved_at = now - timedelta(days=6)
            p.next_review_at = None
            db.commit()

            assert progress_out(p, now).status == "solved"
            assert is_review_due(p, now) is False

            review = client.get("/api/review").json()
            due_slugs = [it["slug"] for it in review["due"]]
            assert slug not in due_slugs
        finally:
            _restore_progress(db, slug, prev)


def test_rated_item_uses_its_own_date(client):
    slug = "contains-duplicate"
    now = utcnow()
    with SessionLocal() as db:
        prev = _save_progress(db, slug)
        try:
            p = get_or_create_progress(db, slug, LOCAL_USER_ID)
            p.solved = True
            p.solved_at = now - timedelta(days=30)
            p.next_review_at = now + timedelta(days=5)
            db.commit()

            assert progress_out(p, now).status == "solved"
            assert is_review_due(p, now) is False

            review = client.get("/api/review").json()
            due_slugs = [it["slug"] for it in review["due"]]
            assert slug not in due_slugs
        finally:
            _restore_progress(db, slug, prev)
