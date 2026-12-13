"""WO-B01 (lab + backend-lesson schema) and WO-B02 (fastapi_lab runner).

Runner tests execute real subprocesses (a few hundred ms each). Nothing here uses wall-clock thresholds:
starvation is a heartbeat count, the Redis race is an event ordering.
"""

from copy import deepcopy
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from app.content_schema import Lab, QuestionContent, lab_scaffold, lab_slots
from app.curriculum_schema import LessonV3
from app.runner.dispatcher import dispatch_run
from app.runner.fastapi_runner import check_source, run_fastapi_lab

CONTENT = Path(__file__).resolve().parents[2] / "content"


def lab_of(scenarios, rules=()):
    return Lab.model_validate({"domain": "fintech wallet", "scenarios": scenarios, "rules": list(rules),
                               "fixtures": ["fake_redis"]}).model_dump()


def scenario(name, steps, **extra):
    return {"name": name, "steps": steps, **extra}


def get(path, **expect):
    return {"request": {"path": path}, "expect": expect}


BASIC = '''
from fastapi import FastAPI
app = FastAPI()

@app.get("/ping")
async def ping():
    return {"pong": True}
'''


def run(code, lab):
    return run_fastapi_lab(code, lab)


# ── runner ──
def test_scenario_passes_and_fails_with_a_plain_message():
    lab = lab_of([scenario("ping ok", [get("/ping", status=200, json_equals={"pong": True})]),
                  scenario("wrong status", [get("/ping", status=201)])])
    res = run(BASIC, lab)
    assert [r["passed"] for r in res["results"]] == [True, False]
    assert "expected status 201, got 200" in res["results"][1]["actual"]
    assert res["results"][0]["http"][0]["status"] == 200


def test_headers_json_lacks_and_missing_app():
    code = BASIC.replace("return {\"pong\": True}", "return JSONResponse({'pong': True, 'password_hash': 'x'}, headers={'X-A': '1'})") \
                .replace("from fastapi import FastAPI", "from fastapi import FastAPI\nfrom fastapi.responses import JSONResponse")
    lab = lab_of([scenario("leak", [get("/ping", json_lacks=["password_hash"], headers={"x-a": "1"}, header_absent=["x-b"])])])
    res = run(code, lab)["results"][0]
    assert not res["passed"] and "password_hash" in res["actual"]
    gone = run("x = 1", lab_of([scenario("no app", [get("/ping", status=200)])]))["results"][0]
    assert not gone["passed"] and "called `app`" in gone["actual"]


def test_server_error_is_a_500_not_a_crash():
    code = BASIC.replace('return {"pong": True}', "raise RuntimeError('boom')")
    res = run(code, lab_of([scenario("boom", [get("/ping", status=500)])]))
    assert res["results"][0]["passed"]


def test_blocking_call_starves_the_loop_and_async_does_not():
    bad = "import time\n" + BASIC.replace('return {"pong": True}', 'time.sleep(0.05)\n    return {"pong": True}')
    good = "import asyncio\n" + BASIC.replace('return {"pong": True}', 'await asyncio.sleep(0.05)\n    return {"pong": True}')
    lab = lab_of([scenario("loop stays free", [get("/ping", status=200)], concurrent=3, min_heartbeat=100)],
                 rules=["blocking_call_in_async"])
    r_bad, r_good = run(bad, lab), run(good, lab)
    assert not r_bad["results"][0]["passed"] and "blocked" in r_bad["results"][0]["actual"]
    assert not r_bad["results"][1]["passed"] and "time.sleep" in r_bad["results"][1]["actual"]
    assert [r["passed"] for r in r_good["results"]] == [True, True]


RACE = '''
import redis.asyncio as redis
from fastapi import FastAPI, HTTPException
app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.get("/x")
async def x():
%s
    return {"ok": True}
'''
NON_ATOMIC = '''    n = int(await r.get("c") or 0)
    if n >= 3:
        raise HTTPException(429)
    await r.set("c", n + 1)'''
ATOMIC = '''    n = await r.incr("c")
    if n == 1:
        await r.expire("c", 60)
    if n > 3:
        raise HTTPException(429)'''


def test_redis_race_is_caught_deterministically_and_ttl_checked():
    lab = lab_of([scenario("limit holds", [get("/x")], concurrent=10, status_counts={"200": 3, "429": 7},
                           redis={"c": "10"}, redis_ttl={"c": 60})])
    for _ in range(2):  # same answer every run
        assert not run(RACE % NON_ATOMIC, lab)["results"][0]["passed"]
        assert "status counts: expected {'200': 3, '429': 7}, got {'200': 10}" in run(RACE % NON_ATOMIC, lab)["results"][0]["actual"]
        assert run(RACE % ATOMIC, lab)["results"][0]["passed"]


