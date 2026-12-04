"""The authored pilot should teach and gate practice without changing challenge progress."""

import json
from collections import Counter
from copy import deepcopy
from pathlib import Path

import pytest
import yaml

from app.services.learning_paths import read_learning_paths


LESSON_CHECKS = {
    lesson["id"]: lesson["content"]["checks"]
    for module in yaml.safe_load((Path(__file__).resolve().parents[2] / "content" / "learning_paths.yaml").read_text())["modules"]
    for lesson in module["lessons"]
}


def correct_answer(lesson_id, check_index):
    return LESSON_CHECKS[lesson_id][check_index]["answer"]


def test_os_foundations_unlock_in_order_and_backup_mastery(client, backup_dir):
    path = client.get("/api/learning-paths/os_concurrency")
    assert path.status_code == 200
    lessons = path.json()["modules"][0]["lessons"]
    assert [item["id"] for item in lessons] == ["os-process", "os-thread", "os-race", "os-mutex"]
    assert lessons[0]["ready"] and not lessons[1]["ready"]
    assert path.json()["modules"][0]["cue_card"] is None
    assert {item["slug"] for item in path.json()["modules"][0]["practice_challenges"]} == {
        "memory-isolation-threads-vs-processes", "deterministic-interleaving-counter",
        "mutex-protected-counter", "processes-vs-threads-memory",
    }

    challenge = client.get("/api/questions/memory-isolation-threads-vs-processes").json()
    assert [item["id"] for item in challenge["required_lessons"]] == ["os-process", "os-thread"]
    assert all(not item["mastered"] for item in challenge["required_lessons"])
    assert client.post("/api/questions/memory-isolation-threads-vs-processes/run", json={"code": "pass"}).status_code == 409

    first = client.get("/api/lessons/os-process").json()
    assert "answer" not in first["content"]["checks"][0]
    assert client.post("/api/lessons/os-thread/checks/0", json={"answer": 0}).status_code == 409
    wrong = client.post("/api/lessons/os-process/checks/0", json={"answer": (correct_answer("os-process", 0) + 1) % 3}).json()
    assert not wrong["correct"] and not wrong["mastered"]
    assert client.post("/api/lessons/os-process/checks/0", json={"answer": correct_answer("os-process", 0)}).json()["passed_checks"] == [0]
    completed = client.post("/api/lessons/os-process/checks/1", json={"answer": correct_answer("os-process", 1)}).json()
    assert completed["mastered"]
    assert client.get("/api/lessons/os-thread").json()["ready"]
    assert [item["mastered"] for item in client.get("/api/questions/memory-isolation-threads-vs-processes").json()["required_lessons"]] == [True, False]
    assert client.get("/api/questions/mutex-protected-counter").json()["required_lessons"][-1]["id"] == "os-mutex"
    assert len(client.get("/api/lessons/os-race").json()["content"]["visual"]["tracks"]) == 2

    summary = client.get("/api/learning-paths/summary").json()
    assert summary["concepts_mastered"] >= 1
    assert summary["total_concepts"] == 35
    assert "challenges_solved" in summary
    saved = json.loads((backup_dir / "user_data.json").read_text())
    assert any(row["lesson_id"] == "os-process" and row["mastered"] for row in saved["tables"]["lesson_progress"])

    for lesson_id in ("os-thread", "os-race", "os-mutex"):
        for check_index in (0, 1):
            result = client.post(f"/api/lessons/{lesson_id}/checks/{check_index}", json={"answer": correct_answer(lesson_id, check_index)})
            assert result.status_code == 200
            assert result.json()["correct"]
    completed_module = client.get("/api/learning-paths/os_concurrency").json()["modules"][0]
    assert completed_module["completed"]
    assert len(completed_module["cue_card"]["pillars"]) == 4
    assert completed_module["cue_card"]["candidate_trap"]
    assert all(item["mastered"] for item in client.get("/api/questions/mutex-protected-counter").json()["required_lessons"])


