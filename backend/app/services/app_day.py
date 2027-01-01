"""The app's calendar day: Asia/Kolkata, the owner's zone.

Timestamps are stored as naive UTC (see models.utcnow). Anything that groups by day
(streaks, calendars, study time) turns them into an IST date here, so the server and
frontend/src/lib/streak.ts always agree on which day a session belongs to.
"""

from datetime import UTC, date, datetime, timedelta, timezone, tzinfo
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

APP_TIMEZONE = "Asia/Kolkata"


def _load_zone() -> tzinfo:
    try:
        return ZoneInfo(APP_TIMEZONE)
    except ZoneInfoNotFoundError:
        # Slim images may ship without tz data. India has used a fixed +05:30 with no DST since 1945.
        return timezone(timedelta(hours=5, minutes=30), APP_TIMEZONE)


APP_TZ = _load_zone()


def ist_day(utc_naive: datetime) -> date:
    """The Asia/Kolkata date of a naive-UTC timestamp."""
    return utc_naive.replace(tzinfo=UTC).astimezone(APP_TZ).date()


def ist_hour(utc_naive: datetime) -> int:
    """The Asia/Kolkata hour (0 to 23) of a naive-UTC timestamp."""
    return utc_naive.replace(tzinfo=UTC).astimezone(APP_TZ).hour


def ist_day_key(utc_naive: datetime) -> str:
    return ist_day(utc_naive).isoformat()
