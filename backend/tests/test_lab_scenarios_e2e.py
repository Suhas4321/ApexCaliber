"""End-to-end tests for scheduled MVCC FastAPI labs and content validator (WO-D03 step 5)."""

import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

from app.content_schema import Lab, QuestionContent
from app.runner.dispatcher import dispatch_run

ROOT = Path(__file__).resolve().parents[2]


def _credit_limit_lab(schedule: str = "explore", order: list[str] | None = None) -> dict:
    sc = {
        "name": "credit-limit-race",
        "seed": {
            "limits": {"acme": {"limit": 50000, "used": 0}},
        },
        "sessions": [
            {"id": "A", "request": {"method": "POST", "path": "/disburse", "body": {"amount": 30000}}},
            {"id": "B", "request": {"method": "POST", "path": "/disburse", "body": {"amount": 30000}}},
        ],
        "schedule": schedule,
        "invariant": (
            'sum(30000 for s in responses if responses[s]["status"] == 201) '
            '<= tables["limits"]["acme"]["limit"] '
            'and tables["limits"]["acme"]["used"] <= tables["limits"]["acme"]["limit"]'
        ),
    }
    if order is not None:
        sc["order"] = order
    return Lab.model_validate(
        {"domain": "fintech lending", "fixtures": ["mvcc", "scheduler"], "scenarios": [sc]}
    ).model_dump()


BASELINE_RMW = '''
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from mvcc import db

app = FastAPI()

class Req(BaseModel):
    amount: int

@app.post("/disburse", status_code=201)
async def disburse(req: Req):
    async with db.begin("read_committed") as tx:
        acct = await tx.get("limits", "acme")
        if acct["used"] + req.amount > acct["limit"]:
            raise HTTPException(409, "credit limit exceeded")
        await tx.put("limits", "acme", {"used": acct["used"] + req.amount})
    return {"ok": True}
'''

FOR_UPDATE_FIX = BASELINE_RMW.replace(
    'await tx.get("limits", "acme")',
    'await tx.get("limits", "acme", for_update=True)',
)

CHECK_THEN_ACT_TWO_TX = '''
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from mvcc import db

app = FastAPI()

class Req(BaseModel):
    amount: int

@app.post("/disburse", status_code=201)
async def disburse(req: Req):
    async with db.begin("read_committed") as tx:
        acct = await tx.get("limits", "acme", for_update=True)
        if acct["used"] + req.amount > acct["limit"]:
            raise HTTPException(409, "credit limit exceeded")
    async with db.begin("read_committed") as tx:
        await tx.put("limits", "acme", {"used": acct["used"] + req.amount})
    return {"ok": True}
'''


def test_e2e_credit_limit_rmw_fails_deterministically_and_for_update_passes_all():
    lab = _credit_limit_lab("explore")

    res_bad_1 = dispatch_run("fastapi_lab", BASELINE_RMW, {"lab": lab}, {}, [])
    res_bad_2 = dispatch_run("fastapi_lab", BASELINE_RMW, {"lab": lab}, {}, [])

    # Byte-for-byte deterministic across runs (ignoring runtime_ms and display-only http[].ms).
    r1 = dict(res_bad_1["results"][0])
    r2 = dict(res_bad_2["results"][0])
    r1.pop("runtime_ms", None)
    r2.pop("runtime_ms", None)
    r1["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in r1.get("http", [])]
    r2["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in r2.get("http", [])]
    assert r1 == r2

    assert r1["passed"] is False
    # 20 total C(6,3) interleavings collapse to 14 reachable schedules because put() locks the
    # row while active and 409 short-circuits after get() when the other session committed first.
    assert r1["schedules"] == 14
    assert r1["violating_schedules"] >= 1
    assert r1["first_violation"] == "A A B A B B"
    assert "violated in schedule A A B A B B:" in r1["actual"]
    assert "A: 201, B: 201" in r1["actual"]

    res_good = dispatch_run("fastapi_lab", FOR_UPDATE_FIX, {"lab": lab}, {}, [])
    r_good = res_good["results"][0]
    assert r_good["passed"] is True
    assert r_good["schedules"] == 6
    assert r_good["violating_schedules"] == 0


def test_e2e_check_then_act_two_transactions_fails_with_schedule_in_message():
    lab = _credit_limit_lab("explore")
    res = dispatch_run("fastapi_lab", CHECK_THEN_ACT_TWO_TX, {"lab": lab}, {}, [])
    r = res["results"][0]
    assert r["passed"] is False
    assert r["schedules"] == 28
    assert r["violating_schedules"] >= 1
    assert f"violated in schedule {r['first_violation']}:" in r["actual"]
    assert "A: 201, B: 201" in r["actual"]


def test_schema_rejects_invalid_scheduled_scenarios_and_invariants():
    base_sc = {
        "name": "bad-sc",
        "sessions": [
            {"id": "A", "request": {"path": "/x"}},
            {"id": "B", "request": {"path": "/x"}},
        ],
        "schedule": "explore",
        "invariant": "len(tables) >= 0",
    }
    # sessions requires scheduler in fixtures
    with pytest.raises(ValidationError, match="scheduler"):
        Lab.model_validate({"domain": "fintech", "fixtures": ["mvcc"], "scenarios": [base_sc]})

    # explore requires invariant
    with pytest.raises(ValidationError, match="invariant"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["scheduler"],
            "scenarios": [{**base_sc, "invariant": None}],
        })

    # unsafe invariant fails at schema validation time
    with pytest.raises(ValidationError, match="invalid invariant"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["scheduler"],
            "scenarios": [{**base_sc, "invariant": "__import__('os')"}],
        })

    with pytest.raises(ValidationError, match="invalid invariant"):
        Lab.model_validate({
            "domain": "fintech",
            "fixtures": ["scheduler"],
            "scenarios": [{**base_sc, "invariant": "tables['x'].values()"}],
        })

    # mvcc import requires mvcc in fixtures
    with pytest.raises(ValidationError, match="mvcc"):
        QuestionContent.model_validate({
            "slug": "credit-limit",
            "lc": 9802,
            "citadel_id": "backend_apis",
            "runner_type": "fastapi_lab",
            "concept": {"problem_it_solves": "a", "brute_force": "b", "brute_force_complexity": "c", "key_insight": "d", "real_world": "e"},
            "statement": {"clean": "c", "oa_story": "o", "trigger_keywords": ["k"], "examples": [{"input": "i", "output": "o"}], "constraints": ["c"]},
            "constraint_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "pattern_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "function": {"name": "app"},
            "kind": "review",
            "starter_code": BASELINE_RMW,
            "hints": ["1", "2", "3"],
            "solution": {"code": FOR_UPDATE_FIX, "explanation": "e", "time": "t", "space": "s"},
            "pitch_script": "p",
            "twist": {"lc": 1, "title": "t", "why": "w"},
            "bugs": [{"line": 1, "label": "missing lock", "fails": "credit-limit-race"}],
            "lab": {"domain": "fintech lending", "fixtures": ["scheduler"], "scenarios": [base_sc]},
        })


