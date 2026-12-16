"""Trace engine v2 (Phase 3): one line tracer for whole programs, lesson code and learner code alike.

Built on the Phase 1 spike (scripts/spikes/trace_spike/tracer.py, results in
docs/curriculum/07_TRACE_AND_PRACTICE.md) and fixes the gaps its review found:

- a learner object whose ``__repr__`` raises can no longer break the run (``_safe_repr``);
- each run has its own active flag, so a pooled worker thread left over from an earlier run stops
  reporting to that run's tracer, and threads that already exist are traced by the new run
  (``threading.settrace_all_threads`` on 3.12+);
- the step cap can't be swallowed by a bare ``except:``: a watchdog thread keeps interrupting the
  main thread with a real SIGINT, and each interrupt turns tracing back on, so the next line raises
  again inside the handler. The same watchdog enforces the time limit and wakes ``time.sleep``.
  Limit: Python switches tracing off whenever the trace function raises, so code that nests bare
  ``except:`` two deep inside a loop can still outrun it. The practical runner's subprocess timeout
  (server) and ``worker.terminate()`` (browser, Phase 4) are the hard stop for that case;
- a step cap hit inside a worker thread makes the run fail (``ok`` is false);
- an error in the learner file's top-level code comes back as a failed result, not as an exception;
- a coroutine that ends because an exception was thrown in at its ``await`` (``task.cancel()``) is
  recorded as a ``return`` with ``raised``, not as a ``suspend``.

Standard library only, so the same module can run in CPython and in Pyodide (Phase 4).

Steps keep the shape of harness.py's DSA steps (``event``, ``line``, ``func``, ``depth``, ``frames``,
``heap``), so the code panel and the trace player work unchanged, and add:

- ``lane``: ``main``, ``task:<name>`` for an asyncio task, ``thread:<name>`` for any other thread;
- events ``suspend`` and ``resume`` for ``await``/``yield``;
- ``ms``: time since the run started (tracing slows code down, so this is relative only);
- ``raised`` on a ``return`` that ends a frame by an exception.

The run also returns an output log (what was printed, and at which step) and an HTTP log (requests
and responses sent through ``asgi_driver.call``).
"""

from __future__ import annotations

import _thread
import dis
import io
import json
import math
import signal
import sys
import threading
import time
import types

SOLUTION_FILE = "<solution>"
TESTS_FILE = "<tests>"
DEFAULT_MAX_STEPS = 1500
DEFAULT_TIMEOUT_S = 5.0
OUTPUT_LIMIT = 4000
LIST_LIMIT = 30
DICT_LIMIT = 30
STR_LIMIT = 200
REPR_LIMIT = 80
# Python raises these to move values through generators and coroutines. They are control flow,
# not learner errors, so they never count as "the line where it breaks".
CONTROL_FLOW = frozenset({"StopIteration", "StopAsyncIteration", "GeneratorExit"})
SUSPENDABLE = 0x20 | 0x80 | 0x200  # CO_GENERATOR | CO_COROUTINE | CO_ASYNC_GENERATOR
SKIP_FRAMES = frozenset({"<genexpr>", "<lambda>", "<listcomp>", "<dictcomp>", "<setcomp>"})


class TraceLimit(BaseException):
    """The step budget is used up. BaseException so ``except Exception:`` can't hide it."""


class TimeLimit(BaseException):
    """The wall-clock limit passed, or the run has to stop after a swallowed TraceLimit."""


# ---------------------------------------------------------------------------------------------
# Values -> JSON, in the same encoding as harness.py ($tuple, $dict, $set, $deque, $repr, ...)
# ---------------------------------------------------------------------------------------------


def _safe_repr(v) -> str:
    """repr() of a learner object, or its type name if its own __repr__ fails."""
    try:
        text = repr(v)
    except Exception:  # noqa: BLE001 - a learner __repr__ may raise anything
        return f"<{type(v).__name__}>"
    return text if len(text) <= REPR_LIMIT else text[: REPR_LIMIT - 1] + "…"


