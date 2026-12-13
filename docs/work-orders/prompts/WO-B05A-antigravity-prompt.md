# Antigravity task: WO-B05 part A: harness completeness (FakeRedis flags, faults, labclock, new expectations)

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt ([MASTER](./MASTER-antigravity-queue.md)) pick it. The order file is binding; if this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` for the *why* of this order (partial failure, retries and lost acknowledgements, ch. 9). Context only: the order file stays binding. The book PDF (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, git-ignored) may be opened to verify a fact; never commit it or copy text from it.

You are the implementation worker for **WO-B05** in the ApexCaliber repo. You start with no memory. Claude reviews every commit. Do only this order. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob05a -b wo/b05a-harness main
cd /home/suhas/Desktop/DSA-wob05a
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`, never edit `content/**` unless the order lists it.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`.
2. `docs/work-orders/WO-B05-sqlite-fixture-and-legacy-migration.md`: **§ A only** (A1 to A5). Ignore § B and § C.
3. `backend/app/runner/lab_harness.py` (FakeRedis, `run_steps`), `fastapi_runner.py`, `content_schema.py` (`LabExpect`, `LabScenario`), `backend/tests/test_fastapi_lab.py`.

## Do, in this order (one commit each; message `feat(...): <what>` then a blank line then `Work-Order: WO-B05`)
1. FakeRedis (A1): `expire` flags `nx/xx/gt/lt` (at most one, else `ValueError`), `set(get=, keepttl=)`, `getdel`, a `redis.exceptions` stub with `RedisError/ConnectionError/TimeoutError/ResponseError`. Tests first.
2. Faults (A2): scenario field `faults` with modes `drop` and `fail_after`, `nth`, `times`; pipelines apply or skip as a whole. Tests.
3. `labclock` stub module (A3) sharing the FakeRedis virtual clock; add to the import allow-list.
4. Expectations (A4): `status_in` (exclusive with `status`), `headers_match` (regex, `re.fullmatch`, length 120, compiled by the validator).
5. Extend tests (A5) with every case the order lists.

## Rules for this order
- Everything is deterministic: no wall clock, no `random`, no threads.
- Keep every existing test green; do not change existing FakeRedis behaviour.
- **Bad:** a fault that depends on call timing. **Good:** a fault chosen by the n-th call of a named command, so the same scenario fails the same way every run.
- Do not start § B or § C. If `lab_harness.py` needs a bigger redesign, stop and report.

## Before you say done
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B05 wo/b05a-harness --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Then set **only** the order's row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do **not** edit the order file itself, `HANDOFF.md` or `MASTER_PLAN.md`: Claude records the result and timing there after review (the order file is not in its own file table, so editing it fails gate G3).

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command in "Before you say done". 3. Anything not finished or any check that fails, named exactly. 4. Every choice the order did not decide, one line each. 5. Any number you quote must come from a command you ran (`python3 -I`); never estimate.
