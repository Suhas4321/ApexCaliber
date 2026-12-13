# Antigravity task: WO-B05 part B: LabDB (SQLite fixtures)

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt ([MASTER](./MASTER-antigravity-queue.md)) pick it. The order file is binding; if this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` for the *why* of this order (the lost-update lab and why SQLite cannot show write skew, ch. 8). Context only: the order file stays binding. The book PDF (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, git-ignored) may be opened to verify a fact; never commit it or copy text from it.

You are the implementation worker for **WO-B05** in the ApexCaliber repo. You start with no memory. Claude reviews every commit. Do only this order. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob05b -b wo/b05b-labdb main
cd /home/suhas/Desktop/DSA-wob05b
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`, never edit `content/**` unless the order lists it.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`.
2. `WO-B05-sqlite-fixture-and-legacy-migration.md`: **§ B only** (B1 to B7). Part A must already be merged into `main`; if it is not, stop and say so.
3. `lab_harness.py`, `fastapi_runner.py`, `content_schema.py`, `scripts/validate_content.py`, `backend/tests/test_fastapi_lab.py`.

## Do, in this order (one commit each; message `feat(...): <what>` then a blank line then `Work-Order: WO-B05`)
1. Stub module `labdb`: `engine` / `SessionLocal` (sync SQLAlchemy, in-memory, fresh per scenario, schema and seed applied) and `labdb.tx` (async read-committed facade, table-level lock for `for_update`, `labdb.stats`). Tests: isolation per scenario, N+1 counted, tx facade behaviours of B6.
2. Schema (B3): `Lab.schema_sql/seed_sql`, `fixtures` gains `sqlite`, scenario fields `db_expect`, `max_queries`, `query_plan`; validators as in the table.
3. Runner (B4): allow-list adds `sqlalchemy`, `labdb`, `labclock`; **deny** `sqlite3`, `aiosqlite`, `os`; `create_engine` / `sqlite3.connect` is a `SecurityError`; statement guard rejects `ATTACH`, `PRAGMA`, `load_extension`.
4. `validate_content.py` (B5) and `backend/tests/test_lab_labdb.py` (B6): the lost-update lab reproduces with read-modify-write (limit 50,000, two 30,000 requests: both approved) and is fixed by atomic UPDATE, optimistic version and `for_update`.

## Rules for this order
- SQLite cannot show snapshot isolation, write skew or `FOR UPDATE`; the module docstring says so. Do **not** fake them here (that is WO-D03).
- **Bad:** letting learner code open any file database. **Good:** the only database is `labdb.engine`, rejected otherwise with a named `SecurityError`.
- Numbers in tests (query counts, plan text) come from running the code, not from guessing.

## Before you say done
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B05 wo/b05b-labdb --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Then set **only** the order's row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do **not** edit the order file itself, `HANDOFF.md` or `MASTER_PLAN.md`: Claude records the result and timing there after review (the order file is not in its own file table, so editing it fails gate G3).

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command in "Before you say done". 3. Anything not finished or any check that fails, named exactly. 4. Every choice the order did not decide, one line each. 5. Any number you quote must come from a command you ran (`python3 -I`); never estimate.
