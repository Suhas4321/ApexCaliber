"""Tests for pure-Python durable execution teaching model (WO-D04 step 2)."""

import asyncio

import pytest
from pydantic import ValidationError

from app.content_schema import Lab
from app.runner.dispatcher import dispatch_run
from app.runner.lab_durable import (
    DurableLog,
    NonDeterminismError,
    WorkflowCrashed,
    detect_nondeterminism,
)
from app.runner.lab_sched import Scheduler


def test_crash_after_debit_then_resume_debits_once():
    calls: list[tuple[str, int]] = []

    def debit_account(amount: int) -> dict[str, int | str]:
        calls.append(("debit", amount))
        return {"debited": amount, "ref": "d-1"}

    async def credit_account(amount: int) -> dict[str, int | str]:
        calls.append(("credit", amount))
        return {"credited": amount, "ref": "c-1"}

    async def pay(ctx, amount: int) -> dict[str, object]:
        d = await ctx.step("debit", debit_account, amount)
        d["tampered"] = True  # local mutation must not alter recorded history
        c = await ctx.step("credit", credit_account, amount)
        return {"debit": d, "credit": c}

    async def run() -> None:
        log = DurableLog()
        log.arm_crash("wf-1", after_step=1)

        # WorkflowCrashed is a BaseException, so `except Exception` does not swallow it.
        assert not issubclass(WorkflowCrashed, Exception)
        swallowed = False
        try:
            try:
                await log.run("wf-1", pay, 500)
            except Exception:
                swallowed = True
        except WorkflowCrashed:
            pass
        assert swallowed is False
        assert calls == [("debit", 500)]
        assert log.activity_calls == {"debit": 1}

        # Resume runs `debit` from history without calling debit_account again, then executes `credit`.
        res = await log.run("wf-1", pay, 500)
        assert res["debit"] == {"debited": 500, "ref": "d-1", "tampered": True}
        assert res["credit"] == {"credited": 500, "ref": "c-1"}
        assert calls == [("debit", 500), ("credit", 500)]
        assert log.activity_calls == {"debit": 1, "credit": 1}
        assert log.history("wf-1") == [
            ("debit", {"debited": 500, "ref": "d-1"}),
            ("credit", {"credited": 500, "ref": "c-1"}),
        ]

    asyncio.run(run())


def test_step_order_mismatch_raises_nondeterminism_error():
    async def run() -> None:
        log = DurableLog()

        async def v1(ctx):
            await ctx.step("debit", lambda: 1)
            await ctx.step("credit", lambda: 2)

        async def v2_wrong(ctx):
            await ctx.step("debit", lambda: 1)
            await ctx.step("refund", lambda: 3)

        await log.run("wf-ord", v1)
        with pytest.raises(
            NonDeterminismError,
            match="step 2 was 'credit' in the history but the code now runs 'refund'",
        ):
            await log.run("wf-ord", v2_wrong)

    asyncio.run(run())


def test_failed_step_records_nothing_and_retries_cleanly():
    attempts = 0

    def flaky():
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise RuntimeError("transient gateway error")
        return {"ok": True}

    async def wf(ctx):
        return await ctx.step("charge", flaky)

    async def run() -> None:
        log = DurableLog()
        with pytest.raises(RuntimeError, match="transient"):
            await log.run("wf-err", wf)
        assert log.history("wf-err") == []
        assert log.activity_calls == {}

        out = await log.run("wf-err", wf)
        assert out == {"ok": True}
        assert log.activity_calls == {"charge": 1}

    asyncio.run(run())


@pytest.mark.parametrize(
    ("body", "expected_fragment"),
    [
        ("from datetime import datetime\nasync def pay(ctx):\n    return datetime.now()\n", "datetime.now()"),
        ("from datetime import datetime\nasync def pay(ctx):\n    return datetime.utcnow()\n", "datetime.utcnow()"),
        ("from datetime import datetime\nasync def pay(ctx):\n    return datetime.today()\n", "datetime.today()"),
        ("from datetime import date\nasync def pay(ctx):\n    return date.today()\n", "date.today()"),
        ("import time\nasync def pay(ctx):\n    return time.time()\n", "time.time()"),
        ("import time\nasync def pay(ctx):\n    return time.monotonic()\n", "time.monotonic()"),
        ("import time\nasync def pay(ctx):\n    time.sleep(1)\n", "time.sleep()"),
        ("import random\nasync def pay(ctx):\n    return random.randint(1, 5)\n", "random.randint()"),
    ],
)
def test_nondeterminism_detector_flags_clock_and_random_in_workflow_body(body: str, expected_fragment: str):
    msg = detect_nondeterminism(body)
    assert msg is not None
    assert "is not replayable inside a workflow" in msg
    assert expected_fragment in msg


