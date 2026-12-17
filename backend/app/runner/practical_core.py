"""The part of the practical runner that runs the learner's code: checks, test loop and traced test.

Standard library only (pandas and numpy are used when installed), so the same module runs in the
server's subprocess (``practical_runner.py``) and in the browser (Pyodide in a Web Worker, Phase 4,
through ``browser_entry.py``). The two callers differ in one way: the server runs a coroutine
with ``asyncio.run``, while the browser awaits it on Pyodide's own event loop, because
``asyncio.run`` fails there without WebAssembly stack switching (Phase 1 spike).
"""

from __future__ import annotations

import ast
import asyncio
import copy
import inspect
import io
import json
import sys
import time
import traceback
import typing
from typing import Any

try:
    from app.runner import program_trace as _engine
except ImportError:  # run as a script next to program_trace.py (server worker, Pyodide)
    import program_trace as _engine  # type: ignore[no-redef]

PRACTICAL_FORBIDDEN_MODULES = frozenset({
    "subprocess", "socket", "shutil", "ctypes", "pty", "fcntl",
    "urllib", "http", "webbrowser", "ftplib", "telnetlib", "resource",
})

PRACTICAL_FORBIDDEN_BUILTINS = frozenset({
    "open", "eval", "exec", "compile", "input", "breakpoint",
})

PRACTICAL_FORBIDDEN_DUNDERS = frozenset({
    "__subclasses__", "__globals__", "__builtins__", "__code__", "__closure__",
})

TRACE_TIMEOUT_S = 2.0  # the traced re-run's own limit; the server adds it to the worker's budget


def validate_practical_ast(code: str) -> dict[str, Any] | None:
    try:
        tree = ast.parse(code, "<user_code>")
    except SyntaxError:
        return None
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in PRACTICAL_FORBIDDEN_MODULES:
                    return {
                        "type": "SecurityError",
                        "message": f"Import of module '{root}' is not allowed in the sandbox",
                        "line": getattr(node, "lineno", 1),
                    }
        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root in PRACTICAL_FORBIDDEN_MODULES:
                return {
                    "type": "SecurityError",
                    "message": f"Import from module '{root}' is not allowed in the sandbox",
                    "line": getattr(node, "lineno", 1),
                }
        elif isinstance(node, ast.Attribute) and node.attr in PRACTICAL_FORBIDDEN_DUNDERS:
            return {
                "type": "SecurityError",
                "message": f"Access to restricted attribute '{node.attr}' is not allowed",
                "line": getattr(node, "lineno", 1),
            }
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in PRACTICAL_FORBIDDEN_BUILTINS:
                return {
                    "type": "SecurityError",
                    "message": f"Call to restricted builtin '{node.func.id}()' is not allowed",
                    "line": getattr(node, "lineno", 1),
                }
    return None


def serialize_practical_val(val: Any) -> Any:
    # Pandas DataFrame serialization
    if hasattr(val, "to_dict") and hasattr(val, "columns"):
        try:
            return {
                "__type__": "dataframe",
                "columns": list(val.columns),
                "shape": list(val.shape),
                "data": val.fillna("NaN").to_dict(orient="records"),
            }
        except Exception:
            return str(val)

    # Pandas Series serialization
    if hasattr(val, "to_dict") and hasattr(val, "index") and not hasattr(val, "columns"):
        try:
            return {
                "__type__": "series",
                "index": [str(i) for i in val.index],
                "data": [None if str(v) == "nan" else v for v in val.tolist()],
            }
        except Exception:
            return str(val)

    # XML ElementTree serialization
    if hasattr(val, "tag") and hasattr(val, "attrib"):
        return {
            "__type__": "xml_element",
            "tag": val.tag,
            "attrib": dict(val.attrib),
            "text": (val.text or "").strip(),
            "child_count": len(list(val)),
        }

    # Standard JSON serializable primitives
    if isinstance(val, (int, float, str, bool, type(None))):
        return val
    if isinstance(val, (list, tuple)):
        return [serialize_practical_val(x) for x in val]
    if isinstance(val, dict):
        return {str(k): serialize_practical_val(v) for k, v in val.items()}

    return str(val)


