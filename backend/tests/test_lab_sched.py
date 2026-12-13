"""Tests for deterministic coroutine scheduler and invariant evaluator (WO-D03 step 1)."""

import asyncio

import pytest

from app.runner.lab_sched import (
    EXPLORE_LIMIT_MESSAGE,
    DeadlockDetected,
    ExploreLimitError,
    FixedScheduleError,
    InvariantError,
    Scheduler,
    compile_invariant,
    eval_invariant,
    explore,
    run_fixed,
)


def test_explore_counts_and_lexicographic_order():
    async def count_for(steps_per_session: int) -> list[str]:
        async def run_one(sched: Scheduler) -> str:
            log: list[str] = []

            async def worker(sid: str) -> None:
                for i in range(steps_per_session):
                    await sched.step(sid)
                    log.append(f"{sid}{i}")

            await sched.run({"A": worker("A"), "B": worker("B")})
            return "".join(log)

        res = await explore(["A", "B"], run_one)
        return [" ".join(trace) for trace, _ in res]

    expected = {2: 6, 3: 20, 4: 70, 5: 252}
    for n, want_count in expected.items():
        traces_1 = asyncio.run(count_for(n))
        traces_2 = asyncio.run(count_for(n))
        assert len(traces_1) == want_count
        assert traces_1 == traces_2
        assert traces_1 == sorted(traces_1)
        assert len(set(traces_1)) == want_count

    traces_2 = asyncio.run(count_for(2))
    assert traces_2 == [
        "A A B B",
        "A B A B",
        "A B B A",
        "B A A B",
        "B A B A",
        "B B A A",
    ]


def test_lock_wait_skips_blocked_session_and_resumes_after_release():
    async def scenario() -> list[tuple[str, list[str]]]:
        async def run_one(sched: Scheduler) -> list[str]:
            events: list[str] = []

            async def sess(sid: str) -> None:
                await sched.step(sid)
                await sched.acquire_lock(sid, "row-x")
                events.append(f"{sid}:lock")
                await sched.step(sid)
                events.append(f"{sid}:work")
                await sched.step(sid)
                sched.release_locks(sid)
                events.append(f"{sid}:release")

            await sched.run({"A": sess("A"), "B": sess("B")})
            return events

        res = await explore(["A", "B"], run_one)
        return [(" ".join(trace), ev) for trace, ev in res]

    outcomes = asyncio.run(scenario())
    # If A takes the lock first, B cannot take its 2nd step until A releases.
    # Specifically, after A B, only A is runnable, so A finishes before B resumes.
    traces = [t for t, _ in outcomes]
    assert "A B A A B B" in traces
    assert "A B B A A B" not in traces
    for trace, ev in outcomes:
        assert ev.index("A:release") < ev.index("B:lock") or ev.index("B:release") < ev.index("A:lock"), trace


def test_deadlock_aborts_youngest_transaction():
    async def scenario() -> tuple[dict[str, str], list[str]]:
        events: list[str] = []

        async def sess_a(sched: Scheduler) -> str:
            await sched.step("A")
            await sched.acquire_lock("A", "r1", xid=101)
            events.append("A:got-r1")
            try:
                await sched.step("A")
                await sched.acquire_lock("A", "r2", xid=101)
                events.append("A:got-r2")
                return "committed"
            except DeadlockDetected:
                events.append("A:deadlock")
                return "aborted"
            finally:
                sched.release_locks("A")

        async def sess_b(sched: Scheduler) -> str:
            await sched.step("B")
            await sched.acquire_lock("B", "r2", xid=102)
            events.append("B:got-r2")
            try:
                await sched.step("B")
                await sched.acquire_lock("B", "r1", xid=102)
                events.append("B:got-r1")
                return "committed"
            except DeadlockDetected as exc:
                assert str(exc) == "deadlock detected"
                events.append("B:deadlock")
                return "aborted"
            finally:
                sched.release_locks("B")

        _, res = await run_fixed(
            ["A", "B"],
            lambda s: {"A": sess_a(s), "B": sess_b(s)},
            ["A", "B", "A", "B"],
        )
        return res, events

    res, events = asyncio.run(scenario())
    assert res == {"A": "committed", "B": "aborted"}
    assert "B:deadlock" in events
    assert "A:got-r2" in events

    # Reverse ages: if A has higher xid (200 > 102), A is youngest and gets aborted.
    async def scenario_reverse() -> dict[str, str]:
        async def sess(sid: str, first: str, second: str, xid: int, sched: Scheduler) -> str:
            await sched.step(sid)
            await sched.acquire_lock(sid, first, xid=xid)
            try:
                await sched.step(sid)
                await sched.acquire_lock(sid, second, xid=xid)
                return "committed"
            except DeadlockDetected:
                return "aborted"
            finally:
                sched.release_locks(sid)

        _, r = await run_fixed(
            ["A", "B"],
            lambda s: {"A": sess("A", "r1", "r2", 200, s), "B": sess("B", "r2", "r1", 102, s)},
            ["A", "B", "A", "B"],
        )
        return r

    assert asyncio.run(scenario_reverse()) == {"A": "aborted", "B": "committed"}


