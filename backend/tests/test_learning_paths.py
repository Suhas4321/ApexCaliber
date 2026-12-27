"""The authored pilot should teach and gate practice without changing challenge progress."""

import json
from collections import Counter
from copy import deepcopy
from pathlib import Path

import pytest
import yaml

from uuid import uuid4

from app.db import SessionLocal
from app.models import LearningModule, Lesson, LessonProgress, utcnow
from app.services.learning_paths import read_learning_paths, retire_aliased_lessons


def old_format_module():
    """Two small lessons in the old format (content/learning_paths.yaml still accepts it, but has none left)."""
    def lesson(lesson_id, position, prerequisites):
        check = {"prompt": "p", "choices": ["a", "b"], "answer": 0, "explanation": "e"}
        return {"id": lesson_id, "title": "t", "summary": "s", "position": position, "prerequisites": prerequisites,
                "content": {"situation": "s", "explanation": "e", "terms": [{"name": "n", "meaning": "m"}],
                            "worked_example": "w", "second_example_prompt": "p", "second_example": "x",
                            "misconception": "m", "checks": [check, dict(check, prompt="q")]}}
    return {"id": "old-demo", "citadel_id": "python_data", "title": "t", "summary": "s", "position": 90,
            "cue_card": {"elevator_pitch": "e", "pillars": ["p", "q", "r"], "tradeoffs": ["t"], "candidate_trap": "c"},
            "lessons": [lesson("old-a", 1, []), lesson("old-b", 2, ["old-a"])]}


def v3_answers(track: str) -> dict[str, list[int]]:
    root = Path(__file__).resolve().parents[2] / "content" / track
    return {lesson["id"]: [check["answer"] for check in lesson["checks"]]
            for lesson in (yaml.safe_load(p.read_text()) for p in root.glob("*/*.lesson.yaml"))}


OS_ANSWERS = v3_answers("os")


def master(client, lesson_id):
    for index, answer in enumerate(OS_ANSWERS[lesson_id]):
        assert client.post(f"/api/lessons/{lesson_id}/checks/{index}", json={"answer": answer}).json()["correct"]


