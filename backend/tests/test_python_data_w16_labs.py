"""World 16 (practical pandas) labs, Phase 8 retrofit: each reference passes, the starter and a classic
wrong answer fail, the traced test fits the learner step cap and does not change with the hash seed,
and bad input comes back as a result, never a 500 (owner rule 4). The expected values were checked on
pandas 3.1.2 (copy-on-write and the string dtype are the defaults there); nothing here pins that version."""

import json
import re
from pathlib import Path
from uuid import uuid4

import pytest
import yaml

from app.runner.dispatcher import dispatch_run
from app.services.content_loader import read_question_content

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / "content" / "questions" / "16-practical-pandas"
LEARNER_MAX_STEPS = 200  # the step cap of a learner's run (routers/questions.py)

# slug -> classic wrong answers, each written as the reference with one bug put in:
# (text in the reference, what replaces it). Each must fail at least one test.
WRONG = {
    "pandas-loc-boolean-filtering": [
        # >= in place of >: a run exactly at the threshold is not slower than it.
        [('(df["latency_ms"] > threshold_ms)', '(df["latency_ms"] >= threshold_ms)')],
        # | in place of &: every failure and every slow pass is kept.
        [(') & (df["latency_ms"]', ') | (df["latency_ms"]')],
    ],
    "pandas-cleaning-and-imputation": [
        # keep="first": the stale retry wins over the final attempt.
        [('keep="last"', 'keep="first"')],
        # Mean in place of median: one slow run drags every imputed value up.
        [('df["latency_ms"].median()', 'df["latency_ms"].mean()')],
        # No 0.0 fallback: when every latency is missing, the median is NaN and stays NaN.
        [("median_val = float(med) if pd.notna(med) else 0.0", "median_val = med")],
        # No sort: rows come back in input order.
        [('df = df.sort_values(by="test_id", ascending=True)', "pass")],
    ],
    "pandas-groupby-aggregations": [
        # Both sort keys descending: on a success-rate tie the slower model comes first.
        [("ascending=[False, True]", "ascending=[False, False]")],
        # No rounding: 100.333... and 66.666... come back unrounded.
        [('grouped["avg_latency"] = grouped["avg_latency"].round(1)', "pass"),
         ('grouped["success_rate"] = grouped["success_rate"].round(1)', "pass")],
    ],
    "pandas-merge-groupby-p95-latency": [
        # Nearest-rank p95 in place of pandas' linear interpolation.
        [('quantile(0.95)', 'quantile(0.95, interpolation="nearest")')],
        # An outer join: a model with no requests comes back as one request with a NaN p95.
        [('on="model_id", how="inner"', 'on="model_id", how="outer"')],
        # p95 sorted ascending: the fastest model comes first.
        [('ascending=[False, True]', 'ascending=[True, True]')],
    ],
    "pandas-relational-merges": [
        # No dedupe: a customer with two P1 runs is notified twice.
        [('.drop_duplicates(subset=["user_id"])', "")],
        # No sort: customers come back in run order.
        [('.sort_values(by="user_id", ascending=True)', "")],
    ],
    "pandas-window-ranking": [
        # method="min" leaves a gap after a tie at the top (1, 1, 3), so rank 2 is empty.
        [('method="dense"', 'method="min"')],
        # Positional second row per department (ROW_NUMBER, not DENSE_RANK): a tied top salary comes back.
        [('df["rank"] = df.groupby("department")["salary"].rank(method="dense", ascending=False)',
          'df["rank"] = df.sort_values("salary", ascending=False).groupby("department").cumcount() + 1')],
        # No name tie-break: two people on the second salary come back in input order.
        [('by=["department", "salary", "name"],\n            ascending=[True, False, True]',
          'by=["department", "salary"],\n            ascending=[True, False]')],
    ],
}

