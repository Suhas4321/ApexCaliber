"""Subprocess side of the fastapi_lab runner. Runs as `python -I lab_harness.py payload.json result.json`.

Self-contained on purpose (no `app.*` imports): under `-I` this file's folder is not on sys.path.
For every scenario it runs the learner's code afresh, so state never leaks between scenarios.
Requests go through httpx.ASGITransport (no sockets). Lifespan events are not run.
"""

import asyncio
import contextlib
import io
import json
import math
import signal
import sys
import time
import traceback
import types

class ScenarioTimeout(BaseException):
    pass


# ── In-memory Redis: every command is atomic, but yields to the event loop first (like a network hop). ──
class FakeRedis:
    def __init__(self, *args, decode_responses=False, **kwargs):
        self.decode = decode_responses
        self.reset()

    def reset(self):
        self.now = 0.0
        self.d: dict[str, str] = {}
        self.z: dict[str, dict[str, float]] = {}
        self.exp: dict[str, float] = {}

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

    def _set(self, k, v, ex=None, px=None, nx=False, xx=False):
        self._live(k)
        if (nx and k in self.d) or (xx and k not in self.d):
            return None
        self.d[k] = v.decode() if isinstance(v, bytes) else str(v)
        self.exp.pop(k, None)
        if ex is not None:
            self.exp[k] = self.now + ex
        elif px is not None:
            self.exp[k] = self.now + px / 1000
        return True

    def _incrby(self, k, n=1):
        self._live(k)
        try:
            self.d[k] = str(int(self.d.get(k, "0")) + int(n))
        except ValueError:
            raise ValueError("value is not an integer or out of range") from None
        return int(self.d[k])

    def _incr(self, k):
        return self._incrby(k, 1)

    def _decr(self, k):
        return self._incrby(k, -1)

    def _expire(self, k, seconds):
        self._live(k)
        if k not in self.d and k not in self.z:
            return False
        self.exp[k] = self.now + seconds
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
        await asyncio.sleep(0)
        return True

    async def eval(self, *a, **k):
        raise NotImplementedError("Lua scripts are not simulated in the lab: use INCR, SET NX or a pipeline")

    def pipeline(self, transaction=True):
        return FakePipeline(self)

    async def aclose(self):
        return None


def _make_async(name):
    sync = getattr(FakeRedis, "_" + name)

    async def command(self, *args, **kwargs):
        await asyncio.sleep(0)
        return sync(self, *args, **kwargs)
    command.__name__ = name
    return command


COMMANDS = ["get", "set", "incr", "incrby", "decr", "expire", "ttl", "delete", "exists", "zadd", "zremrangebyscore", "zcard"]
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
        await asyncio.sleep(0)
        out = [getattr(self.r, "_" + n)(*a, **k) for n, a, k in self.queue]
        self.queue = []
        return out

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False


CURRENT = {"redis": FakeRedis()}


def install_stubs():
    """`requests` blocks like the real one; `redis.asyncio` hands out the scenario's FakeRedis."""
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

    def make(*args, decode_responses=False, **kwargs):
        CURRENT["redis"].decode = decode_responses
        return CURRENT["redis"]
    aio.Redis = aio.StrictRedis = make
    aio.from_url = lambda url, **kw: make(**kw)
    redis.asyncio = aio
    sys.modules["redis"], sys.modules["redis.asyncio"] = redis, aio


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


def check_response(resp, body, expect):
    problems = []
    if expect.get("status") is not None and resp.status_code != expect["status"]:
        problems.append(f"expected status {expect['status']}, got {resp.status_code}")
    if expect.get("json_equals") is not None and body != expect["json_equals"]:
        problems.append(f"expected body {json.dumps(expect['json_equals'])}, got {json.dumps(body)[:300]}")
    if expect.get("json_subset") is not None and not subset(body, expect["json_subset"]):
        problems.append(f"body {json.dumps(body)[:300]} does not contain {json.dumps(expect['json_subset'])}")
    for key in expect.get("json_lacks", []):
        if has_key(body, key):
            problems.append(f"body must not contain the field '{key}'")
    for name, value in expect.get("headers", {}).items():
        if resp.headers.get(name) != value:
            problems.append(f"expected header {name}: {value}, got {resp.headers.get(name)!r}")
    for name in expect.get("header_absent", []):
        if name in resp.headers:
            problems.append(f"header {name} must not be present")
    return problems


