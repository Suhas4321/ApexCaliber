# WO-D03: Deterministic scheduler and MVCC fixture (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; design section added 13 Dec; worker prompt ready ([prompt](./prompts/WO-D03-antigravity-prompt.md)); **built by Antigravity 13 Dec, reviewed by Claude, merged to `main` 13 Dec (`04afd8d`, local only, not pushed)**.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 8. Implements the "WO-B06 preview" appendix of [WO-B05](./WO-B05-sqlite-fixture-and-legacy-migration.md). Depends on WO-B02 merged (done). WO-B05 § B (`labdb`) is **not** needed: the `mvcc` model is pure Python and has its own `db` stub.
> **Who:** Antigravity implements, Claude reviews (owner rule, 13 Dec). **Branch:** `wo/d03-scheduler-mvcc`, cut from `main`.
> **Never touch** `backend/patternforge.db`.

## Goal

Make concurrency labs **deterministic and honest**: sessions are coroutines, every fixture call is a yield point, a scheduler picks the order, and a small MVCC model supports read committed, snapshot and serializable with `FOR UPDATE`. Unlocks drills 1 and 2 (credit-limit race, group-limit write skew).

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/lab_sched.py` | new: `Scheduler` (fixed and `explore`), lock table, deadlock abort, no timers |
| `backend/app/runner/lab_mvcc.py` | new: row versions, snapshots, `read_committed` / `snapshot` / `serializable`, `for_update`, serialization failure |
| `backend/app/runner/fastapi_runner.py` | allow-list gains `mvcc`; passes the new scenario fields through |
| `scripts/_isolation_export.mjs` | new: tiny Node helper that imports the TS model and prints the matrix JSON (Node 22 runs `.ts` directly) |
| `backend/tests/test_lab_scenarios_e2e.py` | new: credit-limit baseline / `FOR UPDATE` fix / check-then-act PR through `dispatch_run` |
| `backend/tests/test_fastapi_lab.py` | extend only if an existing test needs the new schema fields |
| `backend/app/runner/lab_harness.py` | expose `mvcc` and `scheduler` to scenarios; scenario kinds `schedule: fixed|explore` |
| `backend/app/content_schema.py` | `LabScenario.schedule`, `LabScenario.sessions`, `Lab.fixtures` literal gains `mvcc`, `scheduler` |
| `backend/tests/fixtures/isolation_matrix.json` | new: the 5 scenarios x 4 levels outcome matrix exported from the TypeScript model |
| `scripts/export_isolation_matrix.py` | new: runs the TS model (`frontend/src/components/curriculum/isolation.ts`) and writes the JSON; `--check` fails if the file is stale |
| `backend/tests/test_lab_sched.py` | new |
| `backend/tests/test_lab_mvcc.py` | new (includes the oracle test) |
| `scripts/validate_content.py` | concurrency checks: baseline fails in ≥ 1 schedule, solution holds in all |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Design decisions (fixed by Claude 13 Dec, so the worker does not invent them)

**D3-1 What a "session" and a "step" are.** A session is one HTTP request sent to the learner's app, run as its own asyncio task. A **step** is one fixture call (`tx.get`, `tx.select`, `tx.put`, leaving the `async with db.begin()` block = commit, and every FakeRedis command when a scheduler is active). The session is *parked before* the call is applied; the scheduler decides who goes next. Code before a session's first step, and after its last step, runs without interruption. `db.begin()` itself is **not** a step (so a read-modify-write handler has 3 steps: get, put, commit; two such sessions give C(6,3) = **20** schedules).

**D3-2 Learner-facing API** (a stub module `mvcc`, installed by the harness like the `redis` stub; add `mvcc` to `ALLOWED_IMPORTS`):

```python
from mvcc import db, SerializationFailure, DeadlockDetected

async with db.begin("read_committed") as tx:      # or "snapshot" or "serializable"
    row = await tx.get("accounts", "x", for_update=False)    # dict copy, or None
    rows = await tx.select("doctors", lambda r: r["on_call"])  # list of dict copies
    await tx.put("accounts", "x", {"balance": 120})           # merge columns into the row, or insert it
