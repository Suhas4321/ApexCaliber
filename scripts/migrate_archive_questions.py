#!/usr/bin/env python3
"""Dry-run the legacy backend question archival on a COPY of the database (WO-B05 § C2).

Refuses the real database path (backend/patternforge.db), validates every `archived.redirect_lesson`,
runs `sync_content` against the copy, and prints per-question archival status, per-user progress counts,
and world counts before/after.

Usage (from the project root):
  cp backend/patternforge.db /tmp/b05c-copy.db
  backend/.venv/bin/python scripts/migrate_archive_questions.py --db /tmp/b05c-copy.db
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import sqlite3
import sys
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
REAL_DB = (ROOT / "backend" / "patternforge.db").resolve()
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))

from validate_content import known_lesson_ids  # noqa: E402


def _table_exists(con: sqlite3.Connection, table: str) -> bool:
    row = con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()
    return row is not None


def _snapshot(db: Path) -> dict:
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        world_live: dict[int, int] = {}
        world_total: dict[int, int] = {}
        world_names: dict[int, str] = {}
        if _table_exists(con, "worlds") and _table_exists(con, "questions"):
            for wid, name in con.execute("SELECT id, name FROM worlds ORDER BY id"):
                world_names[wid] = name
                world_total[wid] = 0
                world_live[wid] = 0
            for wid, content_raw in con.execute("SELECT world_id, content FROM questions"):
                world_total[wid] = world_total.get(wid, 0) + 1
                is_arch = False
                if content_raw:
                    try:
                        parsed = json.loads(content_raw)
                        is_arch = isinstance(parsed, dict) and bool(parsed.get("archived"))
                    except json.JSONDecodeError:
                        is_arch = False
                if not is_arch:
                    world_live[wid] = world_live.get(wid, 0) + 1

        progress_by_slug: dict[str, dict[str, int]] = defaultdict(dict)
        total_progress_rows = 0
        if _table_exists(con, "student_progress"):
            for slug, uid, solved in con.execute(
                "SELECT question_slug, user_id, solved FROM student_progress ORDER BY question_slug, user_id"
            ):
                total_progress_rows += 1
                progress_by_slug[slug][uid] = int(bool(solved))
    finally:
        con.close()
    return {
        "world_names": world_names,
        "world_total": world_total,
        "world_live": world_live,
        "progress_by_slug": dict(progress_by_slug),
        "total_progress_rows": total_progress_rows,
    }


def _inspect_content_archives(content_dir: Path, root: Path) -> tuple[list[dict], list[str]]:
    """Return all archived question declarations across curriculum.json and YAMLs, plus any bad redirects."""
    from app.services.content_loader import content_path, load_curriculum, read_question_content

    valid_lessons = known_lesson_ids(root)
    curriculum = load_curriculum(content_dir)
    records: list[dict] = []
    errors: list[str] = []
    for w in curriculum.get("worlds", []):
        wid = w["id"]
        for q in w.get("questions", []):
            slug = q["slug"]
            path = content_path(content_dir, wid, w["slug"], slug)
            q_arch = q.get("archived")
            yaml_arch = None
            if path.exists():
                loaded = read_question_content(path, slug, q["lc"])
                if loaded.archived is not None:
                    yaml_arch = loaded.archived.model_dump()
            eff_arch = yaml_arch or q_arch
            if eff_arch is not None:
                redir = eff_arch.get("redirect_lesson")
                if not redir or redir not in valid_lessons:
                    errors.append(f"{slug}: unknown redirect_lesson {redir!r}")
                if q_arch != yaml_arch:
                    errors.append(f"{slug}: curriculum.json archived block differs from YAML")
            records.append(
                {
                    "slug": slug,
                    "world_id": wid,
                    "world_name": w["name"],
                    "archived": eff_arch is not None,
                    "redirect_lesson": eff_arch.get("redirect_lesson") if eff_arch else None,
                }
            )
    return records, errors


def run_dry_run(db_path: Path, *, content_dir: Path | None = None, root: Path = ROOT) -> int:
    resolved = db_path.resolve()
    if resolved == REAL_DB or (resolved.parent == REAL_DB.parent and resolved.name == REAL_DB.name):
        print(f"ERROR: refusing to operate on the real database path ({resolved}). Pass a copy via --db.", file=sys.stderr)
        return 2
    if not resolved.exists():
        print(f"ERROR: database copy not found: {resolved}", file=sys.stderr)
        return 2

    os.environ["DATABASE_URL"] = f"sqlite:///{resolved}"
    logging.basicConfig(level=logging.WARNING, format="  %(message)s")

    from sqlalchemy import create_engine  # noqa: E402
    from sqlalchemy.orm import Session  # noqa: E402
    from app.config import settings  # noqa: E402
    from app.db import Base  # noqa: E402
    from app.services.content_loader import sync_content  # noqa: E402

    cdir = (content_dir or settings.content_dir).resolve()
    records, redirect_errors = _inspect_content_archives(cdir, root)
    if redirect_errors:
        for err in redirect_errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    before = _snapshot(resolved)
    dry_engine = create_engine(f"sqlite:///{resolved}", connect_args={"check_same_thread": False})
    try:
        Base.metadata.create_all(dry_engine)
        with Session(dry_engine) as session:
            report = sync_content(session, cdir)
    finally:
        dry_engine.dispose()
    after = _snapshot(resolved)

    if report.errors:
        for err in report.errors:
            print(f"ERROR: sync error: {err}", file=sys.stderr)
        return 1

    archived_rows = [r for r in records if r["archived"]]
    touched_worlds = sorted({r["world_id"] for r in archived_rows})
    backend_rows = [r for r in records if r["world_id"] in touched_worlds or r["archived"]]

    print(f"DRY RUN on copy: {resolved}")
    print(f"Original DB untouched: {REAL_DB}\n")
    print("Per-question archival status (affected worlds):")
    for rec in backend_rows:
        slug = rec["slug"]
        before_prog = before["progress_by_slug"].get(slug, {})
        after_prog = after["progress_by_slug"].get(slug, {})
        user_detail = ", ".join(f"{uid}:solved={solved}" for uid, solved in sorted(after_prog.items())) or "none"
        status = "yes" if rec["archived"] else "no "
        redir = rec["redirect_lesson"] or "-"
        print(
            f"  W{rec['world_id']:02d} {slug:<38} archived={status}  "
            f"progress={len(before_prog)}->{len(after_prog)} ({user_detail})  redirect={redir}"
        )

    print("\nWorld visible question counts (before -> after):")
    for wid in sorted(set(before["world_live"]) | set(after["world_live"])):
        b_cnt = before["world_live"].get(wid, 0)
        a_cnt = after["world_live"].get(wid, 0)
        if b_cnt != a_cnt or wid in touched_worlds:
            wname = after["world_names"].get(wid) or before["world_names"].get(wid) or ""
            print(f"  W{wid:02d} ({wname}): {b_cnt} -> {a_cnt}")

    lost = max(0, before["total_progress_rows"] - after["total_progress_rows"])
    print(f"\nSummary: {len(archived_rows)} archived, {lost} progress rows lost")
    return 0 if lost == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--db", required=True, help="Path to a COPY of backend/patternforge.db (real DB path is refused)")
    args = parser.parse_args()
    return run_dry_run(Path(args.db))


if __name__ == "__main__":
    sys.exit(main())