def test_os_track_is_open_in_any_order_and_backs_up_mastery(client, backup_dir):
    path = client.get("/api/learning-paths/os_concurrency")
    assert path.status_code == 200
    modules = path.json()["modules"]
    # Lessons only (02_OS_AND_LINUX § 9): the old modules and puzzles are gone.
    assert [m["id"] for m in modules] == [f"os-m{i}" for i in range(10)]
    assert sum(len(m["lessons"]) for m in modules) == 54
    # The only live practice is the Python asyncio lab, listed under the OS lessons it needs.
    assert {item["slug"] for m in modules for item in m["practice_challenges"]} == {"asyncio-event-loop-semaphore"}
    first = modules[0]
    assert [item["id"] for item in first["lessons"]] == [
        "os-m0-what-an-os-does", "os-m0-user-kernel-mode", "os-m0-syscalls", "os-m0-kernel-types"]
    assert first["lessons"][0]["ready"] and not first["lessons"][1]["ready"]
    assert first["cue_card"] is None

    # A moved Python lab lists the OS lessons it needs, but runs without them (owner decision, 27 Dec 2026).
    challenge = client.get("/api/questions/asyncio-event-loop-semaphore").json()
    assert challenge["citadel_id"] == "python_data"
    assert {"os-m7-asyncio-event-loop", "os-m3-semaphore"} <= {item["id"] for item in challenge["required_lessons"]}
    assert all(not item["mastered"] for item in challenge["required_lessons"])
    assert client.post("/api/questions/asyncio-event-loop-semaphore/run", json={"code": "pass"}).status_code == 200
    assert client.get("/api/questions/memory-isolation-threads-vs-processes").status_code == 404  # archived

    assert "answer" not in client.get("/api/lessons/os-m0-what-an-os-does").json()["content"]["checks"][0]
    # A lesson in the middle can be finished before the ones it builds on, and only that lesson counts as done.
    master(client, "os-m0-syscalls")
    middle = {item["id"]: item for item in client.get("/api/learning-paths/os_concurrency").json()["modules"][0]["lessons"]}
    assert middle["os-m0-syscalls"]["mastered"]
    assert not middle["os-m0-what-an-os-does"]["mastered"] and not middle["os-m0-user-kernel-mode"]["mastered"]
    wrong = client.post("/api/lessons/os-m0-what-an-os-does/checks/0",
                        json={"answer": (OS_ANSWERS["os-m0-what-an-os-does"][0] + 1) % 3}).json()
    assert not wrong["correct"] and not wrong["mastered"]
    master(client, "os-m0-what-an-os-does")
    assert client.get("/api/lessons/os-m0-user-kernel-mode").json()["ready"]
    assert "os-m0-what-an-os-does" in {item["id"] for item in challenge["required_lessons"]}
    required = client.get("/api/questions/asyncio-event-loop-semaphore").json()["required_lessons"]
    assert next(item for item in required if item["id"] == "os-m0-what-an-os-does")["mastered"]

    summary = client.get("/api/learning-paths/summary").json()
    assert summary["concepts_mastered"] >= 1
    # Derived from the files: every lesson is a curriculum v3 lesson (content/<track>/).
    # Only tracks with a track.yaml are loaded; content/dsa stays hidden until its switch (WO-14).
    content = Path(__file__).resolve().parents[2] / "content"
    v3_lessons = sum(len(list(t.parent.glob("*/*.lesson.yaml"))) for t in content.glob("*/track.yaml"))
    assert summary["total_concepts"] == v3_lessons
    assert "challenges_solved" in summary
    saved = json.loads((backup_dir / "user_data.json").read_text())
    assert any(row["lesson_id"] == "os-m0-what-an-os-does" and row["mastered"] for row in saved["tables"]["lesson_progress"])

    for lesson_id in ("os-m0-user-kernel-mode", "os-m0-syscalls", "os-m0-kernel-types"):
        master(client, lesson_id)
    done = client.get("/api/learning-paths/os_concurrency").json()["modules"][0]
    assert done["completed"]
    assert len(done["cue_card"]["pillars"]) >= 3
    assert done["cue_card"]["candidate_trap"]


def test_old_lesson_ids_open_their_replacement(client):
    old = client.get("/api/lessons/os-thread")
    assert old.status_code == 200 and old.json()["id"] == "os-m2-process-vs-thread"
    assert client.get("/api/lessons/not-a-lesson").status_code == 404
    details = client.get("/api/lessons/os-m3-mutex").json()["prerequisite_details"]
    assert "os-m3-race-conditions" in {item["id"] for item in details}


def test_replaced_lessons_hand_over_progress_then_disappear(client):
    user = str(uuid4())
    with SessionLocal() as session:
        session.add(LearningModule(id="old-os", citadel_id="os_concurrency", title="Old", position=99, cue_card={}))
        session.add(Lesson(id="os-process", module_id="old-os", title="Old process", position=1, content={"checks": []}))
        session.add(Lesson(id="os-race", module_id="old-os", title="Old race", position=2, content={"checks": []}))
        session.flush()
        session.add(LessonProgress(user_id=user, lesson_id="os-process", passed_checks=[0, 1], mastered=True, mastered_at=utcnow()))
        session.add(LessonProgress(user_id=user, lesson_id="os-race", passed_checks=[0], mastered=False))
        session.commit()

        report = retire_aliased_lessons(session)
        session.commit()
        assert report[-1] == "removed 2 old lessons and 1 emptied modules"
        moved = session.get(LessonProgress, (user, "os-m1-program-vs-process"))
        assert moved.mastered and moved.passed_checks == list(range(len(OS_ANSWERS["os-m1-program-vs-process"])))
        assert session.get(LessonProgress, (user, "os-m3-race-conditions")) is None  # partial checks were other questions
        assert session.get(Lesson, "os-process") is None and session.get(LearningModule, "old-os") is None
        assert retire_aliased_lessons(session) == []  # idempotent


