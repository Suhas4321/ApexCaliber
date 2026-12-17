# WO-B05: Lab fixtures beyond FakeRedis (SQLite, faults, clock) and the legacy backend question migration (SPEC ONLY)

> **Status: written 12 Dec 2026 by Claude; not released; not started.** Three independent parts, each its own branch and commit series so they can be done in any order after WO-B01/B02 are merged:
> **§ A** harness completeness (`wo/b05a-harness`), needed by pilot 3 (WO-B04) · **§ B** SQLite / LabDB fixtures (`wo/b05b-labdb`), needed by Module 5 and the DDIA labs · **§ C** legacy question migration (`wo/b05c-archive-legacy`), needs owner yes at the dry-run stop.
> **Never touch** `backend/patternforge.db`. Dry runs happen on a copy (`scripts/migrate_*.py --db <copy>`), as in `migrate_lesson_aliases.py`.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/runner/lab_harness.py` | § A: expire flags, faults, `redis.exceptions`, `labclock`, `status_in`, `headers_match`; § B: `labdb` stub, query counting, plans, db state checks |
| `backend/app/runner/fastapi_runner.py` | allow-list additions, `create_engine` deny rule, pass new fields |
| `backend/app/content_schema.py` | `LabScenario` new fields, `Lab.schema_sql/seed_sql`, `fixtures` literal, `archived` block |
| `backend/tests/test_fastapi_lab.py` | extend (FakeRedis flags, faults, clock) |
| `backend/tests/test_lab_labdb.py` | new |
| `backend/tests/test_archive_questions.py` | new |
| `scripts/validate_content.py` | lab SQL checks (§ B), archived checks (§ C) |
| `scripts/migrate_archive_questions.py` | new: dry run on a copy, prints what would change |
| `content/curriculum.json` | § C: the six archived entries get `archived` markers |
| `content/questions/20-backend-fastapi/http-status-code-diagnostics.yaml` | § C: `archived` block |
| `content/questions/20-backend-fastapi/cors-preflight-evaluator.yaml` | § C: `archived` block |
| `content/questions/20-backend-fastapi/async-job-queue-polling.yaml` | § C: `archived` block |
| `content/questions/31-auth-security/hmac-signed-jwt-engine.yaml` | § C: `archived` block |
| `content/questions/32-fastapi-pydantic/dependency-injection-resolver.yaml` | § C: `archived` block |
| `content/questions/32-fastapi-pydantic/sync-vs-async-handler-throughput.yaml` | § C: `archived` block |
| `backend/app/routers/questions.py`, `backend/app/routers/worlds.py`, `backend/app/services/content_loader.py` | § C: list filtering, archived banner data |
| `backend/app/routers/stats.py` | § C: `total_questions` and per-citadel totals skip archived questions (so `test_archived_world_never_counts` holds); progress already earned on an archived question still counts as solved |
| `frontend/src/pages/QuestionPage.tsx`, `frontend/src/pages/PracticePage.tsx` | § C: archived banner, hide from lists (small, after mockup note) |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md`, `docs/curriculum/MASTER_PLAN.md` | status |

## Do not touch

The DSA runner files, other tracks' questions, `learning_paths.yaml` lessons (legacy **lessons** migrate with their new lessons, see 05b), the real DB.

---

## § A. Harness completeness (small, do first)

Everything here is deterministic and needs no new dependency.

### A1. FakeRedis

| Change | Spec |
| :--- | :--- |
| `expire(key, seconds, nx=False, xx=False, gt=False, lt=False)` | `nx` only if no expiry; `xx` only if has expiry; `gt`/`lt` compare with the current expiry (no expiry counts as infinite). Returns `True` if set, else `False`. At most one flag (`ValueError` otherwise, like Redis) |
| `set(..., get=False, keepttl=False)` | `get` returns the old value; `keepttl` keeps the expiry |
| `getdel(key)` | returns and removes |
| `redis.exceptions` stub module | `RedisError`, `ConnectionError(RedisError)`, `TimeoutError(RedisError)`, `ResponseError(RedisError)`; `incr` on a non-integer raises `ResponseError("value is not an integer or out of range")` |
| Not simulated (documented) | Lua `eval`, pub/sub, streams, cluster |

### A2. Fault injection (the DDIA "partial failure" lever)

New scenario field `faults: list[{command, mode, nth=1, times=1}]`:

| `mode` | Meaning |
| :--- | :--- |
| `drop` | the command is **not applied** and the call raises `redis.exceptions.ConnectionError` |
| `fail_after` | the command **is applied** but the call still raises `ConnectionError` (the response was lost) |

