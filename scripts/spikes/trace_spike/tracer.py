"""Phase 1 spike: one line tracer for any learner program (not only one DSA function).

Runs a program's source compiled as "<solution>" and records every line, call, return and
exception inside that file only, with the lane it ran on:
  - "main" for plain code,
  - "task:<name>" for an asyncio task,
  - "thread:<name>" for any other thread (for example FastAPI's thread pool for `def` endpoints).

Standard library only, so the same file runs in CPython 3.13 and in Pyodide.
This is a spike, not product code: backend/app/runner/harness.py is untouched.
"""

from __future__ import annotations

import dis
import io
import sys
import threading
import time
from contextlib import redirect_stdout

SOLUTION_FILE = "<solution>"
# Python raises these to move values through generators and coroutines. They are control
# flow, not learner errors, so they never count as "the line where it breaks".
CONTROL_FLOW = {"StopIteration", "StopAsyncIteration", "GeneratorExit"}
SUSPENDABLE = 0x20 | 0x80 | 0x200  # CO_GENERATOR | CO_COROUTINE | CO_ASYNC_GENERATOR
SKIP_FRAMES = {"<genexpr>", "<lambda>", "<listcomp>", "<dictcomp>", "<setcomp>"}


class TraceLimit(BaseException):
    """Step budget used up. BaseException so learner `except Exception:` can't hide it."""


def _lane() -> str:
    try:
        import asyncio

        task = asyncio.current_task()
    except RuntimeError:
        task = None
    except Exception:  # pragma: no cover - asyncio missing or odd loop
        task = None
    if task is not None:
        return f"task:{task.get_name()}"
    t = threading.current_thread()
    return "main" if t is threading.main_thread() else f"thread:{t.name}"


def _value(v, depth=0):
    if v is None or isinstance(v, (bool, int, float, str)):
        return v if not isinstance(v, str) else v[:120]
    if depth > 2:
        return {"$repr": type(v).__name__}
    if isinstance(v, (list, tuple)):
        return [_value(x, depth + 1) for x in list(v)[:20]]
    if isinstance(v, dict):
        return {str(k): _value(x, depth + 1) for k, x in list(v.items())[:20]}
    shape = getattr(v, "shape", None)
    if shape is not None and hasattr(v, "columns"):  # pandas DataFrame, read without importing pandas
        return {"$dataframe": {"shape": list(shape), "columns": [str(c) for c in list(v.columns)[:12]]}}
    return {"$repr": repr(v)[:80]}


def _is_yield(frame) -> bool:
    """True when a generator/coroutine frame is pausing at await/yield, not returning.

    On CPython 3.12+ the "return" event for a pause leaves f_lasti on the RESUME that follows
    YIELD_VALUE (checked on 3.13); a real return sits on RETURN_VALUE/RETURN_CONST.
    """
    code = frame.f_code.co_code
    i = frame.f_lasti
    return 0 <= i < len(code) and dis.opname[code[i]] in ("YIELD_VALUE", "RESUME")


def _failing_line(exc: BaseException | None):
    """Deepest line of the learner's own file in the traceback: where it actually broke."""
    line = None
    tb = exc.__traceback__ if exc is not None else None
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == SOLUTION_FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


