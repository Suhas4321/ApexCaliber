"""World 13 (Python internals) labs, Phase 8 retrofit: each reference passes, the starter and a
classic wrong answer fail, the traced test fits the learner step cap and does not change with the
hash seed, and bad input comes back as a result, never a 500 (owner rule 4)."""

import json
import re
from pathlib import Path
from uuid import uuid4

import pytest
import yaml

from app.runner.dispatcher import dispatch_run
from app.services.content_loader import read_question_content

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / "content" / "questions" / "13-python-internals"
LEARNER_MAX_STEPS = 200  # the step cap of a learner's run (routers/questions.py)

_TRANSACTION = """class Transaction:
    def __init__(self, target):
        self.target = target
    def __enter__(self):
        self.snapshot = {snapshot}
        return self.target
    def __exit__(self, exc_type, exc_val, exc_tb):
        if exc_type is not None:
{restore}
            return True
        return False

class Solution:
    def simulate_transaction(self, initial_state, operations):
        state = initial_state.copy()
        with Transaction(state) as txn:
            for op in operations:
                if op["op"] == "set":
                    txn[op["key"]] = op["val"]
                elif op["op"] == "delete":
                    txn.pop(op["key"], None)
                elif op["op"] == "abort":
                    raise RuntimeError(op.get("reason"))
        return state
"""

# The bug the lab is about: an explicit None gets a fresh list, but every call that leaves store
# out shares the one default list. Only the second call that leaves store out can catch it.
_SHARED_DEFAULT = """class Solution:
    def append_record(self, record, store=[]):
        if store is None:
            store = []
        store.append(record.copy())
        return store
"""

# slug -> classic wrong answers; each must fail at least one test.
WRONG = {
    "mutability-and-default-args": [
        # store=[] with no None check: an explicit None already crashes.
        """class Solution:
    def append_record(self, record, store=[]):
        store.append(record.copy())
        return store
""",
        _SHARED_DEFAULT,
    ],
    "custom-context-manager": [
        # The snapshot is the same dict, so clear() empties it too.
        _TRANSACTION.format(snapshot="self.target",
                            restore="            self.target.clear()\n            self.target.update(self.snapshot)"),
        # Restore with update() alone: a key the transaction added survives the rollback.
        _TRANSACTION.format(snapshot="self.target.copy()", restore="            self.target.update(self.snapshot)"),
    ],
    "generators-memory-streaming": [
        # Matches the text "500" instead of the 5xx range, so a 504 is lost.
        """class Solution:
    def parse_error_logs(self, raw_lines):
        out = []
        for raw in raw_lines:
            parts = raw.split()
            if parts and " 500 " in raw:
                out.append({"status": int(parts[1]), "path": parts[2], "latency": int(parts[3])})
        return out
""",
        # Keeps status and latency as strings.
        """class Solution:
    def parse_error_logs(self, raw_lines):
        rows = (line.split() for line in raw_lines if line.strip())
        return [{"status": p[1], "path": p[2], "latency": p[3]} for p in rows if p[1].startswith("5")]
""",
    ],
    # Every strategy built with a plain loop closure: the late-binding trap everywhere.
    "python-closures-late-binding": ["""class Solution:
    def evaluate_closure_binding(self, multipliers, value, method):
        funcs = [lambda x: x * m for m in multipliers]
        return [f(value) for f in funcs]
"""],
    # Sleeps after the last attempt too.
    "retry-backoff-injected-sleep": ["""class Solution:
    def execute_retry_workflow(self, failures_before_success, max_attempts, initial_delay, backoff_factor):
        log, attempts, delay = [], 0, initial_delay
        while attempts < max_attempts:
            attempts += 1
            if attempts <= failures_before_success:
                log.append(round(delay, 2))
                delay *= backoff_factor
            else:
                return {"success": True, "attempts": attempts, "delays": log, "result": "Success"}
        return {"success": False, "attempts": attempts, "delays": log, "result": None}
"""],
    # Backoff off by one: 2 ** attempt starts at 2, not 1.
    "retry-with-backoff-decorator": ["""import functools

class Solution:
    def execute_resilient_call(self, attempts_needed, max_retries):
        calls = 0
        def flaky():
            nonlocal calls
            calls += 1
            if calls < attempts_needed:
                raise ConnectionError("drop")
            return "SUCCESS"
        def retry(max_attempts):
            def decorator(fn):
                @functools.wraps(fn)
                def wrapper():
                    delays = []
                    for attempt in range(1, max_attempts + 1):
                        try:
                            fn()
                            return {"success": True, "attempts": attempt, "delays": delays}
                        except ConnectionError:
                            delays.append(2 ** attempt)
                    return {"success": False, "attempts": max_attempts, "delays": delays}
                return wrapper
            return decorator
        return retry(max_retries)(flaky)()
"""],
}

