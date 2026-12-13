# Antigravity task: WO-B03 part a: lab API additions and the mastery gate (backend only)

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt ([MASTER](./MASTER-antigravity-queue.md)) pick it. The order file is binding; if this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` for the *why* of this order (why mastery needs a built lab: DDIA drills are learned by doing). Context only: the order file stays binding. The book PDF (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, git-ignored) may be opened to verify a fact; never commit it or copy text from it.

You are the implementation worker for **WO-B03** in the ApexCaliber repo. You start with no memory. Claude reviews every commit. Do only this order. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob03a -b wo/b03a-lab-api-and-gate main
cd /home/suhas/Desktop/DSA-wob03a
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`, never edit `content/**` unless the order lists it.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`.
2. `WO-B03-lab-ux-and-mastery-gate.md`: **§ 1 (API additions), § 7 (mastery gate), § 8 step 1 only**. Do **not** build anything from § 2 to § 6: that is the UI and needs approved mockups.
3. `backend/app/routers/questions.py`, `routers/learning.py`, `services/progress_service.py`, `services/curriculum.py`, `schemas.py`, `curriculum_schema.py`, `content_schema.py`, `runner/lab_harness.py`, `runner/fastapi_runner.py`; tests `test_student_isolation`-style files.

## Do, in this order (one commit each; message `feat(...): <what>` then a blank line then `Work-Order: WO-B03`)
1. Structured `problems[]` and `heartbeat` in the harness and runner results; `http[]` gains `step` and `ms`; `LabExpect.status_in` if part A is not merged yet (otherwise skip).
2. Schema: `LabScenario.hidden` (at most half hidden, at least one visible), `review: {base_code}` with its validator, `lifecycle_note`, the typed-recall `Check` shape and its grading, the `Practice.asked == [transfer, review]` rule for lab lessons.
3. `GET /api/questions/{slug}`: `lab_view` (hidden scenarios send only name and `hidden: true`; `bugs` only after solved) and `lab_context`.
4. Mastery gate: `progress_service` functions, `lab_index`, `check_lesson` returns `lab_pending` and `checks_done`, `questions.py` calls `refresh_lab_mastery` and returns `unlocked_lessons`, `lesson_detail` adds `labs` and `mastery`. Grandfather existing mastered rows; hosted mode gate is open.
5. `backend/tests/test_lab_mastery.py` with every case listed in § 7.

## Rules for this order
- Never un-master anyone. Never touch the real DB: tests use the throwaway-user pattern from `backend/tests/test_data_systems_progress_sync.py` (rows deleted in `finally`).
- **Bad:** sending hidden scenario steps or `bugs` to the client early. **Good:** the response omits them and a test asserts the keys are absent.
- Answer the order's § 10 questions with its stated defaults; do not ask.
- No frontend files.

## Before you say done
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B03 wo/b03a-lab-api-and-gate --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Then set **only** the order's row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do **not** edit the order file itself, `HANDOFF.md` or `MASTER_PLAN.md`: Claude records the result and timing there after review (the order file is not in its own file table, so editing it fails gate G3).

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command in "Before you say done". 3. Anything not finished or any check that fails, named exactly. 4. Every choice the order did not decide, one line each. 5. Any number you quote must come from a command you ran (`python3 -I`); never estimate.
