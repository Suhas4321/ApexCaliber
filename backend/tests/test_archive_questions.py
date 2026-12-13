"""Tests for WO-B05 § C (archiving 6 legacy backend questions without deleting rows or progress)."""
from __future__ import annotations

import shutil
import sqlite3
import sys
from pathlib import Path

import pytest

from app.content_schema import ArchivedInfo, QuestionContent
from app.db import SessionLocal
from app.models import Progress, Question
from app.services.content_loader import load_curriculum, read_question_content, sync_content

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import migrate_archive_questions  # noqa: E402
import validate_content  # noqa: E402

ARCHIVED_TARGETS = {
    "http-status-code-diagnostics": "backend-m1-status-codes",
    "cors-preflight-evaluator": "backend-m1-cors-preflight",
    "hmac-signed-jwt-engine": "backend-m6-sessions-and-tokens",
    "dependency-injection-resolver": "backend-m3-depends-tree",
    "sync-vs-async-handler-throughput": "backend-m4-def-vs-async-def",
    "async-job-queue-polling": "backend-m9-background-tasks-202",
}

KEPT_BACKEND = {
    "idempotency-key-store",
    "jwt-auth-role-guard",
    "refresh-token-rotation-reuse",
    "pydantic-payload-validator",
    "http-202-polling-backoff",
    "redis-sliding-window-rate-limiter",
}


def test_archived_hidden_from_lists_and_counts(client):
    worlds = client.get("/api/worlds").json()
    listed_slugs = {q["slug"] for w in worlds for q in w["questions"]}
    for slug in ARCHIVED_TARGETS:
        assert slug not in listed_slugs
    for slug in KEPT_BACKEND:
        assert slug in listed_slugs

    by_id = {w["id"]: w for w in worlds}
    for wid, expected_total in ((20, 1), (31, 2), (32, 1), (33, 1), (34, 1)):
        assert by_id[wid]["status"] == "live"
        assert by_id[wid]["total"] == expected_total
        assert len(by_id[wid]["questions"]) == expected_total

    # Live neighbours in backend_apis must not link into archived questions.
    kept_detail = client.get("/api/questions/idempotency-key-store").json()
    assert kept_detail["world_total"] == 1
    assert kept_detail["prev_slug"] not in ARCHIVED_TARGETS
    assert kept_detail["next_slug"] not in ARCHIVED_TARGETS
    assert kept_detail["archived"] is None


def test_archived_detail_still_fetchable_banner_and_runnable(client):
    for slug, redirect_lesson in ARCHIVED_TARGETS.items():
        res = client.get(f"/api/questions/{slug}")
        assert res.status_code == 200
        data = res.json()
        assert data["archived"] is not None
        assert data["archived"]["redirect_lesson"] == redirect_lesson
        assert data["archived"]["reason"]
        assert data["archived"]["since"] == "2026-12-13"
        assert data["content"]["archived"] == data["archived"]
        assert data["prev_slug"] is None and data["next_slug"] is None

    # Archived != broken: reference solution still runs and passes (note http-status-code-diagnostics has legacy req backend-status).
    target_slug = "cors-preflight-evaluator"
    detail = client.get(f"/api/questions/{target_slug}").json()
    sol_code = detail["content"]["solution"]["code"]
    run_res = client.post(f"/api/questions/{target_slug}/run", json={"code": sol_code, "visualize": False})
    assert run_res.status_code == 200
    assert run_res.json()["passed"] is True


def test_archived_progress_is_preserved_across_sync_and_stats(client):
    slug = "cors-preflight-evaluator"
    # Solve the archived question with the logged-in test student, then run sync_content again.
    detail = client.get(f"/api/questions/{slug}").json()
    run_res = client.post(
        f"/api/questions/{slug}/run",
        json={"code": detail["content"]["solution"]["code"], "visualize": False},
    )
    assert run_res.status_code == 200 and run_res.json()["passed"] is True

    stats_before = client.get("/api/stats").json()
    with SessionLocal() as s:
        row = s.get(Progress, ("local", slug))
        assert row is not None and row.solved is True
        sync_content(s, ROOT / "content")
        row_after = s.get(Progress, ("local", slug))
        assert row_after is not None and row_after.solved is True

    # World list solved count ignores archived questions, while stats keeps learner credit.
    world20 = next(w for w in client.get("/api/worlds").json() if w["id"] == 20)
    assert world20["solved"] == 0
    stats_after = client.get("/api/stats").json()
    assert stats_after["total_solved"] == stats_before["total_solved"]
    assert client.get(f"/api/questions/{slug}").json()["progress"]["solved"] is True


