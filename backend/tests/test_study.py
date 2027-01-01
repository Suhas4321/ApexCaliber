"""A2: study timer table, API, migration and backup. Every test freezes the server clock.

Each test uses its own far-away date, so rows written by one test never fall inside another's window.
"""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, text

from app.db import SessionLocal
from app.main import app
from app.models import Question, StudyMinute
from app.services import backup_manager


ALL_MIGRATIONS = ["0001_study_minutes", "0002_lesson_known", "0003_student_boards", "0004_google_sub"]


@pytest.fixture(autouse=True)
def _forget_study_rows():
    """Timer rows switch the shared test user to the 25-minute streak rule; other test files expect the old one."""
    yield
    with SessionLocal() as db:
        db.query(StudyMinute).delete()
        db.commit()


def freeze(monkeypatch, now: datetime) -> None:
    import app.routers.study as study

    monkeypatch.setattr(study, "utcnow", lambda: now)


def beat(minute: datetime, seconds: int, client: str = "tab-a", track: str = "dsa", **extra) -> dict:
    return {"minute_start": minute.isoformat(), "active_seconds": seconds, "client_id": client, "track": track, **extra}


def post(client: TestClient, *beats: dict):
    return client.post("/api/study/beats", json={"beats": list(beats)})


def total(minute: datetime) -> int:
    with SessionLocal() as db:
        return sum(r.active_seconds for r in db.query(StudyMinute).filter_by(user_id="local", minute_start=minute))


def test_retry_keeps_the_larger_value_and_never_adds(client: TestClient, monkeypatch):
    m = datetime(2025, 1, 5, 6, 0)
    freeze(monkeypatch, m + timedelta(minutes=2))

    assert post(client, beat(m, 30)).json() == {"accepted": 1, "rejected": []}
    assert post(client, beat(m, 30)).json()["accepted"] == 1  # the same batch again after a network error
    assert total(m) == 30
    post(client, beat(m, 45))
    assert total(m) == 45
    post(client, beat(m, 20))  # an older, smaller copy arriving late
    assert total(m) == 45


def test_seconds_in_one_batch_for_the_same_key_take_the_max(client: TestClient, monkeypatch):
    m = datetime(2025, 1, 6, 6, 0)
    freeze(monkeypatch, m)
    post(client, beat(m, 12), beat(m, 50), beat(m, 7))
    assert total(m) == 50


def test_one_minute_never_passes_60_seconds_across_tabs_and_devices(client: TestClient, monkeypatch):
    m = datetime(2025, 1, 7, 6, 0)
    freeze(monkeypatch, m)
    post(client, beat(m, 40, client="laptop"))
    post(client, beat(m, 40, client="phone"))
    post(client, beat(m, 40, client="phone"))  # retry of the capped row stays capped
    assert total(m) == 60
    with SessionLocal() as db:
        assert db.get(StudyMinute, ("local", m, "phone", "dsa", "")).active_seconds == 20


def test_split_minute_across_two_tracks(client: TestClient, monkeypatch):
    m = datetime(2025, 1, 8, 6, 0)
    freeze(monkeypatch, m)
    post(client, beat(m, 40, track="dsa"), beat(m, 20, track="sql_dbms"))
    assert total(m) == 60


def test_future_and_old_minutes_are_rejected_row_by_row(client: TestClient, monkeypatch):
    now = datetime(2025, 1, 20, 6, 0)
    freeze(monkeypatch, now)
    res = post(
        client,
        beat(now + timedelta(minutes=9), 10),          # ok: small clock skew
        beat(now + timedelta(minutes=11), 10),         # future
        beat(now - timedelta(days=7, minutes=1), 10),  # older than 7 days
        beat(now - timedelta(days=6), 10),             # ok: offline queue sent late
    ).json()
    assert res["accepted"] == 2
    assert res["rejected"] == [{"index": 1, "reason": "future"}, {"index": 2, "reason": "too_old"}]


