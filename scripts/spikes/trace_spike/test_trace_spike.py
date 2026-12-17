"""Phase 1 spike checks. Run: python -m pytest scripts/spikes/trace_spike -q"""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from tracer import run_program  # noqa: E402


def sample(name: str) -> str:
    return (HERE / "samples" / f"{name}.py").read_text()


def line_of(src: str, text: str) -> int:
    return next(i for i, line in enumerate(src.splitlines(), 1) if text in line)


@pytest.fixture(scope="module")
def streaming():
    return run_program(sample("streaming_endpoint"))


def test_streaming_endpoint_runs_and_shows_async_and_threadpool_lanes(streaming):
    assert streaming["ok"], streaming["error"]
    assert streaming["result"]["chat"] == ["Hello ", "from ", "the ", "model "]
    assert streaming["result"]["health"] == {"status": "ok"}
    assert any(l.startswith("task:") for l in streaming["lanes"])
    # FastAPI runs a plain `def` endpoint in its thread pool: that shows as its own lane.
    health = [s for s in streaming["steps"] if s["func"] == "health"]
    assert health and all(s["lane"].startswith("thread:") for s in health)
    events = {s["event"] for s in streaming["steps"]}
    assert {"suspend", "resume"} <= events


def test_passing_async_code_reports_no_false_errors(streaming):
    # StopIteration and friends are how await works; they must not look like failures.
    assert streaming["first_error_line"] is None
    assert not [s for s in streaming["steps"] if s["event"] == "exception"]


def test_blocking_call_in_async_handler_serialises_requests():
    src = sample("blocking_in_async")
    res = run_program(src)
    assert res["ok"], res["error"]
    assert res["result"]["blocking_seconds"] >= 0.35
    assert res["result"]["awaiting_seconds"] < 0.35
    steps = res["steps"]
    sleep_line = line_of(src, "time.sleep(0.2)")
    a_done = next(s["i"] for s in steps if s["lane"] == "task:req-a" and s["func"] == "slow_handler" and s["event"] == "return")
    b_start = next(s["i"] for s in steps if s["lane"] == "task:req-b" and s["func"] == "slow_handler")
    assert b_start > a_done, "request b should only start once a's blocking sleep is over"
    assert any(s["line"] == sleep_line and s["lane"] == "task:req-a" for s in steps)
    # With await, b starts before a finishes.
    a_resume = next(s["i"] for s in steps if s["lane"] == "task:req-a" and s["func"] == "good_handler" and s["event"] == "resume")
    b_good = next(s["i"] for s in steps if s["lane"] == "task:req-b" and s["func"] == "good_handler")
    assert b_good < a_resume


def test_agent_loop_stops_at_guard_line():
    src = sample("agent_loop")
    res = run_program(src)
    assert not res["ok"]
    assert res["error"].startswith("GraphRecursionError")
    assert res["first_error_line"] == line_of(src, "raise GraphRecursionError")
    loops = [s for s in res["steps"] if s["func"] == "fake_model" and s["event"] == "call"]
    assert len(loops) == 3  # agent -> tools -> agent ... until the guard trips


def test_pandas_pipeline_points_at_the_bad_column_and_shows_the_frame():
    src = sample("pandas_pipeline")
    res = run_program(src)
    assert res["error"] == "KeyError: 'order'"
    assert res["first_error_line"] == line_of(src, 'totals["order"]')
    frames = [s["locals"]["df"] for s in res["steps"] if "df" in s["locals"]]
    assert frames and frames[0]["$dataframe"]["shape"] == [3, 3]


def test_thread_race_shows_one_lane_per_worker():
    res = run_program(sample("thread_race"))
    assert res["ok"], res["error"]
    assert {"thread:worker-0", "thread:worker-1"} <= set(res["lanes"])
    assert res["result"] <= 40


def test_step_cap_stops_endless_loop_even_through_bare_except():
    src = """def main():
    n = 0
    while True:
        try:
            n += 1
        except Exception:
            pass
"""
    res = run_program(src, max_steps=200)
    assert not res["ok"] and res["truncated"]
    assert res["error"].startswith("TraceLimit")
    assert len(res["steps"]) == 200


def test_syntax_error_reports_its_line():
    res = run_program("def main():\n    return (1 +\n")
    assert not res["ok"] and res["error"].startswith("SyntaxError")
    assert res["first_error_line"] in (2, 3)


def test_only_learner_lines_are_traced():
    res = run_program(sample("pandas_pipeline"))
    assert {s["func"] for s in res["steps"]} <= {"main", "load", "summarise"}
