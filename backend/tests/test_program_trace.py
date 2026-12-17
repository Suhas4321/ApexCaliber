"""Trace engine v2 (Phase 3): golden traces for the five spike programs, and the gaps the Phase 1
review found (each test below names the gap it covers)."""

from __future__ import annotations

import json
import sys
import textwrap
from pathlib import Path

import pytest

from app.runner.program_trace import run_program, trace_function

ROOT = Path(__file__).resolve().parents[2]
GOLDEN = Path(__file__).resolve().parent / "golden_traces"
sys.path.insert(0, str(ROOT / "scripts"))

import build_traces  # noqa: E402

PROGRAMS = sorted(p.stem for p in (GOLDEN / "programs").glob("*.py"))


def test_all_five_spike_programs_have_golden_traces():
    assert PROGRAMS == ["agent_loop", "blocking_in_async", "pandas_pipeline", "streaming_endpoint", "thread_race"]


@pytest.mark.parametrize("name", PROGRAMS)
def test_golden_trace_matches(name):
    want = json.loads((GOLDEN / f"{name}.json").read_text())
    got = json.loads(build_traces.dump(build_traces.golden(name)))
    assert got == want, f"{name}: trace changed; if on purpose, run scripts/build_traces.py"


def test_streaming_endpoint_shows_four_lanes_and_the_stream():
    run = run_program((GOLDEN / "programs" / "streaming_endpoint.py").read_text())
    assert run["ok"]
    assert run["lane_labels"]["thread:AnyIO worker thread"] == "Thread pool worker (def endpoint)"
    assert "Streaming response task" in run["lane_labels"].values()
    assert [h["kind"] for h in run["http"]].count("chunk") >= 4


def test_blocking_in_async_blocking_takes_longer_than_awaiting():
    run = run_program((GOLDEN / "programs" / "blocking_in_async.py").read_text())
    pairs = dict(run["result"]["$dict"])
    assert pairs["blocking_seconds"] > pairs["awaiting_seconds"]


def test_thread_race_counts_at_most_forty():
    run = run_program((GOLDEN / "programs" / "thread_race.py").read_text())
    assert run["ok"] and 1 <= run["result"] <= 40
    assert {"thread:worker-0", "thread:worker-1"} <= set(run["lanes"])


# --- gaps from the Phase 1 review ------------------------------------------------------------


def test_repr_that_raises_does_not_break_the_run():
    src = textwrap.dedent("""
        class Bad:
            def __repr__(self):
                raise RuntimeError("no repr")
        def main():
            b = Bad()
            return 1
    """)
    run = run_program(src)
    assert run["ok"] and run["result"] == 1
    assert any("b" in f["locals"] for s in run["steps"] for f in s["frames"]) or any(s["func"] == "main" for s in run["steps"])


def test_repr_that_raises_inside_init_does_not_break_the_run():
    src = textwrap.dedent("""
        class Half:
            def __init__(self):
                self.x = 1
            def __repr__(self):
                return f"Half({self.y})"
        def main():
            return Half().x
    """)
    run = run_program(src)
    assert run["ok"] and run["result"] == 1


def test_pooled_worker_thread_is_traced_on_the_second_run_too():
    src = (GOLDEN / "programs" / "streaming_endpoint.py").read_text()
    first = run_program(src)
    second = run_program(src)
    for run in (first, second):
        assert "thread:AnyIO worker thread" in run["lanes"]
    assert [s["event"] for s in first["steps"]] == [s["event"] for s in second["steps"]]


def test_step_cap_cannot_be_swallowed_by_bare_except():
    src = textwrap.dedent("""
        def main():
            n = 0
            while True:
                try:
                    while True:
                        n += 1
                except:
                    pass
    """)
    run = run_program(src, max_steps=300, timeout_s=3)
    assert not run["ok"]
    assert run["error"].startswith("TraceLimit")
    assert run["truncated"]


def test_time_limit_stops_a_sleeping_program():
    src = textwrap.dedent("""
        import time
        def main():
            time.sleep(30)
    """)
    run = run_program(src, timeout_s=0.5)
    assert not run["ok"] and run["error"].startswith("TimeLimit")


def test_step_cap_hit_in_a_worker_thread_fails_the_run():
    src = textwrap.dedent("""
        import threading
        def spin():
            for i in range(10_000):
                pass
        def main():
            t = threading.Thread(target=spin, name="spinner")
            t.start()
            t.join()
            return "done"
    """)
    run = run_program(src, max_steps=200, timeout_s=3)
    assert not run["ok"]
    assert run["error"].startswith("TraceLimit")


def test_error_in_top_level_code_is_a_failed_result():
    run = run_program("x = 1\nimport not_a_real_module_xyz\n")
    assert not run["ok"]
    assert run["error"].startswith("ModuleNotFoundError")
    assert run["first_error_line"] == 2