def test_track_rules(client: TestClient, monkeypatch):
    m = datetime(2025, 1, 22, 6, 0)
    freeze(monkeypatch, m)
    with SessionLocal() as db:
        q = db.query(Question).filter(Question.citadel_id == "dsa").first()

    res = post(
        client,
        beat(m, 5, track="not-a-track"),
        beat(m, 5, track="book"),
        beat(m, 5, track="planning"),
        beat(m, 5, track="sql_dbms", question_slug=q.slug),  # the server's track wins
    ).json()
    assert res["rejected"] == [{"index": 0, "reason": "unknown_track"}]
    with SessionLocal() as db:
        row = db.get(StudyMinute, ("local", m, "tab-a", "dsa", f"question:{q.slug}"))
        assert row is not None and row.active_seconds == 5


def test_more_than_16_hours_in_one_ist_day_is_rejected(client: TestClient, monkeypatch):
    # IST day 2025-02-03 starts at 2025-02-02 18:30 UTC.
    day_start = datetime(2025, 2, 2, 18, 30)
    freeze(monkeypatch, day_start + timedelta(hours=23))
    minutes = [day_start + timedelta(minutes=i) for i in range(16 * 60)]
    for chunk in (minutes[:500], minutes[500:]):
        assert post(client, *[beat(m, 60, client="cap") for m in chunk]).json()["rejected"] == []
    res = post(client, beat(day_start + timedelta(hours=17), 1, client="cap")).json()
    assert res == {"accepted": 0, "rejected": [{"index": 0, "reason": "day_cap"}]}


def test_bad_bodies_are_422(client: TestClient):
    m = datetime(2025, 1, 23, 6, 0)
    assert post(client, beat(m, 61)).status_code == 422
    assert post(client, beat(m, -1)).status_code == 422
    assert post(client, beat(m, 5, client="")).status_code == 422
    assert client.post("/api/study/beats", json={"beats": [beat(m, 1)] * 501}).status_code == 422
    assert client.post("/api/study/beats", json={"beats": "nope"}).status_code == 422
    assert client.post("/api/study/beats", json={"beats": [beat(m, 1, track="ü" * 40)]}).status_code == 422


def test_signed_out_gets_401():
    anon = TestClient(app)  # no lifespan, no cookie
    assert anon.post("/api/study/beats", json={"beats": []}).status_code == 401
    assert anon.get("/api/study/summary").status_code == 401


def test_summary_groups_by_ist_day_across_midnight(client: TestClient, monkeypatch):
    # 23:50 to 00:20 IST: 10 minutes on 2025-03-01, 20 on 2025-03-02.
    start = datetime(2025, 3, 1, 18, 20)  # 23:50 IST
    freeze(monkeypatch, start + timedelta(minutes=40))
    post(client, *[beat(start + timedelta(minutes=i), 60, client="mid", track="sql_dbms") for i in range(30)])

    data = client.get("/api/study/summary?days=2").json()
    assert data["timezone"] == "Asia/Kolkata"
    assert [(d["date"], d["total_seconds"]) for d in data["days"]] == [("2025-03-01", 600), ("2025-03-02", 1200)]
    assert data["today"]["date"] == "2025-03-02"
    assert data["by_track"] == {"sql_dbms": 1800}


def test_summary_gives_todays_hours_per_track_in_ist(client: TestClient, monkeypatch):
    # IST is 30 minutes off the UTC hour, so 05:20 to 05:39 UTC is 10:50 to 11:09 in India.
    start = datetime(2025, 3, 5, 5, 20)
    freeze(monkeypatch, start + timedelta(hours=1))
    yesterday = datetime(2025, 3, 4, 5, 20)
    post(
        client,
        *[beat(start + timedelta(minutes=i), 60, client="hr") for i in range(20)],
        beat(start + timedelta(minutes=30), 40, client="hr", track="sql_dbms"),
        beat(yesterday, 60, client="hr"),
    )
    hours = client.get("/api/study/summary?days=7").json()["today_hours"]
    assert len(hours) == 24
    assert hours[10] == {"dsa": 600}
    assert hours[11] == {"dsa": 600, "sql_dbms": 40}
    assert sum(sum(h.values()) for h in hours) == 1240  # yesterday is not in it