def test_old_backups_restore_onto_replacement_lessons(client):
    from app.services.backup_manager import _with_new_lesson_ids
    rows = [{"user_id": "local", "lesson_id": "os-process", "passed_checks": [0, 1], "mastered": True},
            {"user_id": "local", "lesson_id": "os-race", "passed_checks": [0], "mastered": False},
            {"user_id": "local", "lesson_id": "db-table", "passed_checks": [0], "mastered": False},
            {"user_id": "local", "lesson_id": "db-key", "passed_checks": [0, 1], "mastered": True}]
    with SessionLocal() as session:
        out = {row["lesson_id"]: row for row in _with_new_lesson_ids(session, rows)}
    # Unmastered partial progress (os-race, db-table) is dropped; mastered progress moves to the replacement.
    assert set(out) == {"os-m1-program-vs-process", "dbms-m0-relations"}
    assert out["os-m1-program-vs-process"]["mastered"]


def test_db_path_starts_with_tables_not_joins(client):
    path = client.get("/api/learning-paths/sql_dbms").json()
    first = path["modules"][0]
    assert first["id"] == "dbms-m0"
    assert [item["id"] for item in first["lessons"]] == [
        "dbms-m0-why-database", "dbms-m0-tables-rows", "dbms-m0-relations", "dbms-m0-first-query"]
    # The migration (blueprint 04 section 10.2) retired db-foundations, db-queries-and-storage and
    # db-data-correctness-and-storage: the path is now only the 10 v3 modules, 56 lessons.
    # Later modules (M10 and up, the data-systems modules) are added after the first ten; do not pin their count.
    assert [m["id"] for m in path["modules"]][:10] == [f"dbms-m{i}" for i in range(10)]
    assert sum(len(m["lessons"]) for m in path["modules"][:10]) == 56
    assert first["lessons"][0]["ready"] and not first["lessons"][2]["ready"]
    # Old lesson URLs open their replacement (legacy_ids).
    for old, new in [("db-table", "dbms-m0-tables-rows"), ("db-join", "dbms-m1-joins"), ("db-index", "dbms-m5-btree"),
                     ("db-transaction", "dbms-m7-acid"), ("db-isolation", "dbms-m7-isolation-levels"), ("db-pages", "dbms-m5-pages-heap"),
                     ("devops-docker", "infra-m1-containers"), ("devops-kubernetes", "infra-m2-health-checks"),
                     ("devops-kafka", "infra-m3-consumer-groups"), ("devops-cicd", "infra-m4-ci-cd"),
                     ("py-names", "python-m1-function-arguments"), ("py-functions", "python-m1-function-arguments"),
                     ("oop-abstraction", "python-m2-abstract-classes"), ("pattern-strategy-factory", "python-m3-strategy"),
                     ("pattern-decorator-builder", "python-m3-wrapper")]:
        assert client.get(f"/api/lessons/{old}").json()["id"] == new


def test_every_lesson_has_an_authored_transfer_prompt(client):
    for citadel in ("dsa", "os_concurrency", "sql_dbms", "computer_networking", "backend_apis", "infra_messaging", "system_design", "python_data", "ai_resume"):
        path = client.get(f"/api/learning-paths/{citadel}")
        assert path.status_code == 200
        for module in path.json()["modules"]:
            for step in module["lessons"]:
                content = client.get(f"/api/lessons/{step['id']}").json()["content"]
                assert all("answer" not in check for check in content["checks"])
                if content.get("format") == "v3":  # v3 transfer lives in checks and the predict step (test_curriculum_v3)
                    continue
                assert content["second_example_prompt"].strip()
                assert content["second_example"].strip()
                assert all("answer" not in check for check in content["checks"])


