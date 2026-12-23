"""Phase 4: the browser runner's Python side and the endpoint that records its runs.

Pyodide isn't installed here, so these tests run browser_entry.py in CPython set up like Pyodide:
starting a thread raises "can't start new thread" and there is no interval timer.
scripts/check_browser_parity.py compares the same set-up against the server runners on every
DSA and practical question.
"""

import asyncio
import json
import threading
import time
from pathlib import Path

import pytest
import yaml

from app.runner import browser_entry, harness, program_trace
from app.runner.dispatcher import dispatch_run

CONTENT = Path(__file__).resolve().parents[2] / "content" / "questions"


@pytest.fixture
def pyodide_like(monkeypatch):
    def no_thread(self):
        raise RuntimeError("can't start new thread")

    monkeypatch.setattr(threading.Thread, "start", no_thread)
    monkeypatch.setitem(harness._TIMER, "ok", False)


def browser(**payload) -> dict:
    return json.loads(asyncio.run(browser_entry.run(json.dumps(payload))))


def question(slug: str) -> dict:
    return yaml.safe_load(next(CONTENT.glob(f"*/{slug}.yaml")).read_text())


def same(server: dict, local: dict) -> None:
    assert [(r["passed"], r["actual"]) for r in server["results"]] == [(r["passed"], r["actual"]) for r in local["results"]]
    assert (server["trace"] or {}).get("test_index") == (local["trace"] or {}).get("test_index")
    skeleton = [[(s["event"], s["line"], s["func"]) for s in (out["trace"] or {}).get("steps", [])] for out in (server, local)]
    assert skeleton[0] == skeleton[1]


def test_dsa_question_matches_the_server(pyodide_like):
    q = question("leaders-in-an-array")
    for code in (q["solution"]["code"], q["starter_code"]):
        server = dispatch_run("python_trace", code, {}, q["function"], q["tests"], trace_test_index=0,
                              max_steps=200, auto_first_failure=True)
        local = browser(runner_type="python_trace", code=code, function=q["function"], tests=q["tests"],
                        trace_test_index=0, max_steps=200, auto_first_failure=True)
        same(server, local)
        assert local["fatal_error"] is None


def test_practical_question_with_pandas_matches_the_server(pyodide_like):
    q = question("pandas-groupby-aggregations")
    code = q["solution"]["code"]
    assert "pd." in code
    server = dispatch_run("python_practical", code, {}, q["function"], q["tests"], trace_test_index=0,
                          max_steps=200, auto_first_failure=True)
    local = browser(runner_type="python_practical", code=code, function=q["function"], tests=q["tests"],
                    trace_test_index=0, max_steps=200, auto_first_failure=True)
    same(server, local)
    assert all(r["passed"] for r in local["results"])


def test_async_target_is_awaited_not_run_with_asyncio_run(pyodide_like, monkeypatch):
    def no_asyncio_run(*_a, **_k):  # Pyodide without stack switching
        raise RuntimeError("asyncio.run is not available")

    code = "import asyncio\nasync def solve(n):\n    await asyncio.sleep(0)\n    return n * 2\n"

    async def go():
        monkeypatch.setattr(asyncio, "run", no_asyncio_run)
        return json.loads(await browser_entry.run(json.dumps({
            "runner_type": "python_practical", "code": code, "function": {"name": "solve"},
            "tests": [{"args": [2], "expected": 4}], "trace_test_index": 0})))

    loop = asyncio.new_event_loop()
    try:
        out = loop.run_until_complete(go())
    finally:
        loop.close()
    assert out["results"][0]["passed"]
    assert [s["event"] for s in out["trace"]["steps"]] == ["call", "line", "suspend", "resume", "line", "return"]


