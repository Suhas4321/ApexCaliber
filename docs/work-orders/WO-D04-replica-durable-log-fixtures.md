# WO-D04: `replica` and `durable_log` fixtures, fault levers for the DDIA drills (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; design section D4-1..D4-6 added 13 Dec after the worker found gaps; **built by Antigravity 13 Dec, reviewed by Claude, merged to `main` 13 Dec (local only, not pushed)**.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 7.2 drills 4, 11, 12 and § 8. Depends on WO-B05 § A (faults, `labclock`) and WO-D03 (scheduler).
> **Who:** Antigravity implements, Claude reviews. **Branch:** `wo/d04-replica-durable`. **Never touch** `backend/patternforge.db`.

## Goal

Two small fixtures that make stale reads and replay bugs testable without time: a leader with a log and followers with an applied position, and an in-memory durable history with a replay engine and a nondeterminism detector.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/lab_replica.py` | new: leader log, followers, `replicate(follower, n)`, read routing, log-position tokens |
| `backend/app/runner/lab_durable.py` | new: step history, replay, skip-completed-steps, nondeterminism detector (clock, random, step order) |
| `backend/app/runner/fastapi_runner.py` | allow-list gains `replica`, `durable_log`; new lab rule `nondeterministic_call_in_workflow` (AST check) |
| `backend/tests/test_fastapi_lab.py` | extend only if an existing test needs the new fields |
| `backend/app/runner/lab_harness.py` | expose `replica` and `durable_log`; scenario step kinds `replicate`, `crash`, `resume` |
| `backend/app/content_schema.py` | `Lab.fixtures` literal gains `replica`, `durable_log`; scenario step fields for the new kinds |
| `backend/tests/test_lab_replica.py` | new |
| `backend/tests/test_lab_durable.py` | new |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Design decisions (fixed by Claude 13 Dec)

Same style as WO-D03: `lab_replica.py` and `lab_durable.py` use the standard library only, no `app.*` and no relative imports; the harness imports them the way it imports `lab_sched` and `lab_mvcc`. Every call below is a scheduler step when a scheduler is on (follow how `lab_mvcc` calls `scheduler.step(session_id)`).

**D4-1 `replica` stub module (learner API).**

```python
from replica import cluster                       # proxy to the scenario's cluster, fresh per scenario
pos = await cluster.write("profile:asha", {"name": "Asha"})      # leader appends one log entry; returns its position (1, 2, 3 ...)
got = await cluster.read("profile:asha", via="follower", follower="f1", min_position=pos, fallback="leader")
# got == {"value": ..., "position": <applied position of the node that answered>, "node": "f1" | "leader", "stale": bool}
```

- `via`: `leader`, `follower` (needs `follower`), or `auto` (deterministic rotation over followers in declaration order, one counter per scenario; never random).
- `min_position` is the read-your-writes token. If the chosen follower's applied position is below it: with `fallback="leader"` the read goes to the leader (`node: "leader"`, `stale: False`); with `fallback="none"` (default) the follower answers with its old value and `stale: True`.
- `stale` is also `True` when no token is given but the follower is behind the leader's log for that key.

**D4-2 Scenario fields.** `replica: {followers: ["f1", "f2"], seed: {key: value}}` (seed is applied to leader and all followers at position 0). New **step kind** in `steps`: `replicate: {follower: "f1", n: 2}` moves that follower forward by `n` log entries (never past the leader; asking for more is applied up to the leader and recorded). Lag is always a count of entries. Assertions are ordinary `expect` checks on responses plus an optional `replica_state: {leader: 3, f1: 1, f2: 3}` (applied positions after the steps).

**D4-3 Failover helper (M10 lesson only).** Plain function in `lab_replica.py`: `promote(cluster_state, follower) -> {"new_leader": ..., "lost_positions": [...]}` where writes acknowledged by the old leader but not applied on the promoted follower are lost. Unit-tested directly; not exposed to learners in this order.

**D4-4 `durable_log` stub module (learner API).**

```python
from durable_log import durable
async def pay(ctx, amount):                       # workflow body: first parameter is named ctx
    debit = await ctx.step("debit", debit_account, amount)     # activity: runs once, result recorded
    credit = await ctx.step("credit", credit_account, amount)
    return {"debit": debit, "credit": credit}
result = await durable.run("wf-1", pay, 500)      # starts, or resumes from history, by workflow id
```

`ctx.step(name, fn, *args)` at index *i*: if the history has an entry *i* with the same `name`, return the recorded result **without calling** `fn`; a different `name` at index *i* raises `NonDeterminismError("step 2 was 'credit' in the history but the code now runs 'refund'")`; a new index runs `fn` (sync or async), records the result and counts the call. A step that raises records nothing and the exception propagates.

**D4-5 Crash and resume.** New step kind `crash: {workflow: "wf-1", after_step: 1}` arms a crash: the next time workflow `wf-1` finishes its 1st recorded step, `durable.run` raises `WorkflowCrashed` (a `BaseException` subclass, so a careless `except Exception` in the handler does not swallow it; the harness turns it into a 500 response). **Resume is just a normal request step again**: the handler calls `durable.run("wf-1", ...)` and the history makes it continue. New scenario field `activity_calls: {"debit": 1, "credit": 1}` is checked after the steps (calls counted per step name). History lives per scenario in memory only.

**D4-6 Static rule `nondeterministic_call_in_workflow`.** In `fastapi_runner.py`, same mechanism as the existing `blocking_call_in_async`: inside any `async def` whose **first parameter is named `ctx`**, a call to `datetime.now`, `datetime.utcnow`, `datetime.today`, `date.today`, `time.time`, `time.monotonic`, `time.sleep`, or any `random.*` fails the rule with `line N: ... is not replayable inside a workflow`. `Lab.rules` literal gains the name. Seeded randomness (`random.Random(seed)` created **outside** the workflow) is allowed.

## Spec

1. **Replica:** lag is a number of **log entries**, never milliseconds. A scenario moves followers forward with `replicate: {follower, n}`. Reads take `{via: leader|follower|auto, min_position}`; the model reports `stale: true` when the follower position is behind the token. Assertions: read-your-writes (a user sees their own write), monotonic reads (two reads of one user never go backwards), consistent prefix (a reply never appears before its question across two followers).
2. **Failover model (for the M10 lesson only):** promote a follower and report which acknowledged writes are lost; plain Python function, no scheduler needed.
3. **Durable log:** see D4-4 to D4-6: replay returns recorded results without calling the activity; the detector flags (a) clock and random calls inside a workflow body (static rule), (b) a step name or order that differs from the history (runtime `NonDeterminismError`). External activities are scaffolded stubs that count their calls so a test can assert "debited once".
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

## Result (13 Dec 2026)

- Branch `wo/d04-replica-durable`, 4 commits (`6448849` to `48c9366`). Gate `review_gate.py WO-D04 wo/d04-replica-durable --base main`: **7/7 pass**, 270 backend tests (re-run by Claude). Worker measured with `python -I`: 1,000 replica write+replicate+read cycles in 2.49 ms; 1,000 crash+resume workflows in 10.64 ms; a full `dispatch_run` replica scenario about 674 ms and a durable scenario about 672 ms (about 422 ms of each inside the harness; the rest is process start-up).
- Worker choices accepted: `stale` is also true when an older satisfied token is behind a later leader write to that key; `promote()` takes a cluster or a plain positions dict; the clock/random AST detector lives in `lab_durable.py` and is shared with the runner rule; `WorkflowCrashed` becomes an HTTP 500 in the harness.