def value(v, depth: int = 0):
    try:
        return _value(v, depth)
    except Exception:  # noqa: BLE001 - never let a snapshot break the learner's run
        return {"$repr": f"<{type(v).__name__}>"}


def _value(v, depth):
    if v is None or isinstance(v, (bool, int)):
        if isinstance(v, int) and not isinstance(v, bool) and abs(v) >= 2**53:
            return {"$repr": _safe_repr(v)}  # JSON numbers lose precision past 2**53
        return v
    if isinstance(v, float):
        if math.isinf(v):
            return {"$inf": 1 if v > 0 else -1}
        if math.isnan(v):
            return {"$nan": True}
        return v
    if isinstance(v, str):
        return v if len(v) <= STR_LIMIT else v[: STR_LIMIT - 1] + "…"
    if isinstance(v, (bytes, bytearray)):
        return {"$repr": _safe_repr(bytes(v[:REPR_LIMIT]))}
    if depth > 3:
        return {"$repr": "…"}
    if type(v) is list:
        out = [value(x, depth + 1) for x in v[:LIST_LIMIT]]
        if len(v) > LIST_LIMIT:
            out.append({"$more": len(v) - LIST_LIMIT})
        return out
    if type(v) is tuple:
        return {"$tuple": [value(x, depth + 1) for x in v[:LIST_LIMIT]]}
    if type(v).__name__ == "deque" and type(v).__module__ == "collections":
        return {"$deque": [value(x, depth + 1) for x in list(v)[:LIST_LIMIT]]}
    if type(v) in (set, frozenset):
        items = list(v)[:LIST_LIMIT]
        try:
            items.sort()
        except TypeError:
            pass
        return {"$set": [value(x, depth + 1) for x in items]}
    if isinstance(v, dict) and type(v).__module__ in ("builtins", "collections"):
        items = list(v.items())[:DICT_LIMIT]
        kind = type(v).__name__
        return {
            "$dict": [[value(k, depth + 1), value(x, depth + 1)] for k, x in items],
            **({"$kind": kind} if kind != "dict" else {}),
            **({"$more": len(v) - DICT_LIMIT} if len(v) > DICT_LIMIT else {}),
        }
    shape = getattr(v, "shape", None) if type(v).__name__ in ("DataFrame", "Series") else None
    if shape is not None:
        # pandas, read without importing pandas: shape and column names, never the whole table
        if type(v).__name__ == "DataFrame":
            cols = ", ".join(str(c) for c in list(v.columns)[:8])
            return {"$repr": f"DataFrame {shape[0]}×{shape[1]} [{cols}]"[:REPR_LIMIT]}
        return {"$repr": f"Series len {shape[0]} ({getattr(v, 'name', None)})"[:REPR_LIMIT]}
    return {"$repr": _safe_repr(v)}


def _locals(frame) -> dict:
    out = {}
    for name, v in list(frame.f_locals.items()):
        if name.startswith("__") or isinstance(v, (types.ModuleType, types.FunctionType, type)):
            continue
        if callable(v) and not hasattr(v, "__dict__"):
            continue
        out[name] = value(v)
    return out


# ---------------------------------------------------------------------------------------------
# The tracer
# ---------------------------------------------------------------------------------------------


def _lane() -> str:
    try:
        import asyncio

        task = asyncio.current_task()
    except RuntimeError:
        task = None
    except Exception:  # noqa: BLE001 - no asyncio, or an odd loop
        task = None
    if task is not None:
        return f"task:{task.get_name()}"
    t = threading.current_thread()
    return "main" if t is threading.main_thread() else f"thread:{t.name}"


def _is_yield(frame) -> bool:
    """True when a generator or coroutine frame pauses at await/yield instead of returning.

    On CPython 3.12+ the "return" event for a pause leaves f_lasti on the YIELD_VALUE or on the
    RESUME after it (checked on 3.13); a real return sits on RETURN_VALUE or RETURN_CONST.
    """
    code = frame.f_code.co_code
    i = frame.f_lasti
    return 0 <= i < len(code) and dis.opname[code[i]] in ("YIELD_VALUE", "RESUME")