def compare_practical(actual: Any, expected: Any) -> bool:
    if expected is None:
        return True

    # If both are DataFrame dicts
    if isinstance(actual, dict) and actual.get("__type__") == "dataframe":
        if isinstance(expected, dict) and expected.get("__type__") == "dataframe":
            return actual["columns"] == expected["columns"] and actual["data"] == expected["data"]
        if isinstance(expected, list):
            return actual["data"] == expected

    # If both are list of dicts
    if isinstance(actual, list) and isinstance(expected, list):
        if len(actual) != len(expected):
            return False
        return actual == expected

    if isinstance(actual, float) and isinstance(expected, (int, float)):
        return abs(actual - expected) < 1e-4

    return actual == expected


def _empty(compile_error=None, fatal_error=None) -> dict[str, Any]:
    return {"compile_error": compile_error, "fatal_error": fatal_error, "results": [], "trace": None}


def _sandbox() -> dict[str, Any]:
    """Globals the learner's code starts with: data and concurrency modules preloaded."""
    sandbox: dict[str, Any] = {"__name__": "__main__", "__doc__": None}
    # Annotations are evaluated (see prepare), so typing names work unimported, as in harness.make_namespace.
    for name in typing.__all__:
        sandbox[name] = getattr(typing, name)
    try:
        import numpy as np
        import pandas as pd

        sandbox["pd"] = pd
        sandbox["np"] = np
    except ImportError:
        pass
    try:
        import xml.etree.ElementTree as ET

        sandbox["ET"] = ET
    except ImportError:
        pass

    import concurrent.futures
    import functools
    import math
    import re
    import threading  # importable in Pyodide too; only starting a thread fails there

    sandbox.update({
        "io": io, "json": json, "asyncio": asyncio, "threading": threading, "concurrent": concurrent,
        "functools": functools, "math": math, "re": re,
    })
    return sandbox


def _user_line(exc: BaseException) -> int | None:
    """The last line of the learner's file in the traceback, or None."""
    line = None
    for frame in traceback.extract_tb(exc.__traceback__):
        if frame.filename == "<user_code>":
            line = frame.lineno
    return line


def prepare(code: str, function: dict[str, Any]):
    """Check and run the learner's file. Returns (callable, None) or (None, the early result)."""
    ast_err = validate_practical_ast(code)
    if ast_err is not None:
        return None, _empty(compile_error=ast_err)
    sandbox = _sandbox()
    try:
        # dont_inherit: keep this file's ``from __future__ import annotations`` out of learner code.
        exec(compile(code, "<user_code>", "exec", dont_inherit=True), sandbox)
    except SyntaxError as exc:
        return None, _empty(compile_error={"type": "SyntaxError", "message": exc.msg, "line": exc.lineno,
                                           "offset": exc.offset})
    except Exception as exc:  # noqa: BLE001 - a definition-time error is the learner's, reported
        return None, _empty(fatal_error={"type": type(exc).__name__, "message": str(exc),
                                         "line": _user_line(exc)})

    func_name = function.get("name", "solve")
    target = sandbox.get(func_name)
    if target is None and "Solution" in sandbox:
        try:
            inst = sandbox["Solution"]()
        except Exception as exc:  # noqa: BLE001 - a broken constructor is the learner's, reported
            return None, _empty(fatal_error={"type": type(exc).__name__, "message": str(exc),
                                             "line": _user_line(exc)})
        target = getattr(inst, func_name, None)
    if target is None:
        return None, _empty(compile_error={
            "type": "AttributeError",
            "message": f"Could not find function '{func_name}' or class Solution.{func_name}",
            "line": 1,
        })
    return target, None


def _args(test: dict[str, Any]) -> list:
    raw = test.get("args", [])
    return list(raw) if isinstance(raw, (list, tuple)) else [raw]


def _result(idx, test, actual, call_error, stdout, elapsed_ms) -> dict[str, Any]:
    expected = test.get("expected")
    serialized = serialize_practical_val(actual)
    return {
        "index": idx,
        "passed": not call_error and compare_practical(serialized, expected),
        "expected": expected,
        "actual": serialized,
        "error": call_error,
        "stdout": stdout,
        "runtime_ms": round(elapsed_ms, 2),
    }


def _call_error(exc: BaseException) -> dict[str, Any]:
    return {"type": type(exc).__name__, "message": str(exc), "traceback": traceback.format_exc()}


