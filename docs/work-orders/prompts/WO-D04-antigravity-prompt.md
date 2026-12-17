# Antigravity task: WO-D04: replica and durable_log fixtures

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt ([MASTER](./MASTER-antigravity-queue.md)) pick it. The order file is binding; if this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` for the *why* of this order (replication lag and read-your-writes, ch. 6; fencing, faults and durable execution, ch. 9). Context only: the order file stays binding. The book PDF (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, git-ignored) may be opened to verify a fact; never commit it or copy text from it.

You are the implementation worker for **WO-D04** in the ApexCaliber repo. You start with no memory. Claude reviews every commit. Do only this order. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod04 -b wo/d04-replica-durable main
cd /home/suhas/Desktop/DSA-wod04
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`, never edit `content/**` unless the order lists it.

## Read first
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`.
2. `WO-D04-replica-durable-log-fixtures.md` (whole), `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` § 7.2 drills 4, 11, 12 and § 8.
3. **Dependencies:** WO-B05 part A and WO-D03 must be merged into `main` (check `docs/work-orders/QUEUE.md`). If not, stop and say so.
4. The D03 files for style: `backend/app/runner/lab_sched.py`, `lab_mvcc.py` (standard library only, no `app.*` imports) and `lab_harness.py`.

## Do, in this order (one commit each; message `feat(...): <what>` then a blank line then `Work-Order: WO-D04`)
1. `lab_replica.py` + `test_lab_replica.py`: leader log, followers with applied position, `replicate(follower, n)`, read routing `{via, min_position}`, `stale` flag. Lag is in **log entries**, never time. Tests: stale read right after a write fixed by a position token; monotonic reads broken by random routing and fixed by sticky routing; consistent-prefix example. Also the failover function from spec item 2.
2. `lab_durable.py` + `test_lab_durable.py`: step history, `crash` after step k, `resume` replays recorded results without calling the activity, detector for `datetime`/`time`/`random` inside the workflow body and for a changed step order; activity stubs count their calls ("debited once").
3. Harness and schema glue: expose `replica` and `durable_log`; scenario step kinds `replicate`, `crash`, `resume`; `Lab.fixtures` literal gains both names.
4. Timing note: measure and put the numbers in your report (run, do not estimate; Claude records them in the order).

## Rules for this order
- Same self-contained rule as D03: standard library only, no `app.*` imports in the two new modules.
- No wall clock. Seeded RNG only as `random.Random(seed)` with the seed in the scenario.
- Teaching models, not real engines; say so in each module docstring. Do not name a real workflow engine's API in code or docs.
- **Bad:** lag in milliseconds. **Good:** "follower is 3 entries behind", assertable without time.

## Before you say done
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-D04 wo/d04-replica-durable --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Then set **only** the order's row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do **not** edit the order file itself, `HANDOFF.md` or `MASTER_PLAN.md`: Claude records the result and timing there after review (the order file is not in its own file table, so editing it fails gate G3).

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command in "Before you say done". 3. Anything not finished or any check that fails, named exactly. 4. Every choice the order did not decide, one line each. 5. Any number you quote must come from a command you ran (`python3 -I`); never estimate.