def test_challenge_and_deep_link_start_at_first_available_os_idea(client):
    required = client.get("/api/questions/mutex-protected-counter").json()["required_lessons"]
    assert [item["id"] for item in required] == ["os-process", "os-thread", "os-race", "os-mutex"]
    assert [item["id"] for item in client.get("/api/lessons/os-mutex").json()["prerequisite_details"]] == [
        "os-process", "os-thread", "os-race"
    ]


def test_db_path_starts_with_tables_not_joins(client):
    path = client.get("/api/learning-paths/sql_dbms").json()
    lessons = path["modules"][0]["lessons"]
    assert [item["id"] for item in lessons] == ["db-table", "db-key", "db-join", "db-transaction"]
    assert lessons[0]["ready"] and not lessons[2]["ready"]
    assert client.get("/api/lessons/db-table").json()["content"]["worked_example"]
    assert len(client.get("/api/lessons/db-join").json()["content"]["visual"]["tracks"]) == 2


def test_every_lesson_has_an_authored_transfer_prompt(client):
    for citadel in ("dsa", "os_concurrency", "sql_dbms", "computer_networking", "backend_apis", "python_data", "ai_resume"):
        path = client.get(f"/api/learning-paths/{citadel}")
        assert path.status_code == 200
        for module in path.json()["modules"]:
            for step in module["lessons"]:
                content = client.get(f"/api/lessons/{step['id']}").json()["content"]
                assert content["second_example_prompt"].strip()
                assert content["second_example"].strip()
                assert all("answer" not in check for check in content["checks"])


def test_check_answers_are_not_concentrated_in_the_first_choice():
    positions = Counter(check["answer"] for checks in LESSON_CHECKS.values() for check in checks)
    assert max(positions.values()) - min(positions.values()) <= 3


def test_extended_paths_begin_with_foundations_and_gate_advanced_challenges(client):
    os_modules = client.get("/api/learning-paths/os_concurrency").json()["modules"]
    assert [module["id"] for module in os_modules] == ["os-foundations", "os-systems", "os-coordination-and-io"]
    assert [lesson["id"] for lesson in os_modules[1]["lessons"]] == [
        "os-scheduling", "os-virtual-memory", "os-deadlock"
    ]
    assert os_modules[1]["lessons"][0]["prerequisites"] == ["os-process"]

    network = client.get("/api/learning-paths/computer_networking").json()["modules"][0]
    assert [lesson["id"] for lesson in network["lessons"]] == [
        "net-client-server", "net-address-port", "net-dns", "net-transport", "net-handshake"
    ]
    assert network["lessons"][0]["ready"]
    assert not network["lessons"][1]["ready"]
    assert network["lessons"][2]["prerequisites"] == ["net-address-port"]
    assert client.get("/api/questions/dns-recursive-resolver").json()["required_lessons"][-1]["id"] == "net-dns"
    assert [item["id"] for item in client.get("/api/questions/tcp-three-way-handshake").json()["required_lessons"]] == [
        "net-client-server", "net-address-port", "net-dns", "net-transport", "net-handshake"
    ]
    assert len(client.get("/api/lessons/net-handshake").json()["content"]["visual"]["tracks"]) == 2
    assert client.get("/api/questions/virtual-memory-page-replacement").json()["required_lessons"][-1]["id"] == "os-virtual-memory"
    assert client.get("/api/lessons/net-client-server").json()["content"]["checks"]
    backend_first = client.get("/api/learning-paths/backend_apis").json()["modules"][0]["lessons"][0]
    assert backend_first["prerequisite_details"] == [{"id": "net-client-server", "title": "What happens when you open a website?", "mastered": False}]


