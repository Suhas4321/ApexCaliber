"""Deterministic cooperative coroutine scheduler and safe AST invariant evaluator.

Self-contained (standard library only, no `app.*` imports, no relative imports, no `time`, no threads)
so `lab_harness.py` can import it under `python -I` and tests can import it as `app.runner.lab_sched`.
"""

from __future__ import annotations

import ast
import asyncio
import contextvars
from collections.abc import Awaitable, Callable, Coroutine, Sequence
from typing import Any, TypeVar

T = TypeVar("T")

_CURRENT_SESSION: contextvars.ContextVar[str | None] = contextvars.ContextVar("lab_sched_session", default=None)

MAX_EXPLORE_SCHEDULES = 252
EXPLORE_LIMIT_MESSAGE = "explore limit 252 reached: a session makes too many database calls"

ALLOWED_INVARIANT_CALLS: dict[str, Any] = {
    "sum": sum,
    "len": len,
    "min": min,
    "max": max,
    "any": any,
    "all": all,
    "sorted": sorted,
    "abs": abs,
    "round": round,
}
ALLOWED_INVARIANT_NAMES = frozenset({"tables", "responses", "redis"})

_ALLOWED_EXPR_NODES = (
    ast.Expression,
    ast.BoolOp,
    ast.BinOp,
    ast.UnaryOp,
    ast.Compare,
    ast.IfExp,
    ast.Constant,
    ast.Name,
    ast.Load,
    ast.Subscript,
    ast.List,
    ast.Tuple,
    ast.Dict,
    ast.ListComp,
    ast.GeneratorExp,
    ast.comprehension,
    ast.Call,
)
_ALLOWED_OP_NODES = (
    ast.And,
    ast.Or,
    ast.Add,
    ast.Sub,
    ast.Mult,
    ast.Div,
    ast.FloorDiv,
    ast.Mod,
    ast.Pow,
    ast.UAdd,
    ast.USub,
    ast.Not,
    ast.Eq,
    ast.NotEq,
    ast.Lt,
    ast.LtE,
    ast.Gt,
    ast.GtE,
    ast.In,
    ast.NotIn,
    ast.Is,
    ast.IsNot,
)


class DeadlockDetected(Exception):
    """Raised in the youngest blocked transaction when all alive sessions wait on locks."""


class FixedScheduleError(ValueError):
    """Raised when a fixed schedule order does not match the sessions' steps."""


class ExploreLimitError(RuntimeError):
    """Raised when `explore` would exceed MAX_EXPLORE_SCHEDULES interleavings."""


class InvariantError(ValueError):
    """Raised when an invariant expression fails static validation or evaluation."""


def _target_names(target: ast.AST) -> set[str]:
    if isinstance(target, ast.Name):
        if target.id.startswith("_"):
            raise InvariantError(f"invariant name {target.id!r} must not start with '_'")
        return {target.id}
    if isinstance(target, (ast.Tuple, ast.List)):
        out: set[str] = set()
        for elt in target.elts:
            out |= _target_names(elt)
        return out
    raise InvariantError(f"disallowed comprehension target: {type(target).__name__}")