`nth` = start at the n-th call of that command in the scenario; `times` = how many consecutive calls fail. For a **pipeline**, a fault on any queued command name applies to the whole `execute()`: `drop` means *none* of the queued commands is applied (MULTI/EXEC atomicity), `fail_after` means all were applied. Validator: `command` must be a FakeRedis command name; at most 3 faults per scenario.
Why: it makes "INCR then EXPIRE leaves an immortal key" and "ack lost, message redelivered" **testable without timing**.

### A3. `labclock` stub module

`import labclock; labclock.now() -> float` returns the scenario's **virtual clock** (the same one as FakeRedis `now`, starting at 0.0, moved by `advance` steps). Allowed in the import allow-list. Lets learners write time-based algorithms (token bucket, leases, TTL caches) without `time.time()`; `time.time` keeps working but is not virtual, so lessons that need virtual time say so and the starter imports `labclock`.

### A4. New expectations

- `LabExpect.status_in: list[int]` (exclusive with `status`).
- `LabExpect.headers_match: dict[str, str]` header name → **regex** (`re.fullmatch`), for values with random parts (`Set-Cookie: sid=<random>; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`). Regexes ≤ 120 chars, compiled by the validator.
- `LabExpect.json_path: dict[str, Any]` is **not** added (keep the language small).

### A5. Tests

FakeRedis: each `expire` flag (6 cases incl. conflicting flags), `getdel`, `set get/keepttl`; faults: `drop` then retry works, `fail_after` leaves the key applied, pipeline `drop` applies nothing, `nth`/`times` windows; `labclock` follows `advance`; `status_in`; `headers_match` with a random cookie value.

## § B. LabDB: SQLite fixtures for Module 5 and the DDIA labs

### B1. What SQLite can and cannot teach (be honest in every lesson)

| Teachable and deterministic | Not teachable with SQLite | Where it goes |
| :--- | :--- | :--- |
| atomic `UPDATE x = x - ?` vs read-modify-write; optimistic version column; unique-constraint → 409; transaction rollback; N+1 (query counts); index use (`EXPLAIN QUERY PLAN`); covering index; migrations as plain DDL | `SELECT ... FOR UPDATE` (SQLite has none), **snapshot isolation, write skew, phantom reads** (SQLite is serializable), replication lag | `LabDB.tx` simulates read-committed + coarse locks (below); isolation levels and replicas are **WO-B06** (Appendix) |

### B2. Two facilities in one stub module `labdb`

1. **`labdb.engine` and `labdb.SessionLocal`** (real SQLAlchemy 2.x, **sync**): `create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})`, one fresh in-memory DB per scenario, `schema_sql` then `seed_sql` already applied. For lessons about sessions, ORM, N+1, indexes. SQLAlchemy asyncio is **out of scope** (needs `aiosqlite`, not installed).
2. **`labdb.tx`: an async, read-committed transaction facade** over a plain `sqlite3` connection, for concurrency labs:
   - `await labdb.fetchone(sql, params)`, `fetchall`, `execute(sql, params) -> rowcount`: each statement **yields to the event loop first** (like a network hop) and then runs atomically (autocommit).
   - `async with labdb.transaction() as tx:` → `tx.fetchone/fetchall/execute`. Statements run **at call time** against the latest committed state (Read Committed); writes are applied **atomically at commit** (the facade buffers them and applies under one lock); an exception inside the block discards them (rollback).
   - `tx.fetchone(sql, params, for_update=True)`: takes a **table-level** `asyncio.Lock` (per table named in the first `FROM`) held until the transaction ends. Documented as *coarser than PostgreSQL row locks, same shape*.
   - Optimistic locking works naturally: `UPDATE ... WHERE id=? AND version=?` and check `rowcount`.
   - `labdb.stats`: `{queries, reads, writes, commits, rollbacks}` per scenario, also exposed to scenarios.
3. Both share the same in-memory database file per scenario (`engine` is created on the same `sqlite3` connection via a `creator`), so a scaffold may mix them. Fresh per scenario.

### B3. Schema and scenario additions

