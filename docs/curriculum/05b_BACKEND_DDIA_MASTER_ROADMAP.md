# Backend and DDIA master roadmap (PLAN ONLY)

> **Update 13 Dec 2026:** § 4 uses **first-edition** chapter numbers; the 2nd edition renumbers them (see [06](./06_DBMS_AND_DDIA_2E_PLAN.md) Appendix B). Tags (`tracks`, `day`, `patterns`, `ddia`) and the six pattern names moved to the new registry ([06](./06_DBMS_AND_DDIA_2E_PLAN.md) § 3 and § 5) (owner approved D1 and D5 on 13 Dec 2026; WO-D01 made the edit).

> **Status:** written 12 Dec 2026 by Claude. **No content, code or UI exists for anything below** except what [05a](./05a_FASTAPI_ACTIVE_LOOP_PLAN.md) lists as built (schema + runner, branch `wo/b01-fastapi-lab`).
> **Extends** [05a](./05a_FASTAPI_ACTIVE_LOOP_PLAN.md) (the 4-step loop and the `fastapi_lab` runner) and the blueprint [05_FASTAPI_AND_INFRA.md](./05_FASTAPI_AND_INFRA.md) (ids, Infra split D6, archive policy D12). Where this file and the blueprint disagree on lesson ids or module order, **this file wins** (owner approved the 10-module re-cut on 12 Dec 2026).
> **Work orders that implement it:** [WO-B03](../work-orders/WO-B03-lab-ux-and-mastery-gate.md), [WO-B04](../work-orders/WO-B04-pilot-three-lessons.md), [WO-B05](../work-orders/WO-B05-sqlite-fixture-and-legacy-migration.md), and the ladder in § 8.
> **Decisions in force (owner, 12 Dec 2026):** local-only `fastapi_lab`; Modules 6 to 10 as inferred; Infra stays its own track (D6); archive the 6 old puzzles (D12); a lesson is **mastered only when its transfer lab passes**; pilot of 3 lessons, then a review stop.

---

## 1. Principles

1. **The 4-step loop** (05a § 2) for every Tier A/B lesson: mental model + lifecycle stage → annotated worked example (Domain A) + docs card → transfer lab (Domain B, `# TODO` slot of 15 to 30 lines) → "Debug the vibe-coded PR" (Domain C). Tier C lessons are short reference cards with no labs.
2. **Three domains per lesson, never the same:** A (worked example) ≠ B (transfer) ≠ C (broken PR). Pool: e-commerce checkout and inventory, fintech wallet and loans, healthcare appointments and clinic, multi-tenant SaaS, logistics and shipments. Enforced for A ≠ B and A ≠ C by `validate_curriculum.check_labs`; B ≠ C by authoring rule.
3. **DDIA as failure drills, not reading:** each DDIA idea appears as a bug the learner must reproduce or prevent (lost update, N+1, stale read after write, immortal lock, duplicate delivery), checked by a deterministic scenario. No scenario uses wall-clock timing.
4. **Honest fixtures:** SQLite is serializable and has no `FOR UPDATE`; Redis Lua is not simulated; our "Read Committed" facade is a model. Every lab that relies on a model says so in its lesson (WO-B05 § B1).
5. **One registry, many views:** one canonical lesson registry feeds the 7-day fast-track, the 30-day full track and six pattern views. Progress is stored per lesson and per lab once; views are filters (§ 5, § 6).
6. **Honesty:** every number in a lesson is run (`python3 -I` or the lab runner) and dated; stories are labelled `illustrative`; docs signatures are fetched from the official page before merge; no claim about what DDIA says beyond a topic reference (see § 4 note on editions).

## 2. Modules (10) and folders

Track id `backend`, lesson ids `backend-mN-<slug>`, files `content/backend/<folder>/<slug>.lesson.yaml`, lab questions `content/questions/47-fastapi-labs/<slug>.yaml`.

| # | Module | Folder | Lessons | Lifecycle stages covered | Fixtures needed |
| :-: | :--- | :--- | :-: | :--- | :--- |
| 1 | HTTP, ASGI, status codes, CORS | `m1-http` | 4 | routing, middleware, server | none |
| 2 | Schemas and validation (Pydantic v2) | `m2-schemas` | 4 | validation, serialization | none |
| 3 | Dependency injection and layers | `m3-di-layers` | 4 | dependencies, handler | `fake_redis` (some) |
| 4 | Asyncio and concurrency | `m4-asyncio` | 4 | handler | none |
| 5 | Persistence, indexes, transactions, DDIA core | `m5-persistence` | 8 | transaction | `sqlite` (LabDB), later MVCC + replica |
| 6 | Auth and security | `m6-auth-security` | 4 | dependencies, middleware | `fake_redis` |
| 7 | Caching and Redis | `m7-caching` | 3 | handler | `fake_redis`, `sqlite` |
| 8 | Rate limiting, idempotency, distributed faults | `m8-rate-limit-idempotency` | 4 | middleware, handler | `fake_redis` + faults + `labclock` |
| 9 | Background jobs, queues, delivery guarantees | `m9-background-queues` | 3 | handler | `fake_redis`, `sqlite` |
| 10 | Testing, observability, serving | `m10-testing-serving` | 2 | server, middleware | none |
| | **Total** | | **40** | | |