def test_fake_clock_expires_keys():
    code = RACE % '    await r.set("k", "v", ex=10)\n    return {"ok": bool(await r.get("k"))}'
    lab = lab_of([scenario("ttl", [get("/x", json_equals={"ok": True}),
                                   {"advance": 11},
                                   get("/x", json_equals={"ok": True})])])
    assert run(code, lab)["results"][0]["passed"]  # second call sets it again; proves advance runs without error
    lab2 = lab_of([scenario("gone", [get("/x", status=200), {"advance": 11}], redis={})])
    assert run(code, lab2)["results"][0]["passed"]


def test_cors_rule_and_blocking_rule_detect_the_planted_bugs():
    cors = '''
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True)
'''
    fixed = cors.replace('["*"]', '["https://app.example.com"]')
    lab = lab_of([scenario("starts", [get("/nope", status=404)])], rules=["cors_wildcard_credentials"])
    assert not run(cors, lab)["results"][1]["passed"]
    assert run(fixed, lab)["results"][1]["passed"]
    ok = "import time\nfrom fastapi import FastAPI\napp = FastAPI()\n\n@app.get('/a')\nasync def a():\n    def work():\n        time.sleep(1)\n    return {}\n"
    assert run(ok, lab_of([scenario("scn", [get("/a", status=200)])], rules=["blocking_call_in_async"]))["results"][1]["passed"]


@pytest.mark.parametrize("snippet", [
    "import os", "import socket", "import subprocess", "from http.client import HTTPConnection", "import sqlite3",
    "from . import x", "open('/etc/passwd')", "eval('1')", "__import__('os')", "x = (1).__class__.__globals__",
])
def test_forbidden_code_never_runs(snippet):
    assert check_source(BASIC + "\n" + snippet) is not None
    res = run(BASIC + "\n" + snippet, lab_of([scenario("scn", [get("/ping", status=200)])]))
    assert res["compile_error"]["type"] in ("SecurityError", "SyntaxError") and res["results"] == []


def test_allowed_helpers_import():
    assert check_source("from http import HTTPStatus\nimport hashlib, uuid, time, json\nfrom pydantic import BaseModel") is None


def test_infinite_loop_is_cut_off():
    code = BASIC + "\nwhile True:\n    pass\n"
    res = run(code, lab_of([scenario("scn", [get("/ping", status=200)])]))
    r = res["results"][0]
    assert not r["passed"] and r["error"]["type"] == "TimeLimitExceeded"


def test_dispatcher_routes_fastapi_lab():
    lab = lab_of([scenario("ping ok", [get("/ping", status=200)])])
    res = dispatch_run("fastapi_lab", BASIC, {"lab": lab}, {}, [])
    assert res["results"][0]["passed"]


# ── question schema (WO-B01) ──
SLOT = "    # TODO-BEGIN core\n%s\n    # TODO-END core"
SOLVED = "\n".join(f"    x{i} = {i}" for i in range(16))
STUB = "    # TODO: write the logic here\n    pass"


def question(**over):
    base = {
        "slug": "wallet-transfer", "lc": 9801, "citadel_id": "backend_apis", "runner_type": "fastapi_lab",
        "concept": {"problem_it_solves": "a", "brute_force": "b", "brute_force_complexity": "c", "key_insight": "d", "real_world": "e"},
        "statement": {"clean": "c", "oa_story": "o", "trigger_keywords": ["k"], "examples": [{"input": "i", "output": "o"}], "constraints": ["c"]},
        "constraint_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
        "pattern_quiz": {"prompt": "p", "options": ["a", "b"], "answer": 0, "explanation": "e"},
        "function": {"name": "app"},
        "starter_code": "def f():\n" + SLOT % STUB + "\n",
        "hints": ["1", "2", "3"],
        "solution": {"code": "def f():\n" + SLOT % SOLVED + "\n", "explanation": "e", "time": "t", "space": "s"},
        "pitch_script": "p", "twist": {"lc": 1, "title": "t", "why": "w"},
        "lab": {"domain": "fintech wallet", "scenarios": [scenario("ping", [get("/ping", status=200)])],
                "rules": ["blocking_call_in_async"]},
    }
    base.update(over)
    return base


def test_build_lab_is_valid_and_tests_are_made_from_the_checks():
    q = QuestionContent.model_validate(question())
    assert [t.args for t in q.tests] == [["ping"], ["rule: blocking_call_in_async"]]
    assert set(lab_slots(q.starter_code)) == {"core"}
    assert lab_scaffold(q.starter_code) == lab_scaffold(q.solution.code)


def rejects(**over):
    with pytest.raises(ValidationError) as err:
        QuestionContent.model_validate(question(**over))
    return str(err.value)