def _validate_node(node: ast.AST, bound: frozenset[str], allowed_names: frozenset[str]) -> None:
    if isinstance(node, _ALLOWED_OP_NODES):
        return
    if not isinstance(node, _ALLOWED_EXPR_NODES):
        raise InvariantError(f"disallowed expression construct: {type(node).__name__}")

    if isinstance(node, ast.Expression):
        _validate_node(node.body, bound, allowed_names)
    elif isinstance(node, ast.BoolOp):
        _validate_node(node.op, bound, allowed_names)
        for v in node.values:
            _validate_node(v, bound, allowed_names)
    elif isinstance(node, ast.BinOp):
        _validate_node(node.op, bound, allowed_names)
        _validate_node(node.left, bound, allowed_names)
        _validate_node(node.right, bound, allowed_names)
    elif isinstance(node, ast.UnaryOp):
        _validate_node(node.op, bound, allowed_names)
        _validate_node(node.operand, bound, allowed_names)
    elif isinstance(node, ast.Compare):
        _validate_node(node.left, bound, allowed_names)
        for op in node.ops:
            _validate_node(op, bound, allowed_names)
        for comp in node.comparators:
            _validate_node(comp, bound, allowed_names)
    elif isinstance(node, ast.IfExp):
        _validate_node(node.test, bound, allowed_names)
        _validate_node(node.body, bound, allowed_names)
        _validate_node(node.orelse, bound, allowed_names)
    elif isinstance(node, ast.Constant):
        if isinstance(node.value, bytes):
            raise InvariantError("bytes constants are not allowed in invariants")
    elif isinstance(node, ast.Name):
        if node.id.startswith("_"):
            raise InvariantError(f"invariant name {node.id!r} must not start with '_'")
        if not isinstance(node.ctx, ast.Load):
            raise InvariantError(f"disallowed name context: {type(node.ctx).__name__}")
        if node.id not in bound and node.id not in allowed_names:
            raise InvariantError(f"unknown invariant name {node.id!r}")
    elif isinstance(node, ast.Subscript):
        if not isinstance(node.ctx, ast.Load):
            raise InvariantError("subscript assignment is not allowed in invariants")
        _validate_node(node.value, bound, allowed_names)
        _validate_node(node.slice, bound, allowed_names)
    elif isinstance(node, (ast.List, ast.Tuple)):
        if not isinstance(node.ctx, ast.Load):
            raise InvariantError(f"disallowed container context: {type(node.ctx).__name__}")
        for elt in node.elts:
            _validate_node(elt, bound, allowed_names)
    elif isinstance(node, ast.Dict):
        for k in node.keys:
            if k is None:
                raise InvariantError("dict unpacking is not allowed in invariants")
            _validate_node(k, bound, allowed_names)
        for v in node.values:
            _validate_node(v, bound, allowed_names)
    elif isinstance(node, (ast.ListComp, ast.GeneratorExp)):
        cur_bound = bound
        for gen in node.generators:
            if gen.is_async:
                raise InvariantError("async comprehensions are not allowed in invariants")
            _validate_node(gen.iter, cur_bound, allowed_names)
            cur_bound = cur_bound | _target_names(gen.target)
            for cond in gen.ifs:
                _validate_node(cond, cur_bound, allowed_names)
        _validate_node(node.elt, cur_bound, allowed_names)
    elif isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name):
            raise InvariantError("only direct calls to allowed built-in functions are permitted")
        if node.func.id.startswith("_") or node.func.id not in ALLOWED_INVARIANT_CALLS:
            raise InvariantError(f"function {node.func.id!r} is not allowed in invariants")
        for arg in node.args:
            if isinstance(arg, ast.Starred):
                raise InvariantError("starred arguments are not allowed in invariants")
            _validate_node(arg, bound, allowed_names)
        for kw in node.keywords:
            if kw.arg is None:
                raise InvariantError("double-starred kwargs are not allowed in invariants")
            _validate_node(kw.value, bound, allowed_names)


def compile_invariant(
    expr: str,
    allowed_names: frozenset[str] = ALLOWED_INVARIANT_NAMES,
) -> Any:
    """Validate and compile a scenario invariant expression against the D3-5 AST allow-list."""
    if not isinstance(expr, str) or not expr.strip():
        raise InvariantError("invariant must be a non-empty expression string")
    try:
        tree = ast.parse(expr, "<invariant>", mode="eval")
    except SyntaxError as exc:
        raise InvariantError(f"invalid invariant syntax: {exc.msg}") from exc
    _validate_node(tree, frozenset(), allowed_names)
    return compile(tree, "<invariant>", "eval")


def eval_invariant(
    expr_or_code: str | Any,
    *,
    tables: dict[str, Any],
    responses: dict[str, Any],
    redis: dict[str, Any],
) -> bool:
    """Evaluate a validated invariant expression in an empty builtins environment."""
    code = compile_invariant(expr_or_code) if isinstance(expr_or_code, str) else expr_or_code
    env = {
        "__builtins__": {},
        **ALLOWED_INVARIANT_CALLS,
        "tables": tables,
        "responses": responses,
        "redis": redis,
    }
    return bool(eval(code, env, env))