**Tier A cap:** the blueprint allows at most 4 Tier A lessons for the backend track: `backend-m1-cors-preflight`, `backend-m4-def-vs-async-def`, `backend-m6-refresh-rotation`, `backend-m8-rate-limit-algorithms` (each needs one new simulator, § 8). The DDIA lessons ship as **Tier B** and use `see_also` to the existing **BPlusTreeSimulator** and **IsolationTimeline** of the DBMS track. The owner may lift the cap later.

## 3. Lesson table (40 lessons)

Columns: **Tier** · **Stage** (lifecycle) · **Domain A** worked example · **Domain B** transfer `# TODO` · **Broken PR (Domain C)** planted defects · **DDIA** topic · **Pattern** (primary; also) · **Tracks** (`F` = 7-day fast-track with day, `P` = 30-day full track; all lessons are in the full track).
Domain names: E = e-commerce checkout and inventory, W = fintech wallet, L = fintech loans and credit, H = healthcare, S = multi-tenant SaaS, G = logistics.
Pattern codes: **API** api-contracts-security, **ASY** async-event-loop, **STO** storage-indexing, **TXN** transactions-concurrency, **CAC** caching-rate-limiting, **QFT** queues-fault-tolerance.
`(pilot)` = specified in WO-B04. `needs` = fixture beyond the shipped runner.

### Module 1: HTTP, ASGI, status codes, CORS

| id | Tier · stage | A (E) | B (transfer) | Broken PR | Pattern · tracks |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m1-http-semantics` | B · routing | cart: `PUT` replaces, `POST` adds, `PATCH` edits | H: appointment `PUT` full replace vs `PATCH` reschedule, 200/204/404 | a `GET /orders/{id}/cancel` that changes state; `POST` create returns 200 | API · F1 |
| `backend-m1-status-codes` | B · handler | place order: 201 + `Location`, 409 on stock conflict, 404 | S: invite a member: 201, 409 already member, 403 wrong role, 422 bad email | every error is `200 {"error": ...}`; domain error becomes 500 | API · F1 |
| `backend-m1-cors-preflight` (A, `CorsPreflightSimulator`) | A · middleware | storefront SPA with cookies: explicit origins, credentials | H: patient portal: allowed origins, `expose_headers: X-Total-Count`, `max_age`; scenarios send `OPTIONS` with `Origin` + `Access-Control-Request-Method` | `allow_origins=["*"]` + `allow_credentials=True`; custom header not in `allow_headers` | API · F1 |
| `backend-m1-asgi-lifecycle` | B · server | request-id + `Server-Timing` middleware | G: shipment API: keep a valid incoming `X-Request-ID` or make one, echo it on **every** response including errors | middleware returns early without calling the next app on one path; header missing on the 500 path | ASY · P |

### Module 2: Schemas and validation

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m2-dto-separation` | B · validation | product: `Create`, `Update`, `InDB`, `Out` | L: loan application: client may not set `status` or `approved_amount` | `Update` model reuses `Create` (PATCH needs every field); `id` accepted from the client | | API · F2 |
| `backend-m2-response-model` (pilot) | B · serialization | customer profile hides `password_hash` | W: wallet create/get, `Location`, 422 on negative balance | `Out` inherits `InDB`; new route without `response_model`; create returns 200 | | API · F2 |
| `backend-m2-validators` | B · validation | coupon: `ge/le`, start < end (`model_validator`) | L: loan: `term_months` limits depend on `amount`; custom 422 body | validator raises `HTTPException`; `str` field accepts `"true"` silently | | API · F2 |
| `backend-m2-schema-evolution` | B · validation | product v1 → v2 adds `currency` with a default | W: statement endpoint: rename `amount` → `amount_minor`, add `fees`; old (v1) and new (v2) clients both work | rename without alias (v1 clients get 422); `extra="forbid"` on a request model rejects a newer client's extra field | **ch4** backward/forward compatibility | API · P |