def test_nondeterminism_detector_allows_external_seeded_rng_and_activities():
    code = """
import random
from datetime import datetime

rng = random.Random(7)

def audit_activity():
    return datetime.now().isoformat()

async def pay(ctx, amount):
    jitter = rng.randint(1, 3)
    return await ctx.step("audit", audit_activity)
"""
    assert detect_nondeterminism(code) is None


def test_durable_yields_to_scheduler():
    async def run() -> list[str]:
        sched = Scheduler(["A", "B"], mode="fixed", order=["A", "B", "A", "B"])
        log = DurableLog(scheduler=sched)

        async def wf(ctx, tag: str):
            a = await ctx.step("s1", lambda: f"{tag}-1")
            b = await ctx.step("s2", lambda: f"{tag}-2")
            return a, b

        out = await sched.run({"A": log.run("wf-a", wf, "A"), "B": log.run("wf-b", wf, "B")})
        assert out == {"A": ("A-1", "A-2"), "B": ("B-1", "B-2")}
        return sched.trace

    assert asyncio.run(run()) == ["A", "B", "A", "B"]


def test_durable_e2e_crash_resume_and_static_rule():
    good_code = """
import random
from fastapi import FastAPI
from durable_log import durable

app = FastAPI()
rng = random.Random(7)

def debit_account(amount):
    return {"debited": amount}

def credit_account(amount):
    return {"credited": amount}

async def pay(ctx, amount):
    _ = rng.randint(1, 5)
    d = await ctx.step("debit", debit_account, amount)
    c = await ctx.step("credit", credit_account, amount)
    return {"debit": d, "credit": c}

@app.post("/pay")
async def start_pay():
    return await durable.run("wf-1", pay, 500)
"""
    lab = Lab.model_validate({
        "domain": "fintech payout",
        "fixtures": ["durable_log"],
        "rules": ["nondeterministic_call_in_workflow"],
        "scenarios": [
            {
                "name": "crash after debit then resume once",
                "steps": [
                    {"crash": {"workflow": "wf-1", "after_step": 1}},
                    {"request": {"method": "POST", "path": "/pay"}, "expect": {"status": 500}},
                    {"request": {"method": "POST", "path": "/pay"}, "expect": {"status": 200, "json_equals": {"debit": {"debited": 500}, "credit": {"credited": 500}}}},
                ],
                "activity_calls": {"debit": 1, "credit": 1},
            }
        ],
    }).model_dump()

    res_ok = dispatch_run("fastapi_lab", good_code, {"lab": lab}, {}, [])
    assert res_ok["compile_error"] is None
    assert [r["passed"] for r in res_ok["results"]] == [True, True], res_ok["results"]

    # Bad code using datetime.now() inside `async def pay(ctx, ...)` fails the static rule.
    bad_clock_code = good_code.replace(
        "    _ = rng.randint(1, 5)",
        "    from datetime import datetime\n    _ = datetime.now()",
    )
    res_bad = dispatch_run("fastapi_lab", bad_clock_code, {"lab": lab}, {}, [])
    assert res_bad["results"][0]["passed"] is True
    assert res_bad["results"][1]["passed"] is False
    assert "not replayable inside a workflow" in res_bad["results"][1]["actual"]

    # Schema requires `durable_log` in fixtures when crash or activity_calls is used.
    with pytest.raises(ValidationError, match="durable_log"):
        Lab.model_validate({
            "domain": "fintech payout",
            "fixtures": [],
            "scenarios": [{
                "name": "missing fixture",
                "steps": [{"crash": {"workflow": "wf-1", "after_step": 1}}],
                "activity_calls": {"debit": 1},
            }],
        })