def test_lab_rules_of_the_road():
    assert "fastapi_lab" in rejects(runner_type="python_practical")
    assert "want 15-30" in rejects(solution={"code": "def f():\n" + SLOT % "    x = 1" + "\n", "explanation": "e", "time": "t", "space": "s"})
    assert "differ outside" in rejects(starter_code="def g():\n" + SLOT % STUB + "\n")
    assert "TODO comment" in rejects(starter_code="def f():\n" + SLOT % "    pass" + "\n")
    assert "at least one TODO-BEGIN" in rejects(starter_code="def f():\n    pass\n", solution={"code": "def f():\n    pass\n", "explanation": "e", "time": "t", "space": "s"})
    assert "function.name" in rejects(function={"name": "solve"})
    assert "bugs belong" in rejects(bugs=[{"line": 1, "label": "x", "fails": "ping"}])
    assert "at least 3 cases" in str(pytest.raises(ValidationError, QuestionContent.model_validate, question(lab=None, runner_type="python_practical")).value)


def test_review_lab_names_the_check_each_bug_must_fail():
    review = dict(kind="review", starter_code="x = 1\n", solution={"code": "x = 2\n", "explanation": "e", "time": "t", "space": "s"},
                  bugs=[{"line": 1, "label": "blocks the loop", "fails": "rule: blocking_call_in_async"}])
    assert QuestionContent.model_validate(question(**review)).kind == "review"
    review["bugs"] = [{"line": 1, "label": "x", "fails": "no such check"}]
    with pytest.raises(ValidationError, match="unknown"):
        QuestionContent.model_validate(question(**review))
    with pytest.raises(ValidationError, match="lists its planted bugs"):
        QuestionContent.model_validate(question(**{**review, "bugs": []}))


def test_scenario_shapes():
    with pytest.raises(ValidationError, match="exactly one request"):
        lab_of([scenario("cnc", [get("/a", status=200), get("/b", status=200)], concurrent=2)])
    with pytest.raises(ValidationError, match="concurrent > 1"):
        lab_of([scenario("cnc", [get("/a", status=200)], status_counts={"200": 1})])
    with pytest.raises(ValidationError, match="at least one check"):
        lab_of([scenario("cnc", [{"request": {"path": "/a"}, "expect": {}}])])


# ── lesson schema (WO-B01) ──
LESSON = CONTENT / "networking" / "m4-http" / "http-wire.lesson.yaml"


def lesson(**over):
    d = deepcopy(yaml.safe_load(LESSON.read_text()))
    d.update(track="backend", id=d["id"].replace(d["id"].split("-m")[0], "backend", 1), module="backend-" + d["module"].split("-", 1)[1])
    d["id"] = d["module"] + "-" + d["id"].split("-", 2)[2]
    d["tier"] = "B" if d["tier"] == "C" else d["tier"]
    d.update(over)
    return d


LOOP = {
    "lifecycle": "validation",
    "annotated_example": {"title": "Checkout", "domain": "e-commerce checkout",
                          "lines": [{"code": f"x{i} = {i}", "note": "why" if i % 2 == 0 else None} for i in range(10)]},
    "docs_card": {"title": "Pydantic", "as_of": "2026-12",
                  "entries": [{"signature": "Field(min_length=1)", "url": "https://docs.pydantic.dev/latest/api/fields/"}]},
}


PRACTICE = {"signals": "TODO(owner)", "patterns": ["a"], "asked": ["t", "r"], "first": "t",
            "labs": {"transfer": "t", "review": "r"}}


def test_loop_fields_need_each_other_and_the_backend_track():
    base = lesson()
    LessonV3.model_validate({**base, **LOOP, "practice": PRACTICE})  # the full loop is accepted
    with pytest.raises(ValidationError, match="together"):
        LessonV3.model_validate({**base, "lifecycle": "validation", "docs_card": LOOP["docs_card"]})
    with pytest.raises(ValidationError, match="backend track"):
        LessonV3.model_validate({**base, "track": "networking", **LOOP, "practice": PRACTICE})
    with pytest.raises(ValidationError):
        LessonV3.model_validate({**base, **LOOP, "lifecycle": "nowhere", "practice": PRACTICE})


def test_annotated_example_and_docs_card_limits():
    from app.curriculum_schema import AnnotatedExample, DocsEntry
    lines = [{"code": "x = 1", "note": None}] * 9
    with pytest.raises(ValidationError, match="at least one per 3"):
        AnnotatedExample(title="t", domain="some domain", lines=lines)
    with pytest.raises(ValidationError, match="max_length|at most"):
        AnnotatedExample(title="t", domain="some domain", lines=[{"code": "x" * 65, "note": "n"}] * 9)
    with pytest.raises(ValidationError, match="official-docs"):
        DocsEntry(signature="f()", url="https://stackoverflow.com/q/1")
    DocsEntry(signature="f()", url="https://fastapi.tiangolo.com/tutorial/")


