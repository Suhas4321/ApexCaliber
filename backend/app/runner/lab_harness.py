"""Subprocess side of the fastapi_lab runner. Runs as `python -I lab_harness.py payload.json result.json`.

Self-contained on purpose (no `app.*` imports): under `-I` this file's folder is not on sys.path.
For every scenario it runs the learner's code afresh, so state never leaks between scenarios.
Requests go through httpx.ASGITransport (no sockets). Lifespan events are not run.
"""

import asyncio
import contextlib
import inspect
import io
import json
import math
import os
import re
import signal
import sqlite3
import sys
import time
import traceback
import types


def _load_runner_modules():
    here = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, here)
    try:
        import lab_durable
        import lab_mvcc
        import lab_replica
        import lab_sched
        return lab_sched, lab_mvcc, lab_replica, lab_durable
    finally:
        if sys.path and sys.path[0] == here:
            sys.path.pop(0)
        elif here in sys.path:
            sys.path.remove(here)


lab_sched, lab_mvcc, lab_replica, lab_durable = _load_runner_modules()

class ScenarioTimeout(BaseException):
    pass


class RedisError(Exception):
    pass


class ConnectionError(RedisError):
    pass


class TimeoutError(RedisError):
    pass


class ResponseError(RedisError):
    pass


# ── In-memory Redis: every command is atomic, but yields to the event loop first (like a network hop). ──
class FakeRedis:
    def __init__(self, *args, decode_responses=False, **kwargs):
        self.decode = decode_responses
        self.reset()

    def reset(self, faults=None):
        self.now = 0.0
        self.d: dict[str, str] = {}
        self.z: dict[str, dict[str, float]] = {}
        self.exp: dict[str, float] = {}
        self._faults: list[dict] = list(faults or [])
        self._cmd_counts: dict[str, int] = {}

    def _consume_fault(self, command_name: str):
        n = self._cmd_counts.get(command_name, 0) + 1
        self._cmd_counts[command_name] = n
        for f in self._faults:
            if f["command"] == command_name and f["nth"] <= n < f["nth"] + f["times"]:
                return f["mode"]
        return None

    def advance(self, seconds):
        self.now += seconds

    def _live(self, key):
        if key in self.exp and self.exp[key] <= self.now:
            self.d.pop(key, None)
            self.z.pop(key, None)
            del self.exp[key]

    def _out(self, v):
        return v if (v is None or self.decode) else v.encode()

    def _get(self, k):
        self._live(k)
        return self._out(self.d.get(k))

    def _set(self, k, v, ex=None, px=None, nx=False, xx=False, get=False, keepttl=False):
        self._live(k)
        old = self._out(self.d.get(k))
        if (nx and k in self.d) or (xx and k not in self.d):
            return old if get else None
        self.d[k] = v.decode() if isinstance(v, bytes) else str(v)
        if not keepttl:
            self.exp.pop(k, None)
            if ex is not None:
                self.exp[k] = self.now + ex
            elif px is not None:
                self.exp[k] = self.now + px / 1000
        return old if get else True

    def _getdel(self, k):
        self._live(k)
        if k not in self.d:
            return None
        val = self._out(self.d.pop(k))
        self.exp.pop(k, None)
        return val

    def _incrby(self, k, n=1):
        self._live(k)
        try:
            self.d[k] = str(int(self.d.get(k, "0")) + int(n))
        except ValueError:
            raise ResponseError("value is not an integer or out of range") from None
        return int(self.d[k])

    def _incr(self, k):
        return self._incrby(k, 1)

    def _decr(self, k):
        return self._incrby(k, -1)

    def _expire(self, k, seconds, nx=False, xx=False, gt=False, lt=False):
        if sum(bool(f) for f in (nx, xx, gt, lt)) > 1:
            raise ValueError("NX, XX, GT, and LT options are mutually exclusive")
        self._live(k)
        if k not in self.d and k not in self.z:
            return False
        has_exp = k in self.exp
        new_exp = self.now + seconds
        if nx and has_exp:
            return False
        if xx and not has_exp:
            return False
        if gt and (not has_exp or new_exp <= self.exp[k]):
            return False
        if lt and has_exp and new_exp >= self.exp[k]:
            return False
        self.exp[k] = new_exp
        return True

    def _ttl(self, k):
        self._live(k)
        if k not in self.d and k not in self.z:
            return -2
        return -1 if k not in self.exp else math.ceil(self.exp[k] - self.now)

    def _delete(self, *keys):
        n = 0
        for k in keys:
            self._live(k)
            n += (self.d.pop(k, None) is not None) + (self.z.pop(k, None) is not None)
            self.exp.pop(k, None)
        return n

    def _exists(self, *keys):
        for k in keys:
            self._live(k)
        return sum(1 for k in keys if k in self.d or k in self.z)

    def _zadd(self, k, mapping):
        self._live(k)
        z = self.z.setdefault(k, {})
        added = sum(1 for m in mapping if m not in z)
        z.update({str(m): float(s) for m, s in mapping.items()})
        return added

    def _zremrangebyscore(self, k, lo, hi):
        self._live(k)
        z = self.z.get(k, {})
        lo = -math.inf if lo == "-inf" else float(lo)
        hi = math.inf if hi == "+inf" else float(hi)
        gone = [m for m, s in z.items() if lo <= s <= hi]
        for m in gone:
            del z[m]
        return len(gone)

    def _zcard(self, k):
        self._live(k)
        return len(self.z.get(k, {}))

    async def ping(self):
        await _redis_yield()
        mode = self._consume_fault("ping")
        if mode == "drop":
            raise ConnectionError("simulated connection drop on ping")
        if mode == "fail_after":
            raise ConnectionError("simulated failure after ping")
        return True

    async def eval(self, *a, **k):
        raise NotImplementedError("Lua scripts are not simulated in the lab: use INCR, SET NX or a pipeline")

    def pipeline(self, transaction=True):
        return FakePipeline(self)

    async def aclose(self):
        return None