# slug -> (args with non-ASCII strings in the data, args of the wrong type)
BAD_ARGS = {
    "mutability-and-default-args": ([{"événement": "connexion", "user": "Zoë 日本"}, None], ["not a dict", 7]),
    "custom-context-manager": ([{"name": "Zoë"}, [{"op": "set", "key": "ville", "val": "Zürich ✓"}]], [42, "abc"]),
    "generators-memory-streaming": ([["2026-10-15T10:00:00 503 /api/日本 7", "2026-10-15T10:00:01 404 /é 1"]], [None]),
    "python-closures-late-binding": ([[2, 3], "é✓", "default_arg"], ["abc", "x", "late_binding"]),
    "retry-backoff-injected-sleep": (["二", 3, 1.0, 2.0], [None, "three", [], {}]),
    "retry-with-backoff-decorator": (["три", 3], [None, "x"]),
}

# These labs take only numbers, so their non-ASCII string stands where a number goes: a wrong type too.
NON_ASCII_IS_A_WRONG_TYPE = {"retry-backoff-injected-sleep", "retry-with-backoff-decorator"}

ADDRESS = re.compile(r"0x[0-9a-fA-F]{4,}")


def _stable(node):
    """A trace without what changes on every run: memory addresses in reprs and each step's `ms`."""
    if isinstance(node, str):
        return ADDRESS.sub("0x…", node)
    if isinstance(node, list):
        return [_stable(x) for x in node]
    if isinstance(node, dict):
        return {k: _stable(v) for k, v in node.items() if k != "ms"}
    return node


def _load(slug: str):
    path = FOLDER / f"{slug}.yaml"
    return read_question_content(path, slug, yaml.safe_load(path.read_text())["lc"])


def _run(content, code: str, tests=None, trace: int | None = None) -> dict:
    tests = tests if tests is not None else [t.model_dump() for t in content.tests]
    return dispatch_run(
        runner_type="python_practical", code=code, content=content.model_dump(), spec=content.function.model_dump(),
        tests=tests, reference_code=content.solution.code, trace_test_index=trace, visualize=trace is not None,
        max_steps=LEARNER_MAX_STEPS,
    )