# ── WO-B05 § A1: FakeRedis flags, getdel, and redis.exceptions ──
def test_fakeredis_expire_flags_getdel_set_options_and_exceptions():
    code = '''
import redis.asyncio as redis
from redis.exceptions import RedisError, ConnectionError, TimeoutError, ResponseError
from fastapi import FastAPI

app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.get("/a1")
async def a1():
    await r.set("k", "v1")
    nx_ok = await r.expire("k", 10, nx=True)
    nx_fail = await r.expire("k", 20, nx=True)
    xx_ok = await r.expire("k", 15, xx=True)
    await r.set("noexp", "x")
    xx_fail = await r.expire("noexp", 10, xx=True)
    gt_noexp = await r.expire("noexp", 10, gt=True)  # no expiry = infinite -> gt is False
    lt_noexp = await r.expire("noexp", 10, lt=True)  # lt against infinite -> True
    gt_ok = await r.expire("k", 30, gt=True)
    gt_fail = await r.expire("k", 5, gt=True)
    lt_ok = await r.expire("k", 12, lt=True)
    lt_fail = await r.expire("k", 50, lt=True)
    try:
        await r.expire("k", 10, nx=True, xx=True)
        conflict_err = False
    except ValueError:
        conflict_err = True

    old = await r.set("k", "v2", get=True, keepttl=True)
    ttl_kept = await r.ttl("k")
    popped = await r.getdel("k")
    popped_missing = await r.getdel("k")
    gone = await r.get("k")
    nx_get = await r.set("txt_k", "v_old")
    nx_get_existing = await r.set("txt_k", "v_new", nx=True, get=True)

    await r.set("txt", "abc")
    try:
        await r.incr("txt")
        incr_err = ""
    except ResponseError as exc:
        incr_err = str(exc)

    subclasses_ok = all(issubclass(c, RedisError) for c in (ConnectionError, TimeoutError, ResponseError))
    return {
        "nx_ok": nx_ok, "nx_fail": nx_fail, "xx_ok": xx_ok, "xx_fail": xx_fail,
        "gt_noexp": gt_noexp, "lt_noexp": lt_noexp, "gt_ok": gt_ok, "gt_fail": gt_fail,
        "lt_ok": lt_ok, "lt_fail": lt_fail, "conflict_err": conflict_err,
        "old": old, "ttl_kept": ttl_kept, "popped": popped, "popped_missing": popped_missing,
        "gone": gone, "nx_get": nx_get, "nx_get_existing": nx_get_existing,
        "incr_err": incr_err, "subclasses_ok": subclasses_ok,
    }
'''
    want = {
        "nx_ok": True, "nx_fail": False, "xx_ok": True, "xx_fail": False,
        "gt_noexp": False, "lt_noexp": True, "gt_ok": True, "gt_fail": False,
        "lt_ok": True, "lt_fail": False, "conflict_err": True,
        "old": "v1", "ttl_kept": 12, "popped": "v2", "popped_missing": None,
        "gone": None, "nx_get": True, "nx_get_existing": "v_old",
        "incr_err": "value is not an integer or out of range", "subclasses_ok": True,
    }
    res = run(code, lab_of([scenario("fakeredis-a1", [get("/a1", status=200, json_equals=want)])]))
    assert res["results"][0]["passed"], res["results"][0]["actual"]


