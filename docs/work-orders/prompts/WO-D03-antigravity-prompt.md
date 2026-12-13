# Antigravity prompt for WO-D03 (paste everything below the line)

> Written 13 Dec 2026 by Claude. Owner pastes it into Google Antigravity. Claude reviews the result with `scripts/review_gate.py`. The order itself is [WO-D03](../WO-D03-scheduler-and-mvcc-fixture.md); if this prompt and the order disagree, the order wins: stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` for the *why* of this order (transactions and isolation, ch. 8; the lost-update and write-skew drills). Context only: the order file stays binding. The book PDF (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, git-ignored) may be opened to verify a fact; never commit it or copy text from it.

---

You are the implementation worker for **WO-D03** in the ApexCaliber repo. You start with no memory of earlier work. Claude designed this order and will review every commit. Do **one thing at a time** and do not touch anything outside the file list.

## 1. What you are building (plain words)

A teaching lab must show a **race condition the same way every time**. Real threads and real clocks are random, so we build a tiny fake world instead:

- a **scheduler**: each user request is a "session"; every database call is a stop sign; the scheduler decides who moves next, so a race becomes a fixed order (`A B A B A B`) or **all** orders (`explore`);
- an **MVCC mini database** in pure Python with three isolation modes: `read_committed`, `snapshot`, `serializable`, plus `FOR UPDATE` locks and deadlock detection;
- a **truth test**: the Python database must give the same outcome as the TypeScript model that already passed review, in all 20 cells (5 scenarios x 4 levels).

Learners never see this code. They write FastAPI handlers that call `from mvcc import db`, and the lab checks them across schedules.

## 2. Read first, in this order (do not skip)

1. `docs/work-orders/README.md` (rules for every worker) and `docs/work-orders/REVIEW_PROTOCOL.md`.
2. `docs/work-orders/WO-D03-scheduler-and-mvcc-fixture.md`: the whole file. **The "Design decisions" section D3-1 to D3-7 is binding.** It already answers: what a step is, the `mvcc` API, the new scenario fields, how `explore` works, the invariant language, the oracle test shape, why the new files must be standard-library only.
3. `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` § 8 (fixture plan).
4. The reference model to port: `frontend/src/components/curriculum/isolation.ts` (370 lines; read all of it) and its test `frontend/tests/isolation.test.mjs`.
5. The runner you extend: `backend/app/runner/lab_harness.py`, `backend/app/runner/fastapi_runner.py`, `backend/app/content_schema.py` (classes `LabStep`, `LabScenario`, `Lab`), and `backend/tests/test_fastapi_lab.py` (how tests call the runner).

## 3. Where you work

```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod03 -b wo/d03-scheduler-mvcc main
cd /home/suhas/Desktop/DSA-wod03
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```

Use `backend/.venv/bin/python` for everything. Never push. Never touch `backend/patternforge.db`. Never merge. Stay on `wo/d03-scheduler-mvcc`.

## 4. Work in this order (one commit per numbered step, then stop and report at the end)

Commit message format, exactly:

```
feat(lab): <short what>

