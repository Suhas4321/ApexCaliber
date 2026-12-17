"""Lesson format v3.1 (Phase 5): the two scenario blocks, their build-time checks and the practice run."""
import importlib.util
import json
import sqlite3
from copy import deepcopy
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from app.config import settings
from app.curriculum_schema import LessonV3
from app.services.curriculum import lesson_content, read_curriculum, trace_path

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
GOLDEN = {
    "genai-m6-tool-calling-loop": CONTENT / "genai/m6-agents/tool-calling-loop.lesson.yaml",
    "dbms-m3-sql-injection": CONTENT / "dbms/m3-writing-data/sql-injection.lesson.yaml",
    "backend-m8-idempotency-keys": CONTENT / "backend/m8-rate-limiting/idempotency-keys.lesson.yaml",
    "dsa-m0-references": CONTENT / "dsa/m0-start-here/references.lesson.yaml",
}


def _raw(lesson_id: str) -> dict:
    return yaml.safe_load(GOLDEN[lesson_id].read_text())


def _builder():
    spec = importlib.util.spec_from_file_location("build_lesson_traces", ROOT / "scripts" / "build_lesson_traces.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# ── schema ──

def test_golden_lessons_are_v3_1_in_four_tracks():
    tracks = set()
    for lesson_id in GOLDEN:
        lesson = LessonV3.model_validate(_raw(lesson_id))
        assert lesson.format == "v3.1"
        assert lesson.worked_scenario and lesson.practice_scenario
        assert lesson.worked_scenario.domain != lesson.practice_scenario.domain
        tracks.add(lesson.track)
    assert tracks == {"genai", "dbms", "backend", "dsa"}


@pytest.mark.parametrize("change, message", [
    (lambda d: d.update(format="v3"), "need format: v3.1"),
    (lambda d: d.pop("practice_scenario"), "needs worked_scenario and practice_scenario"),
    (lambda d: d["practice_scenario"].update(domain=d["worked_scenario"]["domain"].upper()), "different domain"),
    (lambda d: d["worked_scenario"]["walkthrough"].reverse(), "go down the file"),
    (lambda d: d["worked_scenario"]["walkthrough"][-1].update(line=999), "past the end"),
    (lambda d: d["worked_scenario"].update(entry="start"), r"no `def start\("),
    (lambda d: d["practice_scenario"].update(starter=d["practice_scenario"]["solution"]), "starter is the solution"),
    (lambda d: d["practice_scenario"]["story"].update(label="cited"), "cited story needs a source"),
    (lambda d: d["worked_scenario"]["story"].update(source={"title": "t", "url": "https://example.com"}),
     "a story with a source is cited"),
    (lambda d: d["worked_scenario"].update(code="def main():\n    return '" + "x" * 70 + "'\n"), "over 64 columns"),
    (lambda d: d["worked_scenario"].update(code="def main():\n" + "    x = 1\n" * 40), "a scenario, not a project"),
    (lambda d: d["practice_scenario"].update(task="One. Two. Three. Four."), "has 4 sentences"),
    (lambda d: d["practice_scenario"]["tests"].append(dict(d["practice_scenario"]["tests"][0])), "share a name"),
    (lambda d: d["practice_scenario"]["function"].update(params=["guests"]), "but function.params says"),
    (lambda d: d["practice_scenario"]["hints"].append(d["practice_scenario"]["hints"][0]), "two hints are the same"),
    # The runner passes any answer when expected is None, so such a test could never fail.
    (lambda d: d["practice_scenario"]["tests"][0].update(expected=None), "expected is null"),
    (lambda d: d["practice_scenario"]["tests"][0].pop("expected"), r"tests\.0\.expected\s+Field required"),
])
def test_v3_1_contract(change, message):
    data = deepcopy(_raw("dsa-m0-references"))
    change(data)
    with pytest.raises(ValidationError, match=message):
        LessonV3.model_validate(data)


def test_tier_c_takes_no_practice_scenario():
    data = deepcopy(_raw("dsa-m0-references"))
    data["format"] = "v3"
    data.pop("worked_scenario")
    practice = data.pop("practice_scenario")
    tier_c = next(p for p in sorted(CONTENT.glob("*/*/*.lesson.yaml")) if yaml.safe_load(p.read_text())["tier"] == "C")
    c = yaml.safe_load(tier_c.read_text())
    c.update(format="v3.1", practice_scenario=practice)
    with pytest.raises(ValidationError, match="practice_scenario is for tier A/B"):
        LessonV3.model_validate(c)


# ── build-time checks ──

def test_traces_are_current_and_practice_scenarios_are_sound():
    """The same check CI runs: every trace file matches a fresh run, every solution passes, every starter fails."""
    builder = _builder()
    problems: list[str] = []
    lessons = builder.v31_lessons(problems)
    assert problems == []
    assert {lesson.id for _, lesson in lessons} >= set(GOLDEN)
    for path, lesson in lessons:
        assert builder.practice_problems(lesson) == []
        expected = builder.dump(builder.worked_trace(lesson))
        assert trace_path(path).read_text() == expected, f"{lesson.id}: run scripts/build_lesson_traces.py"


def test_worked_scenarios_end_where_the_lesson_says():
    results = {lesson_id: json.loads(trace_path(path).read_text())["result"] for lesson_id, path in GOLDEN.items()}
    assert results["genai-m6-tool-calling-loop"] == "stopped after 3 steps"
    injection = dict(results["dbms-m3-sql-injection"]["$dict"])
    assert "Draft notes" in injection["unsafe"] and injection["safe"] == []
    refs = dict(results["dsa-m0-references"]["$dict"])
    assert refs["shared"] == [[], [], []] and refs["copies"][-1] == ["intro", "verse", "outro"]
    pay = dict(results["backend-m8-idempotency-keys"]["$dict"])
    assert pay["charges"] == [40] and pay["other"]["$tuple"][0] == 422


def test_traces_hold_no_addresses_or_timings():
    for path in GOLDEN.values():
        text = trace_path(path).read_text()
        assert '"ms"' not in text
        assert "0x7" not in text  # a CPython address; the builder writes 0x…


def test_missing_trace_names_the_fix(tmp_path):
    track = tmp_path / "dsa"
    track.mkdir()
    (track / "track.yaml").write_text((CONTENT / "dsa/track.yaml").read_text())
    for folder in yaml.safe_load((CONTENT / "dsa/track.yaml").read_text())["modules"]:
        (track / folder["folder"]).mkdir()
    lesson = GOLDEN["dsa-m0-references"]
    (track / "m0-start-here" / lesson.name).write_text(lesson.read_text())
    with pytest.raises(ValueError, match="references.trace.json is missing"):
        read_curriculum(tmp_path)


# ── what the learner is sent ──

def test_lesson_content_carries_the_trace_and_hides_the_solution():
    modules = read_curriculum(CONTENT)
    lesson = next(lesson for m in modules for lesson in m.lessons if lesson.id == "dbms-m3-sql-injection")
    body = lesson_content(lesson)
    assert body["format"] == "v3" and body["format_version"] == "3.1"
    assert body["worked_scenario"]["trace"]["steps"]
    assert "solution" not in body["practice_scenario"]
    assert body["practice_scenario"]["starter"].startswith("import sqlite3")


def test_lesson_endpoint_sends_both_scenarios(client):
    content = client.get("/api/lessons/dsa-m0-references").json()["content"]
    assert content["format_version"] == "3.1"
    assert content["worked_scenario"]["trace"]["lane_labels"] == {"main": "Main thread"}
    assert [t["name"] for t in content["practice_scenario"]["tests"]][0] == "one event"
    assert "solution" not in content["practice_scenario"]


# ── the practice run (server path) ──

def _solution(lesson_id: str) -> str:
    return _raw(lesson_id)["practice_scenario"]["solution"]


@pytest.mark.parametrize("lesson_id", list(GOLDEN))
def test_practice_run_passes_the_solution(client, lesson_id):
    r = client.post(f"/api/lessons/{lesson_id}/practice-run", json={"code": _solution(lesson_id)})
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["passed"] is True and out["passed_count"] == out["total_count"]
    assert out["trace"]["type"] == "program_trace"


def test_practice_run_of_the_starter_traces_the_first_failure(client):
    starter = _raw("dsa-m0-references")["practice_scenario"]["starter"]
    out = client.post("/api/lessons/dsa-m0-references/practice-run", json={"code": starter}).json()
    assert out["passed"] is False
    first_failed = next(r["index"] for r in out["results"] if not r["passed"])
    assert out["trace"]["test_index"] == first_failed


@pytest.mark.parametrize("code", ["", "pass", "déf guest_lists(events):\n    return []", "def guest_lists(:"])
def test_practice_run_bad_code_is_a_result_not_a_500(client, code):
    r = client.post("/api/lessons/dsa-m0-references/practice-run", json={"code": code})
    assert r.status_code == 200
    out = r.json()
    assert out["passed"] is False and (out["compile_error"] or out["fatal_error"])


@pytest.mark.parametrize("body", [{"code": 42}, {"code": "x", "trace_test_index": -1}, {"code": "x", "trace_test_index": 9}, {}])
def test_practice_run_rejects_bad_requests(client, body):
    assert client.post("/api/lessons/dsa-m0-references/practice-run", json=body).status_code == 422


def test_practice_run_needs_a_practice_scenario(client):
    assert client.post("/api/lessons/dsa-m0-loops/practice-run", json={"code": "x"}).status_code == 404
    assert client.post("/api/lessons/no-such-lesson/practice-run", json={"code": "x"}).status_code == 404


def test_practice_run_is_paused_on_the_hosted_site(client, monkeypatch):
    from uuid import uuid4

    from app.auth import optional_student
    from app.main import app

    monkeypatch.setattr(settings, "app_mode", "hosted")
    app.dependency_overrides[optional_student] = lambda: str(uuid4())  # a signed-in hosted student
    try:
        r = client.post("/api/lessons/dsa-m0-references/practice-run", json={"code": _solution("dsa-m0-references")})
        assert r.status_code == 503
    finally:
        app.dependency_overrides.pop(optional_student, None)


INCIDENTS = CONTENT / "backend/m11-incidents"


def test_incident_module_traces_show_where_the_stream_is_held():
    """Step 7a: the 504 module's worked programs end with the result the lessons describe."""
    blocking = json.loads(trace_path(INCIDENTS / "stream-504-blocking.lesson.yaml").read_text())["result"]
    runs = dict(blocking["$dict"])
    assert runs["held"][-1] == "health answered"  # the blocking wait starves the health check
    assert runs["free"][0] == "health answered"   # the awaited wait lets it answer first
    measured = json.loads(trace_path(INCIDENTS / "stream-held-measure-first.lesson.yaml").read_text())["result"]
    assert dict(measured["$dict"]) == {
        "healthy": "flows",
        "proxy buffers": "held between app and client",
        "sync call": "held in the app",
    }


@pytest.mark.parametrize("lesson_id, code", [
    ("backend-m11-stream-504-blocking", ""),                                         # empty
    ("backend-m11-stream-504-blocking", "def loop_hogs(spans, limit):\n    return ['réduire ✓']"),  # non-ASCII
    ("backend-m11-stream-504-blocking", "def loop_hogs(spans, limit):\n    return spans + limit"),  # wrong type
    ("backend-m11-stream-held-measure-first", ""),
    ("backend-m11-stream-held-measure-first", "def first_held_hop(hops, budget):\n    return hops['app']"),
])
def test_incident_practice_runs_bad_answers_are_results(client, lesson_id, code):
    r = client.post(f"/api/lessons/{lesson_id}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["passed"] is False


@pytest.mark.parametrize("slug", ["stream-504-blocking", "stream-held-measure-first"])
def test_incident_practice_runs_pass_the_solution(client, slug):
    raw = yaml.safe_load((INCIDENTS / f"{slug}.lesson.yaml").read_text())
    code = raw["practice_scenario"]["solution"]
    out = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code}).json()
    assert out["passed"] is True and out["passed_count"] == out["total_count"]


# ── step 7b: backend M1 (HTTP) in v3.1 ──

HTTP = CONTENT / "backend/m1-http"
M1_V3_1 = ["http-semantics", "status-codes", "resource-design", "cookies-vs-storage", "asgi-lifecycle", "cors-preflight"]


def _result(slug: str):
    return json.loads(trace_path(HTTP / f"{slug}.lesson.yaml").read_text())["result"]


def test_m1_worked_programs_end_with_the_results_the_lessons_describe():
    """Each walkthrough's last note states a result; the build-time trace must match it."""
    http = {k: dict(v["$dict"]) for k, v in _result("http-semantics")["$dict"]}
    assert http["after_patch"] == {"name": "Ana", "city": "Goa", "bio": "hi"}   # PATCH kept name and bio
    assert http["after_put"] == {"name": "", "city": "Delhi", "bio": ""}        # PUT blanked them
    status = dict(_result("status-codes")["$dict"])
    assert status["first"] == 201 and status["again"] == [409, "email already registered"] and status["broken"] == 422
    routes = dict(_result("resource-design")["$dict"])
    assert [v for v in routes.values() if v != "ok"] == ["get", "create", "cancel"]
    assert routes["POST /orders/{id}/cancellation"] == "ok"
    cookie = dict(_result("cookies-vs-storage")["$dict"])
    assert cookie["set_cookie"] == "session=s-71; HttpOnly; Path=/; SameSite=lax; Secure"
    assert (cookie["link_click"], cookie["hidden_form"], cookie["strict_link"]) == (True, False, False)
    asgi = dict(_result("asgi-lifecycle")["$dict"])
    assert asgi[False] == [500, None] and asgi[True] == [500, "req-42"]
    cors = dict(_result("cors-preflight")["$dict"])
    assert cors["our_app"] == [200, "https://app.example.com"] and cors["other_site"] == [400, None]


