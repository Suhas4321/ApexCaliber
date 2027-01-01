"""Study timer: minute rows from the browser in, daily totals per track out.

The browser sends one row per (UTC minute, tab, track, lesson or question) with the active
seconds it measured. The server decides the track for lessons and questions, keeps the larger
value when a row comes again (so retries never double count), and caps a user at 60 seconds per
minute across every tab and device. Days are Asia/Kolkata days (app_day.py).
"""

from collections import defaultdict
from datetime import UTC, datetime, time, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import require_student
from app.db import get_session
from app.models import LearningModule, Lesson, Question, StudyMinute, World, utcnow
from app.schemas import StudyBeatIn, StudyBeatRejected, StudyBeatsIn, StudyBeatsOut, StudyDayOut, StudyItemOut, StudySummaryOut
from app.services.app_day import APP_TIMEZONE, APP_TZ, ist_day, ist_day_key, ist_hour
from app.services.study_streak import STREAK_MINUTES, study_seconds_by_day

router = APIRouter(prefix="/api/study", tags=["study"])

# Not citadels, but places study time can go: System Design pages, the home/progress pages
# ("planning", shown apart so it doesn't inflate a track) and the manual book-reading timer.
EXTRA_TRACKS = {"system_design", "planning", "book"}
MINUTE_CAP_SECONDS = 60
DAY_CAP_SECONDS = 16 * 3600
MAX_FUTURE = timedelta(minutes=10)
MAX_AGE = timedelta(days=7)
TOP_ITEMS = 10

Key = tuple[str, datetime, str, str, str]  # user, minute, client, track, item


def _minute(dt: datetime) -> datetime:
    """Naive UTC, floored to the minute."""
    if dt.tzinfo is not None:
        dt = dt.astimezone(UTC).replace(tzinfo=None)
    return dt.replace(second=0, microsecond=0)


def _known_tracks(session: Session) -> set[str]:
    worlds = set(session.scalars(select(World.citadel_id).distinct()))
    modules = set(session.scalars(select(LearningModule.citadel_id).distinct()))
    return {t for t in worlds | modules if t} | EXTRA_TRACKS


def _track_and_item(session: Session, beat: StudyBeatIn) -> tuple[str, str]:
    """The server's track wins for a known lesson or question; otherwise the page's track."""
    if beat.question_slug:
        cid = session.scalar(select(Question.citadel_id).where(Question.slug == beat.question_slug))
        if cid:
            return cid, f"question:{beat.question_slug}"
    if beat.lesson_id:
        cid = session.scalar(
            select(LearningModule.citadel_id).join(Lesson, Lesson.module_id == LearningModule.id).where(Lesson.id == beat.lesson_id)
        )
        if cid:
            return cid, f"lesson:{beat.lesson_id}"
    return beat.track, ""


def _ist_day_bounds_utc(day) -> tuple[datetime, datetime]:
    start = datetime.combine(day, time(), APP_TZ).astimezone(UTC).replace(tzinfo=None)
    return start, start + timedelta(days=1)


