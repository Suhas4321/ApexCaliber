"""Phase 2: levels and the fast track ("Interview essentials") on the lesson APIs."""

from uuid import uuid4

from app.auth import optional_student, require_student
from app.main import app
from app.routers.learning import _gating_chain, _gating_parents

V3_TRACKS = ("dsa", "os_concurrency", "sql_dbms", "computer_networking", "ai_resume", "backend_apis", "infra_messaging")


def as_new_learner():
    user = str(uuid4())
    app.dependency_overrides[optional_student] = lambda: user
    app.dependency_overrides[require_student] = lambda: user


def back_to_test_student():
    app.dependency_overrides.pop(optional_student, None)
    app.dependency_overrides.pop(require_student, None)


def test_gating_parents_only_counts_fast_track_prerequisites_for_fast_track_lessons():
    fast = {"a", "b"}
    assert _gating_parents("a", ["b", "x"], fast) == ["b"]
    assert _gating_parents("x", ["b", "y"], fast) == ["b", "y"]
    assert _gating_parents("a", [], fast) == []


def test_learning_path_lessons_carry_level_fast_track_and_minutes(client):
    for citadel in V3_TRACKS:
        lessons = [l for m in client.get(f"/api/learning-paths/{citadel}").json()["modules"] for l in m["lessons"]]
        v3 = [l for l in lessons if l["level"] is not None]
        assert v3, citadel
        for lesson in v3:
            assert lesson["level"] in {"beginner", "builder", "advanced"}
            assert isinstance(lesson["fast_track"], bool)
            assert isinstance(lesson["minutes"], int) and lesson["minutes"] > 0
    # Older lessons (content/learning_paths.yaml) have no level and are never on the fast track.
    old = [l for m in client.get("/api/learning-paths/python_data").json()["modules"] for l in m["lessons"]]
    assert old and all(l["level"] is None and l["fast_track"] is False for l in old)


def test_gating_chain_follows_the_rule_up_the_graph():
    fast = {"a", "b", "c"}
    parents = {"a": ["b", "x"], "b": ["c", "y"], "x": ["z"], "c": []}
    # a is fast: it waits for b only; b waits for c only. x, y and z never lock a.
    assert _gating_chain("a", parents, fast) == {"b", "c"}
    # x is not fast: it waits for everything above it.
    assert _gating_chain("x", parents, fast) == {"z"}


def test_ready_follows_the_fast_track_rule_on_every_track(client):
    """ready == every gating prerequisite is mastered, with gating as in _gating_parents. The fast and
    mastered sets come from every track, so a prerequisite in another track is checked too."""
    by_track = {citadel: [l for m in client.get(f"/api/learning-paths/{citadel}").json()["modules"] for l in m["lessons"]]
                for citadel in V3_TRACKS}
    every = [l for lessons in by_track.values() for l in lessons]
    fast = {l["id"] for l in every if l["fast_track"]}
    mastered = {l["id"] for l in every if l["mastered"]}
    known = {l["id"] for l in every}
    checked = 0
    for lesson in every:
        gating = _gating_parents(lesson["id"], lesson["prerequisites"], fast)
        assert {p["id"] for p in lesson["prerequisite_details"] if p["gating"]} == set(gating), lesson["id"]
        if all(p in known for p in gating):
            assert lesson["ready"] == all(p in mastered for p in gating), lesson["id"]
            checked += 1
    assert checked == len(every)


def test_backend_essential_waits_for_a_fast_track_lesson_in_another_track(client):
    # backend-m5-transactions-acid is a Backend essential; its prerequisite dbms-m7-acid is a DBMS essential.
    as_new_learner()
    try:
        lesson = client.get("/api/lessons/backend-m5-transactions-acid").json()
        assert lesson["fast_track"] is True and lesson["ready"] is False
        details = {p["id"]: p for p in lesson["prerequisite_details"]}
        assert details["dbms-m7-acid"]["gating"] is True
        # Every gating entry in the chain is on the fast track; the rest are context only.
        fast = {l["id"] for c in V3_TRACKS for m in client.get(f"/api/learning-paths/{c}").json()["modules"]
                for l in m["lessons"] if l["fast_track"]}
        assert all(p["id"] in fast for p in lesson["prerequisite_details"] if p["gating"])
        assert any(not p["gating"] for p in lesson["prerequisite_details"])

        # backend-m7-cache-aside is a Backend essential whose only prerequisite, dbms-m8-caching, is not.
        cache = client.get("/api/lessons/backend-m7-cache-aside").json()
        assert cache["ready"] is True
        assert [(p["id"], p["gating"]) for p in cache["prerequisite_details"]][-1] == ("dbms-m8-caching", False)
    finally:
        back_to_test_student()


def test_old_lesson_id_gets_the_same_gating_as_the_new_one(client):
    as_new_learner()
    try:
        old = client.get("/api/lessons/backend-m5-dependency-injection").json()
        new = client.get("/api/lessons/backend-m3-depends-tree").json()
        assert old["id"] == new["id"]
        assert (old["ready"], old["prerequisite_details"]) == (new["ready"], new["prerequisite_details"])
    finally:
        back_to_test_student()


def test_fast_track_lesson_opens_without_its_non_fast_track_prerequisite(client):
    # os-m1-fork-exec-wait is on the fast track; its only prerequisite, os-m1-process-states, is not.
    as_new_learner()
    try:
        lesson = client.get("/api/lessons/os-m1-fork-exec-wait").json()
        assert lesson["content"]["fast_track"] is True
        assert [p["id"] for p in lesson["prerequisite_details"]][-1] == "os-m1-process-states"
        assert lesson["ready"] is True
        assert client.post("/api/lessons/os-m1-fork-exec-wait/checks/0", json={"answer": 0}).status_code == 200

        # A lesson that is not on the fast track still waits for all of its prerequisites.
        locked = client.get("/api/lessons/os-m1-process-states").json()
        assert locked["content"].get("fast_track") is not True and locked["ready"] is False
        assert client.post("/api/lessons/os-m1-process-states/checks/0", json={"answer": 0}).status_code == 409

        # And a fast-track lesson still waits for a fast-track prerequisite (os-m1-signals needs fork-exec-wait).
        signals = client.get("/api/lessons/os-m1-signals").json()
        assert signals["content"]["fast_track"] is True and signals["ready"] is False
    finally:
        back_to_test_student()