| Where | Field | Rule |
| :--- | :--- | :--- |
| `Lab` | `fixtures` literal gains `"sqlite"` | |
| `Lab` | `schema_sql: str`, `seed_sql: str` | required if `sqlite` fixture; executed by the validator (must run on an empty in-memory DB); statements limited to `CREATE TABLE/INDEX`, `INSERT` |
| `LabScenario` | `db_expect: [{sql, rows}]` | `sql` must be a single `SELECT`; `rows` compared as lists of lists after the scenario |
| `LabScenario` | `max_queries: int` | the total `labdb.stats.queries` (all statements incl. ORM lazy loads) must be ≤ this; the **N+1 detector** |
| `LabScenario` | `query_plan: [{sql, contains}]` | runs `EXPLAIN QUERY PLAN <sql>` after the steps; the plan text must contain `contains` (e.g. `USING COVERING INDEX idx_orders_cust_date`) |
| `LabScenario` | `min_queries`? | **not added**; only upper bounds are meaningful |

Problems list (`problems[]`, WO-B03): new kinds `db_rows` (`sql`, `expected`, `actual`), `max_queries` (`limit`, `actual`), `query_plan` (`sql`, `contains`, `plan`).

### B4. Runner and security changes

- Allow-list adds `sqlalchemy`, `labdb`, `labclock`. **Still denied:** `sqlite3`, `aiosqlite`, `os`.
- New AST rule in `check_source` (not a lab rule): **calling `create_engine` or `sqlite3.connect` is a `SecurityError`** ("use `labdb.engine`"), so a learner cannot open a file database in the temp dir.
- `text()` SQL is allowed; `ATTACH DATABASE`, `PRAGMA` and `load_extension` strings are rejected by a **statement guard** wrapped around `labdb` and the engine (`sqlalchemy.event.listens_for(engine, "before_cursor_execute")` raises on those keywords).
- All of it stays in the same subprocess with the same rlimits; local only (hosted refuses all runs).

### B5. Validators

`validate_content.py`: the reference passes; for build labs each slot is needed (existing rule); `schema_sql` + `seed_sql` run; every `db_expect.sql` is a single SELECT; `query_plan.contains` appears in the **reference's** plan and is **absent** from the starter's plan (so the plan check is not vacuous); `max_queries` is ≥ the reference's count and < the broken code's (N+1 labs).

### B6. Tests (`test_lab_labdb.py`)

Engine isolation per scenario; seed applied; ORM N+1 counted (`1 + N` vs `2` with `selectinload`); plan check passes with the index and fails without; tx facade: lost update reproduced with read-modify-write across awaits (two concurrent requests, limit 50,000, each 30,000: both approved), fixed by atomic UPDATE (exactly one 201, one 409), by optimistic version (same), by `for_update=True` (same); rollback discards writes; `create_engine`/`sqlite3` imports rejected; `PRAGMA` guard; 5 repeated runs identical.

### B7. Labs this unlocks (see 05b for the full list)

M5: `session-per-request`, `indexes-btree-lsm` (plan checks), `n-plus-one` (`max_queries`), `transactions-acid` (rollback), `lost-update` (**Fintech Loan Disbursement and Credit-Limit**, with the three fixes above); M7: `cache-aside` DB-hit counts; M9: `outbox` (row + outbox row in one transaction; relay).

## § C. Legacy backend question migration (policy D12)

**Source of truth:** blueprint `05_FASTAPI_AND_INFRA.md` § 3.1, owner approval 12 Dec 2026 ("archive the 6 old puzzles"). Verified on disk 12 Dec: the folder `content/questions/20-backend-fastapi/` holds **6 files, but only 3 of them are on the archive list**; the other 3 archive targets live in `31-auth-security/` and `32-fastapi-pydantic/`. The 6 files in folder 20 are not "the 6 to archive". This order follows the blueprint list (12 backend questions, 6 archive, 6 keep).

| Question | World | Action | Redirect lesson (new id, see 05b) |
| :--- | :--- | :--- | :--- |
| `http-status-code-diagnostics` | W20 | **archive** | `backend-m1-status-codes` |
| `cors-preflight-evaluator` | W20 | **archive** | `backend-m1-cors-preflight` |
| `hmac-signed-jwt-engine` | W31 | **archive** (hand-rolled crypto is an anti-pattern) | `backend-m6-sessions-and-tokens` |
| `dependency-injection-resolver` | W32 | **archive** | `backend-m3-depends-tree` |
| `sync-vs-async-handler-throughput` | W32 | **archive** | `backend-m4-def-vs-async-def` |
| `async-job-queue-polling` | W33 | **archive** (duplicate of `http-202-polling-backoff`) | `backend-m9-background-tasks-202` |
| `idempotency-key-store` | W20 | keep, "Learn first" → | `backend-m8-idempotency-keys` |
| `jwt-auth-role-guard` | W31 | keep → | `backend-m6-authz-rbac` |
| `refresh-token-rotation-reuse` | W31 | keep → | `backend-m6-refresh-rotation` |
| `pydantic-payload-validator` | W32 | keep → | `backend-m2-validators` |
| `http-202-polling-backoff` | W33 | keep → | `backend-m9-background-tasks-202` |
| `redis-sliding-window-rate-limiter` | W34 | keep → | `backend-m8-redis-rate-limiter` |