async def _redis_yield():
    sched = CURRENT.get("scheduler")
    if sched is not None:
        sid = sched.current_session()
        if sid is not None:
            await sched.step(sid)
            return
    await asyncio.sleep(0)


def _make_async(name):
    sync = getattr(FakeRedis, "_" + name)

    async def command(self, *args, **kwargs):
        await _redis_yield()
        mode = self._consume_fault(name)
        if mode == "drop":
            raise ConnectionError(f"simulated connection drop on {name}")
        res = sync(self, *args, **kwargs)
        if mode == "fail_after":
            raise ConnectionError(f"simulated failure after {name}")
        return res
    command.__name__ = name
    return command


COMMANDS = ["get", "getdel", "set", "incr", "incrby", "decr", "expire", "ttl", "delete", "exists", "zadd", "zremrangebyscore", "zcard"]
for _name in COMMANDS:
    setattr(FakeRedis, _name, _make_async(_name))


class FakePipeline:
    """Queues commands (not awaited, like redis.asyncio) and runs them together, atomically, on execute()."""

    def __init__(self, r):
        self.r, self.queue = r, []

    def __getattr__(self, name):
        if name not in COMMANDS:
            raise AttributeError(name)

        def queue(*args, **kwargs):
            self.queue.append((name, args, kwargs))
            return self
        return queue

    async def execute(self):
        await _redis_yield()
        queue = self.queue
        self.queue = []
        modes = [self.r._consume_fault(n) for n, _, _ in queue]
        if "drop" in modes:
            raise ConnectionError("simulated connection drop on pipeline")
        out = [getattr(self.r, "_" + n)(*a, **k) for n, a, k in queue]
        if "fail_after" in modes:
            raise ConnectionError("simulated failure after pipeline")
        return out

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False


class LabDBStats:
    """Query and transaction counters for the active scenario."""

    def __init__(self):
        self.reset()

    def reset(self):
        self.queries = 0
        self.reads = 0
        self.writes = 0
        self.commits = 0
        self.rollbacks = 0

    def __getitem__(self, key):
        return getattr(self, key)

    def to_dict(self):
        return {
            "queries": self.queries,
            "reads": self.reads,
            "writes": self.writes,
            "commits": self.commits,
            "rollbacks": self.rollbacks,
        }


_GUARD_SQL_RE = re.compile(r"\b(ATTACH|PRAGMA|LOAD_EXTENSION)\b", re.IGNORECASE)
_SINGLE_QUOTED_RE = re.compile(r"'([^']|'')*'")
_LINE_COMMENT_RE = re.compile(r"--[^\n]*")
_BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)
_FROM_TABLE_RE = re.compile(r"\bFROM\s+[`\"\[\]]*([A-Za-z_][A-Za-z0-9_]*)", re.IGNORECASE)
_WRITE_TABLE_RE = re.compile(
    r"^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+[`\"\[\]]*([A-Za-z_][A-Za-z0-9_]*)",
    re.IGNORECASE,
)


def _strip_sql_literals_and_comments(sql: str) -> str:
    s = _BLOCK_COMMENT_RE.sub(" ", sql)
    s = _LINE_COMMENT_RE.sub(" ", s)
    return _SINGLE_QUOTED_RE.sub("''", s)


def _guard_sql(sql: str) -> None:
    cleaned = _strip_sql_literals_and_comments(sql)
    m = _GUARD_SQL_RE.search(cleaned)
    if m:
        raise PermissionError(f"disallowed SQL keyword: {m.group(1).upper()}")


def _sql_kind(sql: str) -> str:
    cleaned = _strip_sql_literals_and_comments(sql).strip()
    if not cleaned:
        return "other"
    word = cleaned.split(None, 1)[0].upper()
    if word in ("SELECT", "WITH"):
        return "read"
    if word in ("INSERT", "UPDATE", "DELETE", "REPLACE"):
        return "write"
    if word in ("BEGIN", "COMMIT", "ROLLBACK", "SAVEPOINT", "RELEASE"):
        return "tx"
    return "other"


def _first_from_table(sql: str) -> str | None:
    cleaned = _strip_sql_literals_and_comments(sql)
    m = _FROM_TABLE_RE.search(cleaned)
    return m.group(1).lower() if m else None


def _write_table(sql: str) -> str:
    cleaned = _strip_sql_literals_and_comments(sql)
    m = _WRITE_TABLE_RE.search(cleaned)
    return m.group(1).lower() if m else "__global__"