def test_check_answers_are_not_concentrated_in_the_first_choice():
    # The Python lessons (the last ones that moved to content/). The answer must not sit in one slot.
    positions = Counter(answer for answers in v3_answers("python").values() for answer in answers)
    total = sum(positions.values())
    assert max(positions.values()) / total <= 0.5
    assert min(positions.values()) / total >= 0.15


def test_extended_paths_begin_with_foundations_and_gate_advanced_challenges(client):
    modules = client.get("/api/learning-paths/computer_networking").json()["modules"]
    assert [m["id"] for m in modules] == [f"net-m{i}" for i in range(8)]  # old network-foundations retired
    assert modules[0]["lessons"][0]["id"] == "net-m0-client-server" and modules[0]["lessons"][0]["ready"]
    # The two networking puzzles are archived (W40, W41); their locks point at the v3 lessons.
    assert client.get("/api/questions/dns-recursive-resolver").status_code == 404
    assert client.get("/api/questions/tcp-three-way-handshake").status_code == 404
    # Old lesson URLs open their v3 replacement (legacy_ids).
    for old, new in [("net-client-server", "net-m0-client-server"), ("net-address-port", "net-m2-ports-sockets"),
                     ("net-dns", "net-m3-dns"), ("net-transport", "net-m2-tcp-vs-udp"), ("net-handshake", "net-m2-tcp-lifecycle")]:
        assert client.get(f"/api/lessons/{old}").json()["id"] == new
    assert client.get("/api/questions/virtual-memory-page-replacement").status_code == 404  # archived
    # Backend (joined track, local layout leads): the first lesson is HTTP semantics, gated on the networking walk-through, and the old lessons open their v3 replacements.
    backend_first = client.get("/api/learning-paths/backend_apis").json()["modules"][0]["lessons"][0]
    assert backend_first["id"] == "backend-m1-http-semantics"
    assert backend_first["prerequisite_details"] == [{"id": "net-m0-client-server", "title": "What happens when you open a website", "mastered": False, "gating": True}]
    for old, new in [("backend-http", "backend-m1-http-semantics"), ("backend-status", "backend-m1-status-codes"),
                     ("backend-m1-http-anatomy", "backend-m1-http-semantics")]:
        assert client.get(f"/api/lessons/{old}").json()["id"] == new


def test_coordination_and_storage_lessons_gate_matching_practice(client):
    # The v3 DBMS lessons replaced db-isolation and db-pages; practice problems now require them.
    db_modules = client.get("/api/learning-paths/sql_dbms").json()["modules"]
    m9 = next(m for m in db_modules if m["id"] == "dbms-m9")
    assert [lesson["id"] for lesson in m9["lessons"]] == [
        "dbms-m9-sql-pattern-map", "dbms-m9-theory-map", "dbms-m9-design-schema"]
    lost_update = client.get("/api/questions/sql-lost-update-optimistic-lock").json()["required_lessons"]
    assert lost_update[-1]["id"] == "dbms-m7-isolation-levels"
    assert client.get("/api/lessons/dbms-m5-pages-heap").json()["id"] == "dbms-m5-pages-heap"


def test_authoring_graph_rejects_cycles_and_duplicate_challenge_mappings(tmp_path):
    source = Path(__file__).resolve().parents[2] / "content" / "learning_paths.yaml"
    valid = yaml.safe_load(source.read_text())
    path = tmp_path / "learning_paths.yaml"
    for track in source.parent.iterdir():  # v3 lessons share the graph, so they come along
        if (track / "track.yaml").exists():
            (tmp_path / track.name).symlink_to(track)

    cyclic = deepcopy(valid)
    cyclic["modules"] = [old_format_module()]
    path.write_text(yaml.safe_dump(cyclic))
    read_learning_paths(path)  # fine so far
    cyclic["modules"][0]["lessons"][0]["prerequisites"] = ["old-b"]  # old-b already requires old-a: a cycle
    path.write_text(yaml.safe_dump(cyclic))
    with pytest.raises(ValueError, match="cycle"):
        read_learning_paths(path)

    duplicate = deepcopy(valid)
    duplicate["challenges"].append(deepcopy(duplicate["challenges"][0]))
    path.write_text(yaml.safe_dump(duplicate))
    with pytest.raises(ValueError, match="duplicate challenge mapping"):
        read_learning_paths(path)


