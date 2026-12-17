"""Practical Python Runner for Citadels II, IV, V, and VI.

Executes real Python code involving Pandas DataFrames, XML DOM trees, JSON parsing,
asyncio coroutines, multithreading locks, and custom OOP classes inside an isolated
subprocess with resource limits and AST security validation.
"""

from __future__ import annotations

import json
import os
import resource
import signal
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

try:
    from app.runner import practical_core as core
except ImportError:  # the worker runs this file as a script, where the `app` package isn't importable
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import practical_core as core  # type: ignore[no-redef]

# The checks, test loop and traced test live in practical_core.py, which the browser runner
# (Pyodide, Phase 4) loads too. These names stay here for callers of this module.
PRACTICAL_FORBIDDEN_MODULES = core.PRACTICAL_FORBIDDEN_MODULES
PRACTICAL_FORBIDDEN_BUILTINS = core.PRACTICAL_FORBIDDEN_BUILTINS
PRACTICAL_FORBIDDEN_DUNDERS = core.PRACTICAL_FORBIDDEN_DUNDERS
TRACE_TIMEOUT_S = core.TRACE_TIMEOUT_S
_validate_practical_ast = core.validate_practical_ast
_serialize_practical_val = core.serialize_practical_val
_compare_practical = core.compare_practical


def _run_practical_worker(
    code: str,
    function: dict[str, Any],
    tests: list[dict[str, Any]],
    trace_test_index: int | None = None,
    max_steps: int = 1500,
    auto_first_failure: bool = False,
    checkpoint=None,
) -> dict[str, Any]:
    target, early = core.prepare(code, function)
    if early is not None:
        return early
    results = core.run_tests(target, tests)
    trace = None
    # A real line-by-line trace of one test (trace engine v2). Before Phase 3 this was a made-up
    # three-step timeline that showed the same rows three times.
    if results and trace_test_index is not None:
        if checkpoint is not None:  # the results are safe even if the traced re-run runs out of time
            checkpoint({"compile_error": None, "fatal_error": None, "results": results, "trace": None})
        index = core.trace_index(tests, results, trace_test_index, auto_first_failure)
        trace = core.trace_one_test(target, tests, index, results, max_steps)
    return {"compile_error": None, "fatal_error": None, "results": results, "trace": trace}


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
