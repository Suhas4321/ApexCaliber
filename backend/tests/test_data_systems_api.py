"""WO-D02: /api/data-systems views over the registry (paces, patterns, chapters)."""
import importlib.util
import sys
from pathlib import Path
from uuid import uuid4

from app.auth import optional_student
from app.db import SessionLocal
from app.main import app
from app.models import LessonProgress
from app.services.data_systems import humanise, pattern_mastery

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("validate_data_systems", ROOT / "scripts/validate_data_systems.py")
vds = importlib.util.module_from_spec(spec)
sys.modules["validate_data_systems"] = vds
spec.loader.exec_module(vds)
_errs, _warns, INFO = vds.check(ROOT / "content/data_systems/registry.yaml", ROOT / "content/data_systems/patterns.yaml", ROOT / "content")


def as_user(user_id):
    app.dependency_overrides[optional_student] = lambda: user_id


def test_pace_counts_equal_the_validator(client):
    paces = {p["id"]: p for p in client.get("/api/data-systems/paces").json()}
    assert [p["id"] for p in client.get("/api/data-systems/paces").json()] == ["fast7", "core30", "deep"]
    for pid, n in INFO["counts"].items():
        assert paces[pid]["lesson_count"] == n
    assert paces["fast7"]["days"] == 7 and paces["core30"]["days"] == 30 and paces["deep"]["days"] is None


def test_available_count_is_the_live_part(client):
    paces = {p["id"]: p for p in client.get("/api/data-systems/paces").json()}
    assert paces["fast7"]["available_count"] >= 10  # the DBMS half of the 7-day plan exists today; backend pilots add more
    for pid in ("fast7", "deep"):  # available_count is exactly the number of live lessons in that pace
        lessons = client.get(f"/api/data-systems/paces/{pid}").json()["lessons"]
        assert paces[pid]["available_count"] == sum(1 for x in lessons if x["status"] == "live")
    assert paces["deep"]["available_count"] >= 37


def test_pace_detail_is_ordered_and_complete(client):
    body = client.get("/api/data-systems/paces/fast7").json()
    ids = [x["id"] for x in body["lessons"]]
    assert len(ids) == len(set(ids)) == 24
    days = [x["day"] for x in body["lessons"]]
    assert days == sorted(days)
    assert [d["day"] for d in body["schedule"]] == list(range(1, 8)) and not any(d["review"] for d in body["schedule"])
    assert sum(len(d["lessons"]) for d in body["schedule"]) == 24
    pos = {i: n for n, i in enumerate(ids)}
    for x in body["lessons"]:  # a prerequisite in the same pace never comes later
        for p in x["prerequisites"]:
            if p in pos:
                assert pos[p] <= pos[x["id"]]


def test_core30_has_review_days_without_lessons(client):
    body = client.get("/api/data-systems/paces/core30").json()
    review = [d for d in body["schedule"] if d["review"]]
    assert [d["day"] for d in review] == [12, 27, 28, 29, 30] and all(d["lessons"] == [] for d in review)
    assert sum(len(d["lessons"]) for d in body["schedule"]) == 47


def test_deep_is_in_pattern_order(client):
    body = client.get("/api/data-systems/paces/deep").json()
    order = [p["id"] for p in client.get("/api/data-systems/patterns").json()]
    idx = [order.index(x["pattern"]) for x in body["lessons"]]
    assert idx == sorted(idx) and len(body["lessons"]) == 90


def test_planned_rows_are_listed_but_not_openable(client):
    lessons = {x["id"]: x for x in client.get("/api/data-systems/paces/fast7").json()["lessons"]}
    planned_rows = [x for x in lessons.values() if x["status"] == "planned"]
    if planned_rows:  # shrinks to none once every backend lesson is live
        planned = planned_rows[0]
        assert planned["state"] == "planned" and planned["title_is_placeholder"]
    live = lessons["dbms-m5-btree"]
    assert not live["title_is_placeholder"] and live["state"] != "planned"