class Scheduler:
    """Cooperative single-loop scheduler with deterministic interleaving and lock/deadlock handling."""

    def __init__(
        self,
        session_ids: Sequence[str],
        *,
        mode: str = "fixed",
        order: Sequence[str] | None = None,
        prefix: Sequence[int] = (),
        deadlock_exc: type[Exception] = DeadlockDetected,
    ) -> None:
        if not session_ids:
            raise ValueError("session_ids must not be empty")
        if len(set(session_ids)) != len(session_ids):
            raise ValueError("session_ids must be unique")
        if mode not in ("fixed", "explore"):
            raise ValueError(f"unknown scheduler mode {mode!r}")

        self.session_ids = list(session_ids)
        self.mode = mode
        self.order = list(order) if order is not None else []
        self._prefix = list(prefix)
        self.deadlock_exc = deadlock_exc

        if self.mode == "fixed":
            known = set(self.session_ids)
            for sid in self.order:
                if sid not in known:
                    raise FixedScheduleError(f"unknown session id {sid!r} in schedule order")

        self.trace: list[str] = []
        self._chosen_indices: list[int] = []
        self._branch_counts: list[int] = []

        self._parked: dict[str, asyncio.Future[None]] = {}
        self._blocked: dict[str, asyncio.Future[None]] = {}
        self._locks: dict[Any, str] = {}
        self._held: dict[str, list[Any]] = {}
        self._waiters: dict[Any, list[str]] = {}
        self._xids: dict[str, int] = {}
        self._next_xid = 0
        self._active = True

    def set_xid(self, session_id: str, xid: int) -> None:
        self._xids[session_id] = xid

    def current_session(self) -> str | None:
        return _CURRENT_SESSION.get()

    def _ensure_xid(self, session_id: str) -> int:
        if session_id not in self._xids:
            self._next_xid += 1
            self._xids[session_id] = self._next_xid
        return self._xids[session_id]

    async def step(self, session_id: str) -> None:
        """Yield point before a fixture operation; parks `session_id` until chosen."""
        if not self._active:
            return
        loop = asyncio.get_running_loop()
        fut: asyncio.Future[None] = loop.create_future()
        self._parked[session_id] = fut
        await fut

    async def acquire_lock(self, session_id: str, lock_key: Any, *, xid: int | None = None) -> None:
        """Acquire `lock_key` for `session_id`, or wait until released (may raise `deadlock_exc`)."""
        if xid is not None:
            self._xids[session_id] = xid
        else:
            self._ensure_xid(session_id)

        holder = self._locks.get(lock_key)
        if holder is None:
            self._locks[lock_key] = session_id
            self._held.setdefault(session_id, []).append(lock_key)
            return
        if holder == session_id:
            return

        loop = asyncio.get_running_loop()
        fut: asyncio.Future[None] = loop.create_future()
        self._blocked[session_id] = fut
        self._waiters.setdefault(lock_key, []).append(session_id)
        try:
            await fut
        finally:
            self._blocked.pop(session_id, None)
            q = self._waiters.get(lock_key)
            if q and session_id in q:
                q.remove(session_id)
                if not q:
                    self._waiters.pop(lock_key, None)

    def release_locks(self, session_id: str) -> None:
        """Release all locks held by `session_id`, granting each to its oldest waiter if any."""
        keys = self._held.pop(session_id, [])
        for lock_key in keys:
            if self._locks.get(lock_key) != session_id:
                continue
            q = self._waiters.get(lock_key)
            granted = False
            while q:
                waiter = q.pop(0)
                fut = self._blocked.get(waiter)
                if fut is not None and not fut.done():
                    self._locks[lock_key] = waiter
                    self._held.setdefault(waiter, []).append(lock_key)
                    self._blocked.pop(waiter, None)
                    fut.set_result(None)
                    granted = True
                    break
            if not q:
                self._waiters.pop(lock_key, None)
            if not granted:
                self._locks.pop(lock_key, None)

    def _next_explore_prefix(self) -> list[int] | None:
        for i in range(len(self._chosen_indices) - 1, -1, -1):
            if self._chosen_indices[i] + 1 < self._branch_counts[i]:
                return self._chosen_indices[:i] + [self._chosen_indices[i] + 1]
        return None

    async def run(self, coros: dict[str, Coroutine[Any, Any, Any]]) -> dict[str, Any]:
        """Run all session coroutines under scheduler control and return `{session_id: result}`."""
        if set(coros.keys()) != set(self.session_ids):
            raise ValueError("coros keys must match session_ids")

        async def _wrap(sid: str, coro: Coroutine[Any, Any, Any]) -> Any:
            token = _CURRENT_SESSION.set(sid)
            try:
                return await coro
            finally:
                _CURRENT_SESSION.reset(token)

        tasks: dict[str, asyncio.Task[Any]] = {
            sid: asyncio.create_task(_wrap(sid, coros[sid]), name=f"sched-{sid}")
            for sid in self.session_ids
        }
        pos = 0
        depth = 0
        try:
            while True:
                # Let every unfinished task reach either a step park, a lock wait, or completion.
                while True:
                    for sid, t in tasks.items():
                        if t.done() and self._held.get(sid):
                            self.release_locks(sid)
                    pending = [
                        sid
                        for sid, t in tasks.items()
                        if not t.done() and sid not in self._parked and sid not in self._blocked
                    ]
                    if not pending:
                        break
                    await asyncio.sleep(0)

                alive = [sid for sid in self.session_ids if not tasks[sid].done()]
                if not alive:
                    break

                runnable = [sid for sid in alive if sid in self._parked]
                if not runnable:
                    # Every alive session is blocked on a lock -> deadlock.
                    blocked_alive = [sid for sid in alive if sid in self._blocked]
                    if not blocked_alive:
                        raise RuntimeError("scheduler stalled with no runnable or blocked sessions")
                    victim = max(
                        blocked_alive,
                        key=lambda s: (self._ensure_xid(s), self.session_ids.index(s)),
                    )
                    fut = self._blocked.pop(victim)
                    for q in list(self._waiters.values()):
                        if victim in q:
                            q.remove(victim)
                    if not fut.done():
                        fut.set_exception(self.deadlock_exc("deadlock detected"))
                    continue

                if self.mode == "fixed":
                    if pos >= len(self.order):
                        raise FixedScheduleError(
                            f"schedule order too short: ran out at step {pos}; runnable sessions: {runnable}"
                        )
                    chosen = self.order[pos]
                    pos += 1
                    if tasks[chosen].done():
                        raise FixedScheduleError(
                            f"schedule order error at step {pos - 1}: session {chosen!r} already finished"
                        )
                    if chosen in self._blocked:
                        raise FixedScheduleError(
                            f"schedule order error at step {pos - 1}: session {chosen!r} is blocked on a lock"
                        )
                    if chosen not in self._parked:
                        raise FixedScheduleError(
                            f"schedule order error at step {pos - 1}: session {chosen!r} is not at a step"
                        )
                else:
                    idx = self._prefix[depth] if depth < len(self._prefix) else 0
                    if idx >= len(runnable):
                        raise RuntimeError(f"invalid explore prefix index {idx} for runnable {runnable}")
                    self._chosen_indices.append(idx)
                    self._branch_counts.append(len(runnable))
                    depth += 1
                    chosen = runnable[idx]

                self.trace.append(chosen)
                fut = self._parked.pop(chosen)
                if not fut.done():
                    fut.set_result(None)

            out = {sid: tasks[sid].result() for sid in self.session_ids}
            if self.mode == "fixed" and pos < len(self.order):
                raise FixedScheduleError(
                    f"schedule order too long: {len(self.order) - pos} unused steps remaining ({self.order[pos:]})"
                )
            return out
        finally:
            self._active = False
            for t in tasks.values():
                if not t.done():
                    t.cancel()
            await asyncio.gather(*tasks.values(), return_exceptions=True)


