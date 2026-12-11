from datetime import datetime

from app.auth import LOCAL_USER_ID
from app.db import SessionLocal
from app.models import InterviewOutcome, PrepChoice, Progress
from app.services.backup_manager import export_user_data, import_user_data
from app.services.progress_service import get_or_create_progress


def _get_solved(slug: str) -> bool:
    with SessionLocal() as db:
        row = db.get(Progress, (LOCAL_USER_ID, slug))
        return bool(row and row.solved)


def _solve(slug: str, value: bool = True) -> None:
    with SessionLocal() as db:
        get_or_create_progress(db, slug, LOCAL_USER_ID).solved = value
        db.commit()


def test_shape_and_sizes(client):
    res = client.get("/api/prep-sets/dsa")
    assert res.status_code == 200
    data = res.json()

    sets = data["sets"]
    assert len(sets) == 6
    expected_sizes = [30, 50, 75, 100, 120, 40]
    assert [s["size"] for s in sets] == expected_sizes
    assert [len(s["items"]) for s in sets] == expected_sizes
    assert sets[0]["id"] == "top-30"
    assert sets[0]["counts"] == {"Easy": 13, "Medium": 17, "Hard": 0}


def test_nested(client):
    sets = client.get("/api/prep-sets/dsa").json()["sets"]
    by_id = {s["id"]: [it["slug"] for it in s["items"]] for s in sets}
    chain = ["top-30", "top-50", "top-75", "top-100", "top-120"]
    for smaller, larger in zip(chain, chain[1:]):
        assert by_id[larger][: len(by_id[smaller])] == by_id[smaller]


def test_existing_solve_counts_everywhere(client):
    was_solved = _get_solved("two-sum")
    _solve("two-sum", False)
    try:
        before = {s["id"]: s["solved"] for s in client.get("/api/prep-sets/dsa").json()["sets"]}
        _solve("two-sum", True)
        after = {s["id"]: s["solved"] for s in client.get("/api/prep-sets/dsa").json()["sets"]}
        for sid in ("top-30", "top-50", "top-75", "top-100", "top-120", "campus-40"):
            assert after[sid] == before[sid] + 1
    finally:
        _solve("two-sum", was_solved)


def test_pattern_hidden_until_solved(client):
    was_solved = _get_solved("two-sum")
    _solve("two-sum", False)
    with SessionLocal() as db:
        existing_choice = db.get(PrepChoice, (LOCAL_USER_ID, "dsa"))
        if existing_choice is not None:
            db.delete(existing_choice)
            db.commit()
    try:
        data = client.get("/api/prep-sets/dsa").json()
        assert data["choice"] is None
        top30 = data["sets"][0]["items"]
        two_sum = next(it for it in top30 if it["slug"] == "two-sum")
        assert two_sum["pattern"] is None
        assert two_sum["also_patterns"] is None

        _solve("two-sum", True)
        top30_after = client.get("/api/prep-sets/dsa").json()["sets"][0]["items"]
        two_sum_after = next(it for it in top30_after if it["slug"] == "two-sum")
        assert two_sum_after["pattern"] == "hash-map"

        _solve("two-sum", False)
        unhid = client.put(
            "/api/prep-sets/dsa/choice",
            json={"set_id": "top-30", "hide_hints": False},
        )
        assert unhid.status_code == 200
        top30_unhid = unhid.json()["sets"][0]["items"]
        unsolved = next(it for it in top30_unhid if it["slug"] == "two-sum")
        assert unsolved["pattern"] == "hash-map"
    finally:
        _solve("two-sum", was_solved)
        with SessionLocal() as db:
            row = db.get(PrepChoice, (LOCAL_USER_ID, "dsa"))
            if row is not None:
                db.delete(row)
                db.commit()


def test_switch_set_keeps_progress(client):
    was_solved = _get_solved("two-sum")
    _solve("two-sum", True)
    try:
        with SessionLocal() as db:
            before_updated = db.get(Progress, (LOCAL_USER_ID, "two-sum")).updated_at

        r1 = client.put("/api/prep-sets/dsa/choice", json={"set_id": "top-30", "interview_window": "1w"})
        assert r1.status_code == 200
        started_at = r1.json()["choice"]["started_at"]

        r2 = client.put("/api/prep-sets/dsa/choice", json={"set_id": "top-75", "interview_window": "2w"})
        assert r2.status_code == 200
        assert r2.json()["choice"]["set_id"] == "top-75"
        assert r2.json()["choice"]["started_at"] == started_at

        with SessionLocal() as db:
            after_updated = db.get(Progress, (LOCAL_USER_ID, "two-sum")).updated_at
        assert after_updated == before_updated
    finally:
        _solve("two-sum", was_solved)
        with SessionLocal() as db:
            row = db.get(PrepChoice, (LOCAL_USER_ID, "dsa"))
            if row is not None:
                db.delete(row)
                db.commit()


def test_unknown_set_422(client):
    res = client.put("/api/prep-sets/dsa/choice", json={"set_id": "no-such-set"})
    assert res.status_code == 422
    assert res.json() == {"detail": "Unknown set"}


def test_unknown_track_404(client):
    res = client.get("/api/prep-sets/os")
    assert res.status_code == 404
    assert res.json() == {"detail": "No interview sets for this track"}