class LabDBTransaction:
    """Async read-committed transaction facade over the scenario SQLite DB.

    Documented simplifications:
    - Statements read against the latest committed state (Read Committed).
    - Writes are buffered and applied atomically at commit; exceptions discard them.
    - `for_update=True` and writes take table-level `asyncio.Lock`s (coarser than
      PostgreSQL row locks, same shape). SQLite cannot simulate snapshot isolation
      or write skew (see `mvcc` for those).
    """

    def __init__(self, db: "LabDB"):
        self._db = db
        self._writes: list[tuple[str, tuple]] = []
        self._locks: dict[str, asyncio.Lock] = {}
        self._done = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        if self._done:
            return False
        if exc_type is not None:
            await self.rollback()
            return False
        await self.commit()
        return False

    async def _acquire_table_lock(self, table: str) -> None:
        if table not in self._locks:
            lock = self._db._table_lock(table)
            await lock.acquire()
            self._locks[table] = lock

    def _release_locks(self) -> None:
        for lock in self._locks.values():
            if lock.locked():
                lock.release()
        self._locks.clear()

    async def fetchone(self, sql: str, params=(), *, for_update: bool = False):
        if self._done:
            raise RuntimeError("transaction already finished")
        _guard_sql(sql)
        await asyncio.sleep(0)
        if for_update:
            tbl = _first_from_table(sql)
            if tbl:
                await self._acquire_table_lock(tbl)
        return self._db._sync_fetchone(sql, params)

    async def fetchall(self, sql: str, params=(), *, for_update: bool = False):
        if self._done:
            raise RuntimeError("transaction already finished")
        _guard_sql(sql)
        await asyncio.sleep(0)
        if for_update:
            tbl = _first_from_table(sql)
            if tbl:
                await self._acquire_table_lock(tbl)
        return self._db._sync_fetchall(sql, params)

    async def execute(self, sql: str, params=()) -> int:
        if self._done:
            raise RuntimeError("transaction already finished")
        _guard_sql(sql)
        await asyncio.sleep(0)
        tbl = _write_table(sql)
        await self._acquire_table_lock(tbl)
        self._db._count_sql(sql)
        rc = self._db._stage_write(self._writes, sql, params)
        self._writes.append((sql, tuple(params)))
        return rc

    async def commit(self) -> None:
        if self._done:
            return
        self._done = True
        try:
            if self._writes:
                self._db._apply_writes(self._writes)
            self._db.stats.commits += 1
        finally:
            self._writes.clear()
            self._release_locks()

    async def rollback(self) -> None:
        if self._done:
            return
        self._done = True
        self._writes.clear()
        self._db.stats.rollbacks += 1
        self._release_locks()


class LabDB:
    """Per-scenario in-memory SQLite database backing both SQLAlchemy and `labdb.tx`."""

    def __init__(self, schema_sql: str = "", seed_sql: str = ""):
        self.conn = sqlite3.connect(":memory:", check_same_thread=False)
        if schema_sql:
            self.conn.executescript(schema_sql)
        if seed_sql:
            self.conn.executescript(seed_sql)
        self.conn.commit()
        self.stats = LabDBStats()
        self._counting = True
        self._locks: dict[str, asyncio.Lock] = {}
        self.engine = self._build_engine()
        self.SessionLocal = self._build_sessionmaker()

    def _build_engine(self):
        from sqlalchemy import create_engine, event
        from sqlalchemy.pool import StaticPool

        eng = create_engine(
            "sqlite://",
            creator=lambda: self.conn,
            poolclass=StaticPool,
        )

        @event.listens_for(eng, "before_cursor_execute")
        def _before_execute(conn, cursor, statement, parameters, context, executemany):
            if not self._counting:
                return
            _guard_sql(statement)
            self._count_sql(statement)

        @event.listens_for(eng, "commit")
        def _after_commit(conn):
            if self._counting:
                self.stats.commits += 1

        @event.listens_for(eng, "rollback")
        def _after_rollback(conn):
            if self._counting:
                self.stats.rollbacks += 1

        return eng

    def _build_sessionmaker(self):
        from sqlalchemy.orm import sessionmaker

        return sessionmaker(bind=self.engine, autocommit=False, autoflush=False)

    def _table_lock(self, table: str) -> asyncio.Lock:
        if table not in self._locks:
            self._locks[table] = asyncio.Lock()
        return self._locks[table]

    def _count_sql(self, sql: str) -> None:
        kind = _sql_kind(sql)
        if kind == "tx":
            return
        self.stats.queries += 1
        if kind == "read":
            self.stats.reads += 1
        elif kind == "write":
            self.stats.writes += 1

    def _sync_fetchone(self, sql: str, params=()):
        self._count_sql(sql)
        cur = self.conn.execute(sql, tuple(params))
        return cur.fetchone()

    def _sync_fetchall(self, sql: str, params=()):
        self._count_sql(sql)
        cur = self.conn.execute(sql, tuple(params))
        return cur.fetchall()

    def _stage_write(self, prior_writes: list[tuple[str, tuple]], sql: str, params=()) -> int:
        """Evaluate `sql` on a scratch copy of committed DB + prior writes to get exact rowcount / IntegrityError."""
        shadow = sqlite3.connect(":memory:")
        try:
            self.conn.backup(shadow)
            for psql, pparams in prior_writes:
                shadow.execute(psql, pparams)
            cur = shadow.execute(sql, tuple(params))
            return cur.rowcount
        finally:
            shadow.close()

    def _apply_writes(self, writes: list[tuple[str, tuple]]) -> None:
        for sql, params in writes:
            self.conn.execute(sql, params)
        self.conn.commit()

    async def fetchone(self, sql: str, params=()):
        _guard_sql(sql)
        await asyncio.sleep(0)
        return self._sync_fetchone(sql, params)

    async def fetchall(self, sql: str, params=()):
        _guard_sql(sql)
        await asyncio.sleep(0)
        return self._sync_fetchall(sql, params)

    async def execute(self, sql: str, params=()) -> int:
        _guard_sql(sql)
        await asyncio.sleep(0)
        self._count_sql(sql)
        cur = self.conn.execute(sql, tuple(params))
        self.conn.commit()
        return cur.rowcount

    def transaction(self) -> LabDBTransaction:
        return LabDBTransaction(self)

    def query_rows(self, sql: str) -> list[list]:
        prev = self._counting
        self._counting = False
        try:
            cur = self.conn.execute(sql)
            return [list(r) for r in cur.fetchall()]
        finally:
            self._counting = prev

    def query_plan(self, sql: str) -> str:
        prev = self._counting
        self._counting = False
        try:
            cur = self.conn.execute(f"EXPLAIN QUERY PLAN {sql}")
            return "\n".join(" | ".join(str(x) for x in row) for row in cur.fetchall())
        finally:
            self._counting = prev

    def close(self) -> None:
        try:
            self.engine.dispose()
        finally:
            self.conn.close()