def test_stats_totals_skip_archived_but_preserve_solved(client):
    worlds = [w for w in client.get("/api/worlds").json() if w["status"] != "archived"]
    expected_public_total = sum(w["total"] for w in worlds)
    expected_backend_total = sum(w["total"] for w in worlds if w["citadel_id"] == "backend_apis")

    stats_before = client.get("/api/stats").json()
    peak_before = next(p for p in stats_before["peaks"] if p["id"] == "backend_apis")
    seal_before = next(s for s in stats_before["seals"] if s["citadel_id"] == "backend_apis")
    assert stats_before["total_questions"] == expected_public_total
    assert peak_before["total"] == expected_backend_total
    assert seal_before["total"] == expected_backend_total

    # Solve a previously unsolved archived backend puzzle; solved must count while totals stay unchanged.
    slug = "dependency-injection-resolver"
    detail = client.get(f"/api/questions/{slug}").json()
    assert detail["progress"]["solved"] is False
    run_res = client.post(
        f"/api/questions/{slug}/run",
        json={"code": detail["content"]["solution"]["code"], "visualize": False},
    )
    assert run_res.status_code == 200 and run_res.json()["passed"] is True

    stats_after = client.get("/api/stats").json()
    peak_after = next(p for p in stats_after["peaks"] if p["id"] == "backend_apis")
    seal_after = next(s for s in stats_after["seals"] if s["citadel_id"] == "backend_apis")
    assert stats_after["total_questions"] == expected_public_total
    assert peak_after["total"] == expected_backend_total
    assert seal_after["total"] == expected_backend_total
    assert stats_after["total_solved"] == stats_before["total_solved"] + 1
    assert peak_after["solved"] == peak_before["solved"] + 1
    assert seal_after["solved"] == seal_before["solved"] + 1


def test_archived_schema_and_redirect_validation(tmp_path):
    valid_ids = validate_content.known_lesson_ids(ROOT)
    for target_lesson in ARCHIVED_TARGETS.values():
        assert target_lesson in valid_ids

    curriculum = load_curriculum(ROOT / "content")
    q_entry = next(
        q
        for w in curriculum["worlds"]
        for q in w["questions"]
        if q["slug"] == "http-status-code-diagnostics"
    )
    assert q_entry["archived"]["redirect_lesson"] == "backend-m1-status-codes"

    # Bad date rejected by schema.
    with pytest.raises(ValueError, match="YYYY-MM-DD"):
        ArchivedInfo(reason="Old", redirect_lesson="backend-m1-status-codes", since="13-12-2026")

    # Unknown redirect_lesson caught by validate_content.
    yaml_path = ROOT / "content/questions/20-backend-fastapi/http-status-code-diagnostics.yaml"
    content: QuestionContent = read_question_content(yaml_path, "http-status-code-diagnostics", 9501)
    bad_content = content.model_copy(
        update={
            "archived": ArchivedInfo(
                reason="Bad redirect",
                redirect_lesson="backend-m99-does-not-exist",
                since="2026-12-13",
            )
        }
    )
    errors, _warnings = validate_content.validate(bad_content)
    assert any("redirect_lesson" in e for e in errors)


def test_migrate_archive_script_refuses_real_db_and_validates_copy(tmp_path, capsys):
    real_db = ROOT / "backend" / "patternforge.db"
    assert migrate_archive_questions.run_dry_run(real_db) == 2

    # Create a tiny copy database with a solved Progress row on an archived slug.
    copy_db = tmp_path / "copy.db"
    copy_db.write_bytes(b"")
    con = sqlite3.connect(copy_db)
    con.execute(
        "CREATE TABLE student_progress (user_id TEXT, question_slug TEXT, solved INTEGER)"
    )
    # Minimal schema: let sync_content create missing tables via Base.metadata.create_all;
    # drop placeholder so SQLAlchemy creates the full table first, then seed progress row via second pass.
    con.execute("DROP TABLE student_progress")
    con.commit()
    con.close()

    assert migrate_archive_questions.run_dry_run(copy_db) == 0
    con = sqlite3.connect(copy_db)
    con.execute(
        "INSERT INTO student_progress (user_id, question_slug, solved, concept_done, quiz_passed, drills_passed, studied_solution, attempts, hints_used, review_count, updated_at) "
        "VALUES ('local', 'http-status-code-diagnostics', 1, 1, 1, '[]', 0, 1, 0, 0, '2026-12-13T00:00:00')"
    )
    con.commit()
    con.close()

    rc = migrate_archive_questions.run_dry_run(copy_db)
    assert rc == 0
    out = capsys.readouterr().out
    assert "6 archived, 0 progress rows lost" in out

    # Bad redirect inside a temporary content dir exits non-zero.
    bad_content = tmp_path / "content"
    shutil.copytree(ROOT / "content", bad_content)
    bad_yaml = bad_content / "questions/20-backend-fastapi/http-status-code-diagnostics.yaml"
    bad_yaml.write_text(bad_yaml.read_text().replace("backend-m1-status-codes", "backend-m99-bad-id"))
    assert migrate_archive_questions.run_dry_run(copy_db, content_dir=bad_content, root=ROOT) == 1