def test_outcome_flow(client):
    top30_slugs = [it["slug"] for it in client.get("/api/prep-sets/dsa").json()["sets"][0]["items"]]
    prev = {slug: _get_solved(slug) for slug in top30_slugs}
    try:
        for slug in top30_slugs:
            _solve(slug, True)

        chosen = client.put("/api/prep-sets/dsa/choice", json={"set_id": "top-30"})
        assert chosen.status_code == 200
        assert client.get("/api/prep-sets/dsa").json()["outcome_prompt"] == "top-30"

        ans = client.post(
            "/api/prep-sets/dsa/outcome",
            json={"set_id": "top-30", "had_interview": "not_yet"},
        )
        assert ans.status_code == 204
        assert client.get("/api/prep-sets/dsa").json()["outcome_prompt"] is None
    finally:
        for slug, val in prev.items():
            _solve(slug, val)
        with SessionLocal() as db:
            for model, pk in (
                (PrepChoice, (LOCAL_USER_ID, "dsa")),
                (InterviewOutcome, (LOCAL_USER_ID, "dsa", "top-30")),
            ):
                row = db.get(model, pk)
                if row is not None:
                    db.delete(row)
            db.commit()


def test_outcome_rejects_bad_input(client):
    bad_result = client.post(
        "/api/prep-sets/dsa/outcome",
        json={"set_id": "top-30", "had_interview": "not_yet", "result": "offer"},
    )
    assert bad_result.status_code == 422

    was_solved = _get_solved("contains-duplicate")
    _solve("contains-duplicate", False)
    try:
        incomplete = client.post(
            "/api/prep-sets/dsa/outcome",
            json={"set_id": "top-30", "had_interview": "not_yet"},
        )
        assert incomplete.status_code == 409
        assert incomplete.json() == {"detail": "Set not complete"}
    finally:
        _solve("contains-duplicate", was_solved)


def test_refresher_link(client):
    top30 = client.get("/api/prep-sets/dsa").json()["sets"][0]["items"]
    cd = next(it for it in top30 if it["slug"] == "contains-duplicate")
    assert cd["refresher"] is not None
    # WO-14a retired dsa-hash-and-scale into its v3 replacement dsa-m3-hash-map-set.
    assert cd["refresher"]["id"] == "dsa-m3-hash-map-set"


def test_backup_keeps_choice_and_outcome(client):
    top30_slugs = [it["slug"] for it in client.get("/api/prep-sets/dsa").json()["sets"][0]["items"]]
    prev = {slug: _get_solved(slug) for slug in top30_slugs}
    try:
        for slug in top30_slugs:
            _solve(slug, True)

        assert client.put(
            "/api/prep-sets/dsa/choice",
            json={"set_id": "top-30", "interview_window": "2w", "hours_per_day": 3, "hide_hints": False},
        ).status_code == 200
        assert client.post(
            "/api/prep-sets/dsa/outcome",
            json={"set_id": "top-30", "had_interview": "yes", "result": "offer", "note": "warm-up helped"},
        ).status_code == 204

        with SessionLocal() as db:
            choice_before = db.get(PrepChoice, (LOCAL_USER_ID, "dsa"))
            outcome_before = db.get(InterviewOutcome, (LOCAL_USER_ID, "dsa", "top-30"))
            assert choice_before is not None and outcome_before is not None
            expected_choice = (
                choice_before.set_id,
                choice_before.interview_window,
                choice_before.hours_per_day,
                choice_before.hide_hints,
                choice_before.started_at,
            )
            expected_outcome = (
                outcome_before.had_interview,
                outcome_before.result,
                outcome_before.note,
                outcome_before.answered_at,
            )
            dump = export_user_data(db)

            # Wipe the local choice/outcome rows and restore from the dump.
            db.delete(choice_before)
            db.delete(outcome_before)
            db.commit()

            import_user_data(db, dump)
            choice_after = db.get(PrepChoice, (LOCAL_USER_ID, "dsa"))
            outcome_after = db.get(InterviewOutcome, (LOCAL_USER_ID, "dsa", "top-30"))
            assert choice_after is not None and outcome_after is not None
            assert (
                choice_after.set_id,
                choice_after.interview_window,
                choice_after.hours_per_day,
                choice_after.hide_hints,
                choice_after.started_at,
            ) == expected_choice
            assert (
                outcome_after.had_interview,
                outcome_after.result,
                outcome_after.note,
                outcome_after.answered_at,
            ) == expected_outcome
    finally:
        for slug, val in prev.items():
            _solve(slug, val)
        with SessionLocal() as db:
            for model, pk in (
                (PrepChoice, (LOCAL_USER_ID, "dsa")),
                (InterviewOutcome, (LOCAL_USER_ID, "dsa", "top-30")),
            ):
                row = db.get(model, pk)
                if row is not None:
                    db.delete(row)
            db.commit()


def test_set_problem_runs_without_its_lesson(client):
    """Owner decision 11 Dec 2026: lessons are offered, never required, for interview-set problems."""
    from sqlalchemy import delete
    from app.db import SessionLocal
    from app.models import LessonProgress

    with SessionLocal() as session:  # test database: start with the linked lessons not done
        session.execute(delete(LessonProgress))
        session.commit()
    detail = client.get("/api/questions/contains-duplicate").json()
    assert any(not lesson["mastered"] for lesson in detail["required_lessons"])  # the lesson is still listed
    res = client.post("/api/questions/contains-duplicate/run", json={"code": "def x(): pass", "target": "main"})
    assert res.status_code == 200, res.text
