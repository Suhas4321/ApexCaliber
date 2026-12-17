"""World 15 (file processing) labs, Phase 8 retrofit: each reference passes, the starter and a classic
wrong answer fail, the traced test fits the learner step cap and does not change with the hash seed,
and bad input comes back as a result, never a 500 (owner rule 4)."""

import json
import re
from pathlib import Path
from uuid import uuid4

import pytest
import yaml

from app.runner.dispatcher import dispatch_run
from app.services.content_loader import read_question_content

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / "content" / "questions" / "15-file-processing"
LEARNER_MAX_STEPS = 200  # the step cap of a learner's run (routers/questions.py)

# slug -> classic wrong answers, each written as the reference with one bug put in:
# (text in the reference, what replaces it). Each must fail at least one test.
WRONG = {
    "flatten-nested-json-telemetry": [
        # Recurses with the bare key: the grandparent's prefix is lost ("level2.level3").
        [("_recurse(v, key_name)", "_recurse(v, k)")],
        # Keeps only the leaf key name: user.id and order.id collide.
        [('key_name = f"{prefix}.{k}" if prefix else k', "key_name = k")],
        # Flattens lists by index ("tags.0"), though lists are terminal values.
        [("                else:\n                    flat[key_name] = v\n",
          "                elif isinstance(v, list):\n                    for i, item in enumerate(v):\n"
          "                        flat[f\"{key_name}.{i}\"] = item\n                else:\n"
          "                    flat[key_name] = v\n")],
    ],
    "pdf-text-semantic-chunker": [
        # No stop once a window reaches the end: an extra chunk that the one before already holds.
        [("            if start + chunk_size >= len(tokens):\n                break\n", "")],
        # Joins only "-\n": a break followed by indentation ("trans-\n  action") stays split.
        [("re.sub(r'(?<=\\w)-\\s*\\n\\s*(?=\\w)', '', raw_text)", "raw_text.replace('-\\n', '')")],
        # Captures the word before the hyphen: the match uses up the middle of "multi-\nline-\nbreak",
        # so the second break stays split.
        [("re.sub(r'(?<=\\w)-\\s*\\n\\s*(?=\\w)', '', raw_text)",
          "re.sub(r'(\\w+)-\\s*\\n\\s*(\\w+)', r'\\1\\2', raw_text)")],
    ],
    "resilient-csv-stream-pipeline": [
        # Only short rows are skipped: a row with an extra comma is zipped down and kept.
        [("if len(parts) != len(headers):", "if len(parts) < len(headers):")],
        # Case-sensitive booleans: "TRUE" and "False" stay strings.
        [("low = v.lower()", "low = v")],
    ],
    "safe-nested-json-resolver": [
        # Catches KeyError and IndexError but not TypeError: an explicit null mid-path crashes,
        # and Python's negative index reads "items.-1" from the end.
        [(
            "        for token in tokens:\n            if isinstance(current, dict):\n",
            "        for token in tokens:\n            try:\n"
            "                current = current[int(token)] if isinstance(current, list) else current[token]\n"
            "            except (KeyError, IndexError, ValueError):\n                return default\n"
            "            continue\n            if isinstance(current, dict):\n")],
        # isdigit() in place of isdecimal(): "²" passes it, and int("²") raises ValueError.
        [("if token.isdecimal():", "if token.isdigit():")],
    ],
    "xml-lca-sibling-pruning": [
        # Removes children while iterating the live element: the sibling after a removed one is skipped.
        [("for child in list(node):", "for child in node:")],
        # Treats any active attribute as active: active="false" is kept.
        [('node.attrib.get("active") == "true"', '"active" in node.attrib')],
    ],
}

# slug -> (args with non-ASCII strings in the data, args of the wrong type)
BAD_ARGS = {
    "flatten-nested-json-telemetry": ([{"appareil": {"système": "Android ✓", "名前": "端末"}}], [None]),
    "pdf-text-semantic-chunker": (["Über-\nprüfung der Daten ✓ 日本語", 3, 1], [None, 3, 1]),
    "resilient-csv-stream-pipeline": ([["名前, città", "José, Zürich ✓"]], [None]),
    "safe-nested-json-resolver": ([{"usuário": {"endereço": "São Paulo ✓"}}, "usuário.endereço", "—"], [{"a": 1}, 42, None]),
    "xml-lca-sibling-pruning": (['<écran><bouton active="true">Été ✓</bouton><étiquette>日本</étiquette></écran>'], [None]),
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


def test_every_world_15_lab_is_covered():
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
        assert res["results"] and not all(r["passed"] for r in res["results"]), code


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