def test_explore_limit_252_enforced():
    async def run_6_steps() -> None:
        async def run_one(sched: Scheduler) -> None:
            async def sess(sid: str) -> None:
                for _ in range(6):
                    await sched.step(sid)

            await sched.run({"A": sess("A"), "B": sess("B")})

        await explore(["A", "B"], run_one)

    with pytest.raises(ExploreLimitError, match=EXPLORE_LIMIT_MESSAGE):
        asyncio.run(run_6_steps())


@pytest.mark.parametrize(
    "bad_order",
    [
        ["A", "B"],  # too short
        ["A", "A", "B", "B", "A", "B"],  # too long (each session has 2 steps)
        ["A", "A", "A", "B"],  # A finishes after 2 steps
        ["A", "C", "B", "B"],  # unknown session C
    ],
)
def test_fixed_bad_order_raises_named_error(bad_order):
    async def run() -> None:
        async def sess(sid: str, sched: Scheduler) -> None:
            await sched.step(sid)
            await sched.step(sid)

        await run_fixed(["A", "B"], lambda s: {"A": sess("A", s), "B": sess("B", s)}, bad_order)

    with pytest.raises(FixedScheduleError):
        asyncio.run(run())


def test_invariant_evaluator_allows_valid_expressions_and_rejects_unsafe():
    expr = 'sum(tables["disbursements"][k]["amount"] for k in tables["disbursements"]) <= tables["limits"]["acme"]["limit"]'
    code = compile_invariant(expr)
    tables_ok = {
        "disbursements": {"d1": {"amount": 30000}, "d2": {"amount": 20000}},
        "limits": {"acme": {"limit": 50000}},
    }
    tables_bad = {
        "disbursements": {"d1": {"amount": 30000}, "d2": {"amount": 30000}},
        "limits": {"acme": {"limit": 50000}},
    }
    assert eval_invariant(code, tables=tables_ok, responses={}, redis={}) is True
    assert eval_invariant(code, tables=tables_bad, responses={}, redis={}) is False

    # Responses & redis & allowed helpers
    expr2 = 'len([s for s in responses if responses[s]["status"] == 201]) == 1 and int_unused if False else any(redis[k] == "1" for k in redis)'
    # int_unused is unknown name -> rejected at compile time!
    with pytest.raises(InvariantError):
        compile_invariant(expr2)

    valid_resp = 'len([s for s in responses if responses[s]["status"] == 201]) == 1 and min(1, max(0, abs(-2))) == 1'
    assert eval_invariant(valid_resp, tables={}, responses={"A": {"status": 201, "json": {}}, "B": {"status": 409, "json": {}}}, redis={}) is True

    for bad in [
        '__import__("os")',
        'tables["disbursements"].values()',
        '_secret <= 1',
        'tables["_secret"] <= 1',  # constant string is fine? Wait: _secret as Name is rejected; let's test _x Name
        'eval("1+1")',
        'open("/etc/passwd")',
        'unknown_fn(1)',
        'x := 1',
        '1 +',
    ]:
        if bad == 'tables["_secret"] <= 1':
            continue
        with pytest.raises(InvariantError, match="."):
            compile_invariant(bad)

    with pytest.raises(InvariantError):
        compile_invariant("_x == 1")
    with pytest.raises(InvariantError):
        compile_invariant("sum(r['a'] for _r in tables)")