def log_entry(req, resp, body):
    return {"method": req["method"], "path": req["path"], "status": resp.status_code,
            "headers": {k: v for k, v in resp.headers.items()}, "body": json.dumps(body)[:1500]}


async def send(client, req):
    kwargs = {"headers": req.get("headers") or {}, "params": req.get("params") or {}}
    if req.get("body") is not None:
        kwargs["json"] = req["body"]
    resp = await client.request(req["method"], req["path"], **kwargs)
    try:
        body = resp.json()
    except ValueError:
        body = resp.text
    return resp, body


async def run_steps(app, scenario, fake, http_log):
    import httpx
    problems = []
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
            for resp, body in pairs:
                counts[str(resp.status_code)] = counts.get(str(resp.status_code), 0) + 1
                http_log.append(log_entry(step["request"], resp, body))
            want = scenario["status_counts"]
            if want and {k: v for k, v in counts.items()} != want:
                problems.append(f"status counts: expected {want}, got {counts}")
            if step.get("expect"):
                for n, (resp, body) in enumerate(pairs, 1):
                    problems += [f"request {n}: {p}" for p in check_response(resp, body, step["expect"])]
        else:
            for n, step in enumerate(scenario["steps"], 1):
                if step.get("advance"):
                    fake.advance(step["advance"])
                    continue
                resp, body = await send(client, step["request"])
                http_log.append(log_entry(step["request"], resp, body))
                problems += [f"step {n}: {p}" for p in check_response(resp, body, step["expect"])]
    stop.set()
    await hb
    if scenario.get("min_heartbeat") and counter[0] < scenario["min_heartbeat"]:
        problems.append(f"the event loop was blocked: other tasks ran {counter[0]} times, need at least "
                        f"{scenario['min_heartbeat']} (a blocking call inside `async def`?)")
    for key, want in scenario.get("redis", {}).items():
        have = fake.d.get(key)
        if have != want:
            problems.append(f"Redis key {key!r}: expected {want!r}, found {have!r}")
    for key, want in scenario.get("redis_ttl", {}).items():
        have = fake._ttl(key)
        if have != want:
            problems.append(f"Redis TTL of {key!r}: expected {want}, found {have}")
    return problems


def run_scenario(code, scenario, timeout, index):
    fake = FakeRedis()
    CURRENT["redis"] = fake
    out, http_log, error, problems = io.StringIO(), [], None, []
    started = time.perf_counter()

    def on_alarm(signum, frame):
        raise ScenarioTimeout()
    signal.signal(signal.SIGALRM, on_alarm)
    signal.alarm(timeout)
    try:
        with contextlib.redirect_stdout(out):
            namespace = {"__name__": "lab_app"}
            exec(compile(code, "<user_code>", "exec"), namespace)
            app = namespace.get("app")
            if app is None:
                raise AttributeError("your code must define a FastAPI object called `app`")
            problems = asyncio.run(run_steps(app, scenario, fake, http_log))
    except ScenarioTimeout:
        error = {"type": "TimeLimitExceeded", "message": f"scenario took longer than {timeout}s (infinite loop?)"}
    except Exception as exc:
        error = {"type": type(exc).__name__, "message": str(exc), "traceback": traceback.format_exc()[-1500:]}
    finally:
        signal.alarm(0)
    passed = error is None and not problems
    actual = True if passed else ("; ".join(problems) if problems else f"{error['type']}: {error['message']}")
    return {"index": index, "passed": passed, "expected": True, "actual": actual, "error": error,
            "stdout": out.getvalue()[-2000:], "runtime_ms": round((time.perf_counter() - started) * 1000, 2), "http": http_log}


def main(payload_path, result_path):
    payload = json.load(open(payload_path))
    install_stubs()
    results = [run_scenario(payload["code"], sc, payload["scenario_timeout"], i) for i, sc in enumerate(payload["lab"]["scenarios"])]
    json.dump({"compile_error": None, "fatal_error": None, "results": results, "trace": None}, open(result_path, "w"))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
