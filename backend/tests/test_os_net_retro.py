"""Phase 8, OS and Networking retrofit: tier A/B lessons move to lesson format v3.1 (one module per PR).

Worked programs are small Python models of what the kernel or the network does, labelled as models
in their stories; the simulators already in the lessons stay as they are.
"""
import json
from pathlib import Path

import pytest
import yaml

from app.services.curriculum import trace_path

CONTENT = Path(__file__).resolve().parents[2] / "content"

RETRO = {
    "os/m0-start-here": ["what-an-os-does", "user-kernel-mode", "syscalls"],
}
LESSONS = [(folder, slug) for folder, slugs in RETRO.items() for slug in slugs]


def _plain(value):
    """A trace result with its `$dict` wrappers turned back into dicts."""
    if isinstance(value, dict) and "$dict" in value:
        return {k: _plain(v) for k, v in value["$dict"]}
    if isinstance(value, list):
        return [_plain(v) for v in value]
    return value


def _raw(folder: str, slug: str) -> dict:
    return yaml.safe_load((CONTENT / folder / f"{slug}.lesson.yaml").read_text())


def _result(folder: str, slug: str):
    return _plain(json.loads(trace_path(CONTENT / folder / f"{slug}.lesson.yaml").read_text())["result"])


def _worked(folder: str, slug: str) -> dict:
    ns: dict = {}
    exec(_raw(folder, slug)["worked_scenario"]["code"], ns)
    return ns


def test_os_m0_worked_programs_end_with_the_results_the_lessons_describe():
    # open allowed, open refused, the last free block, then a full disk; the retry after cleanup works
    assert _result("os/m0-start-here", "what-an-os-does") == [
        ["ok", "EACCES", "ok", "ENOSPC"], "ok", ["line 1", "line 2"]]
    # one bad instruction ends one process; both system calls cross and come back
    assert _result("os/m0-start-here", "user-kernel-mode") == [
        {"editor": "finished", "buggy": "killed at step 1", "music": "finished"},
        ["editor: in and out", "music: in and out"]]
    # 20 records: 20 writes unbuffered, 5 buffered; a crash at record 10 loses 16 held bytes
    assert _result("os/m0-start-here", "syscalls") == [20, [5, 0], [2, 16]]


def test_os_m0_the_rules_are_what_change_the_outcome():
    os_does = _worked("os/m0-start-here", "what-an-os-does")
    perms = {"a.log": ["api"]}
    assert os_does["kernel"](("open", "db", "a.log"), [], perms) == "EACCES"
    assert os_does["kernel"](("write", "api", "x"), ["1", "2"], perms) == "ok"     # one block still free
    assert os_does["kernel"](("write", "api", "x"), ["1", "2", "3"], perms) == "ENOSPC"
    modes = _worked("os/m0-start-here", "user-kernel-mode")
    crossings: list = []
    assert modes["run"]({"name": "x", "ops": ["syscall", "syscall"]}, crossings) == "finished"
    assert len(crossings) == 2
    assert modes["run"]({"name": "x", "ops": ["change_page_table"]}, []) == "killed at step 0"
    calls = _worked("os/m0-start-here", "syscalls")
    records = ["1234567\n"] * 4                      # exactly one full buffer
    assert calls["buffered"](records) == [1, 0]
    assert calls["buffered"](records + ["1234567\n"], crash_at=4) == [0, 32]   # nothing written, 32 lost


@pytest.mark.parametrize("folder, slug", LESSONS)
def test_practice_runs_pass_the_solution_and_fail_the_starter(client, folder, slug):
    raw = _raw(folder, slug)
    assert raw["format"] == "v3.1"
    block = raw["practice_scenario"]
    solved = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["solution"]})
    assert solved.status_code == 200, solved.text
    assert solved.json()["passed"] is True and solved.json()["passed_count"] == solved.json()["total_count"]
    started = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": block["starter"]})
    assert started.status_code == 200, started.text
    assert started.json()["passed"] is False


BAD = [
    ("os/m0-start-here", "what-an-os-does", ""),                                               # empty code
    ("os/m0-start-here", "what-an-os-does", "def grant_memory(requests, total):\n    return ['ñ']"),  # non-ASCII
    ("os/m0-start-here", "user-kernel-mode", "def outcome(ops, user)\n    return 'x'"),        # SyntaxError
    ("os/m0-start-here", "user-kernel-mode", "def outcome(ops, user):\n    return ops + user"),  # TypeError
    ("os/m0-start-here", "syscalls", "def count_writes(sizes, buffer_size):\n    while True:\n        pass"),  # never returns
    ("os/m0-start-here", "syscalls", "def count_writes(sizes, buffer_size):\n    return 1 / 0"),  # ZeroDivisionError
]


@pytest.mark.parametrize("folder, slug, code", BAD)
def test_practice_runs_bad_answers_are_results(client, folder, slug, code):
    raw = _raw(folder, slug)
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False
