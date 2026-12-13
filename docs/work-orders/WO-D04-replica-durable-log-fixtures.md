# WO-D04: `replica` and `durable_log` fixtures, fault levers for the DDIA drills (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 7.2 drills 4, 11, 12 and § 8. Depends on WO-B05 § A (faults, `labclock`) and WO-D03 (scheduler).
> **Who:** Claude. **Branch:** `wo/d04-replica-durable`. **Never touch** `backend/patternforge.db`.

## Goal

Two small fixtures that make stale reads and replay bugs testable without time: a leader with a log and followers with an applied position, and an in-memory durable history with a replay engine and a nondeterminism detector.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/lab_replica.py` | new: leader log, followers, `replicate(follower, n)`, read routing, log-position tokens |
| `backend/app/runner/lab_durable.py` | new: step history, replay, skip-completed-steps, nondeterminism detector (clock, random, step order) |
| `backend/app/runner/lab_harness.py` | expose `replica` and `durable_log`; scenario step kinds `replicate`, `crash`, `resume` |
| `backend/app/content_schema.py` | `Lab.fixtures` literal gains `replica`, `durable_log`; scenario step fields for the new kinds |
| `backend/tests/test_lab_replica.py` | new |
| `backend/tests/test_lab_durable.py` | new |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Spec

1. **Replica:** lag is a number of **log entries**, never milliseconds. A scenario moves followers forward with `replicate: {follower, n}`. Reads take `{via: leader|follower|auto, min_position}`; the model reports `stale: true` when the follower position is behind the token. Assertions: read-your-writes (a user sees their own write), monotonic reads (two reads of one user never go backwards), consistent prefix (a reply never appears before its question across two followers).
2. **Failover model (for the M10 lesson only):** promote a follower and report which acknowledged writes are lost; plain Python function, no scheduler needed.
3. **Durable log:** a workflow is a list of named steps with recorded results. `crash` stops after step *k*; `resume` replays: completed steps return the recorded result without calling the activity; the detector flags (a) a call to `datetime`/`time`/`random` stubs inside the workflow body, (b) a step order that differs from the history. External activities are scaffolded stubs that count their calls so a test can assert "debited once".
4. **Honesty:** both models are teaching models; lessons say what a real engine (replication log formats, a workflow engine) does beyond them. Workflow engine names and APIs are fetched from official docs before a lesson mentions them.
5. **Determinism:** no wall clock; seeded RNG only where a lesson needs jitter (`random.Random(seed)`), seed fixed in the scenario.

## Tests

- replica: stale read right after a write, fixed by token routing; monotonic reads violated by random routing and fixed by sticky routing; consistent-prefix example;
- durable: crash after debit, resume does not debit twice; reordering steps is flagged; `datetime.now()` in the body is flagged;
- existing tests still pass.

## Acceptance

```bash
cd backend && $PY -m pytest -q
$PY scripts/review_gate.py WO-D04 <commit> --base <base>
```

## Questions for the owner

1. Is it acceptable that the durable-execution drill teaches the **idea** with a teaching model and does not run a real workflow engine? Default: yes (no new dependency, local only).