class ProgramTracer:
    """Records call, line, return, exception, suspend and resume events in the traced files only."""

    def __init__(self, files=(SOLUTION_FILE,), max_steps: int = DEFAULT_MAX_STEPS):
        self.files = frozenset(files)
        self.max_steps = max_steps
        self.steps: list[dict] = []
        self.output: list[dict] = []
        self.http: list[dict] = []
        self.truncated = False
        self.stopped = False  # set once the cap is hit; the watchdog then ends the run
        self.timed_out = False
        self.active = False
        self.t0 = time.perf_counter()
        self._lock = threading.RLock()
        self._stacks: dict[str, list[tuple[object, int]]] = {}
        self._next_frame_id = 1
        self._started: set[int] = set()  # ids of suspendable frames already entered
        self._unwinding: dict[int, tuple[str, int]] = {}  # frame -> (exception raised through it, its line)
        self._closing: set[int] = set()  # generators being closed early (break, aclose, garbage)
        self._frame_ids: dict[int, int] = {}
        self._watchdog: int | None = None
        self._deadline: float | None = None  # set when no watchdog runs: checked at each step instead

    # -- recording ---------------------------------------------------------------------------

    def _frame_id(self, frame) -> int:
        key = id(frame)
        if key not in self._frame_ids:
            self._frame_ids[key] = self._next_frame_id
            self._next_frame_id += 1
        return self._frame_ids[key]

    def _record(self, event: str, frame, lane: str, extra: dict | None = None) -> None:
        with self._lock:
            if self.stopped:  # a stop that was swallowed and tracing came back: stop again
                raise TimeLimit() if self.timed_out else TraceLimit()
            if len(self.steps) >= self.max_steps:
                self.truncated = True
                self.stopped = True
                raise TraceLimit()
            if self._deadline is not None and time.monotonic() > self._deadline:
                self.timed_out = True
                self.stopped = True
                raise TimeLimit()
            stack = self._stacks.get(lane, [])
            frames = [{"id": fid, "func": f.f_code.co_name, "line": f.f_lineno, "locals": _locals(f)}
                      for f, fid in stack]
            step = {
                "i": len(self.steps),
                "event": event,
                "line": frame.f_lineno,
                "func": frame.f_code.co_name,
                "file": frame.f_code.co_filename,
                "lane": lane,
                "depth": len(stack),
                "frames": frames,
                "heap": {},
                "ms": round((time.perf_counter() - self.t0) * 1000, 2),
            }
            if extra:
                step.update(extra)
            self.steps.append(step)

    def note_output(self, text: str) -> None:
        """Printed text, kept with the step count at the time. ``print("hi")`` writes "hi" and then
        "\\n"; writes at the same step on the same lane are joined, so joining every entry's text
        gives back exactly what was printed."""
        with self._lock:
            lane, step = _lane(), len(self.steps)
            if self.output and self.output[-1]["step"] == step and self.output[-1]["lane"] == lane:
                last = self.output[-1]
                last["text"] = (last["text"] + text)[:OUTPUT_LIMIT]
            elif sum(len(o["text"]) for o in self.output) < OUTPUT_LIMIT:
                self.output.append({"step": step, "lane": lane, "text": text[:OUTPUT_LIMIT]})

    def note_http(self, entry: dict) -> None:
        with self._lock:
            self.http.append({"step": len(self.steps), **entry})

    # -- sys.settrace callbacks ----------------------------------------------------------------

    def global_trace(self, frame, event, arg):
        if not self.active or threading.get_ident() == self._watchdog:
            return None
        if event != "call" or frame.f_code.co_filename not in self.files:
            return None  # never raise inside library code (a lock half taken would stay broken)
        if self.stopped:
            raise TraceLimit()  # keep stopping the run after a swallowed TraceLimit
        if frame.f_code.co_name in SKIP_FRAMES:
            return None
        lane = _lane()
        kind = "call"
        if frame.f_code.co_flags & SUSPENDABLE:
            if id(frame) in self._started:
                kind = "resume"  # an await or a generator picks up where it left off
            else:
                self._started.add(id(frame))
        self._stacks.setdefault(lane, []).append((frame, self._frame_id(frame)))
        extra = None
        if kind == "call":
            code = frame.f_code
            extra = {"params": list(code.co_varnames[: code.co_argcount + code.co_kwonlyargcount])}
        self._record(kind, frame, lane, extra)
        return self.local_trace

    def _pop(self, lane: str, frame) -> None:
        stack = self._stacks.get(lane, [])
        for i in range(len(stack) - 1, -1, -1):
            if stack[i][0] is frame:
                del stack[i]
                return

    def local_trace(self, frame, event, arg):
        if not self.active:
            return None
        lane = _lane()
        if event == "line":
            unwinding = self._unwinding.get(id(frame))
            if unwinding is not None and frame.f_lineno != unwinding[1]:
                del self._unwinding[id(frame)]  # an except clause on another line caught it: it goes on
            self._record("line", frame, lane)
        elif event == "return":
            raised = self._unwinding.pop(id(frame), (None, None))[0]
            if id(frame) in self._closing:
                self._closing.discard(id(frame))
                raised = raised or "GeneratorExit"  # closed before it finished, not paused
            if raised is None and frame.f_code.co_flags & SUSPENDABLE and _is_yield(frame):
                self._record("suspend", frame, lane)  # paused at await/yield, not finished
            else:
                extra = {"return_value": value(arg), "return_heap": {}}
                if raised is not None:
                    extra = {"raised": raised}
                self._record("return", frame, lane, extra)
                self._started.discard(id(frame))
                self._frame_ids.pop(id(frame), None)
            self._pop(lane, frame)
        elif event == "exception":
            exc_type, exc, _ = arg
            if exc_type in (TraceLimit, TimeLimit):
                return self.local_trace
            if exc_type.__name__ == "GeneratorExit":
                self._closing.add(id(frame))
                return self.local_trace
            if exc_type.__name__ in CONTROL_FLOW:
                return self.local_trace
            # Python may report a line event on the same line while it cleans up (an ``await`` that
            # was cancelled does), so only a line event on another line means the error was caught.
            self._unwinding[id(frame)] = (exc_type.__name__, frame.f_lineno)
            self._record("exception", frame, lane, {"exception": f"{exc_type.__name__}: {_safe_str(exc)}"})
        return self.local_trace

    # -- running -------------------------------------------------------------------------------

    def _rearm(self, frame) -> None:
        """Turn tracing back on in the main thread. Python switches a thread's tracing off when the
        trace function raises (our TraceLimit), so a learner's bare ``except:`` would otherwise run
        on untraced. With tracing back on, the next line raises again, also inside the handler,
        so each interrupt peels off one level of ``except:``."""
        sys.settrace(self.global_trace)
        while frame is not None:
            if frame.f_code.co_filename in self.files:
                frame.f_trace = self.local_trace
                frame.f_trace_lines = True
            frame = frame.f_back

    def run(self, thunk, timeout_s: float = DEFAULT_TIMEOUT_S):
        """Call ``thunk()`` under the tracer. Returns (result, error_text, exception).

        On the main thread a watchdog thread enforces the step cap and the time limit by sending
        SIGINT to the main thread (a real signal, so it also wakes ``time.sleep``). Without a
        watchdog (off the main thread, or where no thread can start, as in Pyodide) the time limit
        is checked at each traced step instead, so code that blocks without running a traced line
        (``time.sleep``, a loop in a library) isn't stopped by it. The caller's hard stop covers
        that: the practical runner kills its subprocess, the browser runner terminates its worker.
        """
        done = threading.Event()
        on_main = threading.current_thread() is threading.main_thread()
        deadline = time.monotonic() + timeout_s
        main_ident = threading.main_thread().ident
        kill = getattr(signal, "pthread_kill", None)

        def handler(_signum, frame):
            if not self.active:  # never interrupt our own code once the program has finished
                return
            self._rearm(frame)
            raise TimeLimit() if self.timed_out else TraceLimit()

        def watchdog():
            self._watchdog = threading.get_ident()
            while not done.wait(0.02):
                if not self.active:
                    continue
                if time.monotonic() > deadline and not self.stopped:
                    self.timed_out = True
                    self.stopped = True
                if self.stopped:
                    if kill is not None:
                        kill(main_ident, signal.SIGINT)
                    else:  # Pyodide and Windows: no real signal, the handler runs at the next bytecode
                        _thread.interrupt_main(signal.SIGINT)

        def guarded():
            try:
                got = thunk()
                self.active = False  # from here on a late interrupt is ignored
                sys.settrace(None)
                return got, None
            except BaseException as exc:  # noqa: BLE001 - every learner failure is reported, not raised
                self.active = False
                sys.settrace(None)
                return None, exc

        old_handler = None
        guard = None
        if on_main:
            guard = threading.Thread(target=watchdog, name="trace-watchdog", daemon=True)
            try:
                guard.start()  # it sends nothing until the run is active, so the handler can follow
            except RuntimeError:  # Pyodide: "can't start new thread"
                guard = None
            if guard is not None:
                old_handler = signal.signal(signal.SIGINT, handler)
        if guard is None:
            self._deadline = deadline
        set_all = getattr(threading, "settrace_all_threads", None)
        old_hook = threading.excepthook

        def hook(args):
            if issubclass(args.exc_type, (TraceLimit, TimeLimit)):
                return  # the cap stopping a worker thread is reported in the result, not on stderr
            old_hook(args)

        threading.excepthook = hook
        self.active = True
        try:
            if set_all is not None:
                set_all(self.global_trace)  # threads already running (a thread pool) count too
            else:
                threading.settrace(self.global_trace)
            sys.settrace(self.global_trace)
            try:
                result, failure = guarded()
            except (TraceLimit, TimeLimit) as late:
                # A last interrupt landed inside guarded()'s own except clause, before it could
                # mark the run finished. The run is over either way.
                self.active = False
                result, failure = None, late
        finally:
            self.active = False
            sys.settrace(None)
            if set_all is not None:
                set_all(None)
            else:
                threading.settrace(None)
            done.set()
            if guard is not None:
                guard.join()  # no signal can arrive after the old handler is back
            if old_handler is not None:
                signal.signal(signal.SIGINT, old_handler)
            threading.excepthook = old_hook
        return result, self._error_text(failure, timeout_s), failure

    async def run_async(self, make_awaitable, timeout_s: float = DEFAULT_TIMEOUT_S):
        """Await ``make_awaitable()`` under the tracer on the running event loop. Returns
        (result, error_text, exception), like ``run``.

        For the browser runner (Pyodide), where ``asyncio.run`` fails and no watchdog thread can
        start: the step cap and the time limit are checked at each traced step, and the browser
        runner terminates its worker if the code blocks past its own limit.
        """
        self._deadline = time.monotonic() + timeout_s
        self.active = True
        sys.settrace(self.global_trace)
        try:
            try:
                result, failure = await make_awaitable(), None
            except BaseException as exc:  # noqa: BLE001 - every learner failure is reported, not raised
                result, failure = None, exc
        finally:
            self.active = False
            sys.settrace(None)
        return result, self._error_text(failure, timeout_s), failure

    def _error_text(self, failure, timeout_s: float) -> str | None:
        if self.timed_out:
            return f"TimeLimit: still running after {timeout_s:g} s"
        if self.stopped:
            # Whatever the main thread then raised (the interrupt can land in library code), the
            # cause is the cap.
            hit_here = isinstance(failure, (TraceLimit, TimeLimit))
            return "TraceLimit: step budget used up" + ("" if hit_here else " (in another thread)")
        if failure is not None:
            return f"{type(failure).__name__}: {_safe_str(failure)}"
        return None

    def lanes(self) -> list[str]:
        """Lanes in order of first appearance. Tasks with asyncio's default names (Task-7) are
        renumbered from 1 in that order, so the same program gives the same lanes every run."""
        out: list[str] = []
        renamed: dict[str, str] = {}
        for s in self.steps:
            lane = s["lane"]
            if lane.startswith("task:Task-"):
                lane = renamed.setdefault(lane, f"task:Task-{len(renamed) + 1}")
                s["lane"] = lane
            if lane not in out:
                out.append(lane)
        for o in self.output:
            o["lane"] = renamed.get(o["lane"], o["lane"])
        return out