CURRENT = {"redis": FakeRedis(), "scheduler": None, "labdb": None}


def install_stubs(fixtures=None):
    """`requests` blocks like the real one; `redis.asyncio` hands out the scenario's FakeRedis; `mvcc` if enabled."""
    requests = types.ModuleType("requests")

    class Response:
        status_code = 200
        text = "{}"

        def json(self):
            return {}

        def raise_for_status(self):
            return None

    def blocking(*a, **k):
        time.sleep(0.05)
        return Response()
    for verb in ("get", "post", "put", "delete", "patch", "head", "request"):
        setattr(requests, verb, blocking)
    sys.modules["requests"] = requests

    redis = types.ModuleType("redis")
    aio = types.ModuleType("redis.asyncio")
    exc = types.ModuleType("redis.exceptions")
    exc.RedisError = RedisError
    exc.ConnectionError = ConnectionError
    exc.TimeoutError = TimeoutError
    exc.ResponseError = ResponseError

    def make(*args, decode_responses=False, **kwargs):
        CURRENT["redis"].decode = decode_responses
        return CURRENT["redis"]
    aio.Redis = aio.StrictRedis = make
    aio.from_url = lambda url, **kw: make(**kw)
    redis.asyncio = aio
    redis.exceptions = exc
    sys.modules["redis"] = redis
    sys.modules["redis.asyncio"] = aio
    sys.modules["redis.exceptions"] = exc

    labclock = types.ModuleType("labclock")
    labclock.now = lambda: float(CURRENT["redis"].now)
    sys.modules["labclock"] = labclock

    if fixtures is not None and "sqlite" in fixtures:
        labdb = types.ModuleType("labdb")

        class _Proxy:
            def __getattr__(self, name):
                target = CURRENT.get("labdb")
                if target is None:
                    raise RuntimeError("labdb is not initialized for this scenario")
                return getattr(target, name)

        proxy = _Proxy()
        labdb.__getattr__ = lambda name: getattr(proxy, name)
        labdb.fetchone = lambda sql, params=(): CURRENT["labdb"].fetchone(sql, params)
        labdb.fetchall = lambda sql, params=(): CURRENT["labdb"].fetchall(sql, params)
        labdb.execute = lambda sql, params=(): CURRENT["labdb"].execute(sql, params)
        labdb.transaction = lambda: CURRENT["labdb"].transaction()
        sys.modules["labdb"] = labdb
    else:
        sys.modules.pop("labdb", None)

    if fixtures is not None and "mvcc" in fixtures:
        mvcc = types.ModuleType("mvcc")
        mvcc.db = lab_mvcc.db
        mvcc.SerializationFailure = lab_mvcc.SerializationFailure
        mvcc.DeadlockDetected = lab_mvcc.DeadlockDetected
        sys.modules["mvcc"] = mvcc
    else:
        sys.modules.pop("mvcc", None)

    if fixtures is not None and "replica" in fixtures:
        replica = types.ModuleType("replica")
        replica.cluster = lab_replica.cluster
        sys.modules["replica"] = replica
    else:
        sys.modules.pop("replica", None)

    if fixtures is not None and "durable_log" in fixtures:
        durable_log = types.ModuleType("durable_log")
        durable_log.durable = lab_durable.durable
        durable_log.NonDeterminismError = lab_durable.NonDeterminismError
        durable_log.WorkflowCrashed = lab_durable.WorkflowCrashed
        sys.modules["durable_log"] = durable_log
    else:
        sys.modules.pop("durable_log", None)