def test_summary_top_items_and_range_limits(client: TestClient, monkeypatch):
    m = datetime(2025, 3, 10, 6, 0)
    freeze(monkeypatch, m + timedelta(minutes=5))
    with SessionLocal() as db:
        q = db.query(Question).first()
    post(client, *[beat(m + timedelta(minutes=i), 60, client="top", question_slug=q.slug) for i in range(3)])
    data = client.get("/api/study/summary?days=1").json()
    assert data["top_items"][0] == {"track": q.citadel_id, "item": f"question:{q.slug}", "seconds": 180}
    assert client.get("/api/study/summary?days=0").status_code == 422
    assert client.get("/api/study/summary?days=91").status_code == 422


# --- migration 0001 ---

@pytest.fixture
def scratch_engine(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'm.db'}")
    yield engine
    engine.dispose()


def test_migration_upgrade_is_idempotent_and_downgrade_drops_only_its_table(scratch_engine):
    from app.migrations import applied_versions, downgrade, upgrade

    with scratch_engine.begin() as conn:  # an existing user's table with data
        conn.execute(text("CREATE TABLE student_progress (id INTEGER PRIMARY KEY, v TEXT)"))
        conn.execute(text("INSERT INTO student_progress (v) VALUES ('keep me')"))

    assert upgrade(scratch_engine) == ALL_MIGRATIONS
    assert upgrade(scratch_engine) == []
    assert inspect(scratch_engine).has_table("study_minutes") and inspect(scratch_engine).has_table("lesson_known")
    assert applied_versions(scratch_engine) == set(ALL_MIGRATIONS)

    assert downgrade(scratch_engine, "0001_study_minutes") == ALL_MIGRATIONS[::-1]  # newest first
    assert not inspect(scratch_engine).has_table("study_minutes")
    assert not inspect(scratch_engine).has_table("lesson_known")
    assert applied_versions(scratch_engine) == set()
    with scratch_engine.connect() as conn:
        assert conn.scalar(text("SELECT v FROM student_progress")) == "keep me"

    assert upgrade(scratch_engine) == ALL_MIGRATIONS  # and back up again


def test_migration_keeps_a_table_a_script_already_made(scratch_engine):
    """scripts/ still call create_all on copies; upgrade must adopt that table, not fail or empty it."""
    from app.migrations import upgrade

    StudyMinute.__table__.create(scratch_engine)
    with scratch_engine.begin() as conn:
        conn.execute(StudyMinute.__table__.insert().values(
            user_id="local", minute_start=datetime(2025, 1, 1), client_id="c", track="dsa", item="", active_seconds=9, updated_at=datetime(2025, 1, 1),
        ))
    assert upgrade(scratch_engine) == ALL_MIGRATIONS
    with scratch_engine.connect() as conn:
        assert conn.scalar(text("SELECT active_seconds FROM study_minutes")) == 9


def test_downgrade_cli_refuses_without_yes(capsys):
    from app.migrations import main

    assert main(["downgrade", "0001_study_minutes"]) == 2
    assert "Refusing" in capsys.readouterr().err


def test_live_app_database_has_the_table_and_version():
    from app.db import engine
    from app.migrations import applied_versions

    assert inspect(engine).has_table("study_minutes")
    assert "0001_study_minutes" in applied_versions(engine)


# --- backup ---

def test_backup_includes_study_minutes_and_restores_them(client: TestClient, monkeypatch):
    m = datetime(2025, 4, 1, 6, 0)
    freeze(monkeypatch, m)
    post(client, beat(m, 33, client="backup"))
    assert "study_minutes" in backup_manager.USER_TABLES

    with SessionLocal() as db:
        dump = backup_manager.export_user_data(db)
        assert {"client_id": "backup", "active_seconds": 33} in [
            {"client_id": r["client_id"], "active_seconds": r["active_seconds"]} for r in dump["tables"]["study_minutes"]
        ]
        db.query(StudyMinute).filter_by(client_id="backup").delete()
        db.commit()
        backup_manager.import_user_data(db, dump)
        assert db.get(StudyMinute, ("local", m, "backup", "dsa", "")).active_seconds == 33


