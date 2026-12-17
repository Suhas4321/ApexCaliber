"""Pure-Python durable execution teaching model and nondeterminism detector.

Self-contained (standard library only, no `app.*` imports, no relative imports, no wall clock)
so `lab_harness.py` can import it under `python -I` and tests can import it as
`app.runner.lab_durable`.

Teaching model (not a real workflow engine):
- Stores an in-memory sequence of completed `(step_name, result)` entries per workflow id.
- Replays completed steps by returning recorded results without invoking the activity again.
- Real workflow engines persist immutable event histories, manage timers, task queues, worker
  heartbeats, leases, and durable retries across processes.
"""

from __future__ import annotations

import ast
import copy
import inspect
from collections.abc import Callable
from typing import Any

_FORBIDDEN_CLOCK_DOTTED = frozenset({
    "datetime.now",
    "datetime.utcnow",
    "datetime.today",
    "datetime.datetime.now",
    "datetime.datetime.utcnow",
    "datetime.datetime.today",
    "date.today",
    "datetime.date.today",
    "time.time",
    "time.monotonic",
    "time.sleep",
})


class NonDeterminismError(Exception):
    """Raised when replay observes a step name that diverges from recorded history."""


class WorkflowCrashed(BaseException):
    """Simulated crash after a step; BaseException so `except Exception` handlers cannot swallow it."""


def _dotted(node: ast.AST) -> str:
    parts: list[str] = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        parts.append(node.id)
    return ".".join(reversed(parts))


def detect_nondeterminism(source_or_tree: str | ast.AST) -> str | None:
    """Detect clock/sleep/random calls inside `async def` workflow functions whose first arg is `ctx`."""
    if isinstance(source_or_tree, str):
        try:
            tree = ast.parse(source_or_tree)
        except SyntaxError:
            return None
    else:
        tree = source_or_tree

    # Track module-level aliases for `time`, `datetime`, `date`, and `random`.
    time_mods: set[str] = {"time"}
    dt_mods: set[str] = set()
    dt_classes: set[str] = {"datetime"}
    date_classes: set[str] = {"date"}
    random_mods: set[str] = {"random"}
    direct_forbidden: dict[str, str] = {}

    for stmt in ast.walk(tree):
        if isinstance(stmt, ast.Import):
            for alias in stmt.names:
                asname = alias.asname or alias.name.split(".")[0]
                if alias.name == "time":
                    time_mods.add(asname)
                elif alias.name == "datetime":
                    dt_mods.add(asname)
                elif alias.name == "random":
                    random_mods.add(asname)
        elif isinstance(stmt, ast.ImportFrom):
            mod = stmt.module or ""
            for alias in stmt.names:
                asname = alias.asname or alias.name
                if mod == "datetime":
                    if alias.name == "datetime":
                        dt_classes.add(asname)
                    elif alias.name == "date":
                        date_classes.add(asname)
                elif mod == "time" and alias.name in ("time", "monotonic", "sleep"):
                    direct_forbidden[asname] = f"time.{alias.name}"
                elif mod == "random" and alias.name != "Random":
                    direct_forbidden[asname] = f"random.{alias.name}"

    for fn in ast.walk(tree):
        if not isinstance(fn, ast.AsyncFunctionDef):
            continue
        first_params = (fn.args.posonlyargs + fn.args.args)[:1]
        if not first_params or first_params[0].arg != "ctx":
            continue

        calls = [n for n in ast.walk(fn) if isinstance(n, ast.Call)]
        calls.sort(key=lambda n: (getattr(n, "lineno", 0), getattr(n, "col_offset", 0)))
        for call in calls:
            name = _dotted(call.func)
            if not name:
                continue
            bad_label: str | None = None
            if name in _FORBIDDEN_CLOCK_DOTTED:
                bad_label = name
            elif name in direct_forbidden:
                bad_label = direct_forbidden[name]
            else:
                head, _, rest = name.partition(".")
                if rest:
                    if head in time_mods and rest in ("time", "monotonic", "sleep"):
                        bad_label = name
                    elif head in dt_mods and rest in ("datetime.now", "datetime.utcnow", "datetime.today", "date.today"):
                        bad_label = name
                    elif head in dt_classes and rest in ("now", "utcnow", "today"):
                        bad_label = name
                    elif head in date_classes and rest == "today":
                        bad_label = name
                    elif head in random_mods:
                        bad_label = name
            if bad_label is not None:
                return f"line {call.lineno}: `{bad_label}()` is not replayable inside a workflow"
    return None