### Module 3: Dependency injection and layers

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m3-depends-tree` | B · dependencies | `get_cart` → `get_token` sub-dependency, per-request cache | S: `get_tenant` → `get_repo(tenant)`; scaffold counts how often each runs | `Depends(get_db())` (called); one global session shared by requests | | API · F3 |
| `backend-m3-yield-dependencies` | B · dependencies | DB session per request, closed after | H: unit of work: commit on success, rollback on error; scaffold exposes `/_stats` (opened/closed/committed) | session created at import time; commit before the response can fail; not closed on exception | | API · F3 |
| `backend-m3-layers-router-service-repo` | B · handler | inventory reserve: router → service → repo | W: fee calculation lives in the service, not the route | SQL and business rules inside the route; repository raises `HTTPException` | | API · P |
| `backend-m3-pagination-filtering` | B · dependencies | product list: `limit`/`offset` dependency | G: shipments by cursor `(created_at, id)`, stable order | unbounded `limit`; offset paging on an unordered query | **ch3** seek (keyset) vs offset on an index | API; STO · P |

### Module 4: Asyncio and concurrency

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m4-def-vs-async-def` (pilot, Tier B now, A when the simulator exists) | A/B · handler | stock lookup: 4 variants | H: availability: `gather` + `to_thread` + timeout 504 | `requests.get` in `async def`; wildcard CORS with credentials; sequential awaits | | ASY · F3 |
| `backend-m4-gather-timeouts-partial-failure` | B · handler | product page fan-out (price, stock, reviews) | G: ETA from three carriers: `gather(return_exceptions=True)` + per-call timeout, answer with `warnings` | one carrier failure fails the whole page; no timeout on an outbound call | **ch8** partial failures, timeouts | ASY; QFT · F3 |
| `backend-m4-async-http-client` | B · handler | payment gateway call, shared `AsyncClient` | W: KYC provider call: timeout, retry only idempotent calls | new `AsyncClient()` per request, never closed; no timeout | ch9 | ASY · P |
| `backend-m4-threadpool-limits` | C · handler | reference card: threadpool size, `to_thread`, CPU-bound work → worker (no labs) | | | | ASY · P |

### Module 5: Persistence, indexes, transactions (DDIA core)

| id | Tier · stage | A | B (transfer) | Broken PR | DDIA | Pattern · tracks | needs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m5-session-per-request` | B · transaction | E: orders with a SQLAlchemy session per request | H: appointments CRUD, commit boundary, `expire_on_commit` | shared session across requests; commit in a loop; no rollback | | STO · F4 | `labdb.engine` |
| `backend-m5-indexes-btree-lsm` | B · transaction | E: `orders` by customer and date → composite index `(customer_id, created_at)` | G: shipments `(carrier, status, updated_at)`: leftmost prefix, covering index; assertion is the **query plan** | index on a low-cardinality column; function on the indexed column (`lower(email)`); `LIKE '%x'` | **ch3** B-tree vs LSM, write amplification (concept only; the number in the lesson is computed in Python) | STO · F4 | `labdb.engine`, `query_plan` |
| `backend-m5-n-plus-one` | B · transaction | E: orders with items, `selectinload` | H: doctors with appointments, `max_queries` | lazy load inside the serializer loop | ch4 (access cost) | STO · F4 | `max_queries` |
| `backend-m5-transactions-acid` | B · transaction | E: reserve stock + create order atomically | W: wallet transfer: debit and credit in **one** transaction, rollback on insufficient funds → 409 with no partial change | two separate commits (debit committed, credit fails) | **ch7** atomicity | TXN · F5 | `labdb.tx` |
| `backend-m5-lost-update-locking` | B · transaction | E: last item oversold (two buyers, stock 1) | **L: Fintech Loan Disbursement and Credit-Limit**: limit 50,000, two concurrent disbursements of 30,000: exactly one 201, one 409; fix by atomic `UPDATE`, optimistic `version`, or `for_update` | read-modify-write across an `await`; `version` read but never checked | **ch7** lost update; pessimistic vs optimistic | TXN · F5 | `labdb.tx` |
| `backend-m5-write-skew-isolation` | B · transaction | H: two on-call doctors both go off duty (rule: at least one on call) | **L: credit-line group**: two lines of one customer, rule "drawn across lines ≤ 50,000"; both requests read the sum, each writes its own line | check-then-insert without a lock; `READ COMMITTED` assumed to be enough | **ch7** write skew; read committed vs snapshot vs serializable | TXN · P | **MVCC (WO-B06)** |
| `backend-m5-replication-read-your-writes` | B · transaction | E: address change then immediate read shows the old address | W: **KYC status**: submit → `pending`; the next read must show `pending`, not `none` | read always from the replica; no "min version" token | **ch5** leader/follower lag, read-your-writes, monotonic reads | STO; TXN · P | **replica (WO-B06)** |
| `backend-m5-migrations-expand-contract` | C · transaction | reference card: Alembic, expand/contract, zero-downtime (no labs) | | | ch5 schema evolution in the database | STO · P | |

### Module 6: Auth and security

| id | Tier · stage | A (E) | B (transfer) | Broken PR | Pattern · tracks | needs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m6-sessions-and-tokens` | B · dependencies | storefront login: opaque session in Redis, cookie flags | S: login, `Set-Cookie` (`HttpOnly; Secure; SameSite=Lax; Max-Age`), logout deletes the session; tokens explained (JWT as reference, **no hand-rolled signing**) | session id in the URL; cookie without `HttpOnly`; no expiry | API · F6 | `fake_redis`, `headers_match` |
| `backend-m6-authz-rbac-idor` | B · dependencies | E: `GET /orders/{id}` owner only | S: invoices: tenant isolation + admin role, 403 vs 404 | no ownership check (IDOR); role read from the request body | API · F6 | |
| `backend-m6-refresh-rotation` (A, `TokenRotationSimulator`) | A · middleware | E: access + refresh tokens, rotation | W: mobile app: reuse of an old refresh token revokes the whole family | refresh token not rotated; reuse not detected | API · F6 | `fake_redis` |
| `backend-m6-csrf-and-secure-headers` | B · middleware | E: cookie-auth checkout, `SameSite`, CSRF token | H: patient portal: state change needs `X-CSRF-Token` equal to the cookie, constant-time compare | state change on `GET`; `==` compare; token not tied to the session | API · P | |