async def run_fixed(
    session_ids: Sequence[str],
    make_coros: Callable[[Scheduler], dict[str, Coroutine[Any, Any, Any]]],
    order: Sequence[str],
    *,
    deadlock_exc: type[Exception] = DeadlockDetected,
) -> tuple[list[str], dict[str, Any]]:
    """Run one fixed schedule order and return `(trace, results)`."""
    sched = Scheduler(session_ids, mode="fixed", order=order, deadlock_exc=deadlock_exc)
    results = await sched.run(make_coros(sched))
    return list(sched.trace), results


async def explore(
    session_ids: Sequence[str],
    run_one: Callable[[Scheduler], Awaitable[T]],
    *,
    max_schedules: int = MAX_EXPLORE_SCHEDULES,
    deadlock_exc: type[Exception] = DeadlockDetected,
) -> list[tuple[list[str], T]]:
    """Enumerate every valid interleaving in lexicographic order, failing if > max_schedules."""
    prefix: list[int] = []
    outcomes: list[tuple[list[str], T]] = []
    while True:
        sched = Scheduler(session_ids, mode="explore", prefix=prefix, deadlock_exc=deadlock_exc)
        outcome = await run_one(sched)
        outcomes.append((list(sched.trace), outcome))
        next_prefix = sched._next_explore_prefix()
        if next_prefix is None:
            return outcomes
        if len(outcomes) >= max_schedules:
            raise ExploreLimitError(EXPLORE_LIMIT_MESSAGE)
        prefix = next_prefix