def test_validate_content_checks_explore_labs_and_cap(capsys):
    sys.path.insert(0, str(ROOT / "scripts"))
    try:
        import validate_content
    finally:
        sys.path.pop(0)

    def make_q(starter: str, solution: str) -> QuestionContent:
        return QuestionContent.model_validate({
            "slug": "credit-limit",
            "lc": 9802,
            "citadel_id": "backend_apis",
            "runner_type": "fastapi_lab",
            "concept": {"problem_it_solves": "a", "brute_force": "b", "brute_force_complexity": "c", "key_insight": "d", "real_world": "e"},
            "statement": {"clean": "c", "oa_story": "o", "trigger_keywords": ["k"], "examples": [{"input": "i", "output": "o"}], "constraints": ["c"]},
            "constraint_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "pattern_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
            "function": {"name": "app"},
            "kind": "review",
            "starter_code": starter,
            "hints": ["1", "2", "3"],
            "solution": {"code": solution, "explanation": "e", "time": "t", "space": "s"},
            "pitch_script": "p",
            "twist": {"lc": 1, "title": "t", "why": "w"},
            "bugs": [{"line": 13, "label": "missing FOR UPDATE", "fails": "credit-limit-race"}],
            "lab": _credit_limit_lab("explore"),
        })

    # Valid lab: starter fails in >=1 schedule, solution holds in all, schedule count printed.
    q_ok = make_q(BASELINE_RMW, FOR_UPDATE_FIX)
    errs, _ = validate_content.validate(q_ok)
    captured = capsys.readouterr().out
    assert errs == []
    assert "credit-limit-race:" in captured
    assert "schedules" in captured

    # Starter that already passes must fail validation.
    q_already_ok = make_q(FOR_UPDATE_FIX, FOR_UPDATE_FIX)
    errs_ok, _ = validate_content.validate(q_already_ok)
    assert errs_ok

    # Solution hitting >252 cap (6 DB calls per session -> 924 > 252) must fail validation.
    six_step = '''
from fastapi import FastAPI
from pydantic import BaseModel
from mvcc import db

app = FastAPI()

class Req(BaseModel):
    amount: int

@app.post("/disburse", status_code=201)
async def disburse(req: Req):
    async with db.begin("read_committed") as tx:
        await tx.get("limits", "acme")
        await tx.get("limits", "acme")
        await tx.get("limits", "acme")
        await tx.get("limits", "acme")
        await tx.put("limits", "acme", {"used": 0})
    return {"ok": True}
'''
    q_cap = make_q(BASELINE_RMW, six_step)
    errs_cap, _ = validate_content.validate(q_cap)
    assert any("explore limit 252 reached" in e for e in errs_cap)