### Module 7: Caching and Redis

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks | needs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m7-cache-aside` | B · handler | product page: read-through, TTL, invalidate on write | H: formulary lookup: second read does not touch the DB (counter), a write invalidates | no invalidation; caches 404s; key lacks the tenant (cross-tenant leak) | ch6 stale reads | CAC · F6 | `fake_redis` |
| `backend-m7-stampede-and-ttl` | B · handler | flash-sale product: 10 concurrent misses → 1 load | W: FX rate cache: single-flight with `SET NX` | no lock; identical TTLs expire together | | CAC · P | `fake_redis` |
| `backend-m7-redis-data-model` | C · handler | reference card: types, atomic ops, eviction (no labs) | | | | CAC · P | |

### Module 8: Rate limiting, idempotency, distributed faults

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks | needs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m8-rate-limit-algorithms` (A, `RateLimiterSimulator`) | A · middleware | E: fixed window per IP | W: token bucket per API key with burst, driven by `labclock` | window-edge double burst; real `time.time()` used | | CAC · F6 | `labclock` |
| `backend-m8-redis-rate-limiter` (pilot) | B · middleware | E: `POST /checkout` 5 per minute, atomic pipeline | W: transfers 3 per minute, `Retry-After`, burst of 10 → exactly 3, a dropped `EXPIRE` must not lock the account | `get`/`set`; key without tenant; 429 without `Retry-After` | ch9 partial failure | CAC; QFT · F7 | faults |
| `backend-m8-idempotency-keys` | B · handler | E: checkout with `Idempotency-Key` | W: transfer: same key + same body → replay of the stored response; same key + other body → 422; **concurrent same key → one execution** | key checked after the side effect; response not stored; in-progress state missing | **ch8, ch11** duplicate requests, exactly-once effect | QFT; CAC · F7 | `fake_redis` |
| `backend-m8-locks-leases-fencing` | B · handler | E: nightly stock job takes a lock | W: payout worker: lease expires while paused (`advance`), second worker takes over, **fencing token** makes the stale write fail | lock without TTL; release deletes someone else's lock | **ch8, ch9** unreliable clocks, fencing tokens | TXN; QFT · P | `fake_redis`, `labclock` |

### Module 9: Background jobs, queues, delivery guarantees

| id | Tier · stage | A (E) | B (transfer) | Broken PR | DDIA | Pattern · tracks | needs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `backend-m9-background-tasks-202` | B · handler | invoice email: `BackgroundTasks` vs a queue; 202 | H: report generation: `POST` → 202 + `Location`, `GET` pending → done (scaffold route `/_test/drain` runs the jobs) | long work inside the request; 200 instead of 202; no status resource | | QFT · P | |
| `backend-m9-retries-dlq-at-least-once` | B · handler | E: order-confirmation emails | W: payout consumer: message delivered twice → one payout; 3 failures → dead-letter queue; ack **after** the effect | ack before processing; unbounded retries; poison message loops | **ch11** at-least-once, idempotent consumers, DLQ | QFT · F7 | `fake_redis`/queue scaffold |
| `backend-m9-transactional-outbox` | B · handler | E: "order placed" event | W: "transfer completed" event: row + outbox row in **one** transaction, relay, consumer de-duplicates by event id | publish after commit in the request (dual write); relay marks "sent" before publishing | **ch11** dual writes, change capture | QFT; TXN · P | `labdb.tx` |

### Module 10: Testing, observability, serving

| id | Tier · stage | Content | Pattern · tracks |
| :--- | :--- | :--- | :--- |
| `backend-m10-testing-and-overrides` | C · dependencies | reference card: `pytest` + `TestClient`, `dependency_overrides`, fixtures (cannot run `pytest` inside labs; no labs) | API · P |
| `backend-m10-observability-and-serving` | C · server | reference card: structured logs, request ids, metrics, health/readiness, Uvicorn/Gunicorn workers, graceful shutdown (links to the Infra track) | QFT · P |

**Counts:** 40 lessons = 35 with labs (Tier A/B, 70 labs) + 5 reference cards (Tier C: `threadpool-limits`, `migrations-expand-contract`, `redis-data-model`, `testing-and-overrides`, `observability-and-serving`). Tier A: 4. Pattern totals: API 16, ASY 5, STO 4, TXN 5, CAC 5, QFT 5 (primary).

## 4. DDIA integration map

