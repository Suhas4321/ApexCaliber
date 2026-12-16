"""Practical Python Runner for Citadels II, IV, V, and VI.

Executes real Python code involving Pandas DataFrames, XML DOM trees, JSON parsing,
asyncio coroutines, multithreading locks, and custom OOP classes inside an isolated
subprocess with resource limits and AST security validation.
"""

from __future__ import annotations

import ast
import asyncio
import copy
import io
import json
import os
import resource
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from pathlib import Path
from typing import Any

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


def _validate_practical_ast(code: str) -> dict[str, Any] | None:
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


def _serialize_practical_val(val: Any) -> Any:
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
        return [_serialize_practical_val(x) for x in val]
    if isinstance(val, dict):
        return {str(k): _serialize_practical_val(v) for k, v in val.items()}

    return str(val)


def _compare_practical(actual: Any, expected: Any) -> bool:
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


def _run_practical_worker(
    code: str,
    function: dict[str, Any],
    tests: list[dict[str, Any]],
    trace_test_index: int | None = None,
    max_steps: int = 1500,
    auto_first_failure: bool = False,
    checkpoint=None,
) -> dict[str, Any]:
    ast_err = _validate_practical_ast(code)
    if ast_err is not None:
        return {
            "compile_error": ast_err,
            "fatal_error": None,
            "results": [],
            "trace": None,
        }

    func_name = function.get("name", "solve")
    results = []
    compile_error = None
    fatal_error = None
    trace = None

    # Environment sandbox with preloaded data science & concurrency modules
    sandbox_globals: dict[str, Any] = {
        "__name__": "__main__",
        "__doc__": None,
    }

    # Inject standard and data engineering libraries
    try:
        import pandas as pd
        import numpy as np
        sandbox_globals["pd"] = pd
        sandbox_globals["np"] = np
    except ImportError:
        pass

    try:
        import xml.etree.ElementTree as ET
        sandbox_globals["ET"] = ET
    except ImportError:
        pass

    import concurrent.futures
    import functools
    import math
    import os
    import re
    import threading

    sandbox_globals.update({
        "io": io,
        "json": json,
        "asyncio": asyncio,
        "threading": threading,
        "concurrent": concurrent,
        "functools": functools,
        "math": math,
        "re": re,
    })

    # Compile user code
    try:
        compiled = compile(code, "<user_code>", "exec")
        exec(compiled, sandbox_globals)
    except SyntaxError as exc:
        compile_error = {
            "type": "SyntaxError",
            "message": exc.msg,
            "line": exc.lineno,
            "offset": exc.offset,
        }
        return {
            "compile_error": compile_error,
            "fatal_error": None,
            "results": [],
            "trace": None,
        }
    except Exception as exc:
        fatal_error = {
            "type": type(exc).__name__,
            "message": str(exc),
            "line": None,
        }
        return {
            "compile_error": None,
            "fatal_error": fatal_error,
            "results": [],
            "trace": None,
        }

    # Locate executable function or class
    target_callable = None
    if func_name in sandbox_globals:
        target_callable = sandbox_globals[func_name]
    elif "Solution" in sandbox_globals:
        sol_class = sandbox_globals["Solution"]
        sol_inst = sol_class()
        if hasattr(sol_inst, func_name):
            target_callable = getattr(sol_inst, func_name)

    if target_callable is None:
        compile_error = {
            "type": "AttributeError",
            "message": f"Could not find function '{func_name}' or class Solution.{func_name}",
            "line": 1,
        }
        return {
            "compile_error": compile_error,
            "fatal_error": None,
            "results": [],
            "trace": None,
        }

    # Run tests
    for idx, test in enumerate(tests):
        raw_args = test.get("args", [])
        expected = test.get("expected")
        if not isinstance(raw_args, (list, tuple)):
            raw_args = [raw_args]

        stdout_capture = io.StringIO()
        old_stdout = sys.stdout
        sys.stdout = stdout_capture

        start_time = time.perf_counter()
        call_error = None
        actual = None

        try:
            import inspect
            if inspect.iscoroutinefunction(target_callable):
                actual = asyncio.run(target_callable(*copy.deepcopy(raw_args)))
            else:
                actual = target_callable(*copy.deepcopy(raw_args))  # the test's args stay as written
        except Exception as exc:
            tb = traceback.format_exc()
            call_error = {
                "type": type(exc).__name__,
                "message": str(exc),
                "traceback": tb,
            }
        finally:
            sys.stdout = old_stdout

        elapsed_ms = (time.perf_counter() - start_time) * 1000
        serialized_actual = _serialize_practical_val(actual)
        passed = False
        if not call_error:
            passed = _compare_practical(serialized_actual, expected)

        results.append({
            "index": idx,
            "passed": passed,
            "expected": expected,
            "actual": serialized_actual,
            "error": call_error,
            "stdout": stdout_capture.getvalue(),
            "runtime_ms": round(elapsed_ms, 2),
        })

    # A real line-by-line trace of one test (trace engine v2). Before Phase 3 this was a made-up
    # three-step timeline that showed the same rows three times.
    if results and trace_test_index is not None:
        if checkpoint is not None:  # the results are safe even if the traced re-run runs out of time
            checkpoint({"compile_error": None, "fatal_error": None, "results": results, "trace": None})
        index = trace_test_index
        if auto_first_failure:  # same rule as the DSA runner: show the first test that failed
            index = next((r["index"] for r in results if not r["passed"]), index)
        trace = _trace_one_test(target_callable, tests, index, results, max_steps)

    return {
        "compile_error": None,
        "fatal_error": None,
        "results": results,
        "trace": trace,
    }