def test_dsa_foundations_ramp_and_experienced_fast_track(client, backup_dir):
    path = client.get("/api/learning-paths/dsa")
    assert path.status_code == 200
    modules = path.json()["modules"]
    # WO-14a retired dsa-foundations and switched on v3 modules M0 and M2-M10 (44 lessons); WO-13 added M1 (47 lessons);
    # the beginner rewrite split number programs into three (49 lessons).
    assert [m["id"] for m in modules] == [
        "dsa-m0", "dsa-m1", "dsa-m2", "dsa-m3", "dsa-m4", "dsa-m5",
        "dsa-m6", "dsa-m7", "dsa-m8", "dsa-m9", "dsa-m10",
    ]
    lessons = modules[0]["lessons"]
    assert lessons[0]["id"] == "dsa-m0-why-dsa"
    assert lessons[0]["ready"] and not lessons[1]["ready"]

    q_before = client.get("/api/questions/contains-duplicate").json()
    # WO-14a moved contains-duplicate's prerequisite from dsa-hash-and-scale to dsa-m3-hash-map-set.
    assert len(q_before["required_lessons"]) == 11
    assert all(not item["mastered"] for item in q_before["required_lessons"])
    # Owner decision 11 Dec 2026: interview-set problems offer their lessons but never block on them.
    assert client.post("/api/questions/contains-duplicate/run", json={"code": "pass"}).status_code == 200

    skipped = client.post("/api/learning-paths/dsa/fast-track")
    assert skipped.status_code == 200
    assert skipped.json() == {"citadel_id": "dsa", "mastered_count": 49, "unlocked": True}

    q_after = client.get("/api/questions/contains-duplicate").json()
    assert all(item["mastered"] for item in q_after["required_lessons"])
    saved = json.loads((backup_dir / "user_data.json").read_text())
    assert any(row["lesson_id"] == "dsa-m3-hash-map-set" and row["mastered"] for row in saved["tables"]["lesson_progress"])

    sol = "class Solution:\n    def containsDuplicate(self, nums):\n        return len(set(nums)) < len(nums)\n"
    run_res = client.post("/api/questions/contains-duplicate/run", json={"code": sol})
    assert run_res.status_code == 200
    assert run_res.json()["passed"] is True


