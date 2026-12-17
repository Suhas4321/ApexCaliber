"""Streak rule with the study timer (owner decision, 17 Dec 2026).

From the first IST day a learner's timer recorded time, a day counts towards the streak once it
has 25 active minutes (timer time plus manual book time). Days before that keep the old rule
(any activity), so no past streak is lost. The first timer day counts under either rule, since
the timer only ran for part of it.
"""

from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import StudyMinute
from app.services.app_day import ist_day_key

STREAK_MINUTES = 25


def study_seconds_by_day(session: Session, user_id: str) -> dict[str, int]:
    per_day: dict[str, int] = defaultdict(int)
    for minute, seconds in session.execute(
        select(StudyMinute.minute_start, StudyMinute.active_seconds).where(StudyMinute.user_id == user_id)
    ):
        per_day[ist_day_key(minute)] += seconds
    return dict(per_day)


def streak_days(session: Session, user_id: str, old_rule_days: set[str]) -> set[str]:
    """The IST days (YYYY-MM-DD) that count towards the streak."""
    per_day = study_seconds_by_day(session, user_id)
    if not per_day:
        return set(old_rule_days)
    first = min(per_day)
    timer_days = {d for d, s in per_day.items() if s >= STREAK_MINUTES * 60}
    return {d for d in old_rule_days if d <= first} | timer_days