**Edition note (fixed 13 Dec 2026, WO-D01):** chapter numbers below are **second edition** numbers, checked against the printed table of contents of the 2nd edition (Feb 2026). Earlier drafts used first-edition numbers; the mapping is in [06](./06_DBMS_AND_DDIA_2E_PLAN.md) Appendix B. Cite by **topic**, check the owner's edition before writing "Chapter N" anywhere learners see it. Lessons never quote the book; they teach the idea, name the topic, and link the book as a resource (resource limit: 2 per lesson).

| DDIA topic | Backend failure drill (what the learner reproduces or prevents) | Lessons | Fixture |
| :--- | :--- | :--- | :--- |
| **Ch 4 Storage and indexing:** B-tree vs LSM-tree, composite and covering indexes, write amplification | Query plan must show a covering index; function on an indexed column defeats it; `max_queries` catches **N+1**; keyset pagination vs offset | `m5-indexes-btree-lsm`, `m5-n-plus-one`, `m3-pagination-filtering` | `labdb.engine`, `query_plan`, `max_queries`. LSM and write amplification are **concept + computed example** (Python figure), not a lab: SQLite is a B-tree engine |
| **Ch 5 Encoding and evolution:** backward and forward compatibility | v1 client sends the old field after a rename (must still work); a newer client sends an unknown field (must not break); response keeps the legacy field during a deprecation window | `m2-schema-evolution`, `m5-migrations-expand-contract` (reference) | none |
| **Ch 6 Replication:** leader-follower, lag, read-your-writes, monotonic reads | After a KYC status write, the next read must not show the old value although the follower is N commits behind; reads go to the leader until the follower catches up (token) | `m5-replication-read-your-writes`, `m7-cache-aside` (stale cache = same bug class) | replica model (WO-B06) |
| **Ch 8 Transactions:** ACID, Read Committed vs snapshot vs serializable, **lost update**, **write skew**, pessimistic vs optimistic locking | **Loan Disbursement and Credit-Limit** (limit 50,000; two concurrent requests of 30,000): lost update fixed three ways (atomic `UPDATE`, version column, `for_update`); **credit-line group** write skew (rule "sum ≤ 50,000" across two rows) fixed by locking a parent row or serializable mode | `m5-transactions-acid`, `m5-lost-update-locking`, `m5-write-skew-isolation` | `labdb.tx` (read committed + coarse locks); MVCC (WO-B06) for write skew |
| **Ch 9 and 10 Distributed faults, timeouts, unreliable clocks, fencing, consistency limits** | Timeout ≠ failure (the effect may have happened); lease expires while the worker is paused → stale write rejected by a **fencing token**; a dropped `EXPIRE` must not lock an account forever | `m4-gather-timeouts-partial-failure`, `m8-redis-rate-limiter`, `m8-idempotency-keys`, `m8-locks-leases-fencing` | faults + `labclock` (WO-B05 § A) |
| **Ch 12 and 13 Streams and messaging:** at-least-once, idempotent consumers, dead-letter queues, dual writes | Message delivered twice → one payout; 3 failures → DLQ; **transactional outbox** (row and event in one transaction) | `m9-retries-dlq-at-least-once`, `m9-transactional-outbox` | queue scaffold + `labdb.tx` |

**Not covered here (and why):** data models and query languages (Ch 3), sharding (Ch 7), batch processing (Ch 11): they belong to the DBMS, System Design and Infra tracks; lessons link with `see_also`. Consensus and linearizability are touched only through fencing tokens. Kafka internals live in the Infra track (D6).

**Lab honesty rule:** a lesson whose lab depends on a model (read-committed facade, replica lag) states in its `engineer_note` or `deeper` what real PostgreSQL does differently (e.g. `SELECT ... FOR UPDATE` row locks, snapshot isolation default in `REPEATABLE READ`), with the claim checked against the official docs on the day of writing.

## 5. One registry, many views: metadata schema

### 5.1 Files

| File | Role | Mirrors |
| :--- | :--- | :--- |
| `content/backend/plan.yaml` | **The registry.** Every lesson's id, module, tier, stage, domains, labs, prereqs, tracks, day, patterns, DDIA tags, fixtures | `content/dsa/plan.yaml` |
| `content/backend/track.yaml` | Which modules are live (the app loads this) | `content/dsa/track.yaml` |
| `content/patterns/backend.yaml` | The 6 pattern views | `content/patterns/dsa.yaml` |
| `content/prep_sets/backend.yaml` | The **7-day** and **30-day** schedules | `content/prep_sets/dsa.yaml` |
| lesson files | the teaching content; only what the runtime needs (`practice.labs`, `practice.patterns`) | |

`tracks`, `day` and `patterns` live **only** in `plan.yaml` / `backend.yaml` / `prep_sets`: changing pacing never edits a lesson file. The API merges them.