def test_coordination_and_storage_lessons_gate_matching_practice(client):
    os_modules = client.get("/api/learning-paths/os_concurrency").json()["modules"]
    assert os_modules[-1]["id"] == "os-coordination-and-io"
    assert [lesson["id"] for lesson in os_modules[-1]["lessons"]] == ["os-semaphore", "os-files", "os-async"]
    async_prereqs = set(os_modules[-1]["lessons"][-1]["prerequisites"])
    assert async_prereqs == {"os-scheduling", "os-thread", "os-files"}
    assert {"os-async", "os-semaphore"}.issubset({lesson["id"] for lesson in client.get("/api/questions/asyncio-event-loop-semaphore").json()["required_lessons"]})

    db_modules = client.get("/api/learning-paths/sql_dbms").json()["modules"]
    assert [lesson["id"] for lesson in db_modules[-1]["lessons"]] == ["db-normalization", "db-isolation", "db-pages"]
    assert client.get("/api/questions/heap-pages-and-scans").json()["required_lessons"][-1]["id"] == "db-pages"
    assert any(choice.startswith("No, PostgreSQL") for choice in client.get("/api/lessons/db-pages").json()["content"]["checks"][0]["choices"])
    assert len(client.get("/api/lessons/os-semaphore").json()["content"]["visual"]["tracks"]) == 2
    assert len(client.get("/api/lessons/db-pages").json()["content"]["visual"]["tracks"]) == 2


def test_authoring_graph_rejects_cycles_and_duplicate_challenge_mappings(tmp_path):
    source = Path(__file__).resolve().parents[2] / "content" / "learning_paths.yaml"
    valid = yaml.safe_load(source.read_text())
    path = tmp_path / "learning_paths.yaml"

    cyclic = deepcopy(valid)
    os_mod = next(m for m in cyclic["modules"] if m["id"] == "os-foundations")
    os_mod["lessons"][0]["prerequisites"] = ["os-mutex"]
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
    lessons = path.json()["modules"][0]["lessons"]
    assert [item["id"] for item in lessons] == [
        "dsa-why-production",
        "dsa-python-references",
        "dsa-arrays-ram",
        "dsa-strings-immutability",
        "dsa-hash-and-scale",
    ]
    assert lessons[0]["ready"] and not lessons[1]["ready"]

    q_before = client.get("/api/questions/contains-duplicate").json()
    assert len(q_before["required_lessons"]) == 5
    assert all(not item["mastered"] for item in q_before["required_lessons"])
    assert client.post("/api/questions/contains-duplicate/run", json={"code": "pass"}).status_code == 409

    skipped = client.post("/api/learning-paths/dsa/fast-track")
    assert skipped.status_code == 200
    assert skipped.json() == {"citadel_id": "dsa", "mastered_count": 5, "unlocked": True}

    q_after = client.get("/api/questions/contains-duplicate").json()
    assert all(item["mastered"] for item in q_after["required_lessons"])
    saved = json.loads((backup_dir / "user_data.json").read_text())
    assert any(row["lesson_id"] == "dsa-hash-and-scale" and row["mastered"] for row in saved["tables"]["lesson_progress"])

    sol = "class Solution:\n    def containsDuplicate(self, nums):\n        return len(set(nums)) < len(nums)\n"
    run_res = client.post("/api/questions/contains-duplicate/run", json={"code": sol})
    assert run_res.status_code == 200
    assert run_res.json()["passed"] is True