def test_unknown_pace_and_pattern_are_404(client):
    assert client.get("/api/data-systems/paces/nope").status_code == 404
    assert client.get("/api/data-systems/patterns/nope").status_code == 404


def test_patterns_list_and_detail(client):
    rows = client.get("/api/data-systems/patterns").json()
    assert [r["order"] for r in rows] == [1, 2, 3, 4, 5, 6]
    assert sum(r["lesson_count"] for r in rows) == 90
    assert {r["id"]: r["lesson_count"] for r in rows} == dict(INFO["by_pattern"])
    detail = client.get(f"/api/data-systems/patterns/{rows[1]['id']}").json()
    assert len(detail["lessons"]) == rows[1]["lesson_count"]
    ids = [x["id"] for x in detail["lessons"]]
    pos = {i: n for n, i in enumerate(ids)}
    for x in detail["lessons"]:
        for p in x["prerequisites"]:
            if p in pos:
                assert pos[p] < pos[x["id"]]


def test_chapter_map_shows_the_gap(client):
    rows = client.get("/api/data-systems/chapters").json()
    assert [r["chapter"] for r in rows] == list(range(1, 15))
    assert rows[7]["title"] == "Transactions" and rows[7]["lesson_count"] == INFO["chapters"][8]
    assert rows[13]["lesson_count"] == 0
    assert all(r["lesson_count"] == len(r["lessons"]) for r in rows)


def test_two_users_do_not_share_progress(client):
    alice, bob = str(uuid4()), str(uuid4())
    try:
        with SessionLocal() as s:
            s.add(LessonProgress(user_id=alice, lesson_id="dbms-m0-why-database", passed_checks=[0], mastered=True))
            s.add(LessonProgress(user_id=alice, lesson_id="dbms-m5-pages-heap", passed_checks=[0], mastered=False))
            s.commit()
        as_user(alice)
        a = {x["id"]: x for x in client.get("/api/data-systems/paces/deep").json()["lessons"]}
        assert a["dbms-m5-pages-heap"]["state"] == "started"
        as_user(bob)
        b = {x["id"]: x for x in client.get("/api/data-systems/paces/deep").json()["lessons"]}
        assert b["dbms-m5-pages-heap"]["state"] in ("available", "locked")
        assert client.get("/api/data-systems/paces").json()[2]["mastered_count"] == 0
    finally:
        app.dependency_overrides.pop(optional_student, None)
        with SessionLocal() as s:
            for u in (alice, bob):
                for lp in s.query(LessonProgress).filter_by(user_id=u):
                    s.delete(lp)
            s.commit()


def test_no_user_sees_nothing_mastered(client):
    as_user(None)
    try:
        body = client.get("/api/data-systems/paces/deep").json()
        assert body["mastered_count"] == 0 and all(x["state"] != "mastered" for x in body["lessons"])
    finally:
        app.dependency_overrides.pop(optional_student, None)


def test_pattern_mastery_levels():
    f = pattern_mastery
    assert f(started=0, mastered=0, core30_total=5, core30_mastered=0) == "none"
    assert f(started=2, mastered=0, core30_total=5, core30_mastered=0) == "started"
    assert f(started=2, mastered=1, core30_total=5, core30_mastered=1) == "practised"
    assert f(started=3, mastered=3, core30_total=5, core30_mastered=3, review_first_try=1) == "spotted"
    assert f(started=5, mastered=5, core30_total=5, core30_mastered=5, review_first_try=1) == "spotted"
    assert f(started=5, mastered=5, core30_total=5, core30_mastered=5, review_first_try=2) == "strong"
    assert f(started=5, mastered=5, core30_total=5, core30_mastered=4, review_first_try=2) == "spotted"


def test_humanise():
    assert humanise("backend-m8-idempotency-keys") == "Idempotency keys"
    assert humanise("dbms-m10-replication-lag-guarantees") == "Replication lag guarantees"