# slug -> (args with non-ASCII strings in the data, args of the wrong type)
BAD_ARGS = {
    "pandas-loc-boolean-filtering": (
        [[{"test_id": 1, "device": "Café Pixel ✓", "status": "FAIL", "latency_ms": 900},
          {"test_id": 2, "device": "端末", "status": "ÉCHEC", "latency_ms": 900}], 500],
        [42, "500"]),
    "pandas-cleaning-and-imputation": (
        [[{"test_id": 1, "device": "Téléphone ✓", "status": "PASS", "latency_ms": None},
          {"test_id": 2, "device": "端末", "status": "PASS", "latency_ms": 120.0}]],
        [42]),
    "pandas-groupby-aggregations": (
        [[{"model": "modèle-ü ✓", "latency_ms": 10.0, "success": True},
          {"model": "模型", "latency_ms": 20.0, "success": False}]],
        [42]),
    "pandas-merge-groupby-p95-latency": (
        [[{"request_id": "r1", "model_id": "m1", "latency_ms": 10.0}],
         [{"model_id": "m1", "model_name": "Modèle ✓", "provider": "Société 日本"}]],
        [42, 42]),
    "pandas-relational-merges": (
        [[{"user_id": 1, "name": "José Müller", "email": "josé@exämple.com"}],
         [{"run_id": 1, "user_id": 1, "device": "端末"}],
         [{"run_id": 1, "severity": "P1", "description": "Panne ✓"}]],
        [42, 42, 42]),
    "pandas-window-ranking": (
        [[{"emp_id": 1, "name": "Zoë", "department": "Ingénierie", "salary": 2},
          {"emp_id": 2, "name": "Łukasz", "department": "Ingénierie", "salary": 1}]],
        [42]),
}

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


def _wrong(reference: str, edits) -> str:
    code = reference
    for old, new in edits:
        assert old in code, old  # the reference still holds the text the bug replaces
        code = code.replace(old, new)
    return code


def _run(content, code: str, tests=None, trace: int | None = None) -> dict:
    tests = tests if tests is not None else [t.model_dump() for t in content.tests]
    return dispatch_run(
        runner_type="python_practical", code=code, content=content.model_dump(), spec=content.function.model_dump(),
        tests=tests, reference_code=content.solution.code, trace_test_index=trace, visualize=trace is not None,
        max_steps=LEARNER_MAX_STEPS,
    )


def test_every_world_16_lab_is_covered():
    labs = {p.stem for p in FOLDER.glob("*.yaml") if "runner_type: python_practical" in p.read_text()}
    assert labs == set(WRONG) == set(BAD_ARGS)


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_reference_passes_and_wrong_answers_fail(slug):
    content = _load(slug)
    assert all(t.expected is not None for t in content.tests)  # None checks nothing in this runner
    ref = _run(content, content.solution.code)
    assert ref["compile_error"] is None and ref["fatal_error"] is None and ref["results"]
    assert all(r["passed"] for r in ref["results"]), ref["results"]
    for code in [content.starter_code, *(_wrong(content.solution.code, edits) for edits in WRONG[slug])]:
        res = _run(content, code)
        assert res["compile_error"] is None and res["fatal_error"] is None, code  # it ran: no crash or time-out
        assert res["results"] and not all(r["passed"] for r in res["results"]), code
        # At least one test fails on a wrong value, not only on an exception.
        assert any(not r["passed"] and r["error"] is None for r in res["results"]), (code, res["results"])


@pytest.mark.parametrize("slug", sorted(WRONG))
def test_drill_references_pass_and_starters_fail(slug):
    content = _load(slug)
    for drill in content.drills:
        spec, tests = drill.function.model_dump(), [t.model_dump() for t in drill.tests]
        assert all(t["expected"] is not None for t in tests)
        for code, want in ((drill.solution, True), (drill.starter_code, False)):
            res = dispatch_run(runner_type="python_practical", code=code, content={}, spec=spec, tests=tests,
                               visualize=False, max_steps=LEARNER_MAX_STEPS)
            assert res["results"] and all(r["passed"] for r in res["results"]) is want, (drill.title, code)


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
def test_bad_input_over_the_api_never_answers_500(client, own_student, slug, monkeypatch):
    url = f"/api/questions/{slug}/run"
    content = _load(slug)
    gate = client.post(url, json={"code": ""})
    assert gate.status_code in (200, 409), (gate.status_code, gate.text[:200])  # 409: its lessons come first
    if gate.status_code == 409:
        assert gate.json()["detail"]  # said in a message
        # Let this student past the lesson gate, so the bad input below reaches the runner.
        from app.routers import questions
        monkeypatch.setattr(questions, "_require_lessons", lambda *args, **kwargs: None)
    for code in ("", "def nope(:\n"):
        r = client.post(url, json={"code": code})
        assert r.status_code == 200, (code, r.status_code, r.text[:200])
        assert r.json()["passed"] is False
    non_ascii, wrong_type = BAD_ARGS[slug]
    for args in (non_ascii, wrong_type):
        # Custom input runs the reference first; input it cannot take is a 400 with a message.
        r = client.post(url, json={"code": content.solution.code, "custom_args": args})
        assert r.status_code in (200, 400), (args, r.status_code, r.text[:200])
        assert r.json()  # a body with a result or a message
    assert client.post(url, json={"code": 42}).status_code == 422  # code of the wrong type
    assert client.post(url, json={"code": ["x = 1"]}).status_code == 422