def test_restoring_an_older_backup_keeps_study_time(client: TestClient, monkeypatch):
    m = datetime(2025, 4, 2, 6, 0)
    freeze(monkeypatch, m)
    post(client, beat(m, 21, client="old-backup"))
    with SessionLocal() as db:
        dump = backup_manager.export_user_data(db)
        del dump["tables"]["study_minutes"]  # what a backup from before the timer looks like
        backup_manager.import_user_data(db, dump)
        assert db.get(StudyMinute, ("local", m, "old-backup", "dsa", "")).active_seconds == 21


# --- A6 streak rule: a day counts at 25 active minutes, from the first day the timer ran ---

def test_streak_rule_switches_to_25_minutes_from_the_first_timer_day(client: TestClient, monkeypatch):
    """Old days keep the old rule (any activity); from the first timer day on, 25 minutes are needed.
    The first timer day itself counts under either rule, since the timer only ran for part of it."""
    import app.routers.stats as stats
    from app.models import Submission
    from app.services.study_streak import streak_days

    user = "streak-user"
    # IST days 2025-06-01 .. 06-05. Day 1 and 2: old-rule activity only. Day 3: timer starts (10 min)
    # plus a submission. Day 4: 30 timer minutes (20 active + 10 book). Day 5: a submission and 10 minutes.
    def ist(day: int, hh: int = 10) -> datetime:
        return datetime(2025, 6, day, hh, 0) - timedelta(hours=5, minutes=30)

    with SessionLocal() as db:
        slug = db.query(Question.slug).first()[0]
        for d in (1, 2, 3, 5):
            db.add(Submission(user_id=user, question_slug=slug, target="code", code="x", passed=False, passed_count=0, total_count=1, created_at=ist(d)))
        # Day 5 also solves 5 different questions: once an "overclock" day, but under 25 minutes it must not count.
        for other in [r[0] for r in db.query(Question.slug).limit(5)]:
            db.add(Submission(user_id=user, question_slug=other, target="code", code="x", passed=True, passed_count=1, total_count=1, created_at=ist(5, 11)))
        def minutes(day: int, n: int, track: str = "dsa", start_h: int = 10):
            for i in range(n):
                db.add(StudyMinute(user_id=user, minute_start=ist(day, start_h) + timedelta(minutes=i), client_id="c", track=track, item="", active_seconds=60))
        minutes(3, 10)
        minutes(4, 20)
        minutes(4, 10, track="book", start_h=12)
        minutes(5, 10)
        db.commit()

        old_rule = {"2025-06-01", "2025-06-02", "2025-06-03", "2025-06-05"}
        assert streak_days(db, user, old_rule) == {"2025-06-01", "2025-06-02", "2025-06-03", "2025-06-04"}
        assert streak_days(db, "nobody-with-a-timer", old_rule) == old_rule

    monkeypatch.setattr(stats, "utcnow", lambda: ist(5, 20))
    from app.auth import optional_student
    app.dependency_overrides[optional_student] = lambda: user
    try:
        data = client.get("/api/stats").json()
    finally:
        app.dependency_overrides.pop(optional_student, None)
    # Day 5 has only 10 minutes, so today isn't active yet; the streak runs back from day 4.
    assert data["streak"] == 4
    week = {d["date"]: d for d in data["monthly_calendar"]}
    assert week["2025-06-05"]["status"] == "idle"
    assert week["2025-06-04"]["status"] == "active"


def test_two_instances_starting_together_do_not_crash(scratch_engine, monkeypatch):
    import app.migrations as migrations

    assert migrations.upgrade(scratch_engine) == ALL_MIGRATIONS
    # The second instance read "nothing applied" just before the first one wrote its row.
    monkeypatch.setattr(migrations, "applied_versions", lambda _engine: set())
    assert migrations.upgrade(scratch_engine) == []

