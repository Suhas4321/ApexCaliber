# WO-B02: `fastapi_lab` runner and FakeRedis

> **Status: built by Claude 12 Dec 2026, commit `137bd1a`, branch `wo/b01-fastapi-lab` (unmerged).** Plan: [`05a`](../curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md) § 3. Schema it runs: [WO-B01](./WO-B01-lab-schema-validators.md).
> **Work-Order trailer:** `Work-Order: WO-B02`. **Base for the gate:** `c2ac65d` (the WO-B01 commit).
> **Local only.** `routers/questions.py` already answers 503 for every run in `app_mode == "hosted"`; the new runner inherits that. Same "resource limits, not a sandbox" level as `python_runner.py`.

## Goal

Run a learner's FastAPI app against the declarative scenarios of WO-B01 and report per-check results in the same shape as the other runners, with no sockets, no wall-clock assertions and no new pip dependency.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/fastapi_runner.py` | Parent side: static checks, subprocess launch, rules |
| `backend/app/runner/lab_harness.py` | Child side: scenario execution, FakeRedis, stubs |
| `backend/app/runner/dispatcher.py` | One branch: `runner_type == "fastapi_lab"` |
| `backend/tests/test_fastapi_lab.py` | 26 tests (runner + schema) |
| `docs/HANDOFF.md` | status |
| `docs/curriculum/MASTER_PLAN.md` | status |
| `docs/curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md` | "Built" section |

## Do not touch

`python_runner.py`, `harness.py`, `practical_runner.py` (only imported from), `sql_runner.py`, routers, frontend, `content/**`.

## What was built

### Parent: `fastapi_runner.py`

1. **`check_source(code)`**: AST pass before anything runs. Returns a `compile_error`-shaped dict (`SyntaxError` or `SecurityError`, with line) or `None`.
   - **Import allow-list** (`ALLOWED_IMPORTS`): `fastapi starlette pydantic annotated_types anyio asyncio httpx http redis requests typing typing_extensions dataclasses datetime decimal enum functools itertools collections contextlib json re math time uuid hashlib hmac secrets base64 logging abc __future__`. Everything else (`os`, `socket`, `subprocess`, `sqlite3`, `sqlalchemy`, relative imports…) is a `SecurityError`. `http.client`, `http.server`, `http.cookiejar` are denied even though `http` is allowed (`HTTPStatus` is useful).
   - Reuses `PRACTICAL_FORBIDDEN_BUILTINS` (`open eval exec compile input breakpoint`) and `PRACTICAL_FORBIDDEN_DUNDERS`; adds `__import__ globals locals vars`.
2. **Rules** (`RULES`, run in the parent on the AST, reported as extra results after the scenarios, in `lab.rules` order):
   - `blocking_call_in_async`: inside an `async def` (not descending into nested plain `def`/`lambda`, which may go to a thread): `time.sleep`, `requests.*`, `urllib.*`, sync `httpx.get/post/put/delete/patch/request/head/stream`.
   - `cors_wildcard_credentials`: `CORSMiddleware(...)` or `add_middleware(CORSMiddleware, ...)` with literal `allow_origins` containing `"*"` **and** literal `allow_credentials=True`.
3. **`run_fastapi_lab(code, lab)`**: writes `payload.json` to a temp dir, starts `python -I lab_harness.py` with the same machinery as `python_runner.py` (`_limits`: RLIMIT_AS/CPU/FSIZE/NOFILE, `setsid`; env `PATH`, `PYTHONHASHSEED=0`; process-group kill; `_fatal` for timeouts). Wall timeout = `3 × (scenarios + 1) + 5` seconds. Returns `{compile_error, fatal_error, results[], trace: None}`.

### Child: `lab_harness.py`

