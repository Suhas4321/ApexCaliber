# WO-D03: Deterministic scheduler and MVCC fixture (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 8. Implements the "WO-B06 preview" appendix of [WO-B05](./WO-B05-sqlite-fixture-and-legacy-migration.md). Depends on WO-B02 merged, WO-B05 § B (`labdb`) preferred first.
> **Who:** Claude (design-heavy). **Branch:** `wo/d03-scheduler-mvcc`.
> **Never touch** `backend/patternforge.db`.

## Goal

Make concurrency labs **deterministic and honest**: sessions are coroutines, every fixture call is a yield point, a scheduler picks the order, and a small MVCC model supports read committed, snapshot and serializable with `FOR UPDATE`. Unlocks drills 1 and 2 (credit-limit race, group-limit write skew).

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/lab_sched.py` | new: `Scheduler` (fixed and `explore`), lock table, deadlock abort, no timers |
| `backend/app/runner/lab_mvcc.py` | new: row versions, snapshots, `read_committed` / `snapshot` / `serializable`, `for_update`, serialization failure |
| `backend/app/runner/lab_harness.py` | expose `mvcc` and `scheduler` to scenarios; scenario kinds `schedule: fixed|explore` |
| `backend/app/content_schema.py` | `LabScenario.schedule`, `LabScenario.sessions`, `Lab.fixtures` literal gains `mvcc`, `scheduler` |
| `backend/tests/fixtures/isolation_matrix.json` | new: the 5 scenarios x 4 levels outcome matrix exported from the TypeScript model |
| `scripts/export_isolation_matrix.py` | new: runs the TS model (`frontend/src/components/curriculum/isolation.ts`) and writes the JSON; `--check` fails if the file is stale |
| `backend/tests/test_lab_sched.py` | new |
| `backend/tests/test_lab_mvcc.py` | new (includes the oracle test) |
| `scripts/validate_content.py` | concurrency checks: baseline fails in ≥ 1 schedule, solution holds in all |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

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
- existing 158 backend tests still pass.

## Acceptance

```bash
cd backend && $PY -m pytest -q
$PY scripts/export_isolation_matrix.py --check
$PY scripts/review_gate.py WO-D03 <commit> --base <base>
```

## Questions for the owner

1. If the model cannot reproduce a cell of the matrix cheaply, ship the levels that pass and mark the others `needs: mvcc.<level>` (lesson `planned`)? Default: yes.