### C1. How "archived" works without a database migration

The `questions` table has no status column and `sync_content` never deletes (ghost rows). A new column would need an ALTER on the real DB, which the project has no mechanism for. So:

- `QuestionContent` gains `archived: {reason: str, redirect_lesson: str, since: "YYYY-MM-DD"} | None` (stored in the question's `content` JSON, which the seed upserts on every start).
- Validator: `redirect_lesson` must be a real lesson id (live v3 lesson or a lesson in the plan registry), `since` is a date, the question still passes its own tests (archived ≠ broken).
- **Lists** (`/api/worlds`, practice page, world counters, mixed review, daily quest, search palette) exclude archived questions; `GET /api/questions/{slug}` still works and returns `archived`, so old links and progress pages do not 404. The page shows a banner "This puzzle was replaced by a lesson and lab: <title>" with the link; running stays allowed.
- Counters: worlds report `question_count` without archived; a world whose count reaches 0 keeps `status: live` (W20 still has `idempotency-key-store`; W33 keeps `http-202-polling-backoff`).
- **Progress rows are never touched.** A learner who solved an archived puzzle keeps the credit; stats pages still count it.
- **Kept labs:** `lesson_requires` unchanged; the "Learn first" link comes from the existing challenge→lesson mapping in `learning_paths.yaml` (`challenges: [{slug, requires}]`) and is shown as an **offer**, not a lock (same rule as DSA). The new lab pairs (B04 and 05b) do **not** replace these six keepers; both coexist, the old ones are build labs in world 20 to 34.

### C2. Dry run and STOP

`scripts/migrate_archive_questions.py --db <copy of the real DB>`:
1. copies nothing itself (the caller passes a **copy**); refuses the real DB path;
2. loads content, applies `sync_content` to the copy, prints per question: archived yes/no, progress rows present (count by user), world counts before/after;
3. exits non-zero if any archived question has `redirect_lesson` that does not exist.

**STOP for owner yes** before the backend restart (the real DB is only changed by the app's startup sync). Rollback = restore the pre-run backup the owner or Claude makes first (as in the DBMS migration: `backend/patternforge.before-<tag>.db`).

### C3. Test updates to expect

`test_api.py`, `test_learning_paths.py`, `test_dsa_switch.py` assert specific ids and counts for questions and worlds; list the exact lines that change in the report, and update them in the **same commit** (HANDOFF § 6, CLAUDE.md rule 3). New `test_archive_questions.py`: archived hidden from lists, still fetchable, progress kept, banner data present, counts correct, redirect lesson exists, an archived puzzle still passes its own reference.

## Acceptance (per part, when released)

```bash
cd backend && $PY -m pytest -q                                   # all pass
$PY scripts/validate_content.py <touched slugs>                  # 0 failed
$PY scripts/validate_curriculum.py | tail -1                     # OK
$PY scripts/migrate_archive_questions.py --db /tmp/copy.db       # § C only: prints 6 archived, 0 progress rows lost
```

## Open items for the owner

1. § B: accept that isolation levels, write skew and replication are **WO-B06** (needs a purpose-built simulator) and that SQLite labs teach the rest honestly?
2. § C: confirm the 6 archives listed above (the folder-20 mismatch is the reason to ask).
3. § C: archived puzzles stay **runnable** behind a banner (default) or become read-only?

## Appendix: WO-B06 preview (not part of this order): isolation and replica fixtures

Needed by `backend-m5-write-skew-isolation` and `backend-m5-replication-read-your-writes` (05b). A pure-Python **MVCC mini engine** (`labdb.mvcc`) with modes `read_committed`, `snapshot`, `serializable` (detect read-write conflicts, abort one transaction with a serialization error), validated against the **same 5 × 4 outcome matrix the TypeScript `IsolationTimeline` tests use (Hermitage)**; and a **leader/follower pair** with a lag measured in commits (`labdb.replica.lag = N`, follower applies leader commits `N` behind; `labdb.stats` counts reads per node). Scenario steps `advance`/`replicate: N` move time. Design and tests belong in their own order after the pilot.