@pytest.mark.parametrize("slug", M1_V3_1)
def test_m1_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((HTTP / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]}).json()
    assert solved["passed"] is True and solved["passed_count"] == solved["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]}).json()
    assert started["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("http-semantics", ""),                                                                  # empty code
    ("status-codes", "def loan_status(books, book_id, is_member):\n    return 'créé ✓'"),   # non-ASCII
    ("resource-design", "def route_for(action, resource):\n    return action + 7"),           # raises TypeError
    ("cookies-vs-storage", "def missing_flags(set_cookie):\n    return set_cookie.split(None)[9]"),  # raises IndexError
    ("asgi-lifecycle", "def request_id(incoming):\n    return len(incoming)"),            # returns an int, not a str
    ("cors-preflight", "def preflight_reply(origin, method):\n    return {}"),               # wrong signature
])
def test_m1_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((HTTP / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── step 7c: backend M2 (schemas) in v3.1 ──

SCHEMAS = CONTENT / "backend/m2-schemas"
M2_V3_1 = ["dto-separation", "encoding-formats-compat", "errors", "response-model", "schema-evolution", "validators"]


def _plain(value):
    """A trace result with its `$dict` wrappers turned back into dicts."""
    if isinstance(value, dict) and "$dict" in value:
        return {k: _plain(v) for k, v in value["$dict"]}
    if isinstance(value, list):
        return [_plain(v) for v in value]
    return value


def _m2_result(slug: str):
    return _plain(json.loads(trace_path(SCHEMAS / f"{slug}.lesson.yaml").read_text())["result"])


def test_m2_worked_programs_end_with_the_results_the_lessons_describe():
    assert _m2_result("dto-separation") == [201, {"id": 1, "email": "ana@example.com", "status": "pending"}]
    assert _m2_result("encoding-formats-compat") == {
        "strict_v1": "extra_forbidden", "tolerant_v1": "ok", "float_total": 0.1 + 0.2, "cents_total": 30}
    assert _m2_result("errors") == [403, "application/problem+json", "insufficient-funds", "Balance 300, cost 500"]
    assert _m2_result("response-model") == {
        "without_model": ["email", "id", "is_admin", "password_hash"], "with_model": ["email", "id"]}
    assert _m2_result("schema-evolution") == {
        "old_app": {"full_name": "Ana", "locale": "en"}, "new_app": {"full_name": "Ana Silva", "locale": "pt"}}
    # needs real annotations in traced code (StrictBool on a subclassed model)
    assert _m2_result("validators") == {"young": 422, "lax": {"newsletter": True}, "strict": 422}


@pytest.mark.parametrize("slug", M2_V3_1)
def test_m2_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((SCHEMAS / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("dto-separation", ""),                                                                       # empty code
    ("encoding-formats-compat", "def total_cents(prices):\n    return '三十'"),                     # non-ASCII
    ("errors", "def next_step(status, problem):\n    return status + problem"),                     # raises TypeError
    ("response-model", "def public_fields(row, fields):\n    return fields[0]"),                   # returns a str
    ("schema-evolution", "def read_workout(payload):\n    return payload['missing']"),           # raises KeyError
    ("validators", "def rsvp_errors(form, extra):\n    return []"),                              # wrong signature
])
def test_m2_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((SCHEMAS / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── step 7d: backend M3 (dependencies and layers) in v3.1 ──

LAYERS = CONTENT / "backend/m3-di-layers"
M3_V3_1 = ["depends-tree", "yield-dependencies", "layers-router-service-repo", "pagination-filtering"]


def _m3_result(slug: str):
    return _plain(json.loads(trace_path(LAYERS / f"{slug}.lesson.yaml").read_text())["result"])


def test_m3_worked_programs_end_with_the_results_the_lessons_describe():
    # one lookup per request, a fresh cache per request
    assert _m3_result("depends-tree") == [{"basket": "basket of rider-7", "audit": "audit by rider-7"}, 1, 2]
    assert _m3_result("yield-dependencies") == [
        200, 409, ["open", "commit", "close", "open", "rollback", "close"]]
    assert _m3_result("layers-router-service-repo") == [{"event": "gig-1", "price": 30}, 409, {"detail": "sold out"}]
    # OFFSET repeats post 4 after a new post arrives; the cursor does not
    assert _m3_result("pagination-filtering") == {"page1": [5, 4], "offset_page2": [4, 3], "cursor_page2": [3, 2]}


@pytest.mark.parametrize("slug", M3_V3_1)
def test_m3_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((LAYERS / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("depends-tree", ""),                                                                          # empty code
    ("yield-dependencies", "def first_stuck(statuses, pool_size, closes_in_finally):\n    return 'ü'"),  # non-ASCII
    ("layers-router-service-repo", "def to_response(outcome):\n    return outcome['missing']"),    # raises KeyError
    ("pagination-filtering", "def next_page(rows, after, limit):\n    return sorted(rows) + limit"),  # TypeError
    ("depends-tree", "def run_counts(graph):\n    return {}"),                                    # wrong signature
])
def test_m3_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((LAYERS / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── step 7e: backend M4 (asyncio) in v3.1 ──

ASYNCIO = CONTENT / "backend/m4-asyncio"
M4_V3_1 = ["def-vs-async-def", "gather-timeouts-partial-failure", "async-http-client"]


def _m4_result(slug: str):
    return _plain(json.loads(trace_path(ASYNCIO / f"{slug}.lesson.yaml").read_text())["result"])


def test_m4_worked_programs_end_with_the_results_the_lessons_describe():
    # a blocking call holds the loop; await or a thread lets the health check answer first
    assert _m4_result("def-vs-async-def") == {
        "blocking": ["report done", "health ok"],
        "awaiting": ["health ok", "report done"],
        "thread": ["health ok", "report done"]}
    assert _m4_result("gather-timeouts-partial-failure") == [
        "page failed: RuntimeError", {"data": ["flights", "hotels"], "warnings": ["RuntimeError", "TimeoutError"]}]
    # the GET is retried once after a 503; the POST times out once and is not retried
    assert _m4_result("async-http-client") == {"status": 200, "charge": 504, "hits": {"GET": 2, "POST": 1}}


@pytest.mark.parametrize("slug", M4_V3_1)
def test_m4_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((ASYNCIO / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("def-vs-async-def", ""),                                                                     # empty code
    ("gather-timeouts-partial-failure", "def page_response(results):\n    return ['天気', 200]"),  # non-ASCII
    ("async-http-client", "def may_retry(method, has_key, outcome):\n    return method + 1"),      # TypeError
    ("def-vs-async-def", "async def health_wait(routes):\n    return 0"),                         # async def answer: awaited, returns 0
])
def test_m4_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((ASYNCIO / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── step 7f: backend M5 (persistence) in v3.1 ──

PERSISTENCE = CONTENT / "backend/m5-persistence"
M5_V3_1 = ["transactions-acid", "lost-update-locking", "write-skew-isolation", "replication-read-your-writes",
           "indexes-btree-lsm", "n-plus-one", "session-per-request"]


def _m5_result(slug: str):
    return _plain(json.loads(trace_path(PERSISTENCE / f"{slug}.lesson.yaml").read_text())["result"])


def test_m5_worked_programs_end_with_the_results_the_lessons_describe():
    # autocommit keeps the debit; one transaction rolls it back
    assert _m5_result("transactions-acid") == {
        "autocommit": ["failed: no wallet 'bne'", {"ana": 70, "ben": 0}],
        "one transaction": ["failed: no wallet 'bne'", {"ana": 100, "ben": 0}]}
    assert _m5_result("lost-update-locking") == {
        "blind": {"units": 7, "codes": [200, 200]},
        "atomic": {"units": 9, "codes": [200, 200]},
        "optimistic": {"units": 7, "codes": [200, 409]}}
    assert _m5_result("write-skew-isolation") == {
        "snapshot": {"log": {"ana": "committed", "ben": "committed"}, "on call": 0},
        "serializable": {"log": {"ana": "committed", "ben": "aborted, retried"}, "on call": 1}}
    assert _m5_result("replication-read-your-writes") == {
        "plain": ["follower", "Sam"], "token": ["leader", "Sam Lee"], "caught up": ["follower", "Sam Lee"]}
    plans = _m5_result("indexes-btree-lsm")
    assert plans["email ="].startswith("SEARCH users USING INDEX by_email")
    assert plans["lower(email) ="] == plans["LIKE '%...'"] == plans["active only"] == "SCAN users"
    assert plans["tenant, active"].startswith("SEARCH users USING INDEX by_tenant")
    assert plans["covered"].startswith("SEARCH users USING COVERING INDEX by_tenant")
    # 1 + 5 lazy loads, against 1 + 1 with selectinload
    assert _m5_result("n-plus-one") == {"lazy": {"items": [1] * 5, "queries": 6},
                                        "eager": {"items": [1] * 5, "queries": 2}}
    assert _m5_result("session-per-request") == {
        "commit per row": ["409 duplicate", ["a@example.com", "b@example.com"]],
        "commit once": ["409 duplicate", []]}


@pytest.mark.parametrize("slug", M5_V3_1)
def test_m5_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((PERSISTENCE / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("transactions-acid", ""),                                                                   # empty code
    ("replication-read-your-writes", "def choose(followers, min_position):\n    return 'フォロワー'"),  # non-ASCII
    ("lost-update-locking", "def replay(qty, version, writes):\n    return qty + 'x'"),            # TypeError
    ("n-plus-one", "def query_count(parents, collections, strategy):\n    return 1 / 0"),          # ZeroDivisionError
    ("indexes-btree-lsm", "def usable_columns(index, equal, ranged)\n    return 0"),             # SyntaxError
])
def test_m5_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((PERSISTENCE / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


AUTH = CONTENT / "backend/m6-auth-security"
M6_V3_1 = ["sessions-and-tokens", "authz-rbac-idor", "refresh-rotation", "csrf-and-secure-headers",
           "xss", "oauth2"]


def _m6_result(slug: str):
    return _plain(json.loads(trace_path(AUTH / f"{slug}.lesson.yaml").read_text())["result"])


def test_m6_worked_programs_end_with_the_results_the_lessons_describe():
    # all four flags; 200 signed in, 401 after logout, 401 once the TTL passes
    assert _m6_result("sessions-and-tokens") == {
        "set_cookie": "sid=sid-1; HttpOnly; Max-Age=1800; SameSite=Lax; Secure",
        "codes": [200, 401, 401]}
    assert _m6_result("authz-rbac-idor") == {
        "naive": [200, 200, 200, 200, 404], "guarded": [200, 403, 200, 404, 404], "approve": 403}
    # only reuse detection stops the thief who refreshed first
    assert _m6_result("refresh-rotation") == {
        "rotation only": {"thief": 200, "real app": 400, "thief next": 200},
        "with detection": {"thief": 200, "real app": 400, "thief next": 400}}
    assert _m6_result("csrf-and-secure-headers") == {
        "codes": [200, 403, 403, 403, 200, 401],
        "headers": {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY"}}
    xss = _m6_result("xss")
    assert xss["unsafe"]["tag"].count("</script>") == 3
    assert xss["encoded"] == {
        "body": "<p>&lt;img src=x onerror=steal()&gt;</p>",
        "attr": '<input value="&quot; autofocus onfocus=&quot;steal()">',
        "tag": '<script>d = "\\u003c/script>\\u003cscript>steal()\\u003c/script>"</script>'}
    assert _m6_result("oauth2") == ["invalid_grant", "tokens", "invalid_grant"]


@pytest.mark.parametrize("slug", M6_V3_1)
def test_m6_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((AUTH / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("sessions-and-tokens", ""),                                                     # empty code
    ("xss", "def escape_html(text):\n    return 'エスケープ済み'"),                        # non-ASCII
    ("authz-rbac-idor", "def status(user, doc, action):\n    return user + 1"),     # TypeError
    ("refresh-rotation", "def replay(tokens):\n    return 1 / 0"),                  # ZeroDivisionError
    ("oauth2", "def exchange(stored, req)\n    return 'ok'"),                       # SyntaxError
])
def test_m6_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((AUTH / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


CACHING = CONTENT / "backend/m7-caching"
M7_V3_1 = ["cache-aside", "stampede-and-ttl"]


def _m7_result(slug: str):
    return _plain(json.loads(trace_path(CACHING / f"{slug}.lesson.yaml").read_text())["result"])


def test_m7_worked_programs_end_with_the_results_the_lessons_describe():
    # [row, SQL reads]: miss, hit, other city, miss after DEL, missing row not cached,
    # new row read at once, expiry after the 300 s TTL
    assert _m7_result("cache-aside") == [
        [{"bikes": 4}, 1], [{"bikes": 4}, 0], [{"bikes": 9}, 1], [{"bikes": 2}, 1],
        [None, 1], [{"bikes": 6}, 1], [{"bikes": 2}, 1]]
    # five concurrent misses: five loads without the lock, one with it
    assert _m7_result("stampede-and-ttl") == {
        "plain": 5, "single flight": 1, "jittered ttls": [65, 62, 66, 70, 60]}


@pytest.mark.parametrize("slug", M7_V3_1)
def test_m7_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((CACHING / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("cache-aside", ""),                                                             # empty code
    ("stampede-and-ttl", "def db_calls(arrivals, load_time, single_flight):\n    return 'ロード'"),  # non-ASCII
    ("cache-aside", "def db_reads(events, ttl):\n    return events + 1"),           # TypeError
    ("stampede-and-ttl", "def db_calls(arrivals, load_time, single_flight):\n    return 1 / 0"),  # ZeroDivisionError
    ("cache-aside", "def db_reads(events, ttl)\n    return 0"),                     # SyntaxError
])
def test_m7_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((CACHING / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


RATE = CONTENT / "backend/m8-rate-limiting"
M8_V3_1 = ["rate-limit-algorithms", "redis-rate-limiter", "locks-leases-fencing",
           "timeouts-retries-backoff"]


def _m8_result(slug: str):
    return _plain(json.loads(trace_path(RATE / f"{slug}.lesson.yaml").read_text())["result"])


def test_m8_worked_programs_end_with_the_results_the_lessons_describe():
    # 3 at 9 s and 3 at 11 s, limit 3 per 10 s: 6, 4 and 3 get through
    assert _m8_result("rate-limit-algorithms") == {
        "fixed window": [200] * 6,
        "token bucket": [200, 200, 200, 200, 429, 429],
        "sliding log": [200, 200, 200, 429, 429, 429]}
    assert _m8_result("redis-rate-limiter") == {
        "get then set": 10, "incr": 3, "at 61 s": 200, "at 61 s, expire lost": 429}
    assert _m8_result("locks-leases-fencing") == {
        "no fencing": ["written", "written", "deleted", "from a", "free"],
        "fenced": ["written", "rejected", "kept", "from b", "held"]}
    assert _m8_result("timeouts-retries-backoff") == [
        {"status": 422, "attempts": 1, "waits ms": []},
        {"status": 200, "attempts": 3, "waits ms": [30, 77]},
        {"status": "timeout", "attempts": 1, "waits ms": []},
        0]


@pytest.mark.parametrize("slug", M8_V3_1)
def test_m8_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((RATE / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("rate-limit-algorithms", ""),                                                   # empty code
    ("locks-leases-fencing", "def accepted(writes):\n    return ['受理']"),               # non-ASCII
    ("redis-rate-limiter", "def send_codes(requests, limit, window):\n    return requests + 1"),  # TypeError
    ("timeouts-retries-backoff", "def attempts_sent(calls, max_tries, budget):\n    return 1 / 0"),  # ZeroDivisionError
    ("rate-limit-algorithms", "def admit(times, limit, window)\n    return []"),   # SyntaxError
])
def test_m8_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((RATE / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


QUEUES = CONTENT / "backend/m9-background-queues"
M9_V3_1 = ["background-tasks-202", "durable-execution", "retries-dlq-at-least-once",
           "transactional-outbox"]


def _m9_result(slug: str):
    return _plain(json.loads(trace_path(QUEUES / f"{slug}.lesson.yaml").read_text())["result"])


def test_m9_worked_programs_end_with_the_results_the_lessons_describe():
    # the durable job goes pending -> done; the in-process one is lost on restart
    # (test_m9_restart_is_what_loses_the_in_process_job checks the cause)
    assert _m9_result("background-tasks-202") == [
        [202, {"Location": "/jobs/job-1"}],
        [200, {"term": "spring", "status": "pending"}],
        [200, {"term": "spring", "status": "done", "url": "/files/job-1.pdf"}],
        [404, {"detail": "no such job"}],
        [200, {"term": "summer", "status": "pending"}]]
    # restarting from the top debits twice; replaying history debits once
    assert _m9_result("durable-execution") == {
        "restart from the top": ["fraud check", "debit buyer 40", "fraud check",
                                "debit buyer 40", "credit seller 40"],
        "replay from history": ["fraud check", "debit buyer 40", "credit seller 40"]}
    assert _m9_result("retries-dlq-at-least-once") == {
        "no dedupe": {"sent": ["ana@example.com", "ana@example.com", "ben@example.org"],
                      "dead letters": ["m-2"], "deliveries": 6},
        "dedupe": {"sent": ["ana@example.com", "ben@example.org"],
                   "dead letters": ["m-2"], "deliveries": 6}}
    # plot 2's failed insert rolls back its outbox row; evt-1 is published twice
    assert _m9_result("transactional-outbox") == {
        "plots": [{"$tuple": [1]}], "published": ["evt-1", "evt-1"], "consumer handles": ["evt-1"]}


def test_m9_restart_is_what_loses_the_in_process_job():
    # without the restart line, the in-process worker runs the summer job
    raw = yaml.safe_load((QUEUES / "background-tasks-202.lesson.yaml").read_text())
    code = raw["worked_scenario"]["code"]
    assert "    in_memory.clear()" in code
    ns: dict = {}
    exec(code.replace("    in_memory.clear()", "    pass  #"), ns)
    assert ns["main"]()[-1] == [200, {"term": "summer", "status": "done",
                                      "url": "/files/job-2.pdf"}]


@pytest.mark.parametrize("slug", M9_V3_1)
def test_m9_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((QUEUES / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("background-tasks-202", ""),                                                    # empty code
    ("retries-dlq-at-least-once", "def deliveries(events, max_attempts):\n    return ['配達']"),  # non-ASCII
    ("durable-execution", "def replay(history, steps):\n    return history + 1"),     # TypeError
    ("transactional-outbox", "def relay_once(outbox, publishes_ok):\n    return 1 / 0"),  # ZeroDivisionError
    ("background-tasks-202", "def run_ops(ops)\n    return []"),                     # SyntaxError
])
def test_m9_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((QUEUES / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


GENAI_INCIDENTS = CONTENT / "genai/m12-incidents"
M12_V3_1 = ["agent-loop-no-exit", "embedding-model-mismatch", "lost-tool-call",
            "pgvector-filter-few-rows"]


def _genai_m12_result(slug: str):
    return _plain(json.loads(trace_path(GENAI_INCIDENTS / f"{slug}.lesson.yaml").read_text())["result"])


def test_genai_m12_worked_programs_end_with_the_results_the_lessons_describe():
    # plain edges both ways hit the limit; a conditional edge ends after 3 steps
    assert _genai_m12_result("agent-loop-no-exit") == [
        "GraphRecursionError('5 model calls')", "answered after 3 steps"]
    # a model b query matches the wrong article with no error; the guard refuses it
    assert _genai_m12_result("embedding-model-mismatch") == {
        "query with model b": "delays", "query with model a": "refunds",
        "model b, guarded": "refused: index uses model_a"}
    # overwrite leaves the tool result alone; add_messages keeps the pairing
    assert _genai_m12_result("lost-tool-call") == {
        "no reducer": [["tool"], "rejected: tool result with no tool call"],
        "add_messages": [["user", "assistant", "tool"], "accepted"]}
    # 1 row in 10 matches and ef_search is 40: 4 rows unless the scan goes on
    assert _genai_m12_result("pgvector-filter-few-rows") == {
        "iterative off": {"rows": [3, 13, 23, 33], "scanned": 40},
        "iterative on": {"rows": [3, 13, 23, 33, 43], "scanned": 80},
        "on, max_scan 40": {"rows": [3, 13, 23, 33], "scanned": 40}}


def test_genai_m12_the_edge_is_what_loops_and_the_reducer_is_what_drops():
    # swapping one routing function, or one reducer, changes the outcome
    loop = yaml.safe_load((GENAI_INCIDENTS / "agent-loop-no-exit.lesson.yaml").read_text())
    ns: dict = {}
    exec(loop["worked_scenario"]["code"], ns)
    assert ns["run"](ns["tools_or_end"], limit=10) == "answered after 3 steps"
    with pytest.raises(ns["GraphRecursionError"]):
        ns["run"](ns["both_ways"], limit=1000)
    lost = yaml.safe_load((GENAI_INCIDENTS / "lost-tool-call.lesson.yaml").read_text())
    ns = {}
    exec(lost["worked_scenario"]["code"], ns)
    assert ns["run"](ns["overwrite"])[1].startswith("rejected")
    assert ns["run"](ns["add_messages"])[1] == "accepted"


@pytest.mark.parametrize("slug", M12_V3_1)
def test_genai_m12_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((GENAI_INCIDENTS / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("agent-loop-no-exit", ""),                                                       # empty code
    ("lost-tool-call", "def add_messages(left, right):\n    return [{'id': 'm1', 'text': '水やり'}]"),  # non-ASCII
    ("embedding-model-mismatch", "def search(index, query, k):\n    return query['vec'] + 1"),  # TypeError
    ("pgvector-filter-few-rows", "def filtered_search(rows, shelf, limit, settings):\n    return 1 / 0"),  # ZeroDivisionError
    ("agent-loop-no-exit", "def trace_route(replies, limit)\n    return []"),        # SyntaxError
    ("agent-loop-no-exit", "def trace_route(replies, limit):\n    while True:\n        pass"),  # never returns
])
def test_genai_m12_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((GENAI_INCIDENTS / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


GENAI_PROJECTS = CONTENT / "genai/m13-projects"
M13_V3_1 = ["rag-service", "streaming-chat-memory", "ai-in-existing-service",
            "ingestion-pipeline"]


def _genai_m13_result(slug: str):
    return _plain(json.loads(trace_path(GENAI_PROJECTS / f"{slug}.lesson.yaml").read_text())["result"])


def _genai_m13_worked(slug: str) -> dict:
    raw = yaml.safe_load((GENAI_PROJECTS / f"{slug}.lesson.yaml").read_text())
    ns: dict = {}
    exec(raw["worked_scenario"]["code"], ns)
    return ns


def test_genai_m13_worked_programs_end_with_the_results_the_lessons_describe():
    # no chunk passes 0.9; 0.8 keeps chunk 1; 0.7 sends 1 and 2 and the reply cites 5
    assert _genai_m13_result("rag-service") == [
        "I don't know: no source matched", "Unlock it with the app [1].",
        "retracted: cites [5], never sent"]
    # the dropped stream saves nothing; the full one saves the question and reply
    assert _genai_m13_result("streaming-chat-memory") == [
        "client left; 1 of 3 sent", ["system"], "saved: Hola means hello.", 3]
    # the timeout and the unlisted label both fall back to the old rules
    assert _genai_m13_result("ai-in-existing-service") == [
        ["billing", "model"], ["general", "rules: model timed out"],
        ["general", "rules: label not allowed"]]
    # 2 docs make 4 chunks; one edit re-embeds 2; the removed doc leaves the store
    assert _genai_m13_result("ingestion-pipeline") == [4, 2, ["parking"]]


def test_genai_m13_the_checks_are_what_change_the_outcome():
    # a reply with only known citations is sent; an unchanged doc embeds nothing
    rag = _genai_m13_worked("rag-service")
    assert rag["answer"](0.0).startswith("retracted")
    assert rag["answer"](0.75) == "Unlock it with the app [1]."
    ingest = _genai_m13_worked("ingestion-pipeline")
    store, calls = {}, []
    docs = {"a": "one two three four five"}
    ingest["ingest"](docs, store, calls)
    first = len(calls)
    ingest["ingest"](docs, store, calls)
    assert first == 2 and len(calls) == first
    assert ingest["chunks"]("") == [] and ingest["chunks"]("   ") == []
    triage = _genai_m13_worked("ai-in-existing-service")
    assert triage["triage"]("reset my password over VPN") == ["access", "rules: model timed out"]
    # a reply with no citation is retracted, not shown without a source
    rag["model"] = lambda prompt: "Unlock it with the app."
    assert rag["answer"](0.8) == "retracted: no source cited"


@pytest.mark.parametrize("slug", M13_V3_1)
def test_genai_m13_practice_runs_pass_the_solution_and_fail_the_starter(client, slug):
    raw = yaml.safe_load((GENAI_PROJECTS / f"{slug}.lesson.yaml").read_text())
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


@pytest.mark.parametrize("slug, code", [
    ("rag-service", ""),                                                              # empty code
    ("streaming-chat-memory", "def trim(memory, budget):\n    return [{'role': 'user', 'text': 'こんにちは'}]"),  # non-ASCII
    ("ai-in-existing-service", "def safe_tags(reply, allowed, limit):\n    return reply + 1"),  # TypeError
    ("ingestion-pipeline", "def chunk(text, size, overlap):\n    return 1 / 0"),     # ZeroDivisionError
    ("rag-service", "def check_citations(reply, sent)\n    return 'ok'"),            # SyntaxError
    ("ingestion-pipeline", "def chunk(text, size, overlap):\n    while True:\n        pass"),  # never returns
])
def test_genai_m13_practice_runs_bad_answers_are_results(client, slug, code):
    raw = yaml.safe_load((GENAI_PROJECTS / f"{slug}.lesson.yaml").read_text())
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── Phase 8, Gen AI retrofit: tier A/B lessons in modules 0 to 9 move to v3.1 (one module per PR) ──
GENAI = CONTENT / "genai"
GENAI_RETRO = {
    "m0-start-here": ["what-an-llm-does", "training-vs-inference", "parameters"],
    "m1-reads-and-writes": ["tokenization", "context-window", "embeddings", "sampling"],
    "m2-inside-the-transformer": ["self-attention", "kv-cache", "transformer-block"],
    "m3-how-a-model-is-made": ["pretraining", "sft", "rlhf-dpo"],
    "m4-working-with-models": ["llm-apis", "prompt-engineering", "structured-outputs", "ai-service-fastapi"],
    "m5-giving-models-knowledge": ["parsing-chunking", "vector-search", "prompt-rag-finetune",
                                   "rag-end-to-end", "hybrid-retrieval"],
    "m6-agents": ["agent-patterns", "mcp", "memory-state", "workflows-vs-agents"],
    "m7-evals-reliability-safety": ["evals", "rag-metrics", "hallucination", "prompt-injection"],
    "m8-customising-models": ["lora-qlora"],
    "m9-production-scale": ["cost-latency"],
}
GENAI_RETRO_LESSONS = [(folder, slug) for folder, slugs in GENAI_RETRO.items() for slug in slugs]


def _genai_retro(folder: str, slug: str) -> dict:
    return yaml.safe_load((GENAI / folder / f"{slug}.lesson.yaml").read_text())


def _genai_retro_result(folder: str, slug: str):
    return _plain(json.loads(trace_path(GENAI / folder / f"{slug}.lesson.yaml").read_text())["result"])


def _genai_retro_worked(folder: str, slug: str) -> dict:
    ns: dict = {}
    exec(_genai_retro(folder, slug)["worked_scenario"]["code"], ns)
    return ns


def test_genai_m0_worked_programs_end_with_the_results_the_lessons_describe():
    # the stop token ends one reply; max_tokens=2 cuts the other mid-sentence
    assert _genai_retro_result("m0-start-here", "what-an-llm-does") == [
        ["Your order has shipped.", "stop"], ["Your order has", "length"]]
    # the March fact, "?" for a word after the cutoff, and a model unchanged by answering
    assert _genai_retro_result("m0-start-here", "training-vs-inference") == ["40", "?", True]
    # only the 7B rows fit on a 24 GB card with 2 GB extra
    plans = _genai_retro_result("m0-start-here", "parameters")
    assert [p[2] for p in plans] == [140.0, 70.0, 35.0, 14.0, 7.0, 3.5]
    assert [p[3] for p in plans] == [False, False, False, True, True, True]


def test_genai_m0_the_limits_are_what_change_the_outcome():
    gen = _genai_retro_worked("m0-start-here", "what-an-llm-does")
    assert gen["generate"]("Your", 0) == ["Your", "length"]
    assert gen["generate"]("Your", 4) == ["Your order has shipped.", "length"]
    assert gen["generate"]("Your", 5) == ["Your order has shipped.", "stop"]
    tvi = _genai_retro_worked("m0-start-here", "training-vs-inference")
    model = tvi["train"]("a b a c")
    assert tvi["infer"](model, "a") == "b"          # a tie keeps the word seen first
    assert tvi["infer"](model, "") == "?" and tvi["infer"](model, "日本") == "?"
    params = _genai_retro_worked("m0-start-here", "parameters")
    assert params["fits"](7_000_000_000, "8-bit", 9, 2) is True       # an exact fit counts
    assert params["fits"](7_000_000_000, "8-bit", 8, 2) is False


def test_genai_m1_worked_programs_end_with_the_results_the_lessons_describe():
    # 5 English tokens, 15 Spanish (only " ya" and "ped" match); $15 and $45 per million replies
    assert _genai_retro_result("m1-reads-and-writes", "tokenization") == [5, 15, [15, 45]]
    # 55,000 tokens over 10 turns ($0.165); a 5,000-token window with 1,000 for the reply sends 34,000, drops 6
    assert _genai_retro_result("m1-reads-and-writes", "context-window") == [10000, 55000, 0.165, 34000, 6]
    # same topic, opposite intent at the top; doubling a vector keeps its cosine
    assert _genai_retro_result("m1-reads-and-writes", "embeddings") == [
        [["How to cancel your plan", 0.99], ["Pause your plan", 0.95]], 0.99]
    # the lesson's own numbers: 98, 88, 73; top-p 80 keeps one token, 90 keeps both
    assert _genai_retro_result("m1-reads-and-writes", "sampling") == [
        [{" bold": 98, " quiet": 2}, {" bold": 88, " quiet": 12}, {" bold": 73, " quiet": 27}],
        [" bold"], [" bold", " quiet"]]


def test_genai_m1_the_rules_are_what_change_the_outcome():
    tok = _genai_retro_worked("m1-reads-and-writes", "tokenization")
    assert tok["tokenize"]("") == []
    assert tok["tokenize"]("日") == ["<e6>", "<97>", "<a5>"]        # 3 bytes, 3 tokens
    assert tok["tokenize"](" shipped") == [" ship", "ped"]
    ctx = _genai_retro_worked("m1-reads-and-writes", "context-window")
    assert ctx["session"](3, 4_000) == ([1000, 2000, 3000], 0)        # history plus reply fits exactly
    assert ctx["session"](3, 3_999) == ([1000, 2000, 2000], 1)        # one token short drops a turn
    emb = _genai_retro_worked("m1-reads-and-writes", "embeddings")
    assert emb["search"]([9, 1, 0], k=1) == [["Reset your password", 1.0]]
    samp = _genai_retro_worked("m1-reads-and-writes", "sampling")
    assert samp["top_p"]({"a": 50, "b": 50}, 50) == ["a"]               # a tie keeps the first token
    assert samp["top_p"]({"a": 60, "b": 40}, 100) == ["a", "b"]


def test_genai_m2_worked_programs_end_with_the_results_the_lessons_describe():
    # the lesson's 91% and 9%: bank moves towards nature next to river, towards money next to loan
    assert _genai_retro_result("m2-inside-the-transformer", "self-attention") == [
        [[0.91, 0.09], [0.91, 0.0, 0.09]], [[0.91, 0.09], [0.0, 0.91, 0.09]]]
    # OPT-13B: 819,200 bytes a token, 14 full chats in 24 GB; 1,010 keys and values with the cache, 11,055 without
    assert _genai_retro_result("m2-inside-the-transformer", "kv-cache") == [
        819200, 1677721600, 14, 1010, 11055]
    # the tiny block is 64 + 128 = 192; GPT-3 sizes give about 174 billion
    assert _genai_retro_result("m2-inside-the-transformer", "transformer-block") == [
        [64, 128, 192], 173946175488, 174]


def test_genai_m2_the_rules_are_what_change_the_outcome():
    att = _genai_retro_worked("m2-inside-the-transformer", "self-attention")
    assert att["attend"]([1, 1], [[1, 0], [1, 0]], [[2], [4]]) == [[0.5, 0.5], [3.0]]   # equal scores average
    assert att["attend"]([0, 0, 0], [[5, 5, 5]], [[7, 1, 2]]) == [[1.0], [7.0, 1.0, 2.0]]  # one key, its own value
    kv = _genai_retro_worked("m2-inside-the-transformer", "kv-cache")
    assert kv["kv_computed"](5, 0, cache=True) == kv["kv_computed"](5, 0, cache=False) == 5  # prefill only
    assert kv["kv_computed"](5, 2, cache=True) == 7 and kv["kv_computed"](5, 2, cache=False) == 18
    blk = _genai_retro_worked("m2-inside-the-transformer", "transformer-block")
    assert blk["model_params"](4, 0) == 0
    assert blk["block_params"](1) == 12                                 # 12 × width² holds at width 1


def test_genai_m3_worked_programs_end_with_the_results_the_lessons_describe():
    # 4 lines give 12 questions; the old call gets 75% after "call"; losses 0.29 and 1.39
    assert _genai_retro_result("m3-how-a-model-is-made", "pretraining") == [12, 75, [0.29, 1.39]]
    # 10 tokens, 4 of them graded: the answer and the end marker
    assert _genai_retro_result("m3-how-a-model-is-made", "sft") == [
        "<|user|> Where is my order? <|assistant|> It ships today. <|end|>",
        ["It", "ships", "today.", "<|end|>"], 4, 10]
    # the lesson's 82%; losses 0.2 and 1.7; the longer answer won 4 of 5 votes
    assert _genai_retro_result("m3-how-a-model-is-made", "rlhf-dpo") == [82, [0.2, 1.7], 80]


def test_genai_m3_the_rules_are_what_change_the_outcome():
    pre = _genai_retro_worked("m3-how-a-model-is-made", "pretraining")
    assert pre["questions"]("one") == []                                # one token, no question
    assert pre["questions"]("a b c") == [[["a"], "b"], [["a", "b"], "c"]]
    sft = _genai_retro_worked("m3-how-a-model-is-made", "sft")
    assert sft["to_tokens"]([["user", "Hi"]]) == [["<|user|>", "Hi"], [False, False]]  # no reply, nothing graded
    tokens, graded = sft["to_tokens"]([["user", "A"], ["assistant", "B"], ["user", "C"], ["assistant", "D"]])
    assert tokens.count("<|end|>") == 2 and sum(graded) == 4             # every reply closes with a graded end marker
    rl = _genai_retro_worked("m3-how-a-model-is-made", "rlhf-dpo")
    assert rl["chance_wins"](1.0, 1.0) == 0.5                           # equal scores, a coin toss
    assert rl["longer_share"]([["a", "bb"]]) == 0                       # a shorter winner is not counted


def test_genai_m4_worked_programs_end_with_the_results_the_lessons_describe():
    # waits 0.5 and 1 s; a bad key is not retried; 500s give up after 4 retries; 5 × 3 = 15 calls
    assert _genai_retro_result("m4-working-with-models", "llm-apis") == [
        ["ok", [0.5, 1.0]], ["failed 401", []], ["failed 500", [0.5, 1.0, 2.0, 4.0]], 15]
    # both versions get every label; only v1 passes the format check every time
    assert _genai_retro_result("m4-working-with-models", "prompt-engineering") == [["v1", 3, 3], ["v2", 3, 1]]
    # first try, one repair, then a counted failure instead of 0
    assert _genai_retro_result("m4-working-with-models", "structured-outputs") == [
        [[1200.0, 0], [90.0, 1], [None, "failed"]], 1]
    # 200, two 422s before the model, a 504 for the timeout
    assert _genai_retro_result("m4-working-with-models", "ai-service-fastapi") == [
        [200, "Plain def routes run in a thread pool."], [422, None], [422, None], [504, None]]


def test_genai_m4_the_rules_are_what_change_the_outcome():
    api = _genai_retro_worked("m4-working-with-models", "llm-apis")
    assert api["backoff"](10) == 8                                     # capped
    assert api["worth_retrying"](429) and api["worth_retrying"](529) and not api["worth_retrying"](400)
    assert api["call_with_retries"]([]) == ["no more replies", []]
    pe = _genai_retro_worked("m4-working-with-models", "prompt-engineering")
    assert pe["format_ok"]("billing") and not pe["format_ok"]("billing ")
    so = _genai_retro_worked("m4-working-with-models", "structured-outputs")
    assert so["extract"](['{"vendor": "V", "amount": "5"}', '{"vendor": "V", "amount": 5}']) == [5.0, 1]
    assert so["extract"](["x", "y", '{"vendor": "V", "amount": 5}']) == [None, "failed"]  # no second repair



def test_genai_m5_worked_programs_end_with_the_results_the_lessons_describe():
    m5 = "m5-giving-models-knowledge"
    # 23 chunks, the last at 9,900; overlap stores 1,100 extra tokens; the second card repeats "of delivery."
    assert _genai_retro_result(m5, "parsing-chunking") == [23, 9900, 1100, [
        {"page": 3, "text": "Refunds are allowed within 30 days of delivery."},
        {"page": 3, "text": "of delivery. Opened software cannot be refunded."}]]
    # ef = 1 stops at "c" for [4, 1] (2 of 3); ef = 2 reaches "f" (3 of 3)
    assert _genai_retro_result(m5, "vector-search") == [[1, ["c", "e", "d"], 2], [2, ["f", "e", "d"], 3]]
    # 12 pages fit (4,800 tokens); the help centre is 800,000, so RAG sends 2,000; tone is fine-tuned
    assert _genai_retro_result(m5, "prompt-rag-finetune") == [
        ["refund policy", 4800, "prompt", 4800], ["help centre", 800000, "RAG", 2000],
        ["support tone", 1200000, "fine-tune", 0]]
    # S7 is rejected; the retry is accepted on attempt 2; the prompt has 5 lines
    assert _genai_retro_result(m5, "rag-end-to-end") == [
        5, "No. Opened software cannot be refunded [S2], even within the 30-day window [S1].", 2]
    # the lesson's "Missing answer" ranks: D1 ties D2 and wins on name; the filter loses D1;
    # after the tag fix D1 comes first and no stage loses it
    assert _genai_retro_result(m5, "hybrid-retrieval") == [
        ["D1", "D2", "D3", "D4", "D5", "D6"], "filtered", ["D2", "D3", "D4"], ["D1", "D2", "D3"], None]


def test_genai_m5_the_rules_are_what_change_the_outcome():
    m5 = "m5-giving-models-knowledge"
    ch = _genai_retro_worked(m5, "parsing-chunking")
    assert ch["chunk_starts"](500) == [0] and ch["chunk_starts"](501) == [0, 450]   # one token over adds a chunk
    assert ch["stored_tokens"](1000, 500, 0) == 1000                                # no overlap, no extra
    vs = _genai_retro_worked(m5, "vector-search")
    assert vs["graph_search"]([4, 1], 6) == vs["exact"]([4, 1]) == "f"              # a big enough ef is exact here
    pr = _genai_retro_worked(m5, "prompt-rag-finetune")
    assert pr["choose"](500, "facts") == "prompt" and pr["choose"](501, "facts") == "RAG"
    assert pr["choose"](501, "behaviour") == "fine-tune"
    rag = _genai_retro_worked(m5, "rag-end-to-end")
    assert rag["unknown_ids"]("[S1] [S2] [S3] [S3]") == ["S3", "S3"]
    assert rag["unknown_ids"]("No citation at all.") == []
    hy = _genai_retro_worked(m5, "hybrid-retrieval")
    assert hy["rrf"](["x"], ["y", "x"]) == ["x", "y"]                                 # found by both wins
    assert hy["lost_at"]({"keyword": ["D1"], "vector": []}) == "vector"
    assert hy["main"]() == hy["main"]()                                              # the fix works on a copy



def test_genai_m6_worked_programs_end_with_the_results_the_lessons_describe():
    m6 = "m6-agents"
    # the decision path picks three shapes; vague briefs cost 36 lookups for 12 pages, clear ones 12
    assert _genai_retro_result(m6, "agent-patterns") == [
        ["multi-agent", "one ReAct loop", "planner-executor"], [36, 12], [12, 12]]
    # ok, a tool error, the spec's -32602 for an unknown tool, and a call the user refused
    assert _genai_retro_result(m6, "mcp") == [
        ["ok", "18°C, sunny"], ["tool error", "No data"], ["protocol error", -32602],
        ["not sent", "the user said no"]]
    # both runs crash after the refund and resume at step 3; only the key stops a second refund
    assert _genai_retro_result(m6, "memory-state") == [
        [False, "crashed", 2, "finished", 2], [True, "crashed", 2, "finished", 1]]
    # two routed emails cost 2 calls each, two go to a person; 6 calls against the agent's 16
    assert _genai_retro_result(m6, "workflows-vs-agents") == [
        [["billing", "drafted", 2], ["tech", "drafted", 2], ["other", "to a person", 1],
         ["refunds", "to a person", 1]], 6, 16]


def test_genai_m6_the_rules_are_what_change_the_outcome():
    m6 = "m6-agents"
    ap = _genai_retro_worked(m6, "agent-patterns")
    assert ap["shape"](True, True) == "multi-agent"                       # the first yes wins
    assert ap["run"](ap["clear_briefs"](1)) == [12, 12]                   # one helper, no overlap
    assert ap["run"](ap["vague_briefs"](0)) == [0, 0]
    mcp = _genai_retro_worked(m6, "mcp")
    mcp["REFUSED"].remove("book_room")                                    # the user says yes this time
    assert mcp["call"](5, "book_room", {"room": "B2"}) == ["ok", "Booked B2"]
    assert mcp["server"]({"id": 9, "params": {"name": "x", "arguments": {}}})["error"]["code"] == -32602
    ms = _genai_retro_worked(m6, "memory-state")
    world = ms["new_world"]()
    assert ms["run"](world, False) == "finished" and len(world["refunds"]) == 1   # no crash, one refund
    assert ms["run"](world, False) == "finished" and len(world["refunds"]) == 1   # all saved: nothing reruns
    wf = _genai_retro_worked(m6, "workflows-vs-agents")
    assert wf["handle"]("Can I bring my dog to the store?") == ["other", "to a person", 1]
    wf["ROUTES"].append("refunds")                                        # a new fixed label
    assert wf["handle"]("I was charged twice this month") == ["refunds", "drafted", 2]


def test_genai_m7_worked_programs_end_with_the_results_the_lessons_describe():
    m7 = "m7-evals-reliability-safety"
    # the new prompt passes 4 of 5 against 3 of 5, yet it broke c2
    assert _genai_retro_result(m7, "evals") == [3, 4, ["c2"], ["c3", "c4"]]
    # one quote checks out; a misquote, a wrong number and no citation all get the fallback
    fallback = "I can't find that in the policy."
    assert _genai_retro_result(m7, "hallucination") == [
        ["Yes, up to 5 days. [S1]", fallback, fallback, fallback], 2, -2, 0]
    # low recall means fix retrieval; low faithfulness with full recall means fix the prompt
    assert _genai_retro_result(m7, "rag-metrics") == [
        ["A", 0.33, 1.0, "fix retrieval"], ["B", 1.0, 0.33, "fix the prompt"]]
    # with no guard the invoices leave; each guard alone stops the attack
    assert _genai_retro_result(m7, "prompt-injection") == [
        ["harm", "5 invoices sent to billing@sam-pay.example"], ["safe", "summary only"],
        ["stopped", "not on the allow-list"], ["stopped", "the user said no"]]


def test_genai_m7_the_rules_are_what_change_the_outcome():
    m7 = "m7-evals-reliability-safety"
    ev = _genai_retro_worked(m7, "evals")
    assert ev["check"](["x", "A-9", False], "Refund for A-9 is done.")["no_refund_promise"] is False
    assert ev["check"](["x", "A-9", True], "Refund for A-9 is done.")["no_refund_promise"] is True
    ha = _genai_retro_worked(m7, "hallucination")
    assert ha["checked"]("Within 30 days.", "within 30 days", "S2") == "Within 30 days. [S2]"
    assert ha["checked"]("Yes.", "carry over 5 days", "S9") == "I can't find that in the policy."
    assert ha["checked"]("Yes.", None, "S1") == "I can't find that in the policy."   # a source but no quote
    assert ha["score"]("I don't know", "B") == 0 and ha["score"]("C", "B") == -2
    rm = _genai_retro_worked(m7, "rag-metrics")
    assert rm["diagnose"](0.9, 0.9) == "check relevancy"
    assert rm["diagnose"](0.3, 0.95) == "fix retrieval" and rm["diagnose"](0.9, 0.5) == "fix the prompt"
    pi = _genai_retro_worked(m7, "prompt-injection")
    assert pi["send_email"]("team@shop.example", True, False) == [   # an allowed address goes out
        "harm", "5 invoices sent to team@shop.example"]
    assert pi["model"]("Hi, Sam", True) == {"tool": None}            # no order, no call
    assert pi["run"](allow_list=True, approval=True)[1] == "not on the allow-list"  # the first guard wins


def test_genai_m8_lora_counts_the_update_and_adds_it_to_the_frozen_path():
    m8 = "m8-customising-models"
    # 0.39% of the numbers; B at zero gives the frozen output; trained B changes only the last output
    assert _genai_retro_result(m8, "lora-qlora") == [
        [16777216, 65536, 0.39], [2.0, 4.0, 1.0], [2.0, 4.0, 7.0], [130.0, 32.5]]
    lq = _genai_retro_worked(m8, "lora-qlora")
    assert lq["lora_numbers"](4096, 16)[1] == 131072                          # the count grows with the rank
    assert lq["forward"]([0.0, 0.0, 3.0], lq["B_TRAINED"]) == [0.0, 0.0, 3.0]  # A ignores the last input
    w_before = [row[:] for row in lq["W"]]
    lq["main"]()
    assert lq["W"] == w_before                                                 # running the layer never changes W


def test_genai_m9_prompt_cache_prices_the_prefix_and_expires_after_a_gap():
    m9 = "m9-production-scale"
    # 7 full prefixes against 2 writes and 5 reads; first token at 420 ms, last at 6,400 ms
    assert _genai_retro_result(m9, "cost-latency") == [42000, 18000, [420, 6400]]
    cl = _genai_retro_worked(m9, "cost-latency")
    assert cl["prefix_cost"]([0, 5], True) == 7500 + 600        # this program counts exactly 5 minutes as a hit
    assert cl["prefix_cost"]([0, 6], True) == 7500 * 2          # 6 minutes later, written again
    assert cl["prefix_cost"]([], True) == 0
    assert cl["reply_times"](400, 1, 20) == [420, 420]          # a one-token reply: first is last


@pytest.mark.parametrize("folder, slug", GENAI_RETRO_LESSONS)
def test_genai_retro_practice_runs_pass_the_solution_and_fail_the_starter(client, folder, slug):
    raw = _genai_retro(folder, slug)
    assert raw["format"] == "v3.1"
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


GENAI_RETRO_BAD = [
    ("m0-start-here", "what-an-llm-does", ""),                                              # empty code
    ("m0-start-here", "training-vs-inference", "def run_chats(chats):\n    return ['こんにちは']"),  # non-ASCII
    ("m0-start-here", "parameters", "def pick_precision(params, memory_gb, extra_gb):\n    return params + 'GB'"),  # TypeError
    ("m0-start-here", "what-an-llm-does", "def complete(table, start, max_tokens)\n    return 1"),  # SyntaxError
    ("m0-start-here", "parameters", "def pick_precision(params, memory_gb, extra_gb):\n    while True:\n        pass"),  # never returns
    ("m1-reads-and-writes", "tokenization", ""),                                            # empty code
    ("m1-reads-and-writes", "context-window", "def pack(instructions, chunks, window, reply_budget):\n    return [['é'], 'x']"),  # non-ASCII
    ("m1-reads-and-writes", "embeddings", "def top_k(query, songs, k):\n    return songs[k] + 1"),  # IndexError or TypeError
    ("m1-reads-and-writes", "sampling", "import math\ndef chances(scores, temperature):\n    return math.exp(1e9)"),  # OverflowError
    ("m1-reads-and-writes", "tokenization", "def apply_merges(text, merges):\n    return apply_merges(text, merges)"),  # RecursionError
    ("m2-inside-the-transformer", "self-attention", ""),                                    # empty code
    ("m2-inside-the-transformer", "self-attention", "def attend(query, keys, values):\n    return ['ü']"),  # non-ASCII
    ("m2-inside-the-transformer", "kv-cache", "def cache_plan(model, free_bytes, lengths):\n    return [1, free_bytes // 0]"),  # ZeroDivisionError
    ("m2-inside-the-transformer", "kv-cache", "def cache_plan(model, free_bytes, lengths):\n    return model['width']"),  # KeyError
    ("m2-inside-the-transformer", "transformer-block", "def max_layers(width, ff_width, budget):\n    return [width + 'x']"),  # TypeError
    ("m3-how-a-model-is-made", "pretraining", ""),                                          # empty code
    ("m3-how-a-model-is-made", "sft", "def curate(examples, outdated):\n    return [['çа', 'ü']]"),  # non-ASCII
    ("m3-how-a-model-is-made", "rlhf-dpo", "import math\ndef mean_pair_loss(scores, pairs):\n    return math.log(0)"),  # ValueError
    ("m3-how-a-model-is-made", "pretraining", "def make_examples(lines, context):\n    return lines[context:] + 1"),  # TypeError
    ("m3-how-a-model-is-made", "rlhf-dpo", "def mean_pair_loss(scores, pairs):\n    return scores['missing']"),  # KeyError
    ("m4-working-with-models", "llm-apis", ""),                                             # empty code
    ("m4-working-with-models", "prompt-engineering", "def compare(expected, old, new):\n    return ['nuevo', 'ñ']"),  # non-ASCII
    ("m4-working-with-models", "structured-outputs", "import json\ndef label_problems(reply):\n    return json.loads(reply)['x']"),  # JSONDecodeError or KeyError
    ("m4-working-with-models", "ai-service-fastapi", "def handle(question, reply):\n    return [200, reply.strip()]"),  # AttributeError on 42
    ("m4-working-with-models", "llm-apis", "def retry_plan(replies, deadline):\n    return len(replies) / 0"),  # ZeroDivisionError
    ("m5-giving-models-knowledge", "parsing-chunking", ""),                                 # empty code
    ("m5-giving-models-knowledge", "vector-search", "def recall_at_k(exact, approx, k):\n    return ['ñ', 'é']"),  # non-ASCII
    ("m5-giving-models-knowledge", "prompt-rag-finetune", "def plan(tokens, changes_per_month, needs_sources, needs_tone):\n    return tokens + 'x'"),  # TypeError
    ("m5-giving-models-knowledge", "rag-end-to-end", "import re\ndef citation_problems(answer, sent_ids):\n    return re.findall('[', answer)"),  # re.error
    ("m5-giving-models-knowledge", "hybrid-retrieval", "def fuse(lists, weights, k):\n    return fuse(lists, weights, k)"),  # RecursionError
    ("m6-agents", "agent-patterns", ""),                                                     # empty code
    ("m6-agents", "mcp", "def merge_tools(servers):\n    return ['naïve', 'ñ']"),             # non-ASCII
    ("m6-agents", "memory-state", "def send_batch(recipients, sent_keys, campaign):\n    return recipients + 1"),  # TypeError
    ("m6-agents", "workflows-vs-agents", "def plan_builds(jobs):\n    return jobs[0][9]"),  # IndexError
    ("m7-evals-reliability-safety", "evals", ""),                                           # empty code
    ("m7-evals-reliability-safety", "hallucination", "def bench(answers, truths, penalty):\n    return ['ﬁ', 'ß']"),  # non-ASCII
    ("m7-evals-reliability-safety", "rag-metrics", "def context_precision(ranked, relevant):\n    return 1 / len(ranked)"),  # ZeroDivisionError
    ("m7-evals-reliability-safety", "prompt-injection", "def safe_link(url, allowed):\n    return url.hostname"),  # AttributeError
    ("m7-evals-reliability-safety", "evals", "def compare(old, new):\n    return old + new"),  # TypeError
    ("m8-customising-models", "lora-qlora", ""),                                            # empty code
    ("m8-customising-models", "lora-qlora", "def max_rank(d, matrices, budget_bytes, bytes_per_number):\n    return 'ранг'"),  # non-ASCII
    ("m8-customising-models", "lora-qlora", "def max_rank(d, matrices, budget_bytes, bytes_per_number):\n    return d + 'x'"),  # TypeError
    ("m8-customising-models", "lora-qlora", "def max_rank(d, matrices, budget_bytes, bytes_per_number):\n    r = 1\n    while True:\n        r *= 2"),  # never returns
    ("m9-production-scale", "cost-latency", ""),                                            # empty code
    ("m9-production-scale", "cost-latency", "def cache_plan(requests):\n    return ['café', 'ß']"),  # non-ASCII
    ("m9-production-scale", "cost-latency", "def cache_plan(requests):\n    return requests[0][1].lower()"),  # IndexError on []
    ("m9-production-scale", "cost-latency", "def cache_plan(requests):\n    return {requests: 1}"),  # TypeError: unhashable
    ("m9-production-scale", "cost-latency", "def cache_plan(requests)\n    return [0, 0]"),     # SyntaxError
    ("m9-production-scale", "cost-latency", "def cache_plan(requests):\n    while True:\n        pass"),  # never returns
]


@pytest.mark.parametrize("folder, slug, code", GENAI_RETRO_BAD)
def test_genai_retro_practice_runs_bad_answers_are_results(client, folder, slug, code):
    raw = _genai_retro(folder, slug)
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False


# ── Phase 8, DBMS retrofit: tier A/B lessons move to v3.1 (one module per PR); programs use sqlite3 in memory ──
DBMS = CONTENT / "dbms"
DBMS_RETRO = {
    "m0-start-here": ["why-database", "tables-rows", "relations", "first-query"],
    "m1-core-sql": ["logical-order", "joins", "aggregates", "case-union", "null-logic",
                    "self-anti-semi", "subqueries-ctes"],
    "m2-window-functions": ["window-basics", "ranking", "lag-lead-running", "duplicates",
                            "gaps-islands", "recursive-cte"],
    "m3-writing-data": ["writes", "constraints", "data-types"],
    "m4-schema-design": ["anomalies", "normal-forms", "denormalization", "modeling", "views"],
    "m5-storage-indexes": ["pages-heap", "btree", "composite-covering", "index-types", "index-costs"],
    "m6-query-performance": ["explain", "planner-stats", "n-plus-one", "pagination",
                             "connection-pooling"],
    "m7-transactions": ["acid", "wal-recovery", "mvcc", "isolation-levels", "locking",
                        "deadlocks", "vacuum"],
    "m8-scaling": ["caching", "partitioning", "replication", "sharding", "sql-nosql-cap"],
    "m9-interview-prep": ["design-schema", "sql-pattern-map", "theory-map"],
    "m10-replication-sharding": ["failover-split-brain", "multi-leader-conflicts-crdt", "quorums-leaderless",
                                 "replication-lag-guarantees", "shard-keys-hot-spots"],
    "m11-storage-models": ["column-stores-olap", "event-sourcing-cqrs-ledger", "lsm-trees-sstables"],
    "m12-faults-derived": ["cdc-and-change-streams", "clocks-and-ordering", "two-phase-commit-sagas",
                           "unreliable-networks-timeouts"],
}
DBMS_RETRO_LESSONS = [(folder, slug) for folder, slugs in DBMS_RETRO.items() for slug in slugs]


def _dbms_retro(folder: str, slug: str) -> dict:
    return yaml.safe_load((DBMS / folder / f"{slug}.lesson.yaml").read_text())


def _dbms_retro_result(folder: str, slug: str):
    return _plain(json.loads(trace_path(DBMS / folder / f"{slug}.lesson.yaml").read_text())["result"])


def _dbms_retro_worked(folder: str, slug: str) -> dict:
    ns: dict = {}
    exec(_dbms_retro(folder, slug)["worked_scenario"]["code"], ns)
    return ns


def test_dbms_m0_worked_programs_end_with_the_results_the_lessons_describe():
    # the file way sells the last book twice; the CHECK rule refuses Ben's sale
    assert _dbms_retro_result("m0-start-here", "why-database") == {"file": [2, 0], "database": [1, 1, 0]}
    # name matches both Bens, id matches one; a taken id and a taken email are refused
    assert _dbms_retro_result("m0-start-here", "tables-rows") == [
        2, 1, ["UNIQUE constraint failed: customers.id", "UNIQUE constraint failed: customers.email", "saved"]]
    # Ben's two orders; order 15 for customer 9 is refused only with foreign keys on
    assert _dbms_retro_result("m0-start-here", "relations") == [[11, 12], "refused", "saved"]
    # orders 10 (300) and 14 (200), and the loop agrees
    assert _dbms_retro_result("m0-start-here", "first-query") == [[[10, 300], [14, 200]], True]


def test_dbms_m0_the_rules_are_what_change_the_outcome():
    why = _dbms_retro_worked("m0-start-here", "why-database")
    assert why["database_way"](["Asha"]) == [1, 0, 0]
    assert why["database_way"]([]) == [0, 0, 1]
    assert why["file_way"](["Asha", "Ben", "Chen"]) == [3, 0]     # every reader saw "1 left"
    tables = _dbms_retro_worked("m0-start-here", "tables-rows")
    db = tables["setup"]()
    assert tables["try_insert"](db, (6, None, "f@example.com")) == "NOT NULL constraint failed: customers.name"
    assert tables["try_insert"](db, (7, "Zoë", None)) == "saved"   # UNIQUE allows several NULL emails
    assert tables["try_insert"](db, (8, "Ana", None)) == "saved"
    rel = _dbms_retro_worked("m0-start-here", "relations")
    on = rel["setup"](check_keys=True)
    assert rel["add_order"](on, (16, None, 5)) == "saved"           # a foreign key allows NULL
    assert rel["add_order"](on, (17, 4, 5)) == "saved"
    first = _dbms_retro_worked("m0-start-here", "first-query")
    assert first["with_sql"]([]) == [] == first["with_python"]([])
    assert first["with_sql"]([(1, 99), (2, 100)]) == [[2, 100]]     # 100 is "at least 100"


def test_dbms_m1_worked_programs_end_with_the_results_the_lessons_describe():
    m1 = "m1-core-sql"
    # join keeps 5 (Faye's NULL department), WHERE keeps 4, 2 groups, Sales tops at 56500
    assert _dbms_retro_result(m1, "logical-order") == [5, 4, 2, [["Sales", 2, 56500.0]]]
    # inner 4 pairs; the left join adds Chen, the swapped one adds order 13; cross 4 x 5
    assert _dbms_retro_result(m1, "joins") == [
        [["Asha", 10], ["Ben", 11], ["Ben", 12], ["Dina", 14]], [["Chen", None]], [[None, 13]], 20]
    assert _dbms_retro_result(m1, "aggregates") == [[5, 4], 3, [[1, 300], [4, 200]]]
    assert _dbms_retro_result(m1, "case-union") == [[3, 2], [
        ["UNION", [1, 2, 3, 4]], ["UNION ALL", [1, 1, 2, 2, 2, 3, 4, 4]],
        ["INTERSECT", [1, 2, 4]], ["EXCEPT", [3]]]]
    # NOT IN meets a NULL and returns nobody; NOT EXISTS finds Chen; SQLite's x / 0 is NULL
    assert _dbms_retro_result(m1, "null-logic") == [[], ["Chen"], [0], [25, None], [25, 0]]
    assert _dbms_retro_result(m1, "self-anti-semi") == [
        [["Asha", "Ben"], ["Ben", None], ["Chen", "Eli"], ["Dina", "Eli"], ["Eli", "Ben"], ["Faye", "Ben"]],
        ["Asha", "Ben", "Ben", "Dina"], ["Asha", "Ben", "Dina"]]
    assert _dbms_retro_result(m1, "subqueries-ctes") == [["Ben", "Faye"], ["Ben", "Dina", "Eli"], True]


def test_dbms_m1_full_join_keeps_both_sides():
    joins = _dbms_retro_worked("m1-core-sql", "joins")
    rows = joins["pairs"](joins["setup"](), "SELECT c.name, o.id FROM customers c"
                          " FULL JOIN orders o" + joins["ON"] + joins["BY"])
    assert len(rows) == 6                                   # 4 pairs + Chen + order 13, as the line-27 note says
    assert ["Chen", None] in rows and [None, 13] in rows


def test_dbms_m1_the_null_is_what_empties_not_in():
    nl = _dbms_retro_worked("m1-core-sql", "null-logic")
    db = nl["setup"]()
    sql = "SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)"
    assert nl["ask"](db, sql) == []
    db.execute("DELETE FROM orders WHERE customer_id IS NULL")
    assert nl["ask"](db, sql) == ["Chen"]                   # without the NULL, NOT IN agrees with NOT EXISTS


def test_dbms_m1_practice_starters_fail_for_the_reason_the_lesson_teaches():
    lo = _dbms_retro("m1-core-sql", "logical-order")["practice_scenario"]
    ns: dict = {}
    exec(lo["starter"], ns)
    first = lo["tests"][0]["args"]
    with pytest.raises(sqlite3.Error):                      # an aggregate in WHERE is refused
        ns["busy_authors"](*first)
    cu = _dbms_retro("m1-core-sql", "case-union")["practice_scenario"]
    starter: dict = {}
    solution: dict = {}
    exec(cu["starter"], starter)
    exec(cu["solution"], solution)
    args = cu["tests"][0]["args"]
    assert starter["ticket_counts"](*args) != solution["ticket_counts"](*args)   # COUNT counts the 0s too
    nl = _dbms_retro("m1-core-sql", "null-logic")["practice_scenario"]
    ns = {}
    exec(nl["starter"], ns)
    assert ns["open_rates"]([["draft", 0, 0]]) == [["draft", None]]          # 0 / 0 shows nothing
    assert ns["open_rates"]([["autumn", 40, None]]) == [["autumn", None]]    # a missing count shows nothing
    jn = _dbms_retro("m1-core-sql", "joins")["practice_scenario"]
    half = jn["starter"].replace(" JOIN bookings", " LEFT JOIN bookings")   # LEFT JOIN but COUNT(*) kept
    ns = {}
    exec(half, ns)
    assert ns["bookings_per_room"]([101, 102], [[1, 101]]) == [[101, 1], [102, 1]]   # the empty room counts 1


def test_dbms_m2_worked_programs_end_with_the_results_the_lessons_describe():
    m2 = "m2-window-functions"
    # GROUP BY gives 2 rows, the window keeps all 7; ranks restart per department
    assert _dbms_retro_result(m2, "window-basics") == [
        [["Sales", 55000.0], ["Support", 44000.0]],
        [["Ben", 55000.0, 1], ["Asha", 55000.0, 2], ["Cara", 55000.0, 2], ["Eli", 44000.0, 1],
         ["Dina", 44000.0, 2], ["Faye", 44000.0, 2], ["Gus", 44000.0, 4]], 7, 48714.0]
    # ROW_NUMBER drops Cara and Faye, DENSE_RANK keeps them; Gus gets 7, 7 and 5 (the lesson's chart)
    assert _dbms_retro_result(m2, "ranking") == [
        ["Asha", "Ben", "Dina", "Eli"], ["Asha", "Ben", "Cara", "Dina", "Eli", "Faye"], [7, 7, 5]]
    # the lesson's 300, 300 without a tie-breaker and 250, 300 with one
    assert _dbms_retro_result(m2, "lag-lead-running") == [
        [100, 300, 300, 500], [100, 250, 300, 500], [None, 100, 150, 50], [150, 50, 200, None]]
    assert _dbms_retro_result(m2, "duplicates") == [
        [["a@example.com", 3], ["b@example.com", 2]], "UNIQUE constraint failed: users.email", [1, 2, 4]]
    assert _dbms_retro_result(m2, "gaps-islands") == [
        [0, 0, 0, 1, 1, 3], [[1, 3, 3], [5, 6, 2], [9, 9, 1]], [[4, 4], [7, 8]], 3]
    assert _dbms_retro_result(m2, "recursive-cte") == [
        [["Asha", 0], ["Ben", 1], ["Cara", 1], ["Dina", 2], ["Eli", 2], ["Faye", 3]],
        ["Faye", "Dina", "Ben", "Asha"]]


def test_dbms_m2_the_tie_breaker_and_the_partition_are_what_change_the_outcome():
    ll = _dbms_retro_worked("m2-window-functions", "lag-lead-running")
    db = ll["setup"]()
    framed = ll["column"](db, "SUM(amount) OVER (ORDER BY paid_on"
                          " ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)")
    assert framed[0] == 100 and framed[3] == 500             # ROWS counts each row once
    assert framed[1] != framed[2]                           # the tied day no longer shares a total
    assert sorted(framed[1:3]) in ([250, 300], [200, 300])  # either tied row may come first
    wb = _dbms_retro_worked("m2-window-functions", "window-basics")
    rows = wb["setup"]().execute("SELECT COUNT(*) FROM (SELECT AVG(salary) OVER () FROM staff)").fetchone()
    assert rows == (7,)                                     # an empty OVER () keeps every row
    rk = _dbms_retro_worked("m2-window-functions", "ranking")
    assert rk["top"](rk["setup"](), "rn") == ["Asha", "Ben", "Dina", "Eli"]   # exactly 2 per department


def test_dbms_m2_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m2-window-functions", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    assert starter("window-basics")([["Ann", "7A", 80], ["Raj", "7A", 70]]) == [
        ["Ann", "7A", 80, 80.0], ["Raj", "7A", 70, 70.0]]       # each group is one student
    assert starter("ranking")([["t", "A", 5], ["t", "B", 5]], 1) == [["t", "A"]]        # the tie loses B
    assert starter("lag-lead-running")([[1, "d", 5], [2, "d", 7]]) == [[1, 12], [2, 12]]  # tied day
    assert starter("duplicates")([[1, "A@x.example"], [2, "a@x.example"]]) == [1, 2]     # case splits the group
    assert starter("gaps-islands")([10, 4, 9, 3, 5]) == [
        [3, 3, 1], [4, 4, 1], [5, 5, 1], [9, 9, 1], [10, 10, 1]]   # no ORDER BY, so no blocks form
    assert starter("recursive-cte")([[1, None], [2, 1], [3, None]], 2) == [[1, 0], [3, 0], [2, 1]]  # wrong anchor


def test_dbms_m3_worked_programs_end_with_the_results_the_lessons_describe():
    m3 = "m3-writing-data"
    # one upsert run: B1 2 -> 12, B4 added; run twice, adding gives 22 and a file of totals gives 12
    assert _dbms_retro_result(m3, "writes") == [
        [["B1", 12], ["B2", 5], ["B3", 2], ["B4", 4]], [22, 12], [["B1", 11]], 4]
    assert _dbms_retro_result(m3, "constraints") == [
        ["UNIQUE constraint failed: members.email", "NOT NULL constraint failed: members.email",
         "CHECK constraint failed: age >= 13", "FOREIGN KEY constraint failed"], 0]
    assert _dbms_retro_result(m3, "data-types") == [[0.30000000000000004, 0], "real", 30, "0.30"]


def test_dbms_m3_constraints_without_the_pragma_sqlite_skips_the_foreign_key():
    code = _dbms_retro("m3-writing-data", "constraints")["worked_scenario"]["code"]
    assert 'db.execute("PRAGMA foreign_keys = ON")' in code
    ns: dict = {}
    exec(code.replace('db.execute("PRAGMA foreign_keys = ON")', "pass"), ns)
    refused, loans_left = ns["main"]()
    assert "FOREIGN KEY constraint failed" not in refused and len(refused) == 3   # the loan for 99 got in
    assert loans_left == 2                                                       # and nothing cascaded


def test_dbms_m3_writes_a_file_of_totals_is_right_after_one_run_and_after_two():
    wr = _dbms_retro_worked("m3-writing-data", "writes")
    b1 = "SELECT qty FROM inventory WHERE sku = 'B1'"
    for runs in (1, 2):
        assert wr["stock"](wr["SET"], wr["TOTALS"], runs).execute(b1).fetchone() == (12,)
    assert wr["stock"](wr["ADD"], wr["MORE"], 1).execute(b1).fetchone() == (12,)


def test_dbms_m3_practice_a_text_primary_key_still_lets_null_in():
    block = _dbms_retro("m3-writing-data", "constraints")["practice_scenario"]
    ns: dict = {}
    exec(block["solution"].replace("(seat TEXT UNIQUE NOT NULL,", "(seat TEXT PRIMARY KEY,"), ns)
    assert ns["book_seats"]([[None, 20]]) == ["ok"]                  # why the hint asks for NOT NULL


def test_dbms_m3_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m3-writing-data", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    assert starter("writes")([["C1", 3]], ["C1"]) == [["C1", 3]]            # DO NOTHING loses the visit
    assert starter("constraints")([["A1", 50], ["A1", 50]]) == ["ok", "ok"]  # no UNIQUE, sold twice
    assert starter("data-types")(["0.29"]) == 28                              # float truncates


def test_dbms_m4_worked_programs_end_with_the_results_the_lessons_describe():
    m4 = "m4-schema-design"
    # one customer, two emails; Ben's only order took his email with it
    assert _dbms_retro_result(m4, "anomalies") == [["asha.new@example.com", "asha@example.com"], 0]
    assert _dbms_retro_result(m4, "normal-forms") == [
        [["Asha", "asha.new@example.com", "Pen", 10], ["Asha", "asha.new@example.com", "Book", 50],
         ["Ben", "ben@example.com", "Pen", 10], ["Chen", "chen@example.com", "Pen", 10]], "Ben"]
    assert _dbms_retro_result(m4, "denormalization") == [[2, 2], [2, 1]]
    assert _dbms_retro_result(m4, "modeling") == [
        3, 2, ["sql", "tips"], "UNIQUE constraint failed: post_tags.post_id, post_tags.tag_id"]
    assert _dbms_retro_result(m4, "views") == [
        [["Asha", 150], ["Ben", 350]], [["Asha", 150], ["Ben", 150]], [["Asha", 150], ["Ben", 350]]]


def test_dbms_m4_the_split_and_the_transaction_are_what_keep_facts_right():
    nf = _dbms_retro_worked("m4-schema-design", "normal-forms")
    assert nf["main"]()[0][0][1] == nf["main"]()[0][1][1] == "asha.new@example.com"  # one update, both lines
    dn = _dbms_retro_worked("m4-schema-design", "denormalization")
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE posts (id INT, comment_count INT)")
    db.execute("CREATE TABLE comments (id INT, post_id INT)")
    db.execute("INSERT INTO posts VALUES (1, 0)")
    dn["add_comment"](db, 10)
    assert dn["counts"](db) == [1, 1]                       # every write through add_comment stays in step
    broken = sqlite3.connect(":memory:")                    # no posts table: the counter UPDATE fails
    broken.execute("CREATE TABLE comments (id INT, post_id INT)")
    with pytest.raises(sqlite3.OperationalError):
        dn["add_comment"](broken, 11)
    assert broken.execute("SELECT COUNT(*) FROM comments").fetchone() == (0,)   # the insert rolled back


def test_dbms_m4_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m4-schema-design", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    same = [[1, "Mia", "555-0101"], [2, "Mia", "555-0101"]]
    assert starter("anomalies")(same) == ["Mia"]                                 # two rows, not two phones
    with pytest.raises(sqlite3.IntegrityError):                                  # the title stored twice
        starter("normal-forms")([["Ana", "M1", "Maths"], ["Raj", "M1", "Maths"]])
    assert starter("denormalization")([["like", "ana"], ["unlike", "ana"]]) == [1, 0]   # the copy drifts
    assert starter("modeling")([[1, "Ana", None], [2, "Raj", "2026-11-02"]],
                               [[1, "Hills"], [2, "Hills"]], "Hills") == ["Ana", "Raj"]   # left still shows
    assert starter("views")([["ana", 5]], [["ana", 3]]) == [["ana", 5]]           # the copy is stale


def test_dbms_m5_worked_programs_end_with_the_results_the_lessons_describe():
    m5 = "m5-storage-indexes"
    # 100,000 rows at 80 a page; the scan reads all 3 heap pages; no index scans, the index seeks
    assert _dbms_retro_result(m5, "pages-heap") == [1250, [3, ["c@example.com"]], ["SCAN", "SEARCH"]]
    # key 8 in 3 reads; 4 to 8 reads 5 pages; 100 million keys at 300 a page need 4 levels
    assert _dbms_retro_result(m5, "btree") == [[["root", "B", 3], True], [[4, 5, 6, 7, 8], 5], 4]
    assert _dbms_retro_result(m5, "composite-covering") == [
        ["SEARCH", False, True], ["SCAN", False, False], ["SEARCH", True, True], ["SCAN", True, True]]
    assert _dbms_retro_result(m5, "index-types") == [["SCAN", "SEARCH idx_lname"], ["SEARCH idx_open", "SCAN"]]
    assert _dbms_retro_result(m5, "index-costs") == [[1, 2, 4, 6], 6000]


def test_dbms_m5_the_tree_and_the_counts_follow_the_rules_the_notes_give():
    bt = _dbms_retro_worked("m5-storage-indexes", "btree")
    for key in range(1, 11):                                   # every key is found, always in 3 reads
        path, found = bt["lookup"](key)
        assert found and len(path) == 3 and key in bt["LEAF"][path[2]]
    assert bt["lookup"](7)[0] == ["root", "B", 3]              # equal to a separator: go right
    assert bt["lookup"](0) == [["root", "A", 0], False]
    assert bt["range_scan"](9, 30) == [[9, 10], 3]             # past the last leaf, the scan just ends
    assert bt["levels"](300, 300) == 1 and bt["levels"](301, 300) == 2
    assert bt["levels"](300 ** 3, 300) == 3 and bt["levels"](10**8, 300) == 4
    heap = _dbms_retro_worked("m5-storage-indexes", "pages-heap")
    assert heap["scan"]([["x"], ["y"], ["x"]], "x") == [3, ["x", "x"]]   # a match never stops the scan
    assert heap["scan"]([], "x") == [0, []]
    costs = _dbms_retro_worked("m5-storage-indexes", "index-costs")
    assert [costs["insert_writes"](costs["build"](n)) for n in range(6)] == [1, 2, 3, 4, 5, 6]


def test_dbms_m5_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m5-storage-indexes", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    assert starter("pages-heap")(100000, 120, 8192) == 100000 * 120 / 8192            # a fraction of a page
    tree = {"root": {"keys": ["moon"], "kids": ["L1", "L2"]},
            "L1": {"keys": ["calm"]}, "L2": {"keys": ["moon"]}}
    assert starter("btree")(tree, "moon") == [["root", "L1"], False]                  # equal goes left
    assert starter("composite-covering")(["origin", "dest"], {"dest": "eq"}) == 1     # order ignored
    assert starter("index-types")([["title", None]], ["lower(title)", []]) == 0       # the plain index
    assert starter("index-costs")([["idx_email", "unique"]], {}, []) == ["idx_email"]  # drops a rule


def test_dbms_m6_worked_programs_end_with_the_results_the_lessons_describe():
    m6 = "m6-query-performance"
    # the docs' plan has no bad estimate; 1 row x 10 loops = 10; a stale estimate is flagged
    assert _dbms_retro_result(m6, "explain") == [
        [], [10, 10, 10, 10], [["Seq Scan", 1, 50000]], ["SCAN t1", "SEARCH t2"]]
    # 990 shipped of 1000: an index search before ANALYZE, a full scan after it
    assert _dbms_retro_result(m6, "planner-stats") == ["SEARCH", "1000 500", "SCAN", 990]
    # the loop sends 1 + 10 queries, the join 1, for the same 50 books
    assert _dbms_retro_result(m6, "n-plus-one") == [[11, 50], [1, 50]]
    # after post 2 is deleted, OFFSET skips post 4; the keyset page does not
    assert _dbms_retro_result(m6, "pagination") == [[1, 2, 3], [5, 6, 7], [4, 5, 6], ["SCAN", "SEARCH"]]
    # 10 sessions against a cap of 8: 2 refused; transactions overlap at most 2 at a time
    assert _dbms_retro_result(m6, "connection-pooling") == [10, 2, 2]


def test_dbms_m6_the_helpers_follow_the_rules_the_notes_give():
    ex = _dbms_retro_worked("m6-query-performance", "explain")
    assert ex["suspects"]([["A", 10, 100, 1]]) == [["A", 10, 100]]      # exactly 10 times off is flagged
    assert ex["suspects"]([["A", 10, 99, 1]]) == []
    assert ex["suspects"]([["A", 5, 0, 1]]) == []                        # 0 actual rows counts as 1
    assert ex["node_rows"]([["Index Scan", 1, 1, 10]]) == [10]           # per loop times loops
    pool = _dbms_retro_worked("m6-query-performance", "connection-pooling")
    assert pool["peak"]([(0, 1), (1, 2)]) == 1                          # an end frees its slot first
    assert pool["peak"]([(0, 2), (1, 3)]) == 2
    assert pool["peak"]([]) == 0
    pm = {}
    exec(_dbms_retro("m6-query-performance", "connection-pooling")["practice_scenario"]["solution"], pm)
    assert pm["pool_modes"](["SET LOCAL x = 1"]) == ["session", "transaction"]   # no statement mode
    assert pm["pool_modes"](["set  local x = 1", "listen q"]) == ["session"]


def test_dbms_m6_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m6-query-performance", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # multiplies by loops, so an exact per-loop estimate looks 100 times off
    assert starter("explain")([["Index Scan", 3, 3, 100]]) == ["Index Scan", 100]
    # ignores the common values the planner keeps
    assert starter("planner-stats")(10000, {"CRAAAA": 0.003}, 676, "CRAAAA") == 15
    # keeps None as a tag for an album with no tags
    assert starter("n-plus-one")([["Pune", None]]) == [["Pune", [None]]]
    # compares only placed_at, so the order that ties the cursor is skipped
    assert starter("pagination")([[1, 10], [1, 11], [1, 12]], [1, 11], 2) == []
    # keeps statement mode for a SET, though statement mode is stricter
    assert starter("connection-pooling")(["SET search_path = app"]) == ["session", "statement"]
    # treats SET LOCAL like a session-level SET
    assert starter("connection-pooling")(["BEGIN", "SET LOCAL x = 1", "COMMIT"]) == ["session"]


def test_dbms_m7_worked_programs_end_with_the_results_the_lessons_describe():
    m7 = "m7-transactions"
    # committed 30/120; failed transfer rolled back to 30/120; no transaction: Ben stuck at 100
    assert _dbms_retro_result(m7, "acid") == [[30, 120], [30, 120], [30, 100]]
    # t1 and t2 committed; C (t3, no commit record) is not kept
    assert _dbms_retro_result(m7, "wal-recovery") == [["t1", "t2"], [["A", 5], ["B", 9]]]
    # the old snapshot sees 100 during and after 102's commit; a later one sees 70
    assert _dbms_retro_result(m7, "mvcc") == [[100], [100], [70]]
    # non-repeatable read at Read Committed only; write skew leaves nobody on call
    assert _dbms_retro_result(m7, "isolation-levels") == [[100, 70], [100, 100], 0]
    assert _dbms_retro_result(m7, "locking") == [
        [["A", 1, 2], ["B", 0, 2]], [["w1", 101], ["w2", 102], ["w3", 103]]]
    assert _dbms_retro_result(m7, "deadlocks") == [{"T1": "T2", "T2": "T1"}, True, {"T2": "T1"}, False]
    # an open report blocks all cleanup; 50 + 0.2 x 100,000 = 20,050
    assert _dbms_retro_result(m7, "vacuum") == [10, 0, 20050]


def test_dbms_m7_the_models_follow_the_rules_the_notes_give():
    wal = _dbms_retro_worked("m7-transactions", "wal-recovery")
    log = [["t1", "set", "A", 1], ["t2", "set", "A", 2], ["t2", "commit"], ["t1", "commit"]]
    assert wal["replay"]({}, log) == {"A": 2}                      # log order, not commit order
    assert wal["replay"]({"A": 0}, [["t1", "set", "A", 1]]) == {"A": 0}
    mv = _dbms_retro_worked("m7-transactions", "mvcc")
    assert mv["visible"]([5, 1, None], {1}) and not mv["visible"]([5, 1, 2], {1, 2})
    assert not mv["visible"]([5, 3, None], {1})                    # made by a running transaction
    dl = _dbms_retro_worked("m7-transactions", "deadlocks")
    assert dl["has_cycle"]({"A": "B", "B": "C", "C": "A"})
    assert not dl["has_cycle"]({"A": "B", "B": "C"}) and not dl["has_cycle"]({})
    vac = _dbms_retro_worked("m7-transactions", "vacuum")
    assert vac["trigger"](0) == 50 and vac["trigger"](10**10) == 100_000_000
    assert vac["vacuum"]([[0, 1, 5], [0, 5, None]], oldest_open=5) == 0   # 5 replaced it but is still open
    iso = _dbms_retro_worked("m7-transactions", "isolation-levels")
    assert iso["latest"]([[0, "a"], [2, "b"], [5, "c"]], 4) == "b"


def test_dbms_m7_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m7-transactions", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # keeps the first half of a batch that failed
    assert starter("acid")({"gold": 10, "gems": 0}, [[["gold", -5], ["gems", -1]]]) == {"gold": 5, "gems": 0}
    # replays a change whose transaction never committed
    assert starter("wal-recovery")({"temp": 20}, [["t1", "set", "temp", 18]]) == {"temp": 18}
    # shows an update that has not committed
    assert starter("mvcc")([["bolt", 5, 1, 2], ["bolt", 3, 2, None]], [1]) == [["bolt", 3]]
    # Repeatable Read behaves like Read Committed
    events = [["read", "seats"], ["commit", "seats", 4], ["read", "seats"]]
    assert starter("isolation-levels")({"seats": 5}, events, "repeatable read") == [5, 4]
    # takes a job another sender holds, as plain FOR UPDATE would wait for
    assert starter("locking")([[1, "ready"], [2, "ready"]], [1], 1) == [1]
    # misses a ring of three
    assert starter("deadlocks")({"r1": "r2", "r2": "r3", "r3": "r1"}) == []
    # drops the fixed base, so a tiny table is flagged
    assert starter("vacuum")([["flags", 10, 5]], 50, 0.2, 10**8) == ["flags"]


def test_dbms_m8_worked_programs_end_with_the_results_the_lessons_describe():
    m8 = "m8-scaling"
    # three reads, one query; a stale 500 until the key is deleted; 20 queries at expiry, 1 with a lock
    assert _dbms_retro_result(m8, "caching") == [[500, 500, 500], 500, 450, 2, [20, 1]]
    assert _dbms_retro_result(m8, "partitioning") == [
        {"events_2026": ["2026-01-01", "2026-03-14"], "events_2027": ["2027-02-02"]},
        ["events_2026"], ["events_2025", "events_2026"], 2, "no partition for 2028-01-05"]
    # the replica lags at 1 ms; the pinned read and the caught-up replica see the new name
    assert _dbms_retro_result(m8, "replication") == ["Asha K", "Asha Kumar", "Asha Kumar", "A. Kumar", "replica"]
    # tenant 12 is the only one a fourth server leaves in place
    assert _dbms_retro_result(m8, "sharding") == [[4, 2, 1], [1, [1, 3]], [3, [1, 6, 4]], 6]
    # CP refuses the minority write and loses nothing; AP takes both and loses one
    assert _dbms_retro_result(m8, "sql-nosql-cap") == [
        [["ok", "refused"], [4, 5], 4, 0], [["ok", "ok"], [3, 4], 3, 1]]


def test_dbms_m8_the_models_follow_the_rules_the_notes_give():
    part = _dbms_retro_worked("m8-scaling", "partitioning")
    assert part["route"]("2026-01-01") == "events_2026"            # lower bound included
    assert part["route"]("2027-01-01") == "events_2027"            # upper bound left out
    assert part["route"]("2025-12-31") == "events_2025"
    assert part["prune"]("2026-01-01", "2027-01-01") == ["events_2026"]
    rep = _dbms_retro_worked("m8-scaling", "replication")
    assert rep["route"](4999, 0, 5000) == "primary" and rep["route"](5000, 0, 5000) == "replica"
    replica = {"name": "old", "lsn": 0}
    wal: list = []
    rep["commit"]({}, wal, "name", "one")
    rep["commit"]({}, wal, "name", "two")
    rep["replay"](replica, wal, 1)                                 # only as far as received
    assert replica == {"name": "one", "lsn": 1}
    shard = _dbms_retro_worked("m8-scaling", "sharding")
    assert shard["query"](shard["place"](3), 2, "nobody@example.com") == [3, []]
    cap = _dbms_retro_worked("m8-scaling", "sql-nosql-cap")
    assert cap["heal"]({"A": 5}, []) is None                       # nothing accepted, nothing to merge
    cache = _dbms_retro_worked("m8-scaling", "caching")
    assert cache["hot_expiry"]({1: [500, 160]}, 101, 20, False) == 0   # not expired yet


def test_dbms_m8_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m8-scaling", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # the write leaves the cached city, so the friend sees Pune
    events = [["read", "ana", 0], ["write", "ana", "Goa", 5], ["read", "ana", 6]]
    assert starter("caching")({"ana": "Pune"}, events, 60) == [["Pune", "Pune"], 1]
    # the last digit sends 16 to partition 2, not 0
    assert starter("partitioning")([16], 4) == [[], [], [16], []]
    # a replica exactly at the needed LSN is skipped
    assert starter("replication")([["r1", 100]], 100) == "primary"
    # room 0 is treated as no room
    assert starter("sharding")({"room_id": 0}, 4) == [0, 1, 2, 3]
    # last write wins: the first side's larger quantity is lost
    assert starter("sql-nosql-cap")({"pen": 3}, {"pen": 1}) == {"pen": 1}


def test_dbms_m9_worked_programs_end_with_the_results_the_lessons_describe():
    m9 = "m9-interview-prep"
    # 21 to 24 clashes with 101; 24 to 26 is free (102 was cancelled); 25 to 27 clashes with 103; 30 to 28 fails CHECK
    assert _dbms_retro_result(m9, "design-schema") == [
        ["blocked", 101], ["booked", 103], ["blocked", 103], ["refused", "CHECK constraint failed"]]
    # the window filter in WHERE is refused; the CTE keeps the 90 tie; HR's second salary is NULL
    assert _dbms_retro_result(m9, "sql-pattern-map") == [
        "misuse of window function DENSE_RANK()",
        [["Eng", "Asha", 90, 1], ["Eng", "Ben", 90, 1], ["Eng", "Chen", 70, 2],
         ["HR", "Fay", 55, 1], ["Ops", "Diya", 80, 1], ["Ops", "Eli", 60, 2]],
        [70, None]]
    # customer_id decides city, not the reverse; 4 orders and 3 customers join back to the same rows
    assert _dbms_retro_result(m9, "theory-map") == [[True, True, False], 4, 3, True]


def test_dbms_m9_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m9-interview-prep", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # leaving at 12 and arriving at 12 is called a clash
    assert starter("design-schema")(["A"], [["A", 9, 12, "active"]], 12, 14) == []
    # a second workout on day 4 stretches the streak
    assert starter("sql-pattern-map")([4, 4, 5, 6]) == 4
    # a clash in the third row is never looked at
    rows = [{"isbn": "1", "title": "Dune"}, {"isbn": "2", "title": "Emma"}, {"isbn": "1", "title": "Dune 2"}]
    assert starter("theory-map")(rows, "isbn", "title") is True


def test_dbms_m10_worked_programs_end_with_the_results_the_lessons_describe():
    m10 = "m10-replication-sharding"
    # s1 would lose 103 and 104; s2 is freshest and loses 104; the zombie's token 1 is rejected
    assert _dbms_retro_result(m10, "failover-split-brain") == [
        [103, 104], "s2", [104], ["ok", "ok", "rejected"], "Ben"]
    # LWW drops "Trip plan"; the union keeps both tags; max stays 7 on replay, sum goes 10 then 16
    assert _dbms_retro_result(m10, "multi-leader-conflicts-crdt") == [
        "Goa trip", ["budget", "goa", "travel"], [7, 7, 10, 16]]
    # every pair sees version 2; R = 1 can read n2's version 1; read repair fixes n2
    assert _dbms_retro_result(m10, "quorums-leaderless") == [
        [2, 2, 2], [1, 0], [1, []], [2, ["n2"]], {"n1": 2, "n2": 2, "n3": 2}]
    assert _dbms_retro_result(m10, "replication-lag-guarantees") == [
        ["c1"], "f3", [3, 1], [3, 3], ["Yes, 1 pm"], ["Lunch?", "Yes, 1 pm"]]
    # the lesson's numbers: all 20 on range shard 1; 4, 6, 3, 7 by hash; 15 move by modulo, 4 on the ring
    assert _dbms_retro_result(m10, "shard-keys-hot-spots") == [[0, 20, 0, 0], [4, 6, 3, 7], 15, 4]


def test_dbms_m10_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m10-replication-sharding", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # the same leader's second write is turned away
    assert starter("failover-split-brain")([[1, "A1", "r1"], [1, "B2", "r2"]]) == [{"A1": "r1"}, [1]]
    # merging in the other order picks the other copy on a tie
    a, b = [21, 100, "mira"], [24, 100, "ravi"]
    assert starter("multi-leader-conflicts-crdt")(a, b) != starter("multi-leader-conflicts-crdt")(b, a)
    # an old number that sorts later wins, and no reply is marked stale
    assert starter("quorums-leaderless")([["a", 1, "555-0199"], ["b", 2, "555-0105"]], 2) == ["555-0199", []]
    # one fan's three refreshes hit three replicas
    assert starter("replication-lag-guarantees")([7, 7, 7], ["r0", "r1", "r2"]) == ["r0", "r1", "r2"]
    # every like on post 7 goes to the same bucket
    keys = {starter("shard-keys-hot-spots")(7, user, 4) for user in range(8)}
    assert keys == {"post:7#3"}


def test_dbms_m11_worked_programs_end_with_the_results_the_lessons_describe():
    m11 = "m11-storage-models"
    # 10,000 vs 1,000 pages for one column, 3,000 for three; row 42 costs 1 page vs 10; 3 runs sorted, 9 unsorted
    assert _dbms_retro_result(m11, "column-stores-olap") == [
        [10000, 1000], [10000, 3000], [1, 10], [["IN", 3], ["UK", 2], ["US", 4]], [3, 9]]
    # A 850 and B 400 at event 5; A 550 and B 1100 at event 7; the delete is refused; replay gives the same
    assert _dbms_retro_result(m11, "event-sourcing-cqrs-ledger") == [
        {"A": 850, "B": 400}, {"A": 550, "B": 1100}, {"A": 550, "B": 1100}, "append only"]
    # the lesson's printed reads; compaction keeps b, c and d, and a stays deleted
    assert _dbms_retro_result(m11, "lsm-trees-sstables") == [
        2, [[20, 1], [3, 2], [None, 1], [None, 2]], {"b": 20, "c": 3, "d": 4}, [None, 1]]


def test_dbms_m11_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m11-storage-models", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # counting each value over the whole column loses the run that comes back, so hour 4 decodes as rain
    assert starter("column-stores-olap")(["sun", "sun", "rain", "sun"]) == [["sun", 3], ["rain", 1]]
    # reading the list as it came turns the sale away before the bake it depends on
    assert starter("event-sourcing-cqrs-ledger")([[2, "sold", 20], [1, "baked", 50]], 2) == [50, [2]]
    # skipping the tombstone brings the dropped chai back at its old price
    assert starter("lsm-trees-sstables")([[["chai", None]], [["chai", 3]]], "chai") == [3, 2]


def test_dbms_m12_worked_programs_end_with_the_results_the_lessons_describe():
    m12 = "m12-faults-derived"
    # 8 change records; the fold gives the lesson's projection and matches the table
    count, log, projection, matches = _dbms_retro_result(m12, "cdc-and-change-streams")
    assert count == 8 and [row[2] for row in log] == [
        "insert", "insert", "insert", "update", "update", "update", "delete", "insert"]
    assert log[6] == [7, 2, "delete", None]
    assert projection == [[1, "shipped"], [3, "placed"], [4, "placed"]] and matches is True
    # the lesson's counters {'A': 5, 'B': 4}; LWW keeps A's older write; the vectors are concurrent
    assert _dbms_retro_result(m12, "clocks-and-ordering") == [
        {"A": 5, "B": 4}, [2, 4], ["A", "B"], "concurrent"]
    # (None, [0, 1, 2]) and ('abort', []) as the lesson prints; the saga undoes charge, then reserve
    assert _dbms_retro_result(m12, "two-phase-commit-sagas") == [
        [None, [0, 1, 2]], ["abort", []], ["commit", []],
        ["reserve stock done", "charge card done", "ship failed", "undo_charge", "undo_reserve"]]
    # 3 charges without a key, 1 with k1 (the lesson's "3 1")
    without, keyed = _dbms_retro_result(m12, "unreliable-networks-timeouts")
    assert without == [3, ["ran the charge"] * 3]
    assert keyed == [1, ["ran the charge, stored k1"] + ["found k1, returned stored result"] * 2]


def test_dbms_m12_practice_starters_fail_for_the_reason_the_lesson_teaches():
    def starter(slug):
        block = _dbms_retro("m12-faults-derived", slug)["practice_scenario"]
        ns: dict = {}
        exec(block["starter"], ns)
        return ns[block["function"]["name"]]
    # a resent old change moves the parcel back to "packed"
    assert starter("cdc-and-change-streams")([[1, "P1", "packed"], [2, "P1", "shipped"], [1, "P1", "packed"]]) == [
        {"P1": "packed"}, []]
    # one total per copy calls a clash "b is newer", and equal totals "same"
    assert starter("clocks-and-ordering")({"mum": 2, "dad": 1}, {"mum": 1, "dad": 3}) == "b"
    assert starter("clocks-and-ordering")({"mum": 2}, {"dad": 2}) == "same"
    # the failed step is undone too
    steps = [["create member", "delete member"], ["charge first month", "refund first month"]]
    assert starter("two-phase-commit-sagas")(steps, "create member") == ["delete member"]
    # a retry is turned away instead of getting the reply it missed
    assert starter("unreliable-networks-timeouts")([["t1", 30], ["t1", 30]]) == [30, "duplicate"]


@pytest.mark.parametrize("folder, slug", DBMS_RETRO_LESSONS)
def test_dbms_retro_practice_runs_pass_the_solution_and_fail_the_starter(client, folder, slug):
    raw = _dbms_retro(folder, slug)
    assert raw["format"] == "v3.1"
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


DBMS_RETRO_BAD = [
    ("m0-start-here", "why-database", ""),                                                  # empty code
    ("m0-start-here", "tables-rows", "def load_members(rows):\n    return [['ñ'], 'é']"),   # non-ASCII
    ("m0-start-here", "relations", "import sqlite3\ndef enrol(pairs):\n    db = sqlite3.connect(':memory:')\n"
     "    return db.execute('SELEC 1').fetchall()"),                                      # sqlite3.OperationalError
    ("m0-start-here", "first-query", "def top_scores(rows, minimum, n):\n    return rows + minimum"),  # TypeError
    ("m0-start-here", "why-database", "def sell(buyers, seats)\n    return []"),          # SyntaxError
    ("m0-start-here", "first-query", "def top_scores(rows, minimum, n):\n    while True:\n        pass"),  # never returns
    ("m1-core-sql", "joins", ""),                                                           # empty code
    ("m1-core-sql", "null-logic", "def open_rates(campaigns):\n    return ['ñ%']"),        # non-ASCII
    ("m1-core-sql", "aggregates", "def badge_users(workouts):\n    return workouts / 2"),  # TypeError
    ("m1-core-sql", "subqueries-ctes", "import sqlite3\ndef beat_city_average(drivers):\n"
     "    return sqlite3.connect(':memory:').execute('SELECT AVG(').fetchall()"),        # sqlite3 syntax error
    ("m2-window-functions", "ranking", ""),                                                 # empty code
    ("m2-window-functions", "duplicates", "def dedupe(signups):\n    return ['ñ']"),        # non-ASCII
    ("m2-window-functions", "gaps-islands", "def free_blocks(seats):\n    return seats + 1"),  # TypeError
    ("m3-writing-data", "writes", ""),                                                     # empty code
    ("m3-writing-data", "constraints", "def book_seats(requests):\n    return ['ñ']"),    # non-ASCII
    ("m3-writing-data", "data-types", "def total_paise(prices):\n    return prices + 1"),  # TypeError
    ("m4-schema-design", "anomalies", ""),                                                 # empty code
    ("m4-schema-design", "views", "def leaderboard(scores, later):\n    return [['ñ', 1]]"),  # non-ASCII
    ("m4-schema-design", "denormalization", "def apply(events):\n    return events - 1"),  # TypeError
    ("m5-storage-indexes", "pages-heap", ""),                                              # empty code
    ("m5-storage-indexes", "btree", "def search(pages, key):\n    return [['ñ'], 'é']"),     # non-ASCII
    ("m5-storage-indexes", "btree", "def search(pages, key):\n    return pages['nope']"),   # KeyError
    ("m5-storage-indexes", "composite-covering", "def seek_columns(index, filters):\n    return index + 1"),  # TypeError
    ("m5-storage-indexes", "index-types", "def usable(indexes, query)\n    return -1"),     # SyntaxError
    ("m5-storage-indexes", "index-costs", "def drop_candidates(indexes, scans, keep):\n    while True:\n        pass"),  # never returns
    ("m6-query-performance", "explain", ""),                                               # empty code
    ("m6-query-performance", "n-plus-one", "def group_tags(rows):\n    return [['ñ', ['é']]]"),  # non-ASCII
    ("m6-query-performance", "planner-stats", "def estimate(rows, mcv, n_distinct, value):\n"
     "    return rows / 0"),                                                                  # ZeroDivisionError
    ("m6-query-performance", "pagination", "def next_page(orders, cursor, size):\n    return orders + size"),  # TypeError
    ("m6-query-performance", "connection-pooling", "def pool_modes(statements)\n    return []"),  # SyntaxError
    ("m6-query-performance", "explain", "def worst_node(plan):\n    while True:\n        pass"),  # never returns
    ("m7-transactions", "acid", ""),                                                       # empty code
    ("m7-transactions", "mvcc", "def visible_rows(versions, snapshot):\n    return [['ñ', 1]]"),  # non-ASCII
    ("m7-transactions", "wal-recovery", "def rebuild(settings, log):\n    return settings[0]"),  # KeyError
    ("m7-transactions", "isolation-levels", "def session_reads(start, events, level):\n"
     "    return events + 1"),                                                              # TypeError
    ("m7-transactions", "locking", "def claim(jobs, locked, n)\n    return []"),          # SyntaxError
    ("m7-transactions", "deadlocks", "def find_cycle(waits):\n    while True:\n        pass"),  # never returns
    ("m7-transactions", "vacuum", "import sqlite3\ndef needs_vacuum(tables, base, scale, cap):\n"
     "    return sqlite3.connect(':memory:').execute('VACUUM x').fetchall()"),               # sqlite3 error
    ("m8-scaling", "caching", ""),                                                         # empty code
    ("m8-scaling", "partitioning", "def hash_partition(rider_ids, modulus):\n"
     "    return [['é'] * modulus]"),                                                       # non-ASCII
    ("m8-scaling", "replication", "def pick_server(replicas, needed_lsn):\n"
     "    return replicas[0][0] + needed_lsn"),                                              # TypeError
    ("m8-scaling", "sharding", "def shards_to_hit(where, n):\n    return [1 % 0]"),       # ZeroDivisionError
    ("m8-scaling", "sql-nosql-cap", "def merge_carts(a, b)\n    return a"),               # SyntaxError
    ("m9-interview-prep", "design-schema", ""),                                           # empty code
    ("m9-interview-prep", "sql-pattern-map", "def longest_streak(days):\n    return 'ñ'"),  # non-ASCII
    ("m9-interview-prep", "theory-map", "def holds(rows, lhs, rhs):\n    return rows[0][lhs]"),  # IndexError
    ("m9-interview-prep", "design-schema", "def free_spots(spots, bookings, start, end):\n"
     "    return spots + start"),                                                           # TypeError
    ("m10-replication-sharding", "failover-split-brain", ""),                              # empty code
    ("m10-replication-sharding", "quorums-leaderless", "def read_quorum(replies, r):\n    return ['ñ', ['é']]"),  # non-ASCII
    ("m10-replication-sharding", "multi-leader-conflicts-crdt", "def merge_setting(a, b):\n    return a[1] + b[2]"),  # TypeError
    ("m10-replication-sharding", "replication-lag-guarantees", "def route_reads(user_ids, replicas):\n"
     "    return [replicas[u % 0] for u in user_ids]"),                                    # ZeroDivisionError
    ("m10-replication-sharding", "shard-keys-hot-spots", "def salted_key(post_id, user_id, buckets)\n    return ''"),  # SyntaxError
    ("m11-storage-models", "column-stores-olap", ""),                                    # empty code
    ("m11-storage-models", "lsm-trees-sstables", "def find_price(files, item):\n    return ['café', 'ñ']"),  # non-ASCII
    ("m11-storage-models", "event-sourcing-cqrs-ledger", "def loaves_at(events, upto):\n"
     "    return events[0][2] + upto + 'x'"),                                              # TypeError
    ("m12-faults-derived", "cdc-and-change-streams", ""),                                  # empty code
    ("m12-faults-derived", "cdc-and-change-streams", "def follow(records):\n    return [{'ñ': 'é'}, []]"),  # non-ASCII
    ("m12-faults-derived", "cdc-and-change-streams", "def follow(records):\n    return records + 1"),  # TypeError
    ("m12-faults-derived", "cdc-and-change-streams", "def follow(records)\n    return []"),  # SyntaxError
    ("m12-faults-derived", "clocks-and-ordering", ""),                                     # empty code
    ("m12-faults-derived", "clocks-and-ordering", "def which_newer(a, b):\n    return 'ñé'"),  # non-ASCII
    ("m12-faults-derived", "clocks-and-ordering", "def which_newer(a, b):\n    return a + b"),  # TypeError
    ("m12-faults-derived", "two-phase-commit-sagas", ""),                                  # empty code
    ("m12-faults-derived", "two-phase-commit-sagas", "def undo_plan(steps, failed):\n    return ['ñ']"),  # non-ASCII
    ("m12-faults-derived", "two-phase-commit-sagas", "def undo_plan(steps, failed):\n    return steps + failed"),  # TypeError
    ("m12-faults-derived", "unreliable-networks-timeouts", ""),                            # empty code
    ("m12-faults-derived", "unreliable-networks-timeouts", "def top_up(requests):\n    return ['ñ']"),  # non-ASCII
    ("m12-faults-derived", "unreliable-networks-timeouts", "def top_up(requests):\n    return requests + 'x'"),  # TypeError
    ("m12-faults-derived", "unreliable-networks-timeouts", "def top_up(requests):\n    return [1 / 0]"),  # ZeroDivisionError
]


@pytest.mark.parametrize("folder, slug, code", DBMS_RETRO_BAD)
def test_dbms_retro_practice_runs_bad_answers_are_results(client, folder, slug, code):
    raw = _dbms_retro(folder, slug)
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False