def test_every_world_13_lab_is_covered():
    labs = {p.stem for p in FOLDER.glob("*.yaml") if "runner_type: python_practical" in p.read_text()}
    assert labs == set(WRONG) == set(BAD_ARGS)


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_reference_passes_and_wrong_answers_fail(slug):
    content = _load(slug)
    assert all(t.expected is not None for t in content.tests)  # None checks nothing in this runner
    ref = _run(content, content.solution.code)
    assert ref["compile_error"] is None and ref["fatal_error"] is None and ref["results"]
    assert all(r["passed"] for r in ref["results"]), ref["results"]
    for code in [content.starter_code, *WRONG[slug]]:
        res = _run(content, code)
        assert res["results"] and not all(r["passed"] for r in res["results"]), code


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_traced_test_fits_the_learner_cap_and_ignores_the_hash_seed(slug, monkeypatch):
    content = _load(slug)
    seen = set()
    for seed in ("1", "2", "3"):
        monkeypatch.setenv("PYTHONHASHSEED", seed)  # the runner's worker process inherits it
        trace = _run(content, content.solution.code, trace=content.visualize_test)["trace"]
        assert trace["test_index"] == content.visualize_test
        assert not trace["truncated"] and trace["stopped"] is None and trace["error"] is None
        assert 0 < len(trace["steps"]) < LEARNER_MAX_STEPS
        seen.add(json.dumps(_stable(trace), sort_keys=True))
    assert len(seen) == 1


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_bad_input_is_a_result_not_a_crash(slug):
    content = _load(slug)
    for code in ("", "   \n", "def nope(:\n"):  # empty submissions and a syntax error
        res = _run(content, code)
        assert res["fatal_error"] is None and not any(r["passed"] for r in res["results"]), code
        assert res["compile_error"]["message"], code  # no function to call: said in a message
    non_ascii, wrong_type = BAD_ARGS[slug]
    for args in (non_ascii, wrong_type):
        for code in (content.solution.code, content.starter_code):
            res = _run(content, code, tests=[{"args": args, "expected": "?"}], trace=0)
            assert res["compile_error"] is None and res["fatal_error"] is None
            assert len(res["results"]) == 1 and res["results"][0]["passed"] is False
            assert res["trace"] is not None  # the traced run comes back too, crash or not
    ref = _run(content, content.solution.code, tests=[{"args": wrong_type, "expected": "?"}])
    assert ref["results"][0]["error"]["message"]  # a wrong type comes back as an error message
    ref = _run(content, content.solution.code, tests=[{"args": non_ascii, "expected": "?"}])["results"][0]
    if slug in NON_ASCII_IS_A_WRONG_TYPE:
        assert ref["error"]["message"]
    else:  # non-ASCII data is valid input: the reference returns a value, not an error
        assert ref["error"] is None and ref["actual"], ref


def test_the_store_left_out_tests_are_what_catch_a_shared_default():
    content = _load("mutability-and-default-args")
    results = _run(content, _SHARED_DEFAULT)["results"]
    assert [r["passed"] for r in results] == [True] * (len(results) - 1) + [False]
    assert results[-1]["actual"] == [{"event": "open"}, {"event": "close"}]


@pytest.fixture
def own_student():
    # A student of its own, so these failed runs do not change the shared student's stats.
    from app.auth import optional_student, require_student
    from app.main import app

    user = str(uuid4())
    app.dependency_overrides[optional_student] = lambda: user
    app.dependency_overrides[require_student] = lambda: user
    try:
        yield user
    finally:
        app.dependency_overrides.pop(optional_student, None)
        app.dependency_overrides.pop(require_student, None)


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_bad_input_over_the_api_never_answers_500(client, own_student, slug):
    url = f"/api/questions/{slug}/run"
    content = _load(slug)
    for code in ("", "def nope(:\n"):
        r = client.post(url, json={"code": code})
        assert r.status_code == 200, (code, r.status_code, r.text[:200])
        assert r.json()["passed"] is False
    non_ascii, wrong_type = BAD_ARGS[slug]
    for args in (non_ascii, wrong_type):
        # Custom input runs the reference first; input it cannot take is a 400 with a message.
        r = client.post(url, json={"code": content.solution.code, "custom_args": args})
        if args is non_ascii and slug not in NON_ASCII_IS_A_WRONG_TYPE:
            assert r.status_code == 200, (args, r.status_code, r.text[:200])
            assert r.json()["passed"] is True  # the reference against its own answer
        else:
            assert r.status_code == 400, (args, r.status_code, r.text[:200])
            assert r.json()["detail"].startswith("invalid custom input: "), r.text[:200]
    assert client.post(url, json={"code": 42}).status_code == 422  # code of the wrong type
    assert client.post(url, json={"code": ["x = 1"]}).status_code == 422
