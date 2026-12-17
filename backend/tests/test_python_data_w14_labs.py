"""World 14 (OOP patterns) labs, Phase 8 retrofit: each reference passes, the starter and a classic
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
FOLDER = ROOT / "content" / "questions" / "14-oop-patterns"
LEARNER_MAX_STEPS = 200  # the step cap of a learner's run (routers/questions.py)

# slug -> classic wrong answers, each written as the reference with one bug put in:
# (text in the reference, what replaces it). Each must fail at least one test.
WRONG = {
    # Checks '#' before stripping, so an indented heading is lost.
    "abstract-document-parser": [[("stripped = line.strip()", "stripped = line")]],
    "bank-ledger-encapsulation-guard": [
        # withdraw() trusts the amount: a negative withdraw credits the account.
        [("    def withdraw(self, amount: int) -> None:\n        if amount <= 0:\n"
          "            self._rejected.append(\"invalid_amount\")\n            return\n",
          "    def withdraw(self, amount: int) -> None:\n")],
        # Off by one: withdrawing the whole balance is refused.
        [("if amount > self._balance:", "if amount >= self._balance:")],
    ],
    # A new edit after an undo keeps the old redo branch.
    "command-undo-history-editor": [[("redo_stack.clear()", "pass")]],
    # Add-ons collected as a set of names: double cheese is charged once.
    "composition-food-addon-pricing": [[('for addon in order.get("addons", []):',
                                         'for addon in dict.fromkeys(order.get("addons", [])):')]],
    "dunder-methods-evaluator": [
        # Tie-break not flipped: with reverse=True the slower model ranks first.
        [("return self.latency > other.latency", "return self.latency < other.latency")],
        # Threshold with > : a model exactly at min_accuracy is dropped.
        [("return self.accuracy >= min_acc", "return self.accuracy > min_acc")],
    ],
    # One cached instance for every provider: Anthropic prompts go to the OpenAI client.
    "llm-provider-factory": [[("if provider in cls._instances:\n            return cls._instances[provider]",
                               "if cls._instances:\n            return next(iter(cls._instances.values()))")]],
    "oop-llm-provider-strategy": [
        [("strategies.get(provider.lower())", "strategies.get(provider)")],  # case-sensitive lookup
        [("config = model_config or {}", "config = model_config")],  # .get() on a missing (None) config
    ],
    "oop-observer-event-bus": [
        # No duplicate check: a listener subscribed twice gets every event twice.
        [("if listener_id not in self.subscribers[event_type]:\n"
          "            self.subscribers[event_type].append(listener_id)",
          "self.subscribers[event_type].append(listener_id)")],
        # list.remove() raises ValueError for a listener that is not subscribed.
        [("self.subscribers[event_type] = [l for l in self.subscribers[event_type] if l != listener_id]",
          "self.subscribers[event_type].remove(listener_id)")],
    ],
    "polymorphic-splitwise-expense-rules": [
        # PERCENT floors each share and drops the leftover cent: balances no longer sum to 0.
        [("return {u: shares[i] + (1 if i < rem else 0) for i, u in enumerate(participants)}",
          "return dict(zip(participants, shares))")],
        # EQUAL gives the remainder cents to the last participants, not the first.
        [("base + (1 if i < rem else 0)", "base + (1 if i >= len(participants) - rem else 0)")],
    ],
    "rate-limiter-strategy-sliding-window": [
        # Token bucket refill without the capacity cap: a long idle gap allows a big burst.
        [("tokens = min(self._capacity, prev_tokens + (ts_ms - last_ms) * self._rate)",
          "tokens = prev_tokens + (ts_ms - last_ms) * self._rate")],
        # Evicts with < : a timestamp exactly window_ms old still counts.
        [("while dq and dq[0] <= cutoff:", "while dq and dq[0] < cutoff:")],
    ],
    "solid-llm-refactor": [
        # A shallow copy of a class-level template: every OpenAI payload shares one messages list.
        [("class OpenAIHandler:\n    def format(self, prompt: str, max_tokens: int) -> dict:\n        return {\n"
          "            \"model\": \"gpt-4o\",\n            \"messages\": [{\"role\": \"user\", \"content\": prompt}],\n"
          "            \"max_tokens\": max_tokens,\n        }\n",
          "class OpenAIHandler:\n    TEMPLATE = {\"model\": \"gpt-4o\", \"messages\": [], \"max_tokens\": 0}\n\n"
          "    def format(self, prompt: str, max_tokens: int) -> dict:\n        payload = dict(self.TEMPLATE)\n"
          "        payload[\"messages\"].append({\"role\": \"user\", \"content\": prompt})\n"
          "        payload[\"max_tokens\"] = max_tokens\n        return payload\n")],
        # Anthropic payload with OpenAI's key name.
        [('"max_tokens_to_sample": max_tokens', '"max_tokens": max_tokens')],
    ],
    "state-machine-vending-controller": [
        # A second coin replaces the balance instead of adding to it.
        [("            machine.balance += amount\n\n    def select", "            machine.balance = amount\n\n    def select")],
        # Balance checked before stock: a sold-out item reports insufficient_balance.
        [("        if not slot or slot[\"stock\"] <= 0:\n            machine.errors.append(\"out_of_stock\")\n"
          "            return\n        if machine.balance < slot[\"price\"]:\n"
          "            machine.errors.append(\"insufficient_balance\")\n            return\n",
          "        if slot and machine.balance < slot[\"price\"]:\n"
          "            machine.errors.append(\"insufficient_balance\")\n            return\n"
          "        if not slot or slot[\"stock\"] <= 0:\n            machine.errors.append(\"out_of_stock\")\n"
          "            return\n")],
    ],
}

# slug -> (args with non-ASCII strings in the data, args of the wrong type)
BAD_ARGS = {
    "abstract-document-parser": ([[{"type": "markdown", "content": "# Überblick ✓\n## 日本語"},
                                   {"type": "csv", "content": "é, ß , 東京"}]], [None]),
    "bank-ledger-encapsulation-guard": ([[{"op": "dépôt", "amount": 5}, {"op": "deposit", "amount": 10},
                                          {"op": "transition", "next_status": "CONFIRMÉ"}]], ["not a list"]),
    "command-undo-history-editor": ([[{"op": "append", "text": "héllo 世界"}, {"op": "delete", "count": 2},
                                      {"op": "undo"}]], [42]),
    "composition-food-addon-pricing": ([[{"base": "burger", "addons": ["jalapenos"], "note": "sans jalapeños ✓"}]],
                                       [None]),
    "dunder-methods-evaluator": ([[{"model": "Модель-α", "latency": 100.0, "accuracy": 0.9}], 0.5], ["records", "high"]),
    "llm-provider-factory": ([[{"provider": "openai", "prompt": "Résumé ✓ 日本"},
                              {"provider": "anthropic", "prompt": "Zusammenfassung ✓"}]], [7]),
    "oop-llm-provider-strategy": (["openai", "Analyse le sentiment ✓", {"model": "gpt-4o-mini"}], [42, None, "cfg"]),
    "oop-observer-event-bus": ([[{"action": "subscribe", "event_type": "commande_créée", "listener_id": "e-mail ✓"},
                                 {"action": "publish", "event_type": "commande_créée", "payload": {"note": "日本"}}]],
                               [None]),
    "polymorphic-splitwise-expense-rules": (
        [[{"paid_by": "Zoë", "amount_cents": 100, "split_type": "EQUAL", "participants": ["Zoë", "José"], "values": []}]],
        [[{"paid_by": "A", "amount_cents": "100", "split_type": "EQUAL", "participants": ["A"], "values": []}]]),
    "rate-limiter-strategy-sliding-window": (["SLIDING_WINDOW", 1, 1000, [{"user_id": "ユーザー", "ts_ms": 1},
                                                                          {"user_id": "ユーザー", "ts_ms": 2}]],
                                             ["TOKEN_BUCKET", "2", 1000, [{"user_id": "u1", "ts_ms": 0}]]),
    "solid-llm-refactor": ([[{"provider": "gemini", "prompt": "Analysiere das Bild ✓ 画像", "max_tokens": 50}]], [None]),
    "state-machine-vending-controller": ([{"café": {"price": 30, "stock": 1}},
                                          [{"type": "insert", "amount": 30}, {"type": "select", "item": "café"}]],
                                         [["cola"], None]),
}

# slug -> (args with a non-ASCII name the reference rejects, text its error message must hold)
NON_ASCII_ERRORS = {
    "composition-food-addon-pricing": ([[{"base": "burger", "addons": ["jalapeños"]}]], "jalapeños"),
    "llm-provider-factory": ([[{"provider": "öpenai", "prompt": "x"}]], "öpenai"),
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


def test_every_world_14_lab_is_covered():
    labs = {p.stem for p in FOLDER.glob("*.yaml")
            if yaml.safe_load(p.read_text()).get("runner_type") == "python_practical"}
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
    ref = _run(content, content.solution.code, tests=[{"args": non_ascii, "expected": "?"}])
    assert ref["results"][0]["error"] is None and ref["results"][0]["actual"] is not None  # non-ASCII data runs through
    if slug in NON_ASCII_ERRORS:
        args, word = NON_ASCII_ERRORS[slug]
        ref = _run(content, content.solution.code, tests=[{"args": args, "expected": "?"}], trace=0)
        assert ref["compile_error"] is None and ref["fatal_error"] is None and ref["trace"] is not None
        assert word in ref["results"][0]["error"]["message"]  # a non-ASCII name survives into the message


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
        assert r.status_code in ((200,) if args is non_ascii else (200, 400)), (args, r.status_code, r.text[:200])
        body = r.json()
        if r.status_code == 400:
            assert body["detail"].startswith("invalid custom input"), body
        else:  # the reference against its own output on this input: one result, passed
            assert body["custom"] is True and len(body["results"]) == 1 and body["passed"] is True, body
    assert client.post(url, json={"code": 42}).status_code == 422  # code of the wrong type
    assert client.post(url, json={"code": ["x = 1"]}).status_code == 422