def _trace_engine():
    """trace engine v2. The worker runs as a script (``python practical_runner.py``), where the
    ``app`` package is not importable, so fall back to the module next to this file."""
    try:
        from app.runner import program_trace
    except ImportError:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import program_trace  # type: ignore[no-redef]
    return program_trace


TRACE_TIMEOUT_S = 2.0  # the traced re-run's own limit; run_practical adds it to the worker's budget


def _trace_one_test(target_callable, tests, index, results, max_steps):
    """Run one test again under the tracer and return a trace the trace player can show
    (the same step shape as the DSA runner, plus lanes, output and HTTP logs)."""
    engine = _trace_engine()
    index = index if 0 <= index < len(tests) else 0
    raw_args = tests[index].get("args", [])
    if not isinstance(raw_args, (list, tuple)):
        raw_args = [raw_args]
    run = engine.trace_function(target_callable, tuple(copy.deepcopy(raw_args)), files=("<user_code>",),
                                max_steps=max_steps, timeout_s=TRACE_TIMEOUT_S)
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


def _practical_limits(memory_mb: int, cpu_seconds: int):
    def apply():
        # Note: pandas/numpy load shared libraries, so give generous virtual address headroom (2GB)
        mem = max(memory_mb, 2048) * 1024 * 1024
        if sys.platform != "darwin" and hasattr(resource, "RLIMIT_AS"):
            try:
                resource.setrlimit(resource.RLIMIT_AS, (mem, mem))
            except (ValueError, OSError):
                pass
        if hasattr(resource, "RLIMIT_CPU"):
            try:
                resource.setrlimit(resource.RLIMIT_CPU, (cpu_seconds, cpu_seconds + 1))
            except (ValueError, OSError):
                pass
        try:
            os.setsid()
        except OSError:
            pass

    return apply


def _kill_proc_group(proc: subprocess.Popen) -> None:
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError, OSError):
        try:
            proc.kill()
        except OSError:
            pass


def run_practical(
    code: str,
    function: dict[str, Any],
    tests: list[dict[str, Any]],
    trace_test_index: int | None = None,
    timeout_seconds: float = 6.0,
    auto_first_failure: bool = False,
    max_steps: int | None = None,
) -> dict[str, Any]:
    ast_err = _validate_practical_ast(code)
    if ast_err is not None:
        return {
            "compile_error": ast_err,
            "fatal_error": None,
            "results": [],
            "trace": None,
        }

    from app.config import settings  # here, not at the top: the worker runs this file as a script

    payload = {
        "code": code,
        "function": function,
        "tests": tests,
        "trace_test_index": trace_test_index,
        "max_steps": max_steps or settings.trace_max_steps,  # learner runs pass 200 (D4)
        "auto_first_failure": auto_first_failure,
    }

    with tempfile.TemporaryDirectory(prefix="pf-prac-") as tmp:
        payload_path = Path(tmp) / "payload.json"
        result_path = Path(tmp) / "result.json"
        payload_path.write_text(json.dumps(payload))
        # The traced re-run of one test gets its own time on top of the tests' time.
        budget = timeout_seconds + (TRACE_TIMEOUT_S + 1.0 if trace_test_index is not None else 0.0)
        proc: subprocess.Popen | None = None
        try:
            proc = subprocess.Popen(
                [sys.executable, str(Path(__file__).resolve()), str(payload_path), str(result_path)],
                cwd=tmp,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                preexec_fn=_practical_limits(2048, int(budget) + 2),
            )
            _, stderr_text = proc.communicate(timeout=budget)
        except subprocess.TimeoutExpired:
            if proc is not None:
                _kill_proc_group(proc)
                proc.wait(timeout=1.0)
            if result_path.exists():  # the tests finished; only the traced re-run ran out of time
                return json.loads(result_path.read_text())
            return {
                "compile_error": None,
                "fatal_error": {"type": "TimeLimitExceeded", "message": "Practical execution timed out.", "line": None},
                "results": [
                    {
                        "index": i,
                        "passed": False,
                        "expected": t.get("expected"),
                        "actual": None,
                        "error": {"type": "TimeLimitExceeded", "message": "Execution timed out.", "line": None},
                        "stdout": "",
                        "runtime_ms": 0,
                    }
                    for i, t in enumerate(tests)
                ],
                "trace": None,
            }
        except subprocess.SubprocessError as exc:
            if proc is not None:
                _kill_proc_group(proc)
            return {
                "compile_error": None,
                "fatal_error": {"type": "RunnerError", "message": str(exc), "line": None},
                "results": [],
                "trace": None,
            }
        finally:
            if proc is not None and proc.poll() is None:
                _kill_proc_group(proc)

        if not result_path.exists():
            detail = (stderr_text or "").strip().splitlines()
            msg = detail[-1] if detail else "Practical worker exited unexpectedly"
            return {
                "compile_error": None,
                "fatal_error": {"type": "RunnerError", "message": msg, "line": None},
                "results": [],
                "trace": None,
            }
        return json.loads(result_path.read_text())


if __name__ == "__main__":
    p_in, p_out = sys.argv[1], sys.argv[2]
    req = json.loads(Path(p_in).read_text())
    out = _run_practical_worker(
        code=req["code"],
        function=req["function"],
        tests=req["tests"],
        trace_test_index=req.get("trace_test_index"),
        max_steps=req.get("max_steps", 1500),
        auto_first_failure=req.get("auto_first_failure", False),
        checkpoint=lambda partial: Path(p_out).write_text(json.dumps(partial)),
    )
    Path(p_out).write_text(json.dumps(out))