# ── Checking ──
def subset(actual, expected):
    if isinstance(expected, dict):
        return isinstance(actual, dict) and all(k in actual and subset(actual[k], v) for k, v in expected.items())
    return actual == expected


def has_key(node, key):
    if isinstance(node, dict):
        return key in node or any(has_key(v, key) for v in node.values())
    if isinstance(node, list):
        return any(has_key(v, key) for v in node)
    return False


def _missing_subset(actual, expected):
    if isinstance(expected, dict) and isinstance(actual, dict):
        return {k: v for k, v in expected.items() if k not in actual or not subset(actual[k], v)}
    return expected


def check_response(resp, body, expect, step=1):
    problems = []
    structured = []
    if expect.get("status") is not None and resp.status_code != expect["status"]:
        problems.append(f"expected status {expect['status']}, got {resp.status_code}")
        structured.append({"kind": "status", "step": step, "expected": expect["status"], "actual": resp.status_code})
    if expect.get("status_in") is not None and resp.status_code not in expect["status_in"]:
        problems.append(f"expected status in {expect['status_in']}, got {resp.status_code}")
        structured.append({"kind": "status_in", "step": step, "expected": expect["status_in"], "actual": resp.status_code})
    if expect.get("json_equals") is not None and body != expect["json_equals"]:
        problems.append(f"expected body {json.dumps(expect['json_equals'])}, got {json.dumps(body)[:300]}")
        structured.append({"kind": "json_equals", "step": step, "expected": expect["json_equals"], "actual": body})
    if expect.get("json_subset") is not None and not subset(body, expect["json_subset"]):
        problems.append(f"body {json.dumps(body)[:300]} does not contain {json.dumps(expect['json_subset'])}")
        structured.append({"kind": "json_subset", "step": step, "missing": _missing_subset(body, expect["json_subset"]), "body": body})
    for key in expect.get("json_lacks", []):
        if has_key(body, key):
            problems.append(f"body must not contain the field '{key}'")
            structured.append({"kind": "json_lacks", "step": step, "field": key})
    for name, value in expect.get("headers", {}).items():
        actual_hdr = resp.headers.get(name)
        if actual_hdr != value:
            problems.append(f"expected header {name}: {value}, got {actual_hdr!r}")
            structured.append({"kind": "header", "step": step, "name": name, "expected": value, "actual": actual_hdr})
    for name, pattern in expect.get("headers_match", {}).items():
        val = resp.headers.get(name)
        if val is None or re.fullmatch(pattern, val) is None:
            problems.append(f"expected header {name} matching /{pattern}/, got {val!r}")
            structured.append({"kind": "header_match", "step": step, "name": name, "pattern": pattern, "actual": val})
    for name in expect.get("header_absent", []):
        if name in resp.headers:
            problems.append(f"header {name} must not be present")
            structured.append({"kind": "header_absent", "step": step, "name": name})
    return problems, structured


def log_entry(req, resp, body, *, step=1, ms=0.0):
    return {"step": step, "method": req["method"], "path": req["path"], "status": resp.status_code,
            "headers": {k: v for k, v in resp.headers.items()}, "body": json.dumps(body)[:1500], "ms": ms}


def _extract_workflow_crash(exc: BaseException):
    if isinstance(exc, lab_durable.WorkflowCrashed):
        return exc
    if hasattr(exc, "exceptions"):
        for sub in exc.exceptions:
            found = _extract_workflow_crash(sub)
            if found is not None:
                return found
    return None


async def send(client, req):
    import httpx
    kwargs = {"headers": req.get("headers") or {}, "params": req.get("params") or {}}
    if req.get("body") is not None:
        kwargs["json"] = req["body"]
    started = time.perf_counter()
    try:
        resp = await client.request(req["method"], req["path"], **kwargs)
    except BaseException as exc:
        crashed = _extract_workflow_crash(exc)
        if crashed is None:
            raise
        ms = round((time.perf_counter() - started) * 1000, 2)
        body = {"error": "WorkflowCrashed", "detail": str(crashed)}
        resp = httpx.Response(500, json=body)
        return resp, body, ms
    ms = round((time.perf_counter() - started) * 1000, 2)
    try:
        body = resp.json()
    except ValueError:
        body = resp.text
    return resp, body, ms


def _check_redis_expectations(scenario, fake):
    problems = []
    structured = []
    for key, want in scenario.get("redis", {}).items():
        have = fake.d.get(key)
        if have != want:
            problems.append(f"Redis key {key!r}: expected {want!r}, found {have!r}")
            structured.append({"kind": "redis", "key": key, "expected": want, "actual": have})
    for key, want in scenario.get("redis_ttl", {}).items():
        have = fake._ttl(key)
        if have != want:
            problems.append(f"Redis TTL of {key!r}: expected {want}, found {have}")
            structured.append({"kind": "redis_ttl", "key": key, "expected": want, "actual": have})
    return problems, structured