def test_cancelled_task_ends_with_a_return_that_names_the_error():
    src = textwrap.dedent("""
        import asyncio
        async def worker():
            await asyncio.sleep(10)
        async def main():
            t = asyncio.create_task(worker(), name="w")
            await asyncio.sleep(0)
            t.cancel()
            try:
                await t
            except asyncio.CancelledError:
                return "cancelled"
    """)
    run = run_program(src)
    assert run["ok"] and run["result"] == "cancelled"
    ends = [s for s in run["steps"] if s["func"] == "worker" and s["event"] in ("return", "suspend")]
    assert ends[-1]["event"] == "return" and ends[-1]["raised"] == "CancelledError"


# --- program mode ----------------------------------------------------------------------------


def test_syntax_error_points_at_the_line():
    run = run_program("def main(:\n    return 1\n")
    assert not run["ok"] and run["error"].startswith("SyntaxError") and run["first_error_line"] == 1


def test_tests_stop_at_the_first_failure_and_name_it():
    src = "def add(a, b):\n    return a - b\n"
    tests = "def test_zero():\n    assert add(0, 0) == 0\n\ndef test_two():\n    assert add(1, 1) == 2\n\ndef test_never():\n    assert False\n"
    run = run_program(src, entry=None, tests_source=tests)
    assert not run["ok"]
    assert [t["name"] for t in run["tests"]] == ["test_zero", "test_two"]
    assert run["first_failed_test"] == "test_two"
    assert run["first_error_file"] == "<tests>" and run["first_error_line"] == 5


def test_bad_inputs_do_not_crash_the_engine():
    for src in ("", "def main():\n    return 'héllo ✓'\n", "def main():\n    return None + 1\n"):
        run = run_program(src)
        assert isinstance(run["ok"], bool)
    assert run_program("def main():\n    return 'héllo ✓'\n")["result"] == "héllo ✓"
    assert run_program("def main():\n    return None + 1\n")["error"].startswith("TypeError")
    assert run_program("")["error"].startswith("NameError")


def test_print_goes_to_the_output_log_with_its_step():
    run = run_program("def main():\n    print('hi')\n    return 2\n")
    assert run["stdout"] == "hi\n"
    assert run["output"][0]["text"] == "hi\n" and run["output"][0]["lane"] == "main"
    two = run_program("def main():\n    print('a', end='')\n    print('b')\n    print('c')\n")
    assert "".join(o["text"] for o in two["output"]) == two["stdout"] == "ab\nc\n"


def test_trace_function_traces_one_call():
    ns: dict = {}
    exec(compile("def double(x):\n    y = x * 2\n    return y\n", "<solution>", "exec"), ns)
    run = trace_function(ns["double"], (3,))
    assert run["ok"] and run["result"] == 6
    assert [s["event"] for s in run["steps"]] == ["call", "line", "line", "return"]
    assert run["steps"][-1]["return_value"] == 6


# --- practical runner: real traces instead of the made-up three-step timeline --------------

PANDAS_SOLUTION = """
import pandas as pd
def solve(rows):
    df = pd.DataFrame(rows)
    df["total"] = df["qty"] * df["price"]
    return df[df["total"] > 5]
"""


def test_practical_run_returns_a_line_by_line_trace():
    from app.runner.practical_runner import run_practical

    rows = [{"qty": 2, "price": 3}, {"qty": 1, "price": 1}]
    run = run_practical(PANDAS_SOLUTION, {"name": "solve"}, [{"args": [rows], "expected": None}], trace_test_index=0)
    trace = run["trace"]
    assert trace["type"] == "program_trace" and trace["test_index"] == 0
    assert [s["event"] for s in trace["steps"]] == ["call", "line", "line", "line", "return"]
    last = trace["steps"][-1]["frames"][-1]["locals"]
    assert last["df"] == {"$repr": "DataFrame 2×3 [qty, price, total]"}
    assert trace["dataframe"]["__type__"] == "dataframe"


def test_practical_trace_shows_the_first_failing_test_and_its_line():
    from app.runner.practical_runner import run_practical

    code = "def solve(x):\n    return 10 // x\n"
    tests = [{"args": [1], "expected": 10}, {"args": [0], "expected": 0}]
    run = run_practical(code, {"name": "solve"}, tests, trace_test_index=0, auto_first_failure=True)
    assert run["trace"]["test_index"] == 1
    assert run["trace"]["error"] == {"type": "ZeroDivisionError", "message": "integer division or modulo by zero", "line": 2}


def test_practical_run_without_visualize_has_no_trace():
    from app.runner.practical_runner import run_practical

    run = run_practical("def solve(x):\n    return x\n", {"name": "solve"}, [{"args": [1], "expected": 1}])
    assert run["trace"] is None and run["results"][0]["passed"]