def lane_label(lane: str) -> str:
    """A name a learner can read for a lane."""
    if lane == "main":
        return "Main thread"
    kind, _, name = lane.partition(":")
    if kind == "task":
        if name.startswith("Task-"):
            return f"Async task {name[5:]}"
        if name.startswith("starlette.") and "StreamingResponse" in name:
            return "Streaming response task"
        return f"Async task {name}"
    if name.startswith("AnyIO worker thread"):
        return "Thread pool worker (def endpoint)"
    if name.startswith("asyncio_"):
        return f"Thread pool worker {name[8:]}"
    return f"Thread {name}"


def _safe_str(exc) -> str:
    try:
        return str(exc)[:300]
    except Exception:  # noqa: BLE001
        return f"<{type(exc).__name__}>"


def failing_line(exc: BaseException | None, files=(SOLUTION_FILE,)):
    """Deepest line of a traced file in the traceback: where it actually broke."""
    line = None
    tb = exc.__traceback__ if exc is not None else None
    while tb is not None:
        if tb.tb_frame.f_code.co_filename in files:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


# ---------------------------------------------------------------------------------------------
# Output and HTTP logs
# ---------------------------------------------------------------------------------------------


class _OutputLog(io.TextIOBase):
    def __init__(self, tracer: ProgramTracer):
        self.tracer = tracer
        self.buf = io.StringIO()

    def writable(self):
        return True

    def write(self, text):
        if self.buf.tell() < OUTPUT_LIMIT:
            self.buf.write(text[: OUTPUT_LIMIT - self.buf.tell()])
        if text:
            self.tracer.note_output(text)
        return len(text)


