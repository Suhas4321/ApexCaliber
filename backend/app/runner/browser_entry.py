"""Entry point of the browser runner (Phase 4): Pyodide in a Web Worker.

The worker (``frontend/src/runner/python.worker.ts``) writes this file, ``harness.py``,
``practical_core.py`` and ``program_trace.py`` into Pyodide's file system, then awaits
``run(payload_json)`` for each run. The result has the same shape as the server runners' results,
so the trace player and the results panel work unchanged.

Limits (D4, today's): learner runs pass a step cap of 200. Without threads or interval timers in
Pyodide, the time limits are checked at each traced step (practical traces) or not at all (DSA
tests); the hard stop is the worker's own: the page terminates the worker when a run passes its
time limit, as the server kills its subprocess.

Learner code that starts threads can't run here. The page sends those runs to the server, or, on
the hosted site, says so (``frontend/src/runner/runPlan.ts``).
"""

from __future__ import annotations

import builtins
import contextlib
import importlib
import json
import math
import sys

try:
    from app.runner import harness, practical_core, program_trace
except ImportError:  # Pyodide: the four files sit side by side on sys.path
    import harness  # type: ignore[no-redef]
    import practical_core  # type: ignore[no-redef]
    import program_trace  # type: ignore[no-redef]

# One interpreter serves every run in the tab, where the server starts a fresh process per run.
# In Pyodide each run is wrapped in _isolated(), so what learner code changes doesn't reach the
# next run. Not on the server: there tests call run() in the test process itself.
ISOLATE = sys.platform == "emscripten"

PER_TEST_TIMEOUT = 2.0  # same as python_runner.PER_TEST_TIMEOUT, where a timer exists


async def run(payload_json: str) -> str:
    """payload: {runner_type, code, function, tests, trace_test_index, max_steps,
    auto_first_failure, scale, only, results}. ``only: "scale"`` runs the big test alone (DSA);
    ``only: "trace"`` traces one test of a practical run, given that run's ``results``."""
    p = json.loads(payload_json)
    with _isolated(ISOLATE):
        out = await _dispatch(p)
    return json.dumps(_finite(out), default=repr, allow_nan=False)


async def _dispatch(p: dict) -> dict:
    kind = p.get("runner_type") or "python_trace"
    trace_index = p.get("trace_test_index")
    max_steps = int(p.get("max_steps") or 200)
    auto = bool(p.get("auto_first_failure"))
    if kind == "python_practical":
        out = await practical_core.run_worker_async(
            code=p["code"], function=p["function"], tests=p["tests"], trace_test_index=trace_index,
            max_steps=max_steps, auto_first_failure=auto, only=p.get("only"), results=p.get("results"),
        )
    elif kind == "python_trace":
        # The server's harness runs with this limit (harness.main); deep recursion on the big
        # test's growth check needs it. Not yet checked in Pyodide itself: there a stack overflow
        # would end the worker, which the page reports like the server's "Crashed".
        old_limit = sys.getrecursionlimit()
        sys.setrecursionlimit(max(old_limit, 5000))
        try:
            out = _run_harness(p, trace_index, max_steps, auto)
        finally:
            sys.setrecursionlimit(old_limit)
    else:
        raise ValueError(f"the browser runner can't run {kind!r}")
    return out


def _finite(value):
    """NaN and infinity become None: JSON has no such numbers, and JSON.parse on the page rejects
    them. (The DSA harness already writes them as {"$nan": true} and {"$inf": 1}.)"""
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, dict):
        return {k: _finite(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_finite(v) for v in value]
    return value


@contextlib.contextmanager
def _isolated(enabled: bool, reload_runner: bool = True):
    """Undo what a run changed in the shared interpreter: builtins, sys.path, the recursion limit,
    stdout and stderr, the trace function, and the runner modules themselves (reloaded, in case
    learner code patched them). Imported modules stay loaded: numpy and pandas can't be imported
    twice in one process. So a change learner code makes to a library module (json.dumps = ...)
    lasts until the tab reloads; it only reaches that learner's own later runs."""
    if not enabled:
        yield
        return
    saved_builtins = dict(builtins.__dict__)
    saved_path = list(sys.path)
    saved_limit = sys.getrecursionlimit()
    saved_out, saved_err = sys.stdout, sys.stderr
    try:
        yield
    finally:
        sys.settrace(None)
        sys.stdout, sys.stderr = saved_out, saved_err
        sys.setrecursionlimit(saved_limit)
        sys.path[:] = saved_path
        builtins.__dict__.clear()
        builtins.__dict__.update(saved_builtins)
        if reload_runner:
            for module in (program_trace, practical_core, harness):
                importlib.reload(module)


def _run_harness(p: dict, trace_index, max_steps: int, auto: bool) -> dict:
    out = harness.run({
        "code": p["code"],
        "function": p["function"],
        "tests": p["tests"],
        "per_test_timeout": PER_TEST_TIMEOUT,
        "trace": None if trace_index is None else {
            "test_index": trace_index, "max_steps": max_steps, "auto_first_failure": auto,
        },
        "scale": p.get("scale"),
        "only": p.get("only"),
    })
    out.setdefault("fatal_error", None)
    return out