# ── WO-B05 § A2: Deterministic fault injection ──
def test_fault_injection_drop_fail_after_pipeline_and_nth_times():
    code = '''
import redis.asyncio as redis
from redis.exceptions import ConnectionError
from fastapi import FastAPI

app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.post("/drop-retry")
async def drop_retry():
    n = await r.incr("c")
    try:
        await r.expire("c", 60)
    except ConnectionError:
        await r.expire("c", 60)
    return {"n": n, "ttl": await r.ttl("c")}

@app.post("/fail-after")
async def fail_after():
    try:
        await r.incr("fa")
        raised = False
    except ConnectionError:
        raised = True
    return {"raised": raised, "val": await r.get("fa")}

@app.post("/pipe-drop")
async def pipe_drop():
    try:
        async with r.pipeline() as pipe:
            pipe.incr("p")
            pipe.expire("p", 30)
            await pipe.execute()
        raised = False
    except ConnectionError:
        raised = True
    return {"raised": raised, "val": await r.get("p")}

@app.post("/pipe-fail-after")
async def pipe_fail_after():
    try:
        async with r.pipeline() as pipe:
            pipe.incr("pf")
            pipe.expire("pf", 30)
            await pipe.execute()
        raised = False
    except ConnectionError:
        raised = True
    return {"raised": raised, "val": await r.get("pf"), "ttl": await r.ttl("pf")}

@app.post("/window")
async def window():
    outcomes = []
    for _ in range(4):
        try:
            outcomes.append(await r.incr("w"))
        except ConnectionError:
            outcomes.append("err")
    return {"outcomes": outcomes}
'''
    lab = lab_of([
        scenario(
            "drop then retry",
            [{"request": {"method": "POST", "path": "/drop-retry"},
              "expect": {"status": 200, "json_equals": {"n": 1, "ttl": 60}}}],
            faults=[{"command": "expire", "mode": "drop", "nth": 1, "times": 1}],
            redis={"c": "1"},
            redis_ttl={"c": 60},
        ),
        scenario(
            "fail_after applies command",
            [{"request": {"method": "POST", "path": "/fail-after"},
              "expect": {"status": 200, "json_equals": {"raised": True, "val": "1"}}}],
            faults=[{"command": "incr", "mode": "fail_after", "nth": 1, "times": 1}],
            redis={"fa": "1"},
        ),
        scenario(
            "pipeline drop applies nothing",
            [{"request": {"method": "POST", "path": "/pipe-drop"},
              "expect": {"status": 200, "json_equals": {"raised": True, "val": None}}}],
            faults=[{"command": "expire", "mode": "drop", "nth": 1, "times": 1}],
            redis={},
        ),
        scenario(
            "pipeline fail_after applies all",
            [{"request": {"method": "POST", "path": "/pipe-fail-after"},
              "expect": {"status": 200, "json_equals": {"raised": True, "val": "1", "ttl": 30}}}],
            faults=[{"command": "expire", "mode": "fail_after", "nth": 1, "times": 1}],
            redis={"pf": "1"},
            redis_ttl={"pf": 30},
        ),
        scenario(
            "nth and times window",
            [{"request": {"method": "POST", "path": "/window"},
              "expect": {"status": 200, "json_equals": {"outcomes": [1, "err", "err", 2]}}}],
            faults=[{"command": "incr", "mode": "drop", "nth": 2, "times": 2}],
            redis={"w": "2"},
        ),
    ])
    res = run(code, lab)
    for r in res["results"]:
        assert r["passed"], f"scenario {r['index']} failed: {r['actual']}"

    # Validator rejects unknown command and >3 faults
    with pytest.raises(ValidationError):
        lab_of([scenario("bad cmd", [get("/a", status=200)], faults=[{"command": "eval", "mode": "drop"}])])
    with pytest.raises(ValidationError):
        lab_of([scenario("too many", [get("/a", status=200)], faults=[{"command": "get", "mode": "drop"}] * 4)])


# ── WO-B05 § A3: labclock virtual clock ──
def test_labclock_follows_advance_and_resets_between_scenarios():
    code = '''
import labclock
import redis.asyncio as redis
from fastapi import FastAPI

app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.get("/now")
async def now():
    await r.set("seen", str(labclock.now()), ex=10)
    return {"t": labclock.now(), "ttl": await r.ttl("seen")}
'''
    lab = lab_of([
        scenario("clock moves", [
            get("/now", status=200, json_equals={"t": 0.0, "ttl": 10}),
            {"advance": 5},
            get("/now", status=200, json_equals={"t": 5.0, "ttl": 10}),
            {"advance": 7},
            get("/now", status=200, json_equals={"t": 12.0, "ttl": 10}),
        ]),
        scenario("clock resets", [
            get("/now", status=200, json_equals={"t": 0.0, "ttl": 10}),
        ]),
    ])
    res = run(code, lab)
    assert [r["passed"] for r in res["results"]] == [True, True], res