def test_vertical_slice_stories_and_complexity_metadata(client):
    foundation_ids = [
        "dsa-why-production",
        "dsa-python-references",
        "dsa-arrays-ram",
        "dsa-strings-immutability",
        "dsa-hash-and-scale",
    ]
    for lesson_id in foundation_ids:
        lesson = client.get(f"/api/lessons/{lesson_id}").json()
        assert len(lesson["content"]["stories"]) >= 3, f"{lesson_id} missing stories"

    core_w01_w02 = [
        "contains-duplicate",
        "valid-anagram",
        "two-sum",
        "majority-element",
        "group-anagrams",
        "top-k-frequent-elements",
        "product-of-array-except-self",
        "longest-consecutive-sequence",
        "subarray-sum-equals-k",
        "next-permutation",
        "bubble-sort",
        "valid-palindrome",
        "move-zeroes",
        "two-sum-ii-input-array-is-sorted",
        "rearrange-array-elements-by-sign",
        "sort-colors",
        "3sum",
        "container-with-most-water",
        "trapping-rain-water",
        # W03 Sliding Window (8)
        "maximum-average-subarray-i",
        "best-time-to-buy-and-sell-stock",
        "longest-substring-without-repeating-characters",
        "longest-repeating-character-replacement",
        "permutation-in-string",
        "max-consecutive-ones-iii",
        "fruit-into-baskets",
        "minimum-window-substring",
        # W04 Stack & Monotonic Stack (8)
        "valid-parentheses",
        "min-stack",
        "evaluate-reverse-polish-notation",
        "daily-temperatures",
        "next-greater-element-i",
        "asteroid-collision",
        "car-fleet",
        "largest-rectangle-in-histogram",
        # W05 Binary Search (10)
        "binary-search",
        "search-insert-position",
        "search-a-2d-matrix",
        "koko-eating-bananas",
        "find-minimum-in-rotated-sorted-array",
        "search-in-rotated-sorted-array",
        "find-first-and-last-position-of-element-in-sorted-array",
        "capacity-to-ship-packages-within-d-days",
        "split-array-largest-sum",
        "median-of-two-sorted-arrays",
        # W06 Linked Lists (9)
        "reverse-linked-list",
        "merge-two-sorted-lists",
        "linked-list-cycle",
        "reorder-list",
        "remove-nth-node-from-end-of-list",
        "middle-of-the-linked-list",
        "copy-list-with-random-pointer",
        "lru-cache",
        "reverse-nodes-in-k-group",
        # W07 Trees (12)
        "invert-binary-tree",
        "maximum-depth-of-binary-tree",
        "diameter-of-binary-tree",
        "balanced-binary-tree",
        "same-tree",
        "subtree-of-another-tree",
        "lowest-common-ancestor-of-a-binary-search-tree",
        "binary-tree-level-order-traversal",
        "binary-tree-right-side-view",
        "count-good-nodes-in-binary-tree",
        "validate-binary-search-tree",
        "binary-tree-maximum-path-sum",
        # W08 Heaps (7)
        "kth-largest-element-in-a-stream",
        "last-stone-weight",
        "k-closest-points-to-origin",
        "kth-largest-element-in-an-array",
        "task-scheduler",
        "find-median-from-data-stream",
        "merge-k-sorted-lists",
        # W09 Backtracking (8)
        "subsets",
        "subsets-ii",
        "permutations",
        "combination-sum",
        "combination-sum-ii",
        "word-search",
        "palindrome-partitioning",
        "n-queens",
        # W10 Graphs (12)
        "flood-fill",
        "number-of-islands",
        "max-area-of-island",
        "clone-graph",
        "rotting-oranges",
        "pacific-atlantic-water-flow",
        "number-of-provinces",
        "course-schedule",
        "course-schedule-ii",
        "word-ladder",
        "network-delay-time",
        "cheapest-flights-within-k-stops",
        # W11 Greedy & Intervals (9)
        "assign-cookies",
        "gas-station",
        "insert-interval",
        "jump-game",
        "jump-game-ii",
        "maximum-subarray",
        "merge-intervals",
        "minimum-number-of-arrows-to-burst-balloons",
        "non-overlapping-intervals",
        # W12 Dynamic Programming (14)
        "best-time-to-buy-and-sell-stock-with-cooldown",
        "climbing-stairs",
        "coin-change",
        "coin-change-ii",
        "edit-distance",
        "house-robber",
        "house-robber-ii",
        "longest-common-subsequence",
        "longest-increasing-subsequence",
        "min-cost-climbing-stairs",
        "partition-equal-subset-sum",
        "target-sum",
        "unique-paths",
        "word-break",
    ]
    for slug in core_w01_w02:
        q = client.get(f"/api/questions/{slug}").json()
        content = q["content"]
        assert len(content["stories"]) >= 3, f"{slug} missing vertical-slice stories"
        cs = content["complexity_story"]
        assert cs and cs["title"] and cs["summary"] and cs["rule"]
        if cs.get("trigger"):
            assert any(cs["trigger"].lower() in c.lower() for c in content["statement"]["constraints"])