def test_step_cap_holds_without_a_watchdog_thread(pyodide_like):
    out = browser(runner_type="python_practical", code="def solve(n):\n    i = 0\n    for _ in range(n):\n        i += 1\n    return i\n",
                  function={"name": "solve"}, tests=[{"args": [10_000], "expected": 10_000}], trace_test_index=0, max_steps=200)
    assert out["results"][0]["passed"]
    assert out["trace"]["truncated"] and out["trace"]["stopped"] == "steps" and out["trace"]["error"] is None
    assert len(out["trace"]["steps"]) == 200


def test_time_limit_holds_without_a_watchdog_thread(pyodide_like):
    loop = "def spin(n):\n    i = 0\n    while True:\n        i += 1\n"
    ns: dict = {}
    exec(compile(loop, "<user_code>", "exec"), ns)
    start = time.monotonic()
    run = program_trace.trace_function(ns["spin"], (1,), files=("<user_code>",), max_steps=10**9, timeout_s=0.3)
    assert run["error"].startswith("TimeLimit") and time.monotonic() - start < 2


def test_async_time_limit_holds_without_a_watchdog_thread(pyodide_like):
    loop = "import asyncio\nasync def spin(n):\n    while True:\n        await asyncio.sleep(0)\n"
    ns: dict = {}
    exec(compile(loop, "<user_code>", "exec"), ns)
    run = asyncio.run(program_trace.trace_function_async(ns["spin"], (1,), files=("<user_code>",),
                                                          max_steps=10**9, timeout_s=0.3))
    assert run["error"].startswith("TimeLimit") and run["first_error_line"] is None


def test_dsa_tests_still_run_without_an_interval_timer(pyodide_like):
    out = browser(runner_type="python_trace", code="def add(a, b):\n    return a + b\n",
                  function={"name": "add", "params": [{"name": "a", "type": "int"}, {"name": "b", "type": "int"}],
                            "returns": "int"},
                  tests=[{"args": [1, 2], "expected": 3}, {"args": [1, 1], "expected": 3}])
    assert [r["passed"] for r in out["results"]] == [True, False]
    assert out["trace"] is None


def test_big_test_runs_in_a_call_of_its_own(pyodide_like):
    q = question("bubble-sort")
    payload = dict(runner_type="python_trace", code=q["solution"]["code"], function=q["function"], tests=q["tests"],
                   scale={**q["scale"], "reference": q["solution"]["code"]})
    first = browser(**{**payload, "scale": None})
    assert first["results"] and "scale" not in first
    big = browser(**payload, only="scale")
    assert big["results"] == [] and big["scale"]["passed"] and big["scale"]["n"] == q["scale"]["n"]


def test_bad_inputs_are_results_not_crashes(pyodide_like):
    fn = {"name": "solve"}
    for code, kind in (("", "AttributeError"), ("def solve(:\n", "SyntaxError"), ("import socket\n", "SecurityError")):
        assert browser(runner_type="python_practical", code=code, function=fn, tests=[])["compile_error"]["type"] == kind
    out = browser(runner_type="python_practical", code="def solve(s):\n    return s.upper()\n", function=fn,
                  tests=[{"args": ["héllo ✓"], "expected": "HÉLLO ✓"}, {"args": [None], "expected": None}])
    assert out["results"][0]["passed"] and out["results"][1]["error"]["type"] == "AttributeError"
    with pytest.raises(ValueError):
        browser(runner_type="sql_sqlite", code="select 1")


def test_threads_fail_as_a_result_in_the_browser(pyodide_like):
    code = "import threading\ndef solve():\n    t = threading.Thread(target=print)\n    t.start()\n    return 1\n"
    out = browser(runner_type="python_practical", code=code, function={"name": "solve"}, tests=[{"args": [], "expected": 1}])
    assert out["results"][0]["error"]["message"] == "can't start new thread"