Work-Order: WO-D03
```

1. **Scheduler** `backend/app/runner/lab_sched.py` + `backend/tests/test_lab_sched.py`. Standard library only. Tests (plain coroutine sessions, no HTTP): `explore` counts for two sessions of 2, 3, 4, 5 steps are exactly **6, 20, 70, 252**; order is lexicographic and identical on a second run; a session waiting on a lock is skipped and resumes after release; all-blocked aborts the youngest with `DeadlockDetected`; more than 252 schedules fails with the exact message in D3-4; `fixed` with a bad `order` (wrong counts) gives a named error. Also here: the invariant evaluator from D3-5 and its tests (allowed expression passes; `__import__`, attribute access, `_x`, unknown function names are all rejected at validation time).
2. **MVCC** `backend/app/runner/lab_mvcc.py` + `backend/tests/test_lab_mvcc.py`. Port the semantics of `isolation.ts` faithfully (row versions with xmin/xmax, snapshot taken lazily at first statement, first-updater-wins serialization failure under `snapshot`, the simplified serializable commit check). Add what the TS model leaves out: real lock waits through the scheduler, `for_update`, deadlock. Tests: the rules in section 6 below.
3. **Oracle** `scripts/_isolation_export.mjs`, `scripts/export_isolation_matrix.py` (with `--check`), `backend/tests/fixtures/isolation_matrix.json` (committed), and the oracle test in `test_lab_mvcc.py` (20 cells, per D3-6). If a cell cannot be reproduced cheaply, **stop and report that cell**; do not edit the expected value and do not change the TypeScript file.
4. **Harness + schema + runner glue**: `lab_harness.py` (stub module `mvcc`, scheduler wiring, per-schedule fresh state, invariant check after each schedule), `content_schema.py` (fields from D3-3, validators, `fixtures` literal), `fastapi_runner.py` (allow-list gets `mvcc`, new fields pass through). Keep every existing test green.
5. **Content validator + end-to-end tests**: `scripts/validate_content.py` (a lab with `explore` scenarios: the failing starter must violate the invariant in at least one schedule, the solution must hold in all; print the schedule count; fail when the cap is hit) and `backend/tests/test_lab_scenarios_e2e.py` with three inline apps: (a) read-modify-write credit-limit handler: **fails** in at least 1 of 20 schedules; (b) the same handler with `for_update=True`: **passes** all 20; (c) a check-then-act handler (reads the limit in one transaction, writes in another): **fails** with the invariant message naming the schedule.
6. **Timing note.** Measure with `python3 -I` and write the numbers into the order's "Result" note (add a `## Result` section at the end of the WO file): milliseconds per schedule and for a whole `explore` run, for sessions of 3 steps (20 schedules) and 5 steps (252 schedules). Report what you measured, not what you expect. If the 5-step run does not finish within the 3 second alarm, say so plainly; do not change the cap yourself.
7. **Status lines.** In the WO header and its row in `docs/work-orders/QUEUE.md` write `implemented 13 Dec, awaiting Claude review` (use today's date). Do not edit `HANDOFF.md` or `MASTER_PLAN.md`; Claude does that at review.

## 5. Files you may change

Exactly the table in the order. Anything else: stop and ask. Do not edit `isolation.ts`, `lab_harness.py` behaviour that existing tests cover, the real DB, or any `content/**` file.

## 6. Behaviour rules for the MVCC model (test every line)

- `read_committed`: each statement sees everything committed so far. A `put` on a row another **active** transaction has written (or `for_update`-locked) **waits**; after the lock is granted it works on the latest committed version.
- `snapshot`: reads use the snapshot from the first statement. A `put` on a row whose latest committed version is newer than the snapshot raises `SerializationFailure("could not serialize access due to concurrent update")`. If the other writer **rolled back**, the `put` proceeds.
- `serializable`: snapshot rules plus the commit-time check ported from `edgesCommitCheck`; failure raises `SerializationFailure("could not serialize access due to read/write dependencies among transactions")`.
- `for_update=True` on `get`/`select`: takes row locks held until commit or rollback. Waiter under `read_committed` **re-reads** the row after the lock is granted and sees the committed value. Waiter under `snapshot` gets the concurrent-update failure if the row changed after its snapshot.
- Rollback and failed commit release every lock and mark the transaction aborted; its row versions become invisible.
- Documented simplifications (write them in the module docstring, they are shown to learners later): no gap or predicate locks, no lock timeouts, `serializable` is the simplified check from the TS model, not full SSI.

## 7. Few-shot: bad versus good (this is what the reviewer checks)

**Determinism**

- Bad: `await asyncio.sleep(0.01)` "to let the other request win"; `time.time()`, `random`, `threading`, sorting a `set` and using its order.
- Good: the next session is chosen by the scheduler from the sessions that are runnable, in declaration order. Same input, same output, byte for byte, twice in a row (write a test that runs a scenario twice and compares the full result dicts).

**Honest failure messages**

- Bad: `"invariant failed"`.
- Good: `"violated in schedule A B A B A B: sum(...) <= limit is False (sum = 60000, limit = 50000); A: 200, B: 200"`.

**Tests that prove something**

- Bad: asserting only that `explore` "returns a list".
- Good: assert the exact schedule count (20), the exact first violating schedule string, and that the `FOR UPDATE` version has **zero** violating schedules.

**Scope**

- Bad: adding gap locks, a timeout option, a `replica` helper, a UI, or a lesson YAML because "it is nearby". Those belong to WO-D04, WO-D06, WO-D08.
- Good: only the seven steps above.

## 8. Before you say "done"

Run these from the worktree root and paste the full output of each in your report:

```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/export_isolation_matrix.py --check
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py && backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-D03 wo/d03-scheduler-mvcc --base main
```
```bash
git diff --name-only main...HEAD
```

The last list must contain only files from the order's table.

## 9. How to write your report (this is "how to explain" for code)

Short, plain, in this order: (1) one line per commit with its hash; (2) the pasted outputs above; (3) **the timing numbers from step 6 with the exact command that produced them**; (4) anything you did not finish or any cell of the matrix that does not match, named exactly; (5) every place where you made a choice the order did not decide, one line each. Do not claim a number you did not run. If a check fails and you cannot fix it inside the rules, stop and paste the exact failing output.