# ── WO-B05 § A4: status_in and headers_match ──
def test_status_in_and_headers_match_expectations():
    code = '''
import secrets
from fastapi import FastAPI
from fastapi.responses import JSONResponse

app = FastAPI()

@app.post("/login", status_code=201)
async def login():
    sid = secrets.token_hex(16)
    return JSONResponse(
        {"ok": True},
        status_code=201,
        headers={"Set-Cookie": f"sid={sid}; HttpOnly; Secure; SameSite=Lax; Max-Age=3600"},
    )
'''
    pat = r"sid=[0-9a-f]{32}; HttpOnly; Secure; SameSite=Lax; Max-Age=3600"
    ok_lab = lab_of([
        scenario("cookie match", [
            {"request": {"method": "POST", "path": "/login"},
             "expect": {"status_in": [200, 201], "headers_match": {"set-cookie": pat}}},
        ]),
    ])
    assert run(code, ok_lab)["results"][0]["passed"]

    bad_status = lab_of([
        scenario("wrong status_in", [
            {"request": {"method": "POST", "path": "/login"},
             "expect": {"status_in": [200, 204]}},
        ]),
    ])
    res_st = run(code, bad_status)["results"][0]
    assert not res_st["passed"] and "status in [200, 204]" in res_st["actual"]

    # fullmatch rejects trailing garbage or wrong prefix
    bad_hdr = lab_of([
        scenario("partial regex fails", [
            {"request": {"method": "POST", "path": "/login"},
             "expect": {"headers_match": {"set-cookie": r"sid=[0-9a-f]{32}"}}},
        ]),
    ])
    res_hdr = run(code, bad_hdr)["results"][0]
    assert not res_hdr["passed"] and "matching" in res_hdr["actual"]

    # Schema checks: status + status_in exclusive, empty status_in, bad regex, >120 chars
    with pytest.raises(ValidationError, match="mutually exclusive"):
        lab_of([scenario("both", [get("/a", status=200, status_in=[200])])])
    with pytest.raises(ValidationError, match="must not be empty"):
        lab_of([scenario("empty", [get("/a", status_in=[])])])
    with pytest.raises(ValidationError, match="invalid regex"):
        lab_of([scenario("badre", [get("/a", headers_match={"x-a": "[unclosed"})])])
    with pytest.raises(ValidationError, match="120"):
        lab_of([scenario("longre", [get("/a", headers_match={"x-a": "a" * 121})])])