def _check_replica_and_durable(scenario):
    problems = []
    if scenario.get("replica_state"):
        pos = lab_replica.cluster.positions()
        for node, want in scenario["replica_state"].items():
            have = pos.get(node)
            if have != want:
                problems.append(f"replica {node!r}: expected position {want}, found {have}")
    if scenario.get("activity_calls"):
        calls = lab_durable.durable.activity_calls
        for step_name, want in scenario["activity_calls"].items():
            have = calls.get(step_name, 0)
            if have != want:
                problems.append(f"activity_calls[{step_name!r}]: expected {want}, found {have}")
    return problems


def _bind_scenario_fixtures(scenario, fixtures, *, scheduler=None):
    seed = scenario.get("seed") or {}
    if scheduler is not None or (fixtures and "mvcc" in fixtures):
        lab_mvcc.db.bind(lab_mvcc.MVCC(seed, scheduler=scheduler))
    rep_cfg = scenario.get("replica") or {}
    lab_replica.cluster.bind(
        lab_replica.ReplicaCluster(
            followers=rep_cfg.get("followers") or [],
            seed=rep_cfg.get("seed") or {},
            scheduler=scheduler,
        )
    )
    lab_durable.durable.bind(lab_durable.DurableLog(scheduler=scheduler))


async def run_steps(app, scenario, fake, http_log):
    import httpx
    problems = []
    structured = []
    transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
    counter, stop = [0], asyncio.Event()

    async def heartbeat():
        while not stop.is_set():
            counter[0] += 1
            await asyncio.sleep(0)
    hb = asyncio.create_task(heartbeat())
    async with httpx.AsyncClient(transport=transport, base_url="http://lab") as client:
        if scenario["concurrent"] > 1:
            step = scenario["steps"][0]
            pairs = await asyncio.gather(*[send(client, step["request"]) for _ in range(scenario["concurrent"])])
            counts: dict[str, int] = {}
            for n, (resp, body, ms) in enumerate(pairs, 1):
                counts[str(resp.status_code)] = counts.get(str(resp.status_code), 0) + 1
                http_log.append(log_entry(step["request"], resp, body, step=n, ms=ms))
            want = scenario["status_counts"]
            if want and {k: v for k, v in counts.items()} != want:
                problems.append(f"status counts: expected {want}, got {counts}")
                structured.append({"kind": "status_counts", "expected": want, "actual": counts})
            if step.get("expect"):
                for n, (resp, body, _ms) in enumerate(pairs, 1):
                    p_list, s_list = check_response(resp, body, step["expect"], step=n)
                    problems += [f"request {n}: {p}" for p in p_list]
                    structured += s_list
        else:
            for n, step in enumerate(scenario["steps"], 1):
                if step.get("advance"):
                    fake.advance(step["advance"])
                    continue
                if step.get("replicate"):
                    rep = step["replicate"]
                    lab_replica.cluster.replicate(rep["follower"], rep["n"])
                    continue
                if step.get("crash"):
                    cr = step["crash"]
                    lab_durable.durable.arm_crash(cr["workflow"], cr["after_step"])
                    continue
                resp, body, ms = await send(client, step["request"])
                http_log.append(log_entry(step["request"], resp, body, step=n, ms=ms))
                p_list, s_list = check_response(resp, body, step["expect"], step=n)
                problems += [f"step {n}: {p}" for p in p_list]
                structured += s_list
    stop.set()
    await hb
    heartbeat_info = None
    if scenario.get("min_heartbeat"):
        heartbeat_info = {"ticks": counter[0], "needed": scenario["min_heartbeat"]}
        if counter[0] < scenario["min_heartbeat"]:
            problems.append(f"the event loop was blocked: other tasks ran {counter[0]} times, need at least "
                            f"{scenario['min_heartbeat']} (a blocking call inside `async def`?)")
            structured.append({"kind": "heartbeat", "ticks": counter[0], "needed": scenario["min_heartbeat"]})
    r_probs, r_struct = _check_redis_expectations(scenario, fake)
    problems += r_probs
    structured += r_struct
    problems += _check_replica_and_durable(scenario)
    return problems, structured, heartbeat_info


