"""A1: the server and the app must agree on which day a study session belongs to.

The owner studies in India. "Today" is the Asia/Kolkata calendar day (UTC+05:30), so a
submission at 00:45 IST belongs to that IST day, even though UTC still shows the day before.
Every test freezes the clock: no test here depends on when it runs.
"""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.models import Question, Submission

# 2025-03-10 19:15 UTC == 2025-03-11 00:45 IST. Far from today, so other tests' rows
# (written at the real "now") never fall inside the frozen 7-day window.
SUBMITTED_AT_UTC = datetime(2025, 3, 10, 19, 15)
FROZEN_NOW_UTC = datetime(2025, 3, 10, 19, 30)  # 01:00 IST on 11 Mar
IST_DAY = "2025-03-11"
UTC_DAY = "2025-03-10"


@pytest.fixture
def frozen_now(monkeypatch):
    import app.routers.stats as stats

    monkeypatch.setattr(stats, "utcnow", lambda: FROZEN_NOW_UTC)
    return FROZEN_NOW_UTC


def test_submission_after_midnight_ist_counts_for_the_ist_day(client: TestClient, frozen_now):
    with SessionLocal() as db:
        slug = db.query(Question.slug).first()[0]
        db.add(Submission(
            user_id="local", question_slug=slug, target="code", code="pass",
            passed=False, passed_count=0, total_count=1, created_at=SUBMITTED_AT_UTC,
        ))
        db.commit()

    data = client.get("/api/stats").json()
    week = data["activity_this_week"]

    assert week[-1]["date"] == IST_DAY, "the last day of the week must be today in IST"
    by_date = {d["date"]: d["count"] for d in week}
    assert by_date.get(IST_DAY, 0) >= 1, "a 00:45 IST submission belongs to the IST day"
    assert by_date.get(UTC_DAY, 0) == 0, "it must not land on the UTC day before"


def test_ist_day_helper_edges():
    from app.services.app_day import ist_day

    assert ist_day(datetime(2025, 3, 10, 18, 29, 59)).isoformat() == "2025-03-10"  # 23:59:59 IST
    assert ist_day(datetime(2025, 3, 10, 18, 30, 0)).isoformat() == "2025-03-11"  # 00:00 IST
    assert ist_day(datetime(2025, 3, 10, 23, 59, 0)).isoformat() == "2025-03-11"  # 05:29 IST