def test_practical_trace_keeps_the_learner_step_cap():
    from app.runner.practical_runner import run_practical

    code = "def solve(n):\n    total = 0\n    for i in range(n):\n        total += i\n    return total\n"
    run = run_practical(code, {"name": "solve"}, [{"args": [500], "expected": 124750}], trace_test_index=0, max_steps=200)
    assert run["results"][0]["passed"]
    assert run["trace"]["truncated"] and len(run["trace"]["steps"]) == 200
    assert run["trace"]["error"] is None and run["trace"]["stopped"] == "steps"  # cut short, not a crash


def test_practical_trace_uses_the_tests_own_args_not_mutated_ones():
    from app.runner.practical_runner import run_practical

    code = "def solve(rows):\n    rows.pop(0)\n    return len(rows)\n"
    run = run_practical(code, {"name": "solve"}, [{"args": [[1, 2, 3]], "expected": 2}], trace_test_index=0)
    assert run["results"][0]["passed"]
    assert run["trace"]["steps"][-1]["return_value"] == 2


def test_practical_trace_agrees_with_the_test_on_awaiting():
    from app.runner.practical_runner import run_practical

    code = "async def helper(x):\n    return x\n\ndef solve(x):\n    return helper(x)\n"
    run = run_practical(code, {"name": "solve"}, [{"args": [1], "expected": 1}], trace_test_index=0)
    assert not run["results"][0]["passed"]  # a coroutine object is not 1
    assert run["trace"]["steps"][-1]["func"] == "solve"


def test_practical_results_survive_a_trace_that_runs_out_of_time():
    from app.runner.practical_runner import run_practical

    code = "import time\ndef solve(x):\n    time.sleep(2.5)\n    return x\n"
    run = run_practical(code, {"name": "solve"}, [{"args": [1], "expected": 1}], trace_test_index=0, timeout_seconds=3.0)
    assert run["results"][0]["passed"] and run["fatal_error"] is None
    assert run["trace"]["stopped"] == "time" and run["trace"]["error"] is None


def test_generator_closed_early_ends_with_a_return():
    src = "def gen():\n    yield 1\n    yield 2\n\ndef main():\n    for x in gen():\n        break\n    return x\n"
    run = run_program(src)
    ends = [s for s in run["steps"] if s["func"] == "gen" and s["event"] in ("return", "suspend")]
    assert ends[-1]["event"] == "return" and ends[-1]["raised"] == "GeneratorExit"


def test_program_helpers_named_test_are_not_run_as_tests():
    src = "def test_payload():\n    raise RuntimeError('not a test')\n\ndef add(a, b):\n    return a + b\n"
    tests = "def test_add():\n    assert add(1, 2) == 3\n"
    run = run_program(src, entry=None, tests_source=tests)
    assert run["ok"] and [t["name"] for t in run["tests"]] == ["test_add"]


# The engine files start with `from __future__ import annotations`. compile() must not pass that
# on: traced and learner code then gets string annotations, and a Pydantic model whose field type
# isn't a builtin fails to build ("is not fully defined") because the module isn't importable.
PYDANTIC_SUBCLASS = textwrap.dedent('''
    from pydantic import BaseModel, StrictBool

    class Signup(BaseModel):
        newsletter: bool

    class StrictSignup(Signup):
        newsletter: StrictBool

    def main():
        return StrictSignup(newsletter=True).newsletter
''')


def test_traced_code_keeps_real_annotations():
    run = run_program("def main():\n    def f(x: int): pass\n    return f.__annotations__['x'] is int\n")
    assert run["error"] is None and run["result"] is True
    run = run_program(PYDANTIC_SUBCLASS)
    assert run["error"] is None, run["error"]
    assert run["result"] is True


def test_learner_code_keeps_real_annotations():
    from app.runner.practical_runner import run_practical

    code = PYDANTIC_SUBCLASS.replace("def main():", "def solve(x):") + "\n"
    run = run_practical(code, {"name": "solve"}, [{"args": [1], "expected": True}])
    assert run["fatal_error"] is None and run["results"][0]["passed"], run


def test_learner_code_keeps_unimported_typing_names_and_points_at_definition_errors():
    # Real annotations are evaluated, so List/Optional must stay available without an import (as in
    # harness.make_namespace), and a definition-time error must name the learner's line.
    from app.runner import practical_core

    spec = {"name": "solve", "params": ["nums"]}
    target, early = practical_core.prepare(
        "class Solution:\n    def solve(self, nums: List[int]) -> Optional[int]:\n        return len(nums)\n", spec)
    assert early is None and target([1, 2]) == 2
    _, early = practical_core.prepare("x = 1\ndef solve(n: Node):\n    return 1\nclass Node:\n    pass\n", spec)
    assert early["fatal_error"] == {"type": "NameError", "message": "name 'Node' is not defined", "line": 2}