async def run_scheduled_sessions(compiled_code, scenario, fixtures):
    import httpx

    sessions = scenario["sessions"]
    session_ids = [s["id"] for s in sessions]
    allowed_by_id = {
        s["id"]: set(s.get("allowed_status") or [200, 201, 204, 409, 429])
        for s in sessions
    }
    seed = scenario.get("seed") or {}
    invariant_expr = scenario.get("invariant")
    compiled_inv = lab_sched.compile_invariant(invariant_expr) if invariant_expr else None

    async def run_one(sched):
        fake = FakeRedis()
        fake.reset(scenario.get("faults"))
        CURRENT["redis"] = fake
        CURRENT["scheduler"] = sched
        _bind_scenario_fixtures(scenario, fixtures, scheduler=sched)

        namespace = {"__name__": "lab_app"}
        exec(compiled_code, namespace)
        app = namespace.get("app")
        if app is None:
            raise AttributeError("your code must define a FastAPI object called `app`")

        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        async with httpx.AsyncClient(transport=transport, base_url="http://lab") as client:
            pairs = await sched.run({s["id"]: send(client, s["request"]) for s in sessions})

        sched_str = " ".join(sched.trace)
        tables = lab_mvcc.db.snapshot_committed()
        responses = {
            s["id"]: {"status": pairs[s["id"]][0].status_code, "json": pairs[s["id"]][1]}
            for s in sessions
        }
        status_summary = ", ".join(f"{s['id']}: {responses[s['id']]['status']}" for s in sessions)
        http_entries = [
            log_entry(s["request"], pairs[s["id"]][0], pairs[s["id"]][1], step=idx, ms=pairs[s["id"]][2])
            for idx, s in enumerate(sessions, 1)
        ]

        reasons = []
        s_struct = []
        for s in sessions:
            sid = s["id"]
            st_code = responses[sid]["status"]
            if st_code not in allowed_by_id[sid]:
                reasons.append(f"session {sid} returned status {st_code} (allowed {sorted(allowed_by_id[sid])})")
                s_struct.append({"kind": "status_in", "session": sid, "expected": sorted(allowed_by_id[sid]), "actual": st_code})
        if compiled_inv is not None:
            try:
                inv_ok = lab_sched.eval_invariant(compiled_inv, tables=tables, responses=responses, redis=dict(fake.d))
            except Exception as exc:
                reasons.append(f"{invariant_expr} raised {type(exc).__name__}: {exc}")
                s_struct.append({"kind": "error", "type": type(exc).__name__, "message": str(exc)})
            else:
                if not inv_ok:
                    reasons.append(f"{invariant_expr} is False")
                    s_struct.append({"kind": "invariant", "schedule": sched_str, "invariant": invariant_expr})
        r_probs, r_struct = _check_redis_expectations(scenario, fake)
        reasons += r_probs
        s_struct += r_struct
        reasons += _check_replica_and_durable(scenario)
        if reasons:
            msg = f"violated in schedule {sched_str}: {'; '.join(reasons)}; {status_summary}"
            return False, sched_str, msg, http_entries, s_struct
        return True, sched_str, None, http_entries, []

    try:
        if scenario["schedule"] == "fixed":
            sched = lab_sched.Scheduler(
                session_ids,
                mode="fixed",
                order=scenario["order"],
                deadlock_exc=lab_mvcc.DeadlockDetected,
            )
            ok, sched_str, msg, http_entries, s_struct = await run_one(sched)
            problems = [] if ok else [msg]
            return problems, s_struct, http_entries, {
                "schedules": 1,
                "violating_schedules": 0 if ok else 1,
                "first_violation": None if ok else sched_str,
            }

        runs = await lab_sched.explore(
            session_ids,
            run_one,
            deadlock_exc=lab_mvcc.DeadlockDetected,
        )
        violations = [(sched_str, msg, http_entries, s_struct) for _, (ok, sched_str, msg, http_entries, s_struct) in runs if not ok]
        if violations:
            first_sched, first_msg, first_http, first_struct = violations[0]
            return [first_msg], first_struct, first_http, {
                "schedules": len(runs),
                "violating_schedules": len(violations),
                "first_violation": first_sched,
            }
        first_http = runs[0][1][3] if runs else []
        return [], [], first_http, {
            "schedules": len(runs),
            "violating_schedules": 0,
            "first_violation": None,
        }
    finally:
        CURRENT["scheduler"] = None


CLEANUP_GRACE = 1.0  # seconds a timed-out scenario's tasks get to finish after they are cancelled


def _run_until_done(main, alarm, grace):
    """asyncio.run for one scenario, with a bounded clean-up once the time limit has fired.

    When SIGALRM lands inside the loop's own bookkeeping, asyncio drops a task step. That task can then
    never finish, so asyncio.run's final "cancel every task and wait" could wait forever. After the alarm,
    tasks are still cancelled and given up to `grace` seconds to finish (so AnyIO's worker threads for
    plain `def` endpoints are told to stop), but the wait ends there.
    """
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(main)
    finally:
        try:
            if inspect.iscoroutine(main) and inspect.getcoroutinestate(main) == inspect.CORO_CREATED:
                main.close()  # the alarm landed before the loop started it
            pending = asyncio.all_tasks(loop)
            for task in pending:
                task.cancel()
            if pending:
                if alarm["fired"]:
                    loop.run_until_complete(asyncio.wait(pending, timeout=grace))
                else:
                    loop.run_until_complete(asyncio.gather(*pending, return_exceptions=True))
            for task in pending:
                if task.done() and not task.cancelled():
                    task.exception()  # mark it retrieved: the scenario result already reports the failure
            if alarm["fired"]:
                loop.run_until_complete(asyncio.wait([loop.create_task(loop.shutdown_asyncgens())], timeout=grace))
            else:
                loop.run_until_complete(loop.shutdown_asyncgens())
                loop.run_until_complete(loop.shutdown_default_executor())
        finally:
            asyncio.set_event_loop(None)
            loop.close()