def asgi_driver_module(tracer: ProgramTracer) -> types.ModuleType:
    """A module named ``asgi_driver`` whose ``call()`` sends one request to an ASGI app in-process
    (no server, no network) and writes it to the run's HTTP log."""
    mod = types.ModuleType("asgi_driver")

    async def call(app, method: str = "GET", path: str = "/", body: bytes = b"", headers=None) -> dict:
        import asyncio

        sent = False

        async def receive():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": body, "more_body": False}
            await asyncio.sleep(3600)  # a client that keeps the connection open

        status = None
        chunks: list[bytes] = []

        async def send(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                tracer.note_http({"kind": "response", "method": method, "path": path, "status": status})
            elif message["type"] == "http.response.body" and message.get("body"):
                chunks.append(message["body"])
                tracer.note_http({"kind": "chunk", "method": method, "path": path,
                                  "text": message["body"][:200].decode(errors="replace")})

        path_only, _, query = path.partition("?")
        scope = {
            "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
            "method": method, "scheme": "http", "path": path_only, "raw_path": path_only.encode(),
            "query_string": query.encode(), "root_path": "",
            "headers": [(b"host", b"test")] + [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()],
            "client": ("127.0.0.1", 1), "server": ("test", 80),
        }
        tracer.note_http({"kind": "request", "method": method, "path": path})
        await app(scope, receive, send)
        text = b"".join(chunks).decode(errors="replace")
        try:
            parsed = json.loads(text)
        except ValueError:
            parsed = text
        return {"status": status, "body": parsed, "chunks": [c.decode(errors="replace") for c in chunks]}

    mod.call = call
    return mod


# ---------------------------------------------------------------------------------------------
# Program mode: a whole file, an entry point, and optional tests
# ---------------------------------------------------------------------------------------------


def _compile(source: str, filename: str):
    try:
        # dont_inherit: this file's ``from __future__ import annotations`` must not leak into the
        # traced program, or its annotations become strings that Pydantic and FastAPI can't resolve.
        return compile(source, filename, "exec", dont_inherit=True), None
    except SyntaxError as exc:
        return None, exc


def _call_entry(ns: dict, entry: str | None):
    if not entry:
        return None
    fn = ns.get(entry)
    if fn is None:
        raise NameError(f"the program has no function named {entry!r}")
    out = fn()
    if hasattr(out, "__await__"):
        import asyncio

        return asyncio.run(_awaitable(out))
    return out


async def _awaitable(aw):
    return await aw


def run_program(
    source: str,
    entry: str | None = "main",
    tests_source: str | None = None,
    max_steps: int = DEFAULT_MAX_STEPS,
    timeout_s: float = DEFAULT_TIMEOUT_S,
    extra_globals: dict | None = None,
) -> dict:
    """Run a learner or lesson file under the tracer and return its trace.

    The file is compiled as ``<solution>``; its top-level code is traced too (as ``<module>``).
    ``entry`` names a function to call afterwards, sync or async. ``tests_source`` is an optional
    second file, compiled as ``<tests>``, whose ``test_*`` functions see the program's names; they
    run in order and stop at the first failure. ``first_error_line`` is the program line that
    raised, or, for a test that failed by assertion, the test's line.

    Returns {"ok", "result", "error", "first_error_line", "first_error_file", "tests",
    "first_failed_test", "steps", "lanes", "output", "http", "stdout", "truncated"}.
    """
    files = (SOLUTION_FILE, TESTS_FILE)
    tracer = ProgramTracer(files, max_steps)
    report = {"ok": False, "result": None, "error": None, "first_error_line": None,
              "first_error_file": None, "tests": [], "first_failed_test": None,
              "steps": tracer.steps, "lanes": [], "lane_labels": {}, "output": tracer.output, "http": tracer.http,
              "stdout": "", "truncated": False}
    code, bad = _compile(source, SOLUTION_FILE)
    tests_code = None
    if bad is None and tests_source:
        tests_code, bad_tests = _compile(tests_source, TESTS_FILE)
        if bad_tests is not None:
            report.update(error=f"SyntaxError in tests: {bad_tests.msg}", first_error_line=bad_tests.lineno,
                          first_error_file=TESTS_FILE)
            return report
    if bad is not None:
        report.update(error=f"SyntaxError: {bad.msg}", first_error_line=bad.lineno, first_error_file=SOLUTION_FILE)
        return report

    ns: dict = {"__name__": "learner", **(extra_globals or {})}
    out = _OutputLog(tracer)
    saved_driver = sys.modules.get("asgi_driver")
    sys.modules["asgi_driver"] = asgi_driver_module(tracer)
    test_results: list[dict] = []

    def program():
        exec(code, ns)  # top-level code is traced: a broken import fails here, as a result
        result = _call_entry(ns, entry)
        if tests_code is not None:
            tns = dict(ns)
            tns["__name__"] = "tests"
            exec(tests_code, tns)
            for name in [n for n in _test_names(tests_source) if callable(tns.get(n))]:  # tests file only
                try:
                    _call_entry(tns, name)
                except AssertionError as exc:
                    test_results.append({"name": name, "passed": False, "error": f"AssertionError: {_safe_str(exc)}"})
                    raise
                test_results.append({"name": name, "passed": True, "error": None})
        return result

    old_stdout = sys.stdout
    sys.stdout = out
    try:
        result, error, failure = tracer.run(program, timeout_s)
    finally:
        sys.stdout = old_stdout
        if saved_driver is None:
            sys.modules.pop("asgi_driver", None)
        else:
            sys.modules["asgi_driver"] = saved_driver

    if failure is not None and test_results and not test_results[-1]["passed"]:
        # A test that failed: point at the deepest program line if the program raised, else the test.
        line = failing_line(failure, (SOLUTION_FILE,))
        report.update(first_error_line=line or failing_line(failure, (TESTS_FILE,)),
                      first_error_file=SOLUTION_FILE if line else TESTS_FILE)
    elif failure is not None and not isinstance(failure, (TraceLimit, TimeLimit)):
        line = failing_line(failure, (SOLUTION_FILE,))
        tline = None if line else failing_line(failure, (TESTS_FILE,))
        report.update(first_error_line=line or tline,
                      first_error_file=SOLUTION_FILE if line else (TESTS_FILE if tline else None))
    if failure is not None and tests_code is not None and (not test_results or test_results[-1]["passed"]):
        # A test raised something other than AssertionError: it failed too.
        name = next((n for n in _test_names(tests_source) if n not in {t["name"] for t in test_results}), None)
        if name:
            test_results.append({"name": name, "passed": False, "error": error})
    lanes = tracer.lanes()
    report.update(
        lane_labels={lane: lane_label(lane) for lane in lanes},
        ok=error is None,
        result=value(result),
        error=error,
        tests=test_results,
        first_failed_test=next((t["name"] for t in test_results if not t["passed"]), None),
        lanes=lanes,
        stdout=out.buf.getvalue(),
        truncated=tracer.truncated,
    )
    return report


def _test_names(tests_source: str | None) -> list[str]:
    import ast

    if not tests_source:
        return []
    try:
        tree = ast.parse(tests_source)
    except SyntaxError:
        return []
    return [n.name for n in tree.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and n.name.startswith("test_")]


def trace_function(fn, args, files=(SOLUTION_FILE,), max_steps: int = DEFAULT_MAX_STEPS,
                   timeout_s: float = DEFAULT_TIMEOUT_S) -> dict:
    """Trace one call of a function that is already defined (the practical runner's tests).

    Returns {"ok", "result", "error", "first_error_line", "steps", "lanes", "output", "stdout",
    "truncated"}.
    """
    tracer = ProgramTracer(files, max_steps)
    out = _OutputLog(tracer)

    import inspect

    is_async = inspect.iscoroutinefunction(fn)  # the practical runner's own rule, so both agree

    def call():
        got = fn(*args)
        if is_async:
            import asyncio

            return asyncio.run(_awaitable(got))
        return got

    old_stdout = sys.stdout
    sys.stdout = out
    try:
        result, error, failure = tracer.run(call, timeout_s)
    finally:
        sys.stdout = old_stdout
    return _function_report(tracer, out, result, error, failure, files)


async def trace_function_async(fn, args, files=(SOLUTION_FILE,), max_steps: int = DEFAULT_MAX_STEPS,
                               timeout_s: float = DEFAULT_TIMEOUT_S) -> dict:
    """``trace_function`` for the browser runner: a coroutine function is awaited on the running
    loop (Pyodide's) instead of being run with ``asyncio.run``. A plain function goes through
    ``trace_function``, which runs without a watchdog where no thread can start."""
    import inspect

    if not inspect.iscoroutinefunction(fn):
        return trace_function(fn, args, files, max_steps, timeout_s)
    tracer = ProgramTracer(files, max_steps)
    out = _OutputLog(tracer)

    async def call():
        return await fn(*args)

    old_stdout = sys.stdout
    sys.stdout = out
    try:
        result, error, failure = await tracer.run_async(call, timeout_s)
    finally:
        sys.stdout = old_stdout
    return _function_report(tracer, out, result, error, failure, files)


def _function_report(tracer, out, result, error, failure, files) -> dict:
    lanes = tracer.lanes()
    return {
        "ok": error is None,
        "result": value(result),
        "error": error,
        "first_error_line": None if isinstance(failure, (TraceLimit, TimeLimit)) else failing_line(failure, files),
        "steps": tracer.steps,
        "lanes": lanes,
        "lane_labels": {lane: lane_label(lane) for lane in lanes},
        "output": tracer.output,
        "http": tracer.http,
        "stdout": out.buf.getvalue(),
        "truncated": tracer.truncated,
    }