> **Superseded 13 Dec 2026 (owner decision D1):** pace (`tracks`, `day7`, `day30`), pattern, DDIA chapter and prerequisite tags now live in **`content/data_systems/registry.yaml`** (one registry for DBMS and backend lessons, checked by `scripts/validate_data_systems.py`). `content/backend/plan.yaml` keeps structure only (position inside the module, `labs`, `domains`, `needs`). `content/patterns/backend.yaml` and `content/prep_sets/backend.yaml` are **not** created.

### 5.2 `plan.yaml` row

```yaml
- id: backend-m5-lost-update-locking
  position: 5                 # inside the module
  title: Lost updates and locking
  idea: Two requests read the same row, both write; one update disappears.
  tier: B                     # A | B | C
  stage: transaction          # LIFECYCLE_STAGES
  status: planned             # planned | live | done   (same meaning as DSA)
  labs: {transfer: lab-lost-update-disbursement, review: lab-lost-update-pr-saas}   # none for tier C
  domains: {a: e-commerce, b: fintech loans, c: multi-tenant saas}
  prereqs: [backend-m5-transactions-acid]
  see_also: [dbms-m7-isolation-levels]
  legacy_ids: []
  tracks: [fast7, full30]     # full30 is implied for every live lesson; listed for clarity
  day: 5                      # only for fast7: 1..7
  patterns: {primary: transactions-concurrency, also: []}
  ddia: [transactions-lost-update, locking]
  needs: [labdb.tx]           # fixtures; validated against what the runner supports
```

### 5.3 Pattern row (`content/patterns/backend.yaml`)

```yaml
track: backend
version: 1
patterns:
- {id: api-contracts-security, name: API contracts and security, priority: core, order: 1, requires: [], lessons: [...], starters: [lab-response-model-wallet, ...]}
- {id: async-event-loop,       name: Async and the event loop,   priority: core, order: 2, requires: [api-contracts-security], ...}
- {id: storage-indexing,       name: Storage and indexing,       priority: core, order: 3, requires: [], ...}
- {id: transactions-concurrency, name: Transactions and concurrency, priority: core, order: 4, requires: [storage-indexing], ...}
- {id: caching-rate-limiting,  name: Caching and rate limiting,  priority: important, order: 5, requires: [async-event-loop], ...}
- {id: queues-fault-tolerance, name: Queues and fault tolerance, priority: important, order: 6, requires: [transactions-concurrency, caching-rate-limiting], ...}
```

`lessons` is derived from `plan.yaml` (validator-checked, not hand-edited); `starters` = the first lab per pattern. Priority `core` / `important` follows the DSA meaning (signals written by the owner for Core patterns: `practice.signals` stays a draft by the worker here, see WO-B04 § 0.10, owner may overwrite).

### 5.4 Validator `scripts/validate_backend.py` (new, WO-B06)

| Rule | Check |
| :--- | :--- |
| BK01 | lesson ids unique and match `^backend-m\d+-` ; each file's `id` equals its plan row |
| BK02 | every plan lesson has a file once its module is `live` (planned modules may lack files) |
| BK03 | tier A/B ⇒ `labs.transfer` and `labs.review` exist, `kind` build / review, **domains pairwise different** (A ≠ B ≠ C) |
| BK04 | tier C ⇒ no labs, no `annotated_example`, no `docs_card` |
| BK05 | `tracks` ⊆ `{fast7, full30}`; fast7 lessons have `day` 1..7; **fast7 count 20 to 25** (now 23); no fast7 lesson without its prereqs also in fast7 or in an earlier day |
| BK06 | prereq graph acyclic; a prereq's `day` ≤ the lesson's `day`; prereqs only to the same track or earlier tracks (HANDOFF track order) |
| BK07 | `patterns.primary` is one of the 6; the per-pattern counts equal `backend.yaml` |
| BK08 | `needs` ⊆ the fixtures the runner supports (`fake_redis`, `faults`, `labclock`, `labdb.engine`, `labdb.tx`, `mvcc`, `replica`); a lesson with an unsupported fixture must be `status: planned` |
| BK09 | `ddia` tags from a fixed list (`storage-indexing`, `encoding-evolution`, `replication`, `transactions-lost-update`, `transactions-write-skew`, `faults-timeouts`, `fencing`, `messaging-delivery`) |
| BK10 | `stage` ∈ `LIFECYCLE_STAGES`; Tier A ≤ 4 in the track |
| BK11 | a `live` module with `done` status has no `TODO(owner)` in its lessons (D10 analogue) |
| BK12 | every lab slug in the plan exists under `content/questions/47-fastapi-labs/` and appears in `curriculum.json` |

### 5.5 Progress sync

Progress is stored **once**: `student_lesson_progress` (lesson, checks, mastered) and `student_progress` (lab solved, first-try, review dates). Every view reads the same rows; a view only chooses which lesson ids to list and in what order. The gate (WO-B03 § 7) is the only place that connects the two tables. The chosen view is a client preference (`localStorage: backend.view`), also recorded as an `events` row for analytics.

## 6. Views and pacing

### 6.1 7-Day Interview Fast-Track (23 lessons)