def test_vertical_slice_stories_and_complexity_metadata(client):
    all_lesson_ids: list[str] = []
    for citadel in ("dsa", "os_concurrency", "sql_dbms", "computer_networking", "backend_apis", "infra_messaging", "system_design", "python_data", "ai_resume"):
        path = client.get(f"/api/learning-paths/{citadel}")
        assert path.status_code == 200
        for module in path.json()["modules"]:
            for step in module["lessons"]:
                all_lesson_ids.append(step["id"])
    # The last 10 old lessons (Python) are replaced by content/python: every lesson is v3 now.
    old = {"py-names", "py-functions", "oop-encapsulation", "oop-abstraction", "oop-composition", "oop-polymorphism",
           "pattern-strategy-factory", "pattern-observer-singleton", "pattern-state-command", "pattern-decorator-builder"}
    assert not old & set(all_lesson_ids)
    assert len([i for i in all_lesson_ids if i.startswith("python-m")]) == 30

    curriculum_path = Path(__file__).resolve().parents[2] / "content" / "curriculum.json"
    curriculum = json.loads(curriculum_path.read_text())
    all_slugs = [q["slug"] for world in curriculum["worlds"] for q in world["questions"]]
    assert len(all_slugs) >= 288  # 288 classic questions; fastapi labs (world 47) are added on top
    assert {
        "structured-llm-output-validator",
        "mcp-jsonrpc-stdio-server",
        "llm-judge-eval-harness",
        "bank-ledger-encapsulation-guard",
        "composition-food-addon-pricing",
        "polymorphic-splitwise-expense-rules",
        "state-machine-vending-controller",
        "command-undo-history-editor",
        "rate-limiter-strategy-sliding-window",
    }.issubset(set(all_slugs))

    # Archived worlds (the private Resume Defense module) answer 404 to everyone but the owner.
    public_slugs = [q["slug"] for world in curriculum["worlds"] if world.get("status") != "archived" for q in world["questions"]]
    for slug in public_slugs:
        q = client.get(f"/api/questions/{slug}").json()
        if q.get("runner_type") == "fastapi_lab":
            continue  # labs carry a `lab` block, not field stories or a complexity story
        content = q["content"]
        # The Warm-up world (43) is short beginner drills: no field stories, by design.
        if q["world_id"] != 43:
            assert len(content["stories"]) >= 3, f"{slug} missing vertical-slice stories"
        cs = content["complexity_story"]
        assert cs and cs["title"] and cs["summary"] and cs["rule"], f"{slug} missing complexity_story"
        if cs.get("trigger"):
            assert any(cs["trigger"].lower() in c.lower() for c in content["statement"]["constraints"]), (
                f"{slug}: trigger {cs['trigger']!r} not in {content['statement']['constraints']}"
            )


def test_python_lessons_link_to_practice_without_locking(client):
    # WO-14a replaced py-dsa-loops with dsa-m0-loops; both soft-link without gating move-zeroes.
    lesson = client.get("/api/lessons/dsa-m0-loops").json()
    assert {q["slug"] for q in lesson["practice_questions"]} >= {"two-sum", "best-time-to-buy-and-sell-stock"}
    assert "practice" not in lesson["content"]
    question = client.get("/api/questions/move-zeroes").json()
    assert "dsa-m0-signature" in {item["id"] for item in question["python_lessons"]}
    # A soft link: listing a question under a lesson never adds it to the lesson gate.
    assert "dsa-m0-signature" not in {item["id"] for item in question["required_lessons"]}


def test_python_labs_are_linked_to_lessons_and_new_links_never_lock(client):
    lesson = client.get("/api/lessons/python-m5-merge").json()
    assert [q["slug"] for q in lesson["practice_questions"]] == ["pandas-relational-merges", "pandas-merge-groupby-p95-latency"]
    assert client.get("/api/questions/pandas-relational-merges").json()["required_lessons"] == []
    # The six labs that were locked before the switch still are, by the lesson that replaced the old one.
    undo = client.get("/api/questions/command-undo-history-editor").json()["required_lessons"]
    assert undo[-1]["id"] == "python-m3-command"


def test_a_saved_answer_comes_back_and_an_unpassed_one_stays_secret(client):
    """Bug, 27 Dec 2026: a right answer was saved, but the page showed the question blank on the next visit."""
    lesson_id = "os-m9-numericals"  # no other test here answers it
    url, right = f"/api/lessons/{lesson_id}", OS_ANSWERS[lesson_id][0]
    checks = client.get(url).json()["content"]["checks"]
    assert len(checks) > 1 and all("passed" not in check for check in checks)
    wrong = client.post(f"{url}/checks/0", json={"answer": (right + 1) % 3}).json()
    assert not wrong["correct"] and wrong["passed_checks"] == []
    assert client.post(f"{url}/checks/0", json={"answer": right}).json()["passed_checks"] == [0]
    first, second = client.get(url).json()["content"]["checks"][:2]
    assert first["passed"]["answer"] == right and first["passed"]["explanation"]
    assert "passed" not in second and "answer" not in second