def run_scenario(code, scenario, timeout, index, fixtures=None, lab_meta=None):
    fake = FakeRedis()
    fake.reset(scenario.get("faults"))
    CURRENT["redis"] = fake
    CURRENT["scheduler"] = None
    db_inst = None
    if fixtures and "sqlite" in fixtures:
        meta = lab_meta or {}
        db_inst = LabDB(meta.get("schema_sql", ""), meta.get("seed_sql", ""))
        CURRENT["labdb"] = db_inst
        labdb_mod = sys.modules.get("labdb")
        if labdb_mod is not None:
            labdb_mod.engine = db_inst.engine
            labdb_mod.SessionLocal = db_inst.SessionLocal
            labdb_mod.stats = db_inst.stats
    else:
        CURRENT["labdb"] = None
    out, http_log, error, problems, structured = io.StringIO(), [], None, [], []
    heartbeat_info = None
    extra = {}
    started = time.perf_counter()

    alarm = {"fired": False}

    def on_alarm(signum, frame):
        # The signal can land while the event loop runs its own bookkeeping inside a callback, where
        # asyncio.Handle._run logs and swallows any non-exit exception, drops that task step, and the loop
        # then waits for a step that never comes. Stopping the loop makes run_until_complete return whatever
        # the raise hit; `alarm["fired"]` turns that into the time limit and skips the clean-up wait.
        alarm["fired"] = True
        try:
            asyncio.get_running_loop().stop()
        except RuntimeError:
            pass  # no event loop running: plain synchronous code, the raise alone interrupts it
        raise ScenarioTimeout()
    signal.signal(signal.SIGALRM, on_alarm)
    signal.alarm(timeout)
    try:
        with contextlib.redirect_stdout(out):
            compiled_code = compile(code, "<user_code>", "exec")
            if scenario.get("sessions"):
                problems, structured, http_log, extra = _run_until_done(run_scheduled_sessions(compiled_code, scenario, fixtures or []), alarm, min(timeout, CLEANUP_GRACE))
            else:
                _bind_scenario_fixtures(scenario, fixtures)
                namespace = {"__name__": "lab_app"}
                exec(compiled_code, namespace)
                app = namespace.get("app")
                if app is None:
                    raise AttributeError("your code must define a FastAPI object called `app`")
                problems, structured, heartbeat_info = _run_until_done(run_steps(app, scenario, fake, http_log), alarm, min(timeout, CLEANUP_GRACE))
                if db_inst is not None:
                    problems += _check_db_expectations(scenario, db_inst)
                    if scenario.get("max_queries") is not None:
                        extra["db_queries"] = db_inst.stats.queries
                    if scenario.get("query_plan"):
                        extra["query_plans"] = [
                            {"sql": item["sql"], "contains": item["contains"], "plan": db_inst.query_plan(item["sql"])}
                            for item in scenario["query_plan"]
                        ]
    except ScenarioTimeout:
        pass  # reported below from alarm["fired"]
    except Exception as exc:
        if not alarm["fired"]:  # after the alarm, asyncio reports the stopped loop as a RuntimeError
            error = {"type": type(exc).__name__, "message": str(exc), "traceback": traceback.format_exc()[-1500:]}
            structured = [{"kind": "error", "type": error["type"], "message": error["message"]}]
    finally:
        signal.alarm(0)
        if alarm["fired"]:
            error = {"type": "TimeLimitExceeded", "message": f"scenario took longer than {timeout}s (infinite loop?)"}
            structured = [{"kind": "error", "type": error["type"], "message": error["message"]}]
        CURRENT["scheduler"] = None
        if db_inst is not None:
            db_inst.close()
            CURRENT["labdb"] = None
    passed = error is None and not problems
    actual = True if passed else ("; ".join(problems) if problems else f"{error['type']}: {error['message']}")
    res = {"index": index, "passed": passed, "expected": True, "actual": actual, "error": error,
           "problems": structured, "heartbeat": heartbeat_info,
           "stdout": out.getvalue()[-2000:], "runtime_ms": round((time.perf_counter() - started) * 1000, 2), "http": http_log}
    res.update(extra)
    return res


def _check_db_expectations(scenario, db_inst):
    problems = []
    for item in scenario.get("db_expect", []):
        actual_rows = db_inst.query_rows(item["sql"])
        if actual_rows != item["rows"]:
            problems.append(f"db_expect {item['sql']!r}: expected {item['rows']!r}, got {actual_rows!r}")
    max_q = scenario.get("max_queries")
    if max_q is not None and db_inst.stats.queries > max_q:
        problems.append(f"max_queries exceeded: limit {max_q}, actual {db_inst.stats.queries}")
    for item in scenario.get("query_plan", []):
        plan = db_inst.query_plan(item["sql"])
        if item["contains"] not in plan:
            problems.append(f"query_plan {item['sql']!r}: expected {item['contains']!r} in plan, got {plan!r}")
    return problems


def main(payload_path, result_path):
    payload = json.load(open(payload_path))
    lab_meta = payload["lab"]
    fixtures = lab_meta.get("fixtures", [])
    install_stubs(fixtures)
    results = [run_scenario(payload["code"], sc, payload["scenario_timeout"], i, fixtures=fixtures, lab_meta=lab_meta)
               for i, sc in enumerate(lab_meta["scenarios"])]
    with open(result_path, "w") as fh:
        json.dump({"compile_error": None, "fatal_error": None, "results": results, "trace": None}, fh)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
    # A thread started by learner code (for example an AnyIO worker still running a timed-out `def`
    # endpoint) must not keep the process alive after the results are written.
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(0)