- Self-contained (no `app.*` import: under `-I` the script folder is not on `sys.path`).
- **Per scenario, from scratch:** a fresh `FakeRedis`, then `exec` of the learner's code in a new namespace, so no state leaks between scenarios. The code must define `app`; otherwise the scenario fails with "your code must define a FastAPI object called `app`".
- Requests: `httpx.AsyncClient(transport=httpx.ASGITransport(app, raise_app_exceptions=False))`, base URL `http://lab`. An exception in a handler becomes a **500 response**, not a crash. **Lifespan events are not run.**
- `concurrent: N` fires the single request step N times with `asyncio.gather`. A heartbeat task counts event-loop turns during the whole scenario (`min_heartbeat` is checked against it).
- Per-scenario hard stop: `signal.alarm(3)` raising a `BaseException` subclass, so a blocking infinite loop is cut and reported as `TimeLimitExceeded` for that scenario only.
- Result per scenario: `{index, passed, expected: true, actual: true | "problem; problem", error, stdout (last 2000 chars), runtime_ms, http: [{method, path, status, headers, body (≤ 1500 chars)}]}`.
- Failure messages are plain: `step 2: expected status 201, got 200`, `status counts: expected {...}, got {...}`, `body must not contain the field 'password_hash'`, `the event loop was blocked: other tasks ran 3 times, need at least 100`, `Redis key 'c': expected '3', found '10'`.

### FakeRedis (in the harness)

- Every command yields once (`await asyncio.sleep(0)`) **before** it runs, then runs atomically: like a network hop, so races are real and **deterministic**.
- Commands: `get set(ex, px, nx, xx) incr incrby decr expire ttl delete exists zadd zremrangebyscore zcard ping`; `pipeline()` queues commands (not awaited, like `redis.asyncio`) and `execute()` runs them together atomically; `async with r.pipeline() as p` works. `eval` raises `NotImplementedError("Lua scripts are not simulated…")`.
- **Virtual clock:** `now` starts at 0; scenario step `advance: N` moves it; keys expire lazily on access. `ttl` = −2 missing, −1 no expiry, else seconds left (ceil).
- Stubs put into `sys.modules`: `redis` / `redis.asyncio` (`Redis`, `StrictRedis`, `from_url` all hand out the scenario's FakeRedis; `decode_responses` honoured), and `requests` (every verb does `time.sleep(0.05)` and returns a dummy 200), so a "vibe-coded" blocking call actually blocks.

### Dispatcher

`run_fastapi_lab(code=code, lab=content["lab"])` when `runner_type == "fastapi_lab"`; it ignores `tests`/`spec`. Results are index-aligned with the generated `tests` (scenarios first, then rules).

## Spike numbers behind the design (12 Dec 2026, re-run in tests)

| Probe | Result |
| :--- | :--- |
| 3 concurrent requests, `async def` + `time.sleep` | heartbeat **3** (every run) |
| same, `async def` + `await asyncio.sleep`, and `def` + `time.sleep` | about **15,000** |
| 10 concurrent, limit 3, GET-then-SET | **10** pass (bug) |
| 10 concurrent, limit 3, INCR + EXPIRE on first hit | **3** pass, TTL 60 |
| runner start-up | about **0.5 s** per run for 1 or 5 trivial scenarios (3 runs each) |

## Edge cases and decisions

- Heartbeat rule of thumb: starved if `< 100` (wide margin: 3 vs ~15,000). The handler in the spike still sleeps 50 ms; a future version may use an `Event` to avoid any sleep.
- A **`def`** handler (threadpool) is a valid answer to a starvation scenario; scenarios must not demand `async def` unless the lesson is about `await`.
- Learner code can create threads or spawn event loops; limits are rlimits only (documented non-sandbox).
- `sqlalchemy`, `sqlite3`, Lua, real Redis, real network: **not** available. Added in [WO-B05](./WO-B05-sqlite-fixture-and-legacy-migration.md) (sqlite, faults); Lua stays out.

## Acceptance

```bash
cd backend && $PY -m pytest tests/test_fastapi_lab.py -q     # 26 passed
cd backend && $PY -m pytest -q                               # 158 passed (132 before WO-B02 + 26)
$PY scripts/validate_prep_sets.py | tail -1                  # 1 checked · 0 failed  (unchanged)
```

Tests include: scenario pass/fail messages; `json_lacks` + header checks; missing `app`; 500 handling; blocking vs non-blocking heartbeat; Redis race caught (10 vs 3, two runs identical); fake clock; both rules with a negative case (nested `def` is allowed); 10 forbidden snippets (`import os/socket/subprocess/sqlite3`, `http.client`, relative import, `open`, `eval`, `__import__`, `__globals__`); infinite loop cut; dispatcher routing; 6 schema and lesson-field tests.

## Report back

Commit `137bd1a`; test counts; the limits above; what is not simulated (Lua, sqlite, lifespan).