class ProgramTracer:
    def __init__(self, max_steps: int = 5000):
        self.max_steps = max_steps
        self.steps: list[dict] = []
        self.truncated = False
        self.t0 = time.perf_counter()
        self._lock = threading.Lock()
        self._started: set[int] = set()  # ids of suspendable frames we have already entered

    def _record(self, event, frame, extra=None):
        with self._lock:
            if len(self.steps) >= self.max_steps:
                self.truncated = True
                raise TraceLimit()
            locals_ = {
                k: _value(v)
                for k, v in frame.f_locals.items()
                if not k.startswith("__") and not callable(v) and type(v).__name__ != "module"
            }
            step = {
                "i": len(self.steps),
                "event": event,
                "line": frame.f_lineno,
                "func": frame.f_code.co_name,
                "lane": _lane(),
                "ms": round((time.perf_counter() - self.t0) * 1000, 2),
                "locals": locals_,
            }
            if extra:
                step.update(extra)
            self.steps.append(step)

    def global_trace(self, frame, event, arg):
        if event != "call" or frame.f_code.co_filename != SOLUTION_FILE:
            return None
        if frame.f_code.co_name in SKIP_FRAMES:
            return None
        event = "call"
        if frame.f_code.co_flags & SUSPENDABLE:
            if id(frame) in self._started:
                event = "resume"  # an await or a generator picked up where it left off
            else:
                self._started.add(id(frame))
        self._record(event, frame)
        return self.local_trace

    def local_trace(self, frame, event, arg):
        if event == "line":
            self._record("line", frame)
        elif event == "return":
            if frame.f_code.co_flags & SUSPENDABLE and _is_yield(frame):
                self._record("suspend", frame)  # paused at await/yield, not finished
            else:
                self._started.discard(id(frame))
                self._record("return", frame, {"return_value": _value(arg)})
        elif event == "exception":
            exc_type, exc, _ = arg
            if exc_type is not TraceLimit and exc_type.__name__ not in CONTROL_FLOW:
                self._record("exception", frame, {"exception": f"{exc_type.__name__}: {exc}"})
        return self.local_trace


def _finish(tracer, result, error, failure, out) -> dict:
    lanes = []
    for s in tracer.steps:
        if s["lane"] not in lanes:
            lanes.append(s["lane"])
    return {
        "ok": error is None,
        "result": _value(result),
        "error": error,
        "first_error_line": _failing_line(failure),
        "steps": tracer.steps,
        "lanes": lanes,
        "stdout": out.getvalue()[:4000],
        "truncated": tracer.truncated,
    }


def _compile(source):
    try:
        return compile(source, SOLUTION_FILE, "exec"), None
    except SyntaxError as exc:
        return None, {"ok": False, "result": None, "error": f"SyntaxError: {exc.msg}",
                      "first_error_line": exc.lineno, "steps": [], "lanes": [], "stdout": "",
                      "truncated": False}


async def run_program_async(source: str, entry: str = "amain", max_steps: int = 5000) -> dict:
    """Same as run_program, but awaits `entry()` on the loop that is already running.

    Pyodide needs this: there asyncio.run() wants WebAssembly stack switching (JSPI), while
    awaiting on Pyodide's own browser event loop works everywhere.
    """
    tracer = ProgramTracer(max_steps)
    code, bad = _compile(source)
    if bad:
        return bad
    ns: dict = {"__name__": "learner"}
    out = io.StringIO()
    result = error = failure = None
    with redirect_stdout(out):
        exec(code, ns)
        sys.settrace(tracer.global_trace)
        try:
            result = await ns[entry]()
        except TraceLimit as exc:
            error, failure = "TraceLimit: step budget used up", exc
        except BaseException as exc:  # noqa: BLE001
            error, failure = f"{type(exc).__name__}: {exc}", exc
        finally:
            sys.settrace(None)
    return _finish(tracer, result, error, failure, out)


def run_program(source: str, entry: str = "main", max_steps: int = 5000) -> dict:
    """Compile `source` as the learner's file, call its `entry()` under the tracer.

    Returns {"ok", "result", "error", "first_error_line", "steps", "lanes", "stdout", "truncated"}.
    Step events: call, line, return, exception, plus "suspend"/"resume" for await and yield.
    """
    tracer = ProgramTracer(max_steps)
    code, bad = _compile(source)
    if bad:
        return bad
    ns: dict = {"__name__": "learner"}
    out = io.StringIO()
    result = error = None
    failure: BaseException | None = None
    with redirect_stdout(out):
        exec(code, ns)  # top level defines things only; tracing starts at entry()
        sys.settrace(tracer.global_trace)
        threading.settrace(tracer.global_trace)
        try:
            result = ns[entry]()
        except TraceLimit as exc:
            error, failure = "TraceLimit: step budget used up", exc
        except BaseException as exc:  # noqa: BLE001 - we report every learner failure
            error, failure = f"{type(exc).__name__}: {exc}", exc
        finally:
            sys.settrace(None)
            threading.settrace(None)
    return _finish(tracer, result, error, failure, out)