def test_a_too_slow_big_test_is_too_slow_without_a_timer(pyodide_like, monkeypatch):
    q = question("bubble-sort")
    real = time.perf_counter
    calls = {"n": 0}

    def slow_clock():  # the learner's big-test call looks 100 s long; nothing else changes
        calls["n"] += 1
        return real() + (100.0 if calls["n"] >= 4 else 0.0)

    monkeypatch.setattr(harness.time, "perf_counter", slow_clock)
    big = browser(runner_type="python_trace", code=q["solution"]["code"], function=q["function"], tests=q["tests"],
                  scale={**q["scale"], "reference": q["solution"]["code"]}, only="scale")
    assert big["scale"]["too_slow"] and not big["scale"]["passed"]


def test_practical_trace_is_its_own_call(pyodide_like):
    q = question("pandas-groupby-aggregations")
    code = q["solution"]["code"]
    first = browser(runner_type="python_practical", code=code, function=q["function"], tests=q["tests"],
                    trace_test_index=None)
    assert first["results"] and first["trace"] is None
    traced = browser(runner_type="python_practical", code=code, function=q["function"], tests=q["tests"],
                     trace_test_index=q.get("visualize_test", 0), max_steps=200, auto_first_failure=True,
                     only="trace", results=first["results"])
    assert set(traced) == {"trace"} and traced["trace"]["steps"]


def test_nan_and_infinity_come_back_as_json(pyodide_like):
    out = browser(runner_type="python_practical", code="def solve():\n    return float('nan')\n",
                  function={"name": "solve"}, tests=[{"args": [], "expected": 1.0}])
    assert out["results"][0]["actual"] is None and not out["results"][0]["passed"]


def test_isolation_undoes_what_a_run_changed(tmp_path):
    # Reloading the runner modules is left out here: this test runs in the test process itself.
    import builtins
    import sys

    limit, path = sys.getrecursionlimit(), list(sys.path)
    with browser_entry._isolated(True, reload_runner=False):
        sys.setrecursionlimit(limit + 123)
        sys.path.append(str(tmp_path))
        builtins.learner_added = 1
    assert sys.getrecursionlimit() == limit and sys.path == path
    assert not hasattr(builtins, "learner_added")


# -- POST /api/questions/<slug>/browser-run ------------------------------------------------------


def test_browser_run_records_progress_like_a_server_run(client):
    q = question("leaders-in-an-array")
    n = len(q["tests"])
    fail = client.post("/api/questions/leaders-in-an-array/browser-run",
                       json={"code": "x", "passed_count": n - 1, "total_count": n}).json()
    assert fail["progress"]["attempts"] == 1 and not fail["progress"]["solved"]
    ok = client.post("/api/questions/leaders-in-an-array/browser-run",
                     json={"code": q["solution"]["code"], "passed_count": n, "total_count": n}).json()
    assert ok["progress"]["solved"] and ok["progress"]["attempts"] == 2
    assert client.get("/api/questions/leaders-in-an-array").json()["drafts"]["main"] == q["solution"]["code"]

    from app.db import SessionLocal
    from app.models import Submission
    with SessionLocal() as s:
        langs = [x.language for x in s.query(Submission).filter_by(question_slug="leaders-in-an-array")]
    assert langs == ["py-browser", "py-browser"]


def test_browser_run_checks_the_counts_and_the_runner(client):
    n = len(question("leaders-in-an-array")["tests"])
    url = "/api/questions/leaders-in-an-array/browser-run"
    assert client.post(url, json={"code": "x", "passed_count": 1, "total_count": n + 1}).status_code == 422
    assert client.post(url, json={"code": "x", "passed_count": n + 1, "total_count": n}).status_code == 422
    assert client.post(url, json={"code": "x", "passed_count": -1, "total_count": n}).status_code == 422
    custom = client.post(url, json={"code": "y", "custom": True, "passed_count": 1, "total_count": 1})
    assert custom.status_code == 200
    broken = client.post(url, json={"code": "def (", "compile_error": True})
    assert broken.status_code == 200 and broken.json()["progress"]["attempts"] == 3  # counted, custom isn't
    sql = next(p for p in CONTENT.glob("*/*.yaml") if "runner_type: sql_sqlite" in p.read_text())
    slug = yaml.safe_load(sql.read_text())["slug"]
    r = client.post(f"/api/questions/{slug}/browser-run", json={"code": "select 1", "passed_count": 0, "total_count": 0})
    assert r.status_code in (400, 409)  # 409 if its lessons come first; either way nothing runs