**Estimate (planning only, unmeasured):** a lesson reads in ≤ 8 minutes, the transfer lab ≈ 25 minutes, the review lab ≈ 10 minutes, so ≈ 45 minutes per lesson, ≈ 17 hours for 23 lessons, ≈ 2.5 hours a day. The pilot measures the real numbers (WO-B04 § 6); this table is then corrected. Day 7 ends with a mixed round of review labs.

| Day | Focus | Lessons | Count |
| :-: | :--- | :--- | :-: |
| 1 | HTTP, status codes, CORS | `m1-http-semantics`, `m1-status-codes`, `m1-cors-preflight` | 3 |
| 2 | Schemas | `m2-dto-separation`, `m2-response-model`, `m2-validators` | 3 |
| 3 | Dependencies and async | `m3-depends-tree`, `m3-yield-dependencies`, `m4-def-vs-async-def`, `m4-gather-timeouts-partial-failure` | 4 |
| 4 | Persistence and indexes | `m5-session-per-request`, `m5-indexes-btree-lsm`, `m5-n-plus-one` | 3 |
| 5 | Transactions and sessions | `m5-transactions-acid`, `m5-lost-update-locking`, `m6-sessions-and-tokens` | 3 |
| 6 | Auth, caching, limits | `m6-authz-rbac-idor`, `m6-refresh-rotation`, `m7-cache-aside`, `m8-rate-limit-algorithms` | 4 |
| 7 | Rate limiting, idempotency, delivery, **mock round** | `m8-redis-rate-limiter`, `m8-idempotency-keys`, `m9-retries-dlq-at-least-once` + 3 random review labs under a 15-minute timer | 3 |

Covers the owner's list: core FastAPI, HTTP/CORS, Pydantic, asyncio, indexing, transactions/locking, auth/RBAC, Redis caching and rate limiting, idempotency. **Not covered in 7 days:** write skew, replication, outbox, schema evolution, stampede (they are in the full track).

### 6.2 30-Day Full Backend and DDIA track (40 lessons)

| Days | Module | Lessons |
| :-: | :--- | :-: |
| 1 to 3 | M1 HTTP, ASGI, CORS | 4 |
| 4 to 6 | M2 Schemas | 4 |
| 7 to 9 | M3 DI and layers | 4 |
| 10 to 12 | M4 Asyncio | 4 |
| 13 to 19 | M5 Persistence and DDIA core | 8 |
| 20 to 22 | M6 Auth and security | 4 |
| 23 to 24 | M7 Caching | 3 |
| 25 to 27 | M8 Rate limiting, idempotency, faults | 4 |
| 28 to 29 | M9 Queues and delivery | 3 |
| 30 | M10 reference cards + final mock round | 2 |

### 6.3 Pattern views (six)

**Superseded 13 Dec 2026 (owner decision D5):** the six pattern views are now the ones in [06](./06_DBMS_AND_DDIA_2E_PLAN.md) § 5 and `content/data_systems/patterns.yaml` (Storage, Indexing & Query Execution; Transactions, Isolation & Concurrency Control; Replication, Sharding & Consistency; API Contracts, Encoding & Schema Evolution; Caching, Rate Limiting & Async Event Loop; Distributed Faults, Durable Execution & Queues). Old text kept for history: `API Contracts & Security` (16) · `Async & Event Loop` (5) · `Storage & Indexing` (4) · `Transactions & Concurrency` (5) · `Caching & Rate Limiting` (5) · `Queues & Fault Tolerance` (5). Each lists its lessons in dependency order, its labs, and **mastery levels** reusing the DSA mastery rules (WO-03: levels from first-try passes and review dates), applied to **labs** instead of problems. Pattern order and `requires` are in § 5.3.

### 6.4 API and UI (mirrors DSA; mockups first)

- `GET /api/tracks/backend/views` → `[{id: "fast7", days: [{day, lessons: [...], estimate_minutes}]}, {id: "full30", ...}]`, each lesson with its progress (`checks_done`, `lab_done`, `mastered`).
- `GET /api/patterns/backend` (same shape as `/api/patterns/dsa`) and `GET /api/prep-sets/backend`.
- **Mode bar** like DSA UI-2: `Roadmap | 7-Day | Patterns`, shown on the backend track page; **Mixed Review** = "Debug the PR" rounds (3 random solved-pattern review labs, pattern hidden, 15-minute timer), generalising the DSA Mixed Review API (needs its own order, § 8 B15).
- All UI follows the reference-first flow (UI-B1 for the lab components, UI-B2 for these views): no code before approved mockups.

## 7. Prerequisites between modules and tracks

`M1 → M2 → M3 → M4`; `M3 → M5`; `M5 → M7, M8, M9`; `M6` needs M1, M3; `M8` needs M7 (Redis basics) and M4 (async); `M9` needs M5 (transactions) and M8 (idempotency). Cross-track **prerequisites** only to earlier tracks (`net-m4-*` for HTTP versions, `os-m5-*` for the event loop mechanism, `dbms-m5` to `m7` for indexes and isolation theory); same-or-later tracks use `see_also` (e.g. Infra Kafka). A learner who has already mastered the DBMS isolation lessons still does the backend labs: the labs test **application code**, not theory.