def _apply(session: Session, user_id: str, body: StudyBeatsIn) -> StudyBeatsOut:
    now = utcnow()
    known = _known_tracks(session)
    rejected: list[StudyBeatRejected] = []
    incoming: dict[Key, int] = {}
    order: list[tuple[int, Key]] = []

    for i, beat in enumerate(body.beats):
        minute = _minute(beat.minute_start)
        if minute > now + MAX_FUTURE:
            rejected.append(StudyBeatRejected(index=i, reason="future"))
            continue
        if minute < now - MAX_AGE:
            rejected.append(StudyBeatRejected(index=i, reason="too_old"))
            continue
        track, item = _track_and_item(session, beat)
        if track not in known:
            rejected.append(StudyBeatRejected(index=i, reason="unknown_track"))
            continue
        key = (user_id, minute, beat.client_id, track, item)
        if key not in incoming:
            order.append((i, key))
        incoming[key] = max(incoming.get(key, 0), beat.active_seconds)

    if not order:
        return StudyBeatsOut(accepted=0, rejected=rejected)

    # Load every row of this user on the IST days touched, so both caps are checked in memory.
    days = {ist_day(k[1]) for _, k in order}
    lo, _ = _ist_day_bounds_utc(min(days))
    _, hi = _ist_day_bounds_utc(max(days))
    rows = {
        (r.user_id, r.minute_start, r.client_id, r.track, r.item): r
        for r in session.scalars(
            select(StudyMinute).where(StudyMinute.user_id == user_id, StudyMinute.minute_start >= lo, StudyMinute.minute_start < hi)
        )
    }
    per_minute: dict[datetime, int] = defaultdict(int)
    per_day: dict[str, int] = defaultdict(int)
    for k, r in rows.items():
        per_minute[k[1]] += r.active_seconds
        per_day[ist_day_key(k[1])] += r.active_seconds

    accepted = 0
    for i, key in order:
        minute = key[1]
        existing = rows[key].active_seconds if key in rows else 0
        room_in_minute = MINUTE_CAP_SECONDS - (per_minute[minute] - existing)
        value = max(existing, min(incoming[key], room_in_minute))
        added = value - existing
        day = ist_day_key(minute)
        if per_day[day] + added > DAY_CAP_SECONDS:
            rejected.append(StudyBeatRejected(index=i, reason="day_cap"))
            continue
        accepted += 1
        if added <= 0:
            continue
        per_minute[minute] += added
        per_day[day] += added
        if key in rows:
            rows[key].active_seconds = value
        else:
            rows[key] = StudyMinute(user_id=key[0], minute_start=minute, client_id=key[2], track=key[3], item=key[4], active_seconds=value)
            session.add(rows[key])
    session.commit()
    rejected.sort(key=lambda r: r.index)
    return StudyBeatsOut(accepted=accepted, rejected=rejected)


@router.post("/beats", response_model=StudyBeatsOut)
def post_beats(body: StudyBeatsIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)) -> StudyBeatsOut:
    """Idempotent: sending the same batch twice gives the same totals. Rows that break a rule are
    listed in `rejected` (the client drops them) so one bad row never blocks an offline queue."""
    try:
        return _apply(session, user_id, body)
    except IntegrityError:
        # Another tab inserted the same row between our read and write: read again and redo.
        session.rollback()
        return _apply(session, user_id, body)


@router.get("/summary", response_model=StudySummaryOut)
def get_summary(
    days: int = Query(30, ge=1, le=90),
    session: Session = Depends(get_session),
    user_id: str = Depends(require_student),
) -> StudySummaryOut:
    today = ist_day(utcnow())
    first = today - timedelta(days=days - 1)
    lo, _ = _ist_day_bounds_utc(first)
    _, hi = _ist_day_bounds_utc(today)

    per_day: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    per_track: dict[str, int] = defaultdict(int)
    per_item: dict[tuple[str, str], int] = defaultdict(int)
    today_hours: list[dict[str, int]] = [{} for _ in range(24)]
    today_start, _ = _ist_day_bounds_utc(today)
    for r in session.scalars(
        select(StudyMinute).where(StudyMinute.user_id == user_id, StudyMinute.minute_start >= lo, StudyMinute.minute_start < hi)
    ):
        per_day[ist_day_key(r.minute_start)][r.track] += r.active_seconds
        per_track[r.track] += r.active_seconds
        if r.minute_start >= today_start:
            hour = today_hours[ist_hour(r.minute_start)]
            hour[r.track] = hour.get(r.track, 0) + r.active_seconds
        if r.item:
            per_item[(r.track, r.item)] += r.active_seconds

    def day_out(d) -> StudyDayOut:
        key = d.isoformat()
        tracks = dict(per_day.get(key, {}))
        return StudyDayOut(date=key, total_seconds=sum(tracks.values()), by_track=tracks)

    all_days = study_seconds_by_day(session, user_id)
    day_list = [day_out(first + timedelta(days=n)) for n in range(days)]
    top = sorted(per_item.items(), key=lambda kv: (-kv[1], kv[0]))[:TOP_ITEMS]
    return StudySummaryOut(
        timezone=APP_TIMEZONE,
        today=day_list[-1],
        days=day_list,
        by_track=dict(sorted(per_track.items(), key=lambda kv: -kv[1])),
        today_hours=today_hours,
        top_items=[StudyItemOut(track=t, item=i, seconds=s) for (t, i), s in top],
        streak_first_day=min(all_days) if all_days else None,
        streak_days=sorted(d for d, s in all_days.items() if s >= STREAK_MINUTES * 60),
    )