def test_browser_run_is_paused_on_the_hosted_site(client, monkeypatch):
    # Until the owner turns the browser runner on there: a post alone must not mark a question solved.
    from uuid import uuid4

    from app.auth import optional_student
    from app.config import settings
    from app.main import app

    q = question("bubble-sort")
    n = len(q["tests"])
    monkeypatch.setattr(settings, "app_mode", "hosted")
    app.dependency_overrides[optional_student] = lambda: str(uuid4())
    try:
        assert client.post("/api/questions/bubble-sort/run", json={"code": "x"}).status_code == 503
        r = client.post("/api/questions/bubble-sort/browser-run",
                        json={"code": q["solution"]["code"], "passed_count": n, "total_count": n})
        assert r.status_code == 503
    finally:
        app.dependency_overrides.pop(optional_student, None)


def test_a_file_that_fails_to_load_is_recorded_not_rejected(client):
    # A practical file that raises while it loads ends with fatal_error and no test results.
    q = next(yaml.safe_load(p.read_text()) for p in sorted(CONTENT.glob("*/*.yaml"))
             if "runner_type: python_practical" in p.read_text())
    out = browser(runner_type="python_practical", code="x = 1 / 0\n", function=q["function"], tests=q["tests"])
    assert out["results"] == [] and out["fatal_error"]["type"] == "ZeroDivisionError"
    r = client.post(f"/api/questions/{q['slug']}/browser-run",
                    json={"code": "x = 1 / 0", "fatal_error": True, "passed_count": 0, "total_count": 0})
    assert r.status_code in (200, 409)  # 409 only if its lessons come first
    if r.status_code == 200:
        assert not r.json()["progress"]["solved"]


@pytest.mark.parametrize("slug", ["reverse-linked-list", "lru-cache", "merge-k-sorted-lists",
                                  "intersection-of-two-linked-lists"])
def test_long_chains_are_unlinked_after_the_big_test(pyodide_like, monkeypatch, slug):
    """Pyodide's stack overflows when a chain of a few thousand nodes is dropped in one go."""
    monkeypatch.setattr(harness, "UNLINK_NODES", True)
    seen = []
    release = harness.release_nodes

    def spy():
        nodes = [o for o in harness._held.values() if hasattr(o, "next")]
        release()
        seen.append((len(nodes), any(vars(o) for o in nodes), len(harness._held)))

    monkeypatch.setattr(harness, "release_nodes", spy)
    q = question(slug)
    big = browser(runner_type="python_trace", code=q["solution"]["code"], function=q["function"], tests=q["tests"],
                  scale={**q["scale"], "reference": q["solution"]["code"]}, only="scale")
    assert big["scale"]["passed"] and not big["scale"]["too_slow"]
    held, still_linked, left = seen[0]
    assert held > 1000 and not still_linked and left == 0


def test_nodes_kept_between_tests_keep_their_links(pyodide_like, monkeypatch):
    monkeypatch.setattr(harness, "UNLINK_NODES", True)
    code = ("class Meta(type):\n    pass\nclass Box(metaclass=Meta):\n    def __init__(self, v):\n        self.v = v\n"
            "SHARED = Box(7)\nclass Solution:\n    def f(self, x):\n        return SHARED.v + x\n")
    out = browser(runner_type="python_trace", code=code,
                  function={"name": "f", "params": [{"name": "x", "type": "int"}], "returns": "int"},
                  tests=[{"args": [1], "expected": 8}, {"args": [2], "expected": 9}])
    assert [r["passed"] for r in out["results"]] == [True, True]