## 8. Work-order ladder (all queued; none started except B01/B02)

| WO | What | Depends on | Who | Stop for owner |
| :-: | :--- | :--- | :-: | :--- |
| B01, B02 | schema + validators; `fastapi_lab` runner | none | Claude | **done on `wo/b01-fastapi-lab`, review + merge** |
| B03a | API additions, mastery gate, typed check, hidden scenarios ([spec](../work-orders/WO-B03-lab-ux-and-mastery-gate.md)) | B01, B02 merged | W or Claude | no |
| UI-B1 | references → mockups of the lab components | none | Claude | **owner picks, approves** |
| B03b | lab UI components | B03a, UI-B1 | Claude | owner sign-off |
| B05a | FakeRedis flags, faults, `labclock`, `status_in`, `headers_match` | B02 | Claude | no |
| B04 | pilot of 3 lessons ([spec](../work-orders/WO-B04-pilot-three-lessons.md)) | B03a, B05a | W + Claude review | **owner reads all 9 artefacts; go / no-go** |
| B06 | registry + validator + API views (`plan.yaml`, `backend.yaml`, `prep_sets`, `validate_backend.py`) | B04 (to learn real numbers) | W | no |
| B05b | LabDB (`engine`, `tx`, `max_queries`, `query_plan`) | B05a | Claude | no |
| B05c | archive 6 legacy puzzles ([spec](../work-orders/WO-B05-sqlite-fixture-and-legacy-migration.md) § C) | B06 | Claude | **dry-run STOP, owner yes before restart** |
| B07 | MVCC isolation + replica fixtures (Appendix of B05) | B05b | Claude | no |
| B08 | M1 + M2 content (8 lessons, 16 labs) + `CorsPreflightSimulator` | B03b, B06 | W + Claude | review per module |
| B09 | M3 + M4 content (8 lessons) + `EventLoopStarvationSimulator`; promote `def-vs-async-def` to Tier A | B08 | W + Claude | |
| B10 | M5 part 1 (6 lessons) | B05b | W + Claude | |
| B11 | M5 part 2 (write skew, replication) | B07, B10 | Claude | |
| B12 | M6 (4) + `TokenRotationSimulator` | B05a | W + Claude | |
| B13 | M7 + M8 (7) + `RateLimiterSimulator` | B05a, B05b | W + Claude | |
| B14 | M9 + M10 (5) | B10, B13 | W + Claude | |
| UI-B2 | mockups then build of the views (§ 6.4) + backend Mixed Review | B06, B14 (or earlier with partial content) | Claude | owner approves mockups |
| B15 | legacy **lessons** migration (`backend-http`, `backend-status` → new ids; `devops-*` → Infra track, D6) with dry run | B08, Infra blueprint | Claude | **dry-run STOP** |

Rules from HANDOFF still apply: ≤ 8 lessons per order, hook and figure numbers run before the order is sent, one status line per step in `QUEUE.md`.

## 9. Risks

1. **Volume:** 70 labs plus 35 lab lessons. Mitigation: pilot first; ship module by module; the 7-day view needs only 23 lessons.
2. **Model honesty:** the isolation and replica fixtures are models. Mitigation: validated against the same outcome matrix as the TypeScript `IsolationTimeline`, and each lesson says what is simplified.
3. **Version drift** (FastAPI 0.143, Pydantic 2.14, SQLAlchemy 2.1 installed today; the blueprint says "2.0"): lessons say "SQLAlchemy 2.x" and `as_of: 2026-12`; docs are fetched before merge.
4. **Redis facts:** `EXPIRE` flags need Redis 7.0+ (verify); Lua not simulated; fencing-token claims checked against current sources before writing.
5. **Local-only runs:** labs cannot run in hosted mode; the gate is open there (WO-B03 § 7).
6. **Reading load for the owner:** 40 lessons + 70 labs to review. Mitigation: owner reads the pilot, then spot-checks one lesson per module; machine validators carry the rest.
7. **Scope creep into System Design:** replication and queues stay application-level (read-your-writes, idempotent consumers). Architecture trade-offs belong to the System Design track.

## 10. Open questions for the owner

1. Approve the **Tier A cap of 4** and Tier B for the DDIA lessons (reusing DBMS simulators by link), or lift the cap?
2. Which **DDIA edition** do you own (1st or 2nd)? It decides how chapter references are worded.
3. Approve the **7-day lesson list** (§ 6.1), especially leaving write skew and replication to the full track.
4. Approve the **six pattern names** and the pattern assignment of the 5 outliers (DI and layers under API contracts; observability under queues and fault tolerance).
5. Approve adding **`headers_match`, faults, `labclock`** to the runner (WO-B05 § A) as part of the pilot path.
6. Approve building the isolation and replica **models** (B07), or keep write skew and replication as concept lessons without labs?