# normal exit = COMMIT (a step; may raise SerializationFailure). An exception inside = ROLLBACK, then re-raised.
```

`db` is a proxy to the current scenario's database (fresh for every schedule). Isolation names map to the TypeScript levels: read uncommitted and read committed → `read_committed`; repeatable read → `snapshot`; serializable → `serializable`. The model takes its snapshot lazily at the first statement, exactly like `isolation.ts`.

**D3-3 Scenario fields** (new, all optional; a scenario has either `steps` (today's shape) or `sessions`):

| Field | Meaning |
| :--- | :--- |
| `seed` | `{table: {key: {column: value}}}` loaded into `mvcc` before every schedule |
| `sessions` | list of `{id, request, allowed_status?}`; `id` is `A`, `B`, ... (declaration order = priority order); `request` is a `LabRequest` |
| `schedule` | `fixed` or `explore` |
| `order` | for `fixed`: the session ids, one per step, e.g. `[A, B, A, B, A, B]` (must use every step of every session exactly once, else a named error) |
| `invariant` | a Python expression, see D3-5; for `explore` it is required |
| `allowed_status` (per session) | status codes that count as fine (default `[200, 201, 204, 409, 429]`; a 5xx is a violation unless listed) |

`Lab.fixtures` gains `mvcc` and `scheduler`. `sessions` requires `scheduler`; a handler that imports `mvcc` requires `mvcc`. FakeRedis commands are also steps when `scheduler` is on.

**D3-4 Scheduler.** Cooperative, one asyncio loop, no timers, no threads, `asyncio.sleep(n>0)` is not supported inside a session (the 3 s alarm catches it). For `explore`, run the whole scenario **again from scratch for every schedule** (fresh database, fresh FakeRedis, learner code `exec`'d again), choosing among runnable sessions in declaration order, enumerating choice sequences like an odometer so the order is lexicographic. A session blocked on a lock is not runnable; when everyone alive is blocked → deadlock → abort the **youngest** transaction (highest xid) with `DeadlockDetected("deadlock detected")`. If the number of schedules would exceed **252**, stop and fail the scenario with the message `explore limit 252 reached: a session makes too many database calls` (never silently skip schedules). The result records the **first violating schedule** as a string such as `A B B A A B` plus each session's status and the invariant text.

**D3-5 Invariant language.** A string compiled with `ast`, allowed nodes only: `Expression, BoolOp, BinOp, UnaryOp, Compare, IfExp, Constant, Name, Load, Subscript, List, Tuple, Dict, ListComp, GeneratorExp, comprehension, Call` (only these callee names: `sum len min max any all sorted abs round`), no `Attribute`, no names that start with `_`. Names available: `tables` (committed state, `{table: {key: row}}`), `responses` (`{session_id: {"status": int, "json": value}}`), `redis` (FakeRedis `d` dict). Example: `sum(r["amount"] for r in tables["disbursements"].values()) <= tables["limits"]["acme"]["limit"]`. Evaluated after every schedule with `{"__builtins__": {}}`. A bad expression fails at schema-validation time, not at run time.

**D3-6 Oracle test shape.** `scripts/export_isolation_matrix.py` runs `node scripts/_isolation_export.mjs`, which imports `isolation.ts` and prints, for each scenario and level, the outcome and the list of read results from `runScenario`; the script also prints each scenario's step list (who, op kind, key, values, SQL text; predicates are not exported). `backend/tests/test_lab_mvcc.py` re-states the five scenarios as small Python session scripts (predicates written by hand, with a comment naming the TS scenario), drives `lab_mvcc` through the exported step order using the scheduler in `fixed` mode, classifies the outcome with the same rules as `isolation.ts` (`aborted` if any serialization error, else `anomaly` / `prevented` by the scenario's own test), and compares with the exported cell. `--check` re-runs Node and fails if the JSON on disk differs. Tests must not skip when Node is missing: the JSON is committed, Node is only needed to refresh it.

**D3-7 Files must stay self-contained.** `lab_harness.py` runs under `python -I`, so `lab_sched.py` and `lab_mvcc.py` use the standard library only and no `app.*` imports and no relative imports. The harness inserts its own folder on `sys.path`, imports the two modules, and removes the entry again. The same files are imported as `app.runner.lab_sched` / `app.runner.lab_mvcc` by the tests.

## Spec

1. **Scheduler:** no `time`, no threads. `fixed` runs the given order; `explore` enumerates all interleavings in lexicographic order, cap **252**, sessions ≤ 5 steps (counts for two sessions: n=2 → 6, 3 → 20, 4 → 70, 5 → 252, computed with `python3 -I`). Blocked sessions wait on locks; all blocked → abort the youngest with a named error; the result records the schedule that produced a violation.
2. **MVCC model:** versions with begin and end ids; read committed re-reads at each statement; snapshot reads at begin; serializable detects the read-write conflicts needed for the five matrix scenarios and aborts one transaction. `for_update` takes a row lock until commit. **Documented simplifications:** no gap locks, no lock timeouts, no multi-statement predicate locks beyond what the matrix needs.
3. **Oracle test:** for every cell of the 5 x 4 matrix, the Python model's outcome (`anomaly | prevented | aborted`) equals the exported TS outcome. Disagreement fails the build; the TS model is the reference because it already passed review.
4. **Invariant API for scenarios:** `invariant: sum(accepted) <= limit` style checks are plain Python expressions over scenario state, evaluated by the harness after every schedule (no user code).
5. **Timing:** measure the cost per schedule and the whole `explore` run for 3-step sessions and record it in the order's result note **before** fixing the 252 cap (the figure is unmeasured today).
6. **Security:** same sandbox as `fastapi_runner` (import allow-list, rlimits, 3 s alarm); not a real sandbox; local only.

## Tests

- scheduler: counts 6/20/70/252; deterministic order; lock wait; deadlock abort; same input → same output twice;
- mvcc: matrix oracle (20 cells); `for_update` blocks and re-reads under read committed; serialization failure under snapshot + changed row;
- end-to-end scratch: a credit-limit baseline fails in ≥ 1 of 20 schedules, the `FOR UPDATE` fix passes all 20, the check-then-act PR fails with its named bug;
- all existing backend tests still pass (205 on `main` at 13 Dec).

## Acceptance

```bash
cd backend && $PY -m pytest -q
$PY scripts/export_isolation_matrix.py --check
$PY scripts/review_gate.py WO-D03 <commit> --base <base>
```

## Questions for the owner

1. If the model cannot reproduce a cell of the matrix cheaply, ship the levels that pass and mark the others `needs: mvcc.<level>` (lesson `planned`)? Default: yes.

## Result (13 Dec 2026)

- Branch `wo/d03-scheduler-mvcc`, 6 commits (`1ccc90f` to `55cfa62`). Gate `review_gate.py WO-D03 wo/d03-scheduler-mvcc --base main`: **7/7 pass**, 245 backend tests (re-run by Claude). Oracle: 20 of 20 matrix cells match `isolation.ts`; `export_isolation_matrix.py --check` OK.
- Measured by the worker with `python -I` through the harness (two sessions, `explore`): **3 steps = 20 schedules, 612.83 ms total, 30.64 ms per schedule; 5 steps = 252 schedules, 1832.53 ms total, 7.27 ms per schedule** (limit per scenario is 3 s). Per-schedule cost falls with size because process start-up is paid once. Margin for 5 steps is about 1.2 s on this machine: keep labs at 4 steps or fewer where possible.
- Credit-limit end-to-end: the read-modify-write handler fails with first violating schedule `A A B A B B`; the `for_update` fix holds in all 20.
- Not done by the worker: this Result section (the order file was not in its own file table). Written here by Claude.