def test_b05a_set_clears_ttl_without_keepttl_and_faults_are_deterministic():
    code = '''
import redis.asyncio as redis
from redis.exceptions import ConnectionError
from fastapi import FastAPI

app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.post("/clear-ttl")
async def clear_ttl():
    await r.set("k", "1", ex=30)
    old = await r.set("k", "2", get=True)  # no keepttl -> clears expiry
    ttl_after = await r.ttl("k")
    async with r.pipeline() as pipe:
        pipe.set("pk", "pv")
        pipe.getdel("pk")
        pipe_res = await pipe.execute()
    return {"old": old, "ttl_after": ttl_after, "pipe_res": pipe_res}

@app.post("/faulty")
async def faulty():
    try:
        await r.incr("fc")
        return {"ok": True}
    except ConnectionError:
        return {"ok": False}
'''
    lab = lab_of([
        scenario("clear ttl", [
            {"request": {"method": "POST", "path": "/clear-ttl"},
             "expect": {"status": 200, "json_equals": {"old": "1", "ttl_after": -1, "pipe_res": [True, "pv"]}}},
        ]),
        scenario("deterministic faults", [
            {"request": {"method": "POST", "path": "/faulty"}, "expect": {"status": 200, "json_equals": {"ok": False}}},
            {"request": {"method": "POST", "path": "/faulty"}, "expect": {"status": 200, "json_equals": {"ok": True}}},
        ], faults=[{"command": "incr", "mode": "drop", "nth": 1, "times": 1}], redis={"fc": "1"}),
    ])
    r1 = run(code, lab)
    r2 = run(code, lab)
    assert [x["passed"] for x in r1["results"]] == [True, True]
    for a, b in zip(r1["results"], r2["results"]):
        a_cmp = {k: v for k, v in a.items() if k != "runtime_ms"}
        b_cmp = {k: v for k, v in b.items() if k != "runtime_ms"}
        a_cmp["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in a_cmp.get("http", [])]
        b_cmp["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in b_cmp.get("http", [])]
        assert a_cmp == b_cmp


# ── WO-B03 § 1.2: structured problems[], heartbeat, and http step/ms ──
def test_structured_problems_heartbeat_rule_and_http_step_ms():
    bad = '''
import time
import redis.asyncio as redis
from fastapi import FastAPI
from fastapi.responses import JSONResponse

app = FastAPI()
r = redis.Redis(decode_responses=True)

@app.get("/ping")
async def ping():
    time.sleep(0.05)
    await r.set("c", "10")
    return JSONResponse({"owner": "Asha", "password_hash": "secret"}, status_code=200, headers={"X-Debug": "1"})
'''
    lab = lab_of([
        scenario("all diffs", [
            get("/ping", status=201, json_subset={"owner": "Asha", "balance": 500},
                json_lacks=["password_hash"], headers={"Location": "/wallets/1"}, header_absent=["X-Debug"]),
        ], min_heartbeat=50, redis={"c": "3"}, redis_ttl={"c": 60}),
    ], rules=["blocking_call_in_async"])
    res = run(bad, lab)["results"]
    r0 = res[0]
    assert not r0["passed"]
    kinds = {p["kind"] for p in r0["problems"]}
    assert kinds == {"status", "json_subset", "json_lacks", "header", "header_absent", "heartbeat", "redis", "redis_ttl"}
    assert r0["heartbeat"]["needed"] == 50 and r0["heartbeat"]["ticks"] < 50
    assert r0["http"][0]["step"] == 1 and isinstance(r0["http"][0]["ms"], float) and r0["http"][0]["ms"] >= 0
    subset_p = next(p for p in r0["problems"] if p["kind"] == "json_subset")
    assert subset_p["missing"] == {"balance": 500}
    # Rule result carries structured rule problem
    r1 = res[1]
    assert not r1["passed"]
    assert r1["problems"] == [{"kind": "rule", "rule": "blocking_call_in_async", "line": 12,
                               "message": "`time.sleep()` blocks the event loop inside `async def ping`"}]
    assert r1["heartbeat"] is None


def test_http_entries_report_non_negative_float_ms():
    code = '''
from fastapi import FastAPI
app = FastAPI()

@app.get("/ok")
async def ok():
    return {"ok": True}
'''
    lab = lab_of([
        scenario("two sequential steps", [get("/ok", status=200), get("/ok", status=200)]),
        scenario("two concurrent requests", [get("/ok", status=200)], concurrent=2, status_counts={"200": 2}),
    ])
    res = run(code, lab)["results"]
    assert len(res[0]["http"]) == 2
    assert len(res[1]["http"]) == 2
    for r in res:
        for idx, h in enumerate(r["http"], 1):
            assert h["step"] == idx
            assert isinstance(h["ms"], float) and h["ms"] >= 0.0


# ── WO-B03 step 2: hidden scenarios, review.base_code, typed checks, lifecycle_note, Practice.asked ──
def test_schema_hidden_review_typed_check_and_lab_practice_rules():
    # Hidden scenarios: <= half hidden and >= 1 visible
    Lab.model_validate({
        "domain": "fintech wallet",
        "scenarios": [scenario("vis", [get("/a", status=200)]), scenario("hid", [get("/b", status=200)], hidden=True)],
    })
    with pytest.raises(ValidationError, match="half"):
        Lab.model_validate({
            "domain": "fintech wallet",
            "scenarios": [scenario("only hidden", [get("/a", status=200)], hidden=True)],
        })
    with pytest.raises(ValidationError, match="half"):
        Lab.model_validate({
            "domain": "fintech wallet",
            "scenarios": [
                scenario("vis", [get("/a", status=200)]),
                scenario("hid1", [get("/b", status=200)], hidden=True),
                scenario("hid2", [get("/c", status=200)], hidden=True),
            ],
        })

    # review.base_code: bug line must differ from base_code
    base_ok = "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/a')\nasync def a():\n    return {'ok': True}\n"
    broken = base_ok.replace("return {'ok': True}", "import time\n    time.sleep(0.05)\n    return {'ok': True}")
    q_rev = QuestionContent.model_validate(question(
        kind="review",
        starter_code=broken,
        solution={"code": base_ok, "explanation": "e", "time": "t", "space": "s"},
        bugs=[{"line": 5, "label": "blocking", "fails": "ping"}],
        review={"base_code": base_ok},
    ))
    assert q_rev.review.base_code == base_ok

    with pytest.raises(ValidationError, match="does not differ"):
        QuestionContent.model_validate(question(
            kind="review",
            starter_code=broken,
            solution={"code": base_ok, "explanation": "e", "time": "t", "space": "s"},
            bugs=[{"line": 1, "label": "unchanged line", "fails": "ping"}],
            review={"base_code": base_ok},
        ))

    # Lesson schema: lifecycle_note <= 25 words, typed check, Practice.asked == [transfer, review]
    from app.curriculum_schema import Check, grade_typed_check
    base = lesson()
    typed_chk = {"prompt": "Header?", "typed": {"accept": [r"retry-after"], "show": "Retry-After"}, "explanation": "ex"}
    LessonV3.model_validate({
        **base,
        **LOOP,
        "lifecycle_note": "Runs right before the handler.",
        "checks": [base["checks"][0], typed_chk],
        "practice": PRACTICE,
    })
    assert grade_typed_check(typed_chk["typed"], "  RETRY-AFTER  ") is True
    assert grade_typed_check(typed_chk["typed"], "x-other") is False

    # Typed show must match accept
    with pytest.raises(ValidationError, match="typed.show"):
        Check.model_validate({"prompt": "Header?", "typed": {"accept": [r"retry-after"], "show": "Cache-Control"}, "explanation": "ex"})

    # At most one typed check per lesson
    with pytest.raises(ValidationError, match="at most one typed check"):
        LessonV3.model_validate({**base, **LOOP, "checks": [typed_chk, typed_chk], "practice": PRACTICE})

    # Practice.asked without labs needs 3..6; with labs needs [transfer, review]
    with pytest.raises(ValidationError, match=r"\[labs\.transfer, labs\.review\]"):
        LessonV3.model_validate({**base, **LOOP, "practice": {**PRACTICE, "asked": ["t", "r", "extra"]}})
    with pytest.raises(ValidationError, match="3-6"):
        LessonV3.model_validate({**base, "practice": {"signals": "TODO(owner)", "patterns": ["a"], "asked": ["a", "b"], "first": "a"}})


# ── WO-B03 step 3: GET /api/questions/{slug} lab_view & lab_context ──
def test_question_detail_lab_view_and_context_redacts_hidden_and_unsolved_bugs(client):
    from app.db import SessionLocal
    from app.models import LearningModule, Lesson, Progress, Question, Submission, Draft

    q_slug = "test-b03a-review-lab"
    l_id = "backend-m99-b03a-test"
    m_id = "backend-m99"
    base_code = "from fastapi import FastAPI\napp = FastAPI()\n@app.get('/ok')\nasync def ok():\n    return {'ok': True}\n"
    broken_code = base_code.replace("return {'ok': True}", "return {'ok': False}")
    q_data = question(
        slug=q_slug,
        lc=9901,
        kind="review",
        starter_code=broken_code,
        solution={"code": base_code, "explanation": "e", "time": "t", "space": "s"},
        bugs=[{"line": 5, "label": "wrong boolean", "fails": "visible"}],
        review={"base_code": base_code},
        lab={
            "domain": "fintech wallet",
            "fixtures": ["fake_redis"],
            "scenarios": [
                scenario("visible", [get("/ok", status=200, json_equals={"ok": True})]),
                scenario("secret edge", [get("/ok", status=200)], hidden=True),
            ],
            "rules": ["blocking_call_in_async"],
        },
    )
    validated_q = QuestionContent.model_validate(q_data).model_dump()
    docs_card = {"title": "FastAPI", "as_of": "2026-12", "entries": [{"signature": "@app.get('/')", "url": "https://fastapi.tiangolo.com/"}]}

    with SessionLocal() as s:
        s.add(LearningModule(id=m_id, citadel_id="backend", title="M99", summary="S", position=99, cue_card={}))
        s.add(Lesson(
            id=l_id, module_id=m_id, title="B03a Test", summary="S", position=1,
            content={"format": "v3", "checks": [], "docs_card": docs_card,
                     "practice": {"asked": ["other", q_slug], "first": "other", "labs": {"transfer": "other", "review": q_slug}}},
        ))
        s.add(Question(
            slug=q_slug, lc=9901, title="Test B03a Review", difficulty="Medium",
            world_id=1, position=999, citadel_id="backend_apis", brick_layer=1,
            runner_type="fastapi_lab", visualizer="http", patterns=[], content=validated_q,
        ))
        s.commit()

    try:
        res = client.get(f"/api/questions/{q_slug}")
        assert res.status_code == 200, res.text
        body = res.json()
        lv = body["lab_view"]
        assert lv["kind"] == "review"
        assert lv["bugs"] is None
        assert lv["base_code"] == base_code
        assert lv["scenarios"][0]["hidden"] is False and "steps" in lv["scenarios"][0]
        assert lv["scenarios"][1] == {"name": "secret edge", "hidden": True}
        assert "steps" not in lv["scenarios"][1]
        # Content copy also must not leak bugs or hidden scenario steps before solve
        assert "bugs" not in body["content"]
        assert "steps" not in body["content"]["lab"]["scenarios"][1]
        assert body["lab_context"] == {"lesson_id": l_id, "role": "review", "docs_card": docs_card}

        # Run passing solution -> hidden scenario omits http details, bugs revealed on subsequent GET
        run_res = client.post(f"/api/questions/{q_slug}/run", json={"code": base_code})
        assert run_res.status_code == 200, run_res.text
        run_body = run_res.json()
        assert run_body["passed"] is True
        assert run_body["results"][1]["http"] == []

        after = client.get(f"/api/questions/{q_slug}").json()
        assert after["lab_view"]["bugs"] == [{"line": 5, "label": "wrong boolean", "fails": "visible"}]
    finally:
        with SessionLocal() as s:
            for model, filt in (
                (Submission, {"question_slug": q_slug}),
                (Draft, {"question_slug": q_slug}),
                (Progress, {"question_slug": q_slug}),
            ):
                for row in s.query(model).filter_by(**filt):
                    s.delete(row)
            s.flush()
            for model, pk in ((Question, q_slug), (Lesson, l_id), (LearningModule, m_id)):
                row = s.get(model, pk)
                if row:
                    s.delete(row)
            s.commit()



