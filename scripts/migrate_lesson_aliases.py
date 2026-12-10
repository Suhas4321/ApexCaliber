#!/usr/bin/env python3
"""Dry run of the lesson-alias migration: runs the real startup sync on a COPY of the database.

Each v3 lesson lists the old lesson ids it replaces under `legacy_ids`. On every startup,
`sync_learning_paths` moves progress from those old lessons to their replacement and removes the
old rows (`retire_aliased_lessons`). This script shows what that will do to a database before the
app starts on it. The original file is never opened for writing.

Usage (from the project root):
  backend/.venv/bin/python scripts/migrate_lesson_aliases.py [--db backend/patternforge.db]
"""

import argparse
import logging
import os
import sqlite3
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def snapshot(db: Path) -> dict:
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    out = {
        "lessons": con.execute("select count(*) from lessons").fetchone()[0],
        "modules": con.execute("select count(*) from learning_modules").fetchone()[0],
        "progress": sorted(con.execute("select user_id, lesson_id, mastered from student_lesson_progress").fetchall()),
    }
    con.close()
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--db", default=str(ROOT / "backend" / "patternforge.db"))
    args = parser.parse_args()
    source = Path(args.db).resolve()

    work = Path(tempfile.mkdtemp(prefix="lesson-alias-dry-run-"))
    copy = work / source.name
    # SQLite's backup API, so writes still in the -wal file are included.
    with sqlite3.connect(f"file:{source}?mode=ro", uri=True) as src, sqlite3.connect(copy) as dst:
        src.backup(dst)
    before = snapshot(copy)

    os.environ["DATABASE_URL"] = f"sqlite:///{copy}"
    sys.path.insert(0, str(ROOT / "backend"))
    logging.basicConfig(level=logging.INFO, format="  %(message)s")
    for noisy in ("app.services.content_loader", "httpx"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    from app.config import settings  # noqa: E402  (after DATABASE_URL is set)
    from app.db import Base, SessionLocal, engine  # noqa: E402
    from app.services.content_loader import sync_content  # noqa: E402
    from app.services.learning_paths import sync_learning_paths  # noqa: E402

    print(f"DRY RUN: the real sync, on a copy of {source}\n")
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        sync_content(session, settings.content_dir)
        sync_learning_paths(session, settings.content_dir)
    engine.dispose()
    after = snapshot(copy)

    gone = sorted(set(before["progress"]) - set(after["progress"]))
    new = sorted(set(after["progress"]) - set(before["progress"]))
    print(f"\nlessons {before['lessons']} -> {after['lessons']}, modules {before['modules']} -> {after['modules']}")
    print(f"progress rows removed: {gone or 'none'}")
    print(f"progress rows added:   {new or 'none'}")
    print(f"\nThe original database was not touched. Copy left at {copy}")


if __name__ == "__main__":
    main()
