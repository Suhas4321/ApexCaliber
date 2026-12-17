# Antigravity task: WO-B05 part C: archive 6 legacy backend questions (code + dry run, then STOP)

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt ([MASTER](./MASTER-antigravity-queue.md)) pick it. The order file is binding; if this prompt and the order disagree, stop and report.

You are the implementation worker for **WO-B05** in the ApexCaliber repo. You start with no memory. Claude reviews every commit. Do only this order. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob05c -b wo/b05c-archive-legacy main
cd /home/suhas/Desktop/DSA-wob05c
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`, never edit `content/**` unless the order lists it.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`.
2. `WO-B05-sqlite-fixture-and-legacy-migration.md`: **§ C only** (C1 to C3). The six archive targets are in the table; the three "keep" rows are not touched.
3. `backend/app/routers/questions.py`, `routers/worlds.py`, `services/content_loader.py`, `content_schema.py`, `scripts/validate_content.py`, `backend/tests/test_api.py`, `test_learning_paths.py`, `test_dsa_switch.py`, `scripts/migrate_lesson_aliases.py` (the dry-run pattern to copy).

## Do, in this order (one commit each; message `feat(...): <what>` then a blank line then `Work-Order: WO-B05`)
1. `archived` block in `QuestionContent`, validator (`redirect_lesson` exists or is in the plan registry), the six question YAMLs and `curriculum.json` entries get the block.
2. Lists exclude archived questions; `GET /api/questions/{slug}` still works and returns `archived`; world counters ignore archived; progress rows untouched.
3. Update exactly the test lines that assert old ids and counts, **in the same commit**, and list them in the report.
4. `scripts/migrate_archive_questions.py --db <copy>`: refuses the real DB path, prints per question archived, progress rows by user, world counts before and after; non-zero exit on a bad redirect.
5. `backend/tests/test_archive_questions.py` (hidden from lists, still fetchable, progress kept, banner data, counts, redirect valid).
6. **STOP.** Do the dry run on a **copy** you make yourself (`cp backend/patternforge.db /tmp/b05c-copy.db`; compare the md5 of the real DB before and after: it must be identical) and paste the output. Do **not** restart the backend, do not run anything against the real DB. Wait for Claude and the owner.

## Rules for this order
- Frontend banner work (`QuestionPage.tsx`, `PracticePage.tsx`) is listed in the order but needs a mockup note first: **skip it**, only provide the data (`archived` in the API); say so in the report.
- **Bad:** deleting rows or adding a DB column. **Good:** the flag lives in the question's `content` JSON, nothing else changes.

## Before you say done
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
md5sum backend/patternforge.db   # run before and after; paste both, they must match
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B05 wo/b05c-archive-legacy --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Then set **only** the order's row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do **not** edit the order file itself, `HANDOFF.md` or `MASTER_PLAN.md`: Claude records the result and timing there after review (the order file is not in its own file table, so editing it fails gate G3).

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command in "Before you say done". 3. Anything not finished or any check that fails, named exactly. 4. Every choice the order did not decide, one line each. 5. Any number you quote must come from a command you ran (`python3 -I`); never estimate.
