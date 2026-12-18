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
    "os/m1-processes": ["program-vs-process", "memory-layout", "fork-exec-wait", "process-states", "signals"],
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


def test_os_m1_worked_programs_end_with_the_results_the_lessons_describe():
    m1 = "os/m1-processes"
    # 4 PIDs, one program; 12 tries pass with per-process counts, 3 with a shared store
    assert _result(m1, "program-vs-process") == [[4101, 4102, 4103, 4104], 12, 3]
    # 100,000 items on the heap; the stack is empty after a short run; the 21st frame overflows
    assert _result(m1, "memory-layout") == [100000, 0, "stack full at n=60"]
    # only the checked failure stops the deploy; every child was waited for
    assert _result(m1, "fork-exec-wait") == [
        "carried on after ls (0)", "carried on after migrate (1)", "stopped: migrate exited 1", [500]]
    # 1 core: workers queue; 4 cores: all run, then all wait
    assert _result(m1, "process-states") == [
        ["R--", "WR-", "WWR", "WWW", "RWW"], ["RRR", "WWW", "WWW", "WWW", "RRR"]]
    killed = {"exit": "SIGKILL", "after_s": 10, "cut_off": 4}
    assert _result(m1, "signals") == [killed, {"exit": "clean", "after_s": 3, "cut_off": 0}, killed]


def test_os_m1_the_rules_are_what_change_the_outcome():
    m1 = "os/m1-processes"
    procs = _worked(m1, "program-vs-process")
    store: dict = {}
    assert [procs["allowed"](store, "u") for _ in range(4)] == [True, True, True, False]
    layout = _worked(m1, "memory-layout")
    stack: list = []
    layout["count_down"](stack, 19)                  # 20 frames: exactly fits
    assert stack == []
    with pytest.raises(RecursionError):
        layout["count_down"]([], 20)                 # 21 frames
    fork = _worked(m1, "fork-exec-wait")
    table = {1: {"program": "init", "parent": 0}}
    assert fork["run"](table, 1, "ls", True) == "carried on after ls (0)"
    assert table == {1: {"program": "init", "parent": 0}}   # the child is gone after wait
    states = _worked(m1, "process-states")
    assert states["timeline"](2)[0] == "RR-"
    sig = _worked(m1, "signals")
    no_handler = {"pid1": "python", "handles_term": False, "drain_s": 0}
    assert sig["stop"](no_handler, 2)["exit"] == "SIGKILL"
    on_time = {"pid1": "python", "handles_term": True, "drain_s": 10}
    assert sig["stop"](on_time, 2)["cut_off"] == 0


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
    ("os/m1-processes", "program-vs-process", ""),                                             # empty code
    ("os/m1-processes", "memory-layout", "def frames_needed(tree):\n    return frames_needed(tree)"),  # RecursionError
    ("os/m1-processes", "fork-exec-wait", "def pipeline(steps):\n    return ['ñ']"),            # non-ASCII
    ("os/m1-processes", "process-states", "def summarize(states)\n    return []"),             # SyntaxError
    ("os/m1-processes", "signals", "def shutdown_report(seconds_left, grace):\n    return seconds_left[99]"),  # IndexError
]


@pytest.mark.parametrize("folder, slug, code", BAD)
def test_practice_runs_bad_answers_are_results(client, folder, slug, code):
    raw = _raw(folder, slug)
    r = client.post(f"/api/lessons/{raw['id']}/practice-run", json={"code": code})
    assert r.status_code == 200, r.text
    assert r.json()["passed"] is False