class WorkflowContext:
    """Context passed as first argument (`ctx`) to a workflow function."""

    def __init__(self, log: DurableLog, workflow_id: str) -> None:
        self._log = log
        self._workflow_id = workflow_id
        self._index = 0

    async def step(self, name: str, fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
        """Run or replay named step `name`; verify recorded step order on replay."""
        await self._log._step()
        idx = self._index
        step_num = idx + 1
        history = self._log._histories.setdefault(self._workflow_id, [])

        if idx < len(history):
            recorded_name, recorded_val = history[idx]
            if recorded_name != name:
                raise NonDeterminismError(
                    f"step {step_num} was {recorded_name!r} in the history but the code now runs {name!r}"
                )
            result = copy.deepcopy(recorded_val)
        else:
            raw = fn(*args, **kwargs)
            if inspect.isawaitable(raw):
                raw = await raw
            stored = copy.deepcopy(raw)
            history.append((name, stored))
            self._log._activity_calls[name] = self._log._activity_calls.get(name, 0) + 1
            result = copy.deepcopy(stored)

        self._index += 1
        armed = self._log._armed_crashes.get(self._workflow_id)
        if armed is not None and step_num == armed:
            del self._log._armed_crashes[self._workflow_id]
            raise WorkflowCrashed(f"workflow {self._workflow_id!r} crashed after step {step_num}")
        return result


class DurableLog:
    """In-memory execution history and deterministic replay runner."""

    def __init__(self, *, scheduler: Any = None) -> None:
        self._scheduler = scheduler
        self._histories: dict[str, list[tuple[str, Any]]] = {}
        self._activity_calls: dict[str, int] = {}
        self._armed_crashes: dict[str, int] = {}

    async def _step(self) -> None:
        if self._scheduler is not None:
            sid = self._scheduler.current_session()
            if sid is not None:
                await self._scheduler.step(sid)

    @property
    def activity_calls(self) -> dict[str, int]:
        return dict(self._activity_calls)

    def history(self, workflow_id: str) -> list[tuple[str, Any]]:
        return [(name, copy.deepcopy(val)) for name, val in self._histories.get(workflow_id, [])]

    def arm_crash(self, workflow_id: str, after_step: int) -> None:
        if after_step < 1:
            raise ValueError("after_step must be >= 1")
        self._armed_crashes[workflow_id] = after_step

    async def run(self, workflow_id: str, workflow_fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
        """Start or resume `workflow_id` by running `workflow_fn(ctx, *args, **kwargs)`."""
        ctx = WorkflowContext(self, workflow_id)
        res = workflow_fn(ctx, *args, **kwargs)
        if inspect.isawaitable(res):
            return await res
        return res


class DurableProxy:
    """Proxy installed as `durable_log.durable` so learner imports bind per scenario."""

    def __init__(self) -> None:
        self._target: DurableLog | None = None

    def bind(self, target: DurableLog) -> None:
        self._target = target

    def _current(self) -> DurableLog:
        if self._target is None:
            self._target = DurableLog()
        return self._target

    @property
    def activity_calls(self) -> dict[str, int]:
        return self._current().activity_calls

    def history(self, workflow_id: str) -> list[tuple[str, Any]]:
        return self._current().history(workflow_id)

    def arm_crash(self, workflow_id: str, after_step: int) -> None:
        self._current().arm_crash(workflow_id, after_step)

    async def run(self, workflow_id: str, workflow_fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
        return await self._current().run(workflow_id, workflow_fn, *args, **kwargs)


durable = DurableProxy()