def run_tests(target, tests: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Server: a coroutine function is run with ``asyncio.run``."""
    is_async = inspect.iscoroutinefunction(target)
    results = []
    for idx, test in enumerate(tests):
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        start, actual, error = time.perf_counter(), None, None
        try:
            args = copy.deepcopy(_args(test))  # the test's args stay as written
            actual = asyncio.run(target(*args)) if is_async else target(*args)
        except Exception as exc:  # noqa: BLE001
            error = _call_error(exc)
        finally:
            sys.stdout = old
        results.append(_result(idx, test, actual, error, buf.getvalue(), (time.perf_counter() - start) * 1000))
    return results


async def run_tests_async(target, tests: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Browser: a coroutine function is awaited on the running loop (Pyodide's)."""
    is_async = inspect.iscoroutinefunction(target)
    results = []
    for idx, test in enumerate(tests):
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        start, actual, error = time.perf_counter(), None, None
        try:
            args = copy.deepcopy(_args(test))
            actual = (await target(*args)) if is_async else target(*args)
        except Exception as exc:  # noqa: BLE001
            error = _call_error(exc)
        finally:
            sys.stdout = old
        results.append(_result(idx, test, actual, error, buf.getvalue(), (time.perf_counter() - start) * 1000))
    return results


def trace_index(tests, results, trace_test_index: int, auto_first_failure: bool) -> int:
    index = trace_test_index
    if auto_first_failure:  # same rule as the DSA runner: show the first test that failed
        index = next((r["index"] for r in results if not r["passed"]), index)
    return index if 0 <= index < len(tests) else 0


def build_trace(run: dict, index: int, results: list[dict[str, Any]]) -> dict[str, Any]:
    """Turn a trace engine run into the trace the trace player shows."""
    error = None
    kind, _, message = (run["error"] or "").partition(": ")
    stopped = None
    if kind in ("TraceLimit", "TimeLimit"):
        # The trace was cut short; the code didn't crash. Like the DSA runner, that is `truncated`,
        # not an error (an error makes the player open on a crash banner).
        stopped = "steps" if kind == "TraceLimit" else "time"
    elif kind:
        error = {"type": kind, "message": message, "line": run["first_error_line"]}
    trace = {
        "type": "program_trace",
        "test_index": index,
        "steps": run["steps"],
        "truncated": run["truncated"] or stopped is not None,
        "stopped": stopped,
        "error": error,
        "lanes": run["lanes"],
        "lane_labels": run["lane_labels"],
        "output": run["output"],
        "http": run["http"],
    }
    actual = results[index].get("actual")
    if isinstance(actual, dict) and actual.get("__type__") == "dataframe":
        trace["dataframe"] = actual  # the table the test returned, for the result panel
    return trace


def trace_one_test(target, tests, index, results, max_steps, timeout_s=TRACE_TIMEOUT_S) -> dict[str, Any]:
    run = _engine.trace_function(target, tuple(copy.deepcopy(_args(tests[index]))), files=("<user_code>",),
                                 max_steps=max_steps, timeout_s=timeout_s)
    return build_trace(run, index, results)


async def trace_one_test_async(target, tests, index, results, max_steps, timeout_s=TRACE_TIMEOUT_S):
    run = await _engine.trace_function_async(target, tuple(copy.deepcopy(_args(tests[index]))),
                                             files=("<user_code>",), max_steps=max_steps, timeout_s=timeout_s)
    return build_trace(run, index, results)


async def run_worker_async(
    code: str,
    function: dict[str, Any],
    tests: list[dict[str, Any]],
    trace_test_index: int | None = None,
    max_steps: int = 200,
    auto_first_failure: bool = False,
    trace_timeout_s: float = TRACE_TIMEOUT_S,
    only: str | None = None,
    results: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """The browser's practical run: the same result shape as the server's worker.

    The page makes two calls, so a traced re-run that passes the time limit can't take the test
    results down with it (the server keeps them with its checkpoint): the tests first, with
    ``trace_test_index=None``, then ``only="trace"`` with those ``results``, which returns
    ``{"trace": ...}``."""
    target, early = prepare(code, function)
    if early is not None:
        return early
    if only == "trace":
        results = results or []
        if not results or trace_test_index is None:
            return {"trace": None}
        index = trace_index(tests, results, trace_test_index, auto_first_failure)
        return {"trace": await trace_one_test_async(target, tests, index, results, max_steps, trace_timeout_s)}
    results = await run_tests_async(target, tests)
    trace = None
    if results and trace_test_index is not None:
        index = trace_index(tests, results, trace_test_index, auto_first_failure)
        trace = await trace_one_test_async(target, tests, index, results, max_steps, trace_timeout_s)
    return {"compile_error": None, "fatal_error": None, "results": results, "trace": trace}
