# WO-B04: Pilot, three backend lessons with the full 4-step loop (SPEC ONLY)

> **Status: written 12 Dec 2026; updated 14 Dec 2026 (§ 0b, owner said plan B04). Ready to release as three branches, one after the other.** No lesson YAML exists yet; every block below is a specification, not content. **§ 0b overrides any line below it that disagrees.**
> **Blocked by:** WO-B03a (hidden scenarios, `problems[]`, `status_in`, typed check, relaxed `practice.asked`), WO-B05 § A (FakeRedis `expire` flags, fault injection; needed by pilot 3 only), approved UI-B1 mockups (only for the browser check). Pilots 1 and 2 need nothing from WO-B05.
> **Who:** Antigravity drafts from this order; **Claude reviews every number, every docs signature and every scenario** (HANDOFF § 6 routine). If Antigravity is out of quota, Claude writes them.
> **Branches:** one per pilot, cut from `main` after B01/B02/B03a are merged: `wo/b04a-response-model`, `wo/b04b-def-vs-async`, `wo/b04c-redis-limiter`.
> **Stop after the pilot:** owner reads all three (lesson + both labs) before any further module is written. This is the owner's review stop from plan 05a § 6 (P6).

## 0b. Update 14 Dec 2026 (after WO-D01, D02, B03, B05 merged): overrides

The order was written before the data-systems registry and before the lab UI. These points change:

1. **Patterns and paces come from the registry, not from `content/patterns/backend.yaml`.** That file does not exist and is **not** created here. The pilot rows already sit in `content/data_systems/registry.yaml` as `status: planned`. The six pattern ids are those in the registry's `pattern_order`: `storage-indexing-query`, `transactions-isolation-concurrency`, `replication-sharding-consistency`, `api-contracts-encoding-evolution`, `caching-ratelimit-async`, `faults-durable-queues`. Mapping: pilot 1 `api-contracts-encoding-evolution`, pilot 2 and 3 `caching-ratelimit-async` (the old names `api-contracts-security`, `async-event-loop`, `caching-rate-limiting` in the tables below are void). Lesson files carry **no** pace or pattern tags (registry header rule); `practice.patterns` in the lesson, if the schema still requires it, uses the registry's ids; if the schema rejects that, stop and report.
2. **Registry flip.** Each pilot flips its row in `content/data_systems/registry.yaml` from `planned` to `live` in the same commit as the lesson file (rule DS02). **DS03:** `tier` and `prerequisites` in the registry must equal the lesson file's `tier` and `prereqs`. Pilot 2's row says `tier: A`: set the row to `B` (see § 0.2) and keep the paces. **Decided 14 Dec (worker probe): `validate_curriculum.py` rejects a prerequisite that is only `planned`** (`unknown prerequisites`). So each pilot sets `prereqs: []` in its lesson **and** `prerequisites: []` in its registry row, with a YAML comment on the row: `# edge to <planned id> restored when that lesson goes live`. Other planned rows that list a pilot as a prerequisite stay as they are. No change to `curriculum.py` or `learning_paths.py`.
3. **A backend track does not exist yet, and a module with no lessons fails the validator.** **Decided 14 Dec (worker probe, replaces the earlier "all three modules at once"):** `content/backend/track.yaml` lists **only the modules that already have a lesson file**. Pilot (a) creates it with `backend-m2` (folder `m2-schemas`) only; pilot (b) adds `backend-m4` (`m4-asyncio`); pilot (c) adds `backend-m8` (`m8-rate-limiting`). Each module entry carries `title`, `summary`, `position` (the module's number in the 05b roadmap, so the order is stable) and a `cue_card` in the same shape as `content/dbms/track.yaml`. `content/backend/plan.yaml` is **not** created (superseded by the registry).
4. **Worlds:** **world id 35 is taken (`vector-dbs-rag`); ids 1 to 46 are all used, so the new world is `47 fastapi-labs`** (decided 14 Dec). Pilot (a) creates it in `content/curriculum.json` (follow world 20 for the shape, `citadel_id: backend_apis`; add 47 to the `backend_apis` citadel's tier list the same way world 20 is listed, and check how `sync_content` and the world tests count worlds); (b) and (c) add their question entries only. Next free `lc` numbers start at **9827** (checked 14 Dec against `curriculum.json`; re-check).
5. **Fixtures that exist:** `redis.asyncio` (FakeRedis with `expire` nx/xx/gt/lt, `set` get/keepttl, pipelines that apply none of their commands on a dropped pipeline), faults `drop` and `fail_after`, `labclock`, `labdb`, `mvcc`, `replica`, `durable_log`. Imports must be in the runner's allow-list (`httpx`, `requests`, `redis`, `hashlib`, `itertools`, `asyncio` are). `fake_redis` is **not** an importable name: scaffolds use `import redis.asyncio as redis`.
6. **Archive redirects:** WO-B05 part C archived six old questions with redirects. Only `backend-m4-def-vs-async-def` (this pilot 2) becomes a real lesson here; the other five redirect targets stay unbuilt until their modules are written. Pilot (b) must not change them.
7. **Files table additions:** `content/backend/track.yaml` (new, pilot a), `content/data_systems/registry.yaml` (flip three rows, one per pilot), `scripts/validate_data_systems.py` must pass (`OK ... 85 rows`). `content/patterns/backend.yaml` and `content/backend/plan.yaml` are removed from the table.
8. **Order of work:** (a) `wo/b04a-response-model` first, merged, then (b), then (c). (a) is the longest because it carries the track, the world and the first docs card. The owner reads all nine artefacts after (c); this stop is unchanged.
9. **Docs signatures:** the worker fetches each official page if it can reach it, and writes the signature from the page. Where it cannot fetch, it writes the entry from the order, marks it in its report as "not fetched", and Claude fetches it during review. Never invent a parameter.
10. **Who writes what:** Antigravity drafts lessons and labs from this order; Claude reviews every scenario number, every signature and the honesty grep (§ 4). Claude re-runs every number quoted in a lesson with `python3 -I` or the lab runner.

## 0. Rules that apply to all three

1. **Lesson file:** `content/backend/<module folder>/<slug>.lesson.yaml`, `track: backend`, `tier: B` (see § 0.2), `level`, `minutes ≤ 8`, 10-step arc, `lifecycle`, `annotated_example` (domain A), `docs_card`, `practice.labs`, `checks` = 1 multiple choice + 1 typed recall, `deck` ≤ 3 cards (tier B), `resources` ≤ 2, `sources` ≥ 1, `as_of: 2026-12`. Module folders: `m2-schemas`, `m4-asyncio`, `m8-rate-limiting` (the backend module folder list is fixed in [05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) § 2).
2. **Tier:** the blueprint marks `def vs async def` and rate-limit algorithms as Tier A (simulator). The pilot ships them as **Tier B** with a coded `FlowDiagram`, because the simulators are separate work (05b WO ladder). Promotion to A later does not change ids.
3. **Domains:** worked example (A), transfer lab (B), review lab (C) are three different domains; `validate_curriculum.check_labs` enforces A ≠ B and A ≠ C. We also keep B ≠ C by authoring rule.
4. **Docs card:** every signature and URL is checked against the live official page **by fetching it** before merge (HANDOFF § 2 honesty rule), and `as_of: 2026-12` is written. Where the order says `VERIFY`, the entry is a draft from memory.
5. **Numbers:** every number or status code printed in a lesson, a gotcha or a scenario is run with `python3 -I` or by the lab runner, and the order's "Facts run by" line says when. Stories are labelled `illustrative`.
6. **Questions (labs):** `content/questions/47-fastapi-labs/<slug>.yaml` (new world `47 fastapi-labs`, `citadel_id: backend_apis`, entries added to `content/curriculum.json`; `lc` = next free number in the 98xx block, checked against `curriculum.json`), `runner_type: fastapi_lab`, `function.name: app`, `kind: build | review`. `hints`: 3. `pitch_script`: 2 sentences on what to say in an interview. `twist`: one sentence. Concept/statement fields follow `content_schema.py` (the order does not repeat them).
7. **Build lab shape:** scaffold with domain objects, in-memory data and **one** `# TODO-BEGIN core` / `# TODO-END core` slot whose *reference* body is 15 to 30 non-blank lines. Visible scenarios ≥ 3, hidden ≤ half.
8. **Review lab shape:** `kind: review`, a working `review.base_code` and a `starter_code` (the "AI-written PR") that differs in 2 to 3 planted defects; each defect listed in `bugs[]` with the check it must fail.
9. **Typed-recall check:** one per lesson, patterns spelled out below.
10. **Signals** (`practice.signals`, 3 to 5): `when` = a phrase in a PR or log that should ring a bell, `think` = the defect class. The owner may rewrite them; the worker drafts them (unlike DSA Core patterns, no `TODO(owner)`).
11. **Patterns** (`practice.patterns`): ids from `content/patterns/backend.yaml` ([05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) § 5).
12. **Validators that must pass:** `validate_curriculum.py` (with `check_labs`), `validate_content.py <six slugs>` (stub fails, each slot needed, broken PR fails its named checks), backend tests, and `git diff --stat` shows only the files in the table.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/backend/m2-schemas/response-model.lesson.yaml` | pilot 1 lesson (`backend-m2-response-model`) |
| `content/backend/m4-asyncio/def-vs-async-def.lesson.yaml` | pilot 2 lesson (`backend-m4-def-vs-async-def`) |
| `content/backend/m8-rate-limiting/redis-rate-limiter.lesson.yaml` | pilot 3 lesson (`backend-m8-redis-rate-limiter`) |
| `content/questions/47-fastapi-labs/lab-response-model-wallet.yaml` | P1 transfer (build) |
| `content/questions/47-fastapi-labs/lab-response-model-pr-clinic.yaml` | P1 review |
| `content/questions/47-fastapi-labs/lab-async-availability-clinic.yaml` | P2 transfer (build) |
| `content/questions/47-fastapi-labs/lab-async-pr-courier.yaml` | P2 review |
| `content/questions/47-fastapi-labs/lab-rate-limit-transfers.yaml` | P3 transfer (build) |
| `content/questions/47-fastapi-labs/lab-rate-limit-pr-saas.yaml` | P3 review |
| `content/curriculum.json` | new world 47 + 6 question entries |
| `content/backend/track.yaml` | new in pilot (a): backend track with modules m2, m4, m8 (§ 0b.3) |
| `content/data_systems/registry.yaml` | flip the three pilot rows `planned` -> `live` (§ 0b.2), one row per pilot branch |
| `scripts/validate_data_systems.py` | SUPPORTED_FIXTURES lists every merged fixture (so pilot C can go live under DS12); done by Claude 14 Dec |
| `backend/tests/test_data_systems_api.py`, `backend/tests/test_data_systems_progress_sync.py`, `backend/tests/test_data_systems_registry.py`, `backend/tests/test_learning_paths.py` | hard-coded counts (37 live lessons, 288 questions) relaxed so new live lessons and world 47 labs do not break them; done by Claude 14 Dec |
| `backend/tests/test_backend_pilot.py` | content-level tests (§ 4) |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md`, `docs/curriculum/MASTER_PLAN.md` | status |

## Do not touch

Runner, schemas (they are B01 to B03), frontend, other tracks, `learning_paths.yaml` (legacy lessons migrate in WO-B05 § C and 05b), the real DB.

---

## 1. Pilot 1: `backend-m2-response-model` (Schemas and validation, stage `serialization`)

**Concept:** the response model is a **filter on the way out**; separate the model you store from the model you return.

| Item | Spec |
| :--- | :--- |
| `question` | "Your handler returns the whole database row. Which fields does the client see?" |
| `idea` | 3 short paragraphs: (1) `response_model` (or the return annotation) validates and **filters** the returned object; (2) four shapes: `Create` in, `InDB` stored, `Update` in, `Out` returned; (3) **inheriting `Out` from `InDB` keeps every secret field**; build `Out` from a shared base that has no secrets. |
| `analogy` | A hotel receptionist reading a guest file aloud: the file has the card number; the script lists room and name only. `breaks`: a script is a human habit, `response_model` is enforced on every response. |
| `example` | The annotated example (below), 8 lines of prose summary. |
| `visual` | `FlowDiagram`: handler returns dict → `response_model` validates/filters → JSON. Predict: "Which of these keys reach the client?" (`id`, `email`, `password_hash`) with 4 choices; exact. |
| `lifecycle` | `serialization` (`lifecycle_note`: "Runs after your handler returns, before bytes leave."). |
| `real_life` | `illustrative`: an internal endpoint returned an ORM object for a debug page, `password_hash` shipped to a mobile app. No company, no number. |
| `engineer_note` | ≤ 2 sentences: "Declare the response model on every route, even internal ones. Secrets in a shared base class are the usual leak." |
| `checks` | (1) MCQ trap: `class UserOut(UserInDB): pass` with `response_model=UserOut` → which fields leak? answer: all of `UserInDB`'s. (2) **Typed:** "Name the decorator argument that filters the response." accept `^response_model$`; show `response_model`. |
| `deck` | 3 cards (`core`, `why`, `tradeoff`): what is `response_model`; why not return the ORM object; cost of `response_model_exclude_unset` / validating twice. |
| `resources` | FastAPI tutorial "Response Model", Pydantic "Models" page (kind `docs`, minutes from the pages). |
| `practice.labs` | transfer `lab-response-model-wallet`, review `lab-response-model-pr-clinic`; `asked` = those two; `first` = transfer. |
| `signals` (draft) | "`response_model` missing on a route" → "output not filtered"; "`class XOut(XInDB)`" → "secret fields inherited"; "returns `dict` from DB row" → "no field filter"; "`POST` returns 200" → "should be 201 + Location". |
| `patterns` | primary `api-contracts-security`. Tracks: `fast7`, `full30`. |

### Domain A annotated example (e-commerce checkout and inventory): `GET /customers/{id}`

~28 lines, ≤ 64 cols, ≥ 10 notes. Required content, in order: imports; `CustomerBase` (name, email); `CustomerCreate(CustomerBase)` with `password: str = Field(min_length=8)`; `CustomerInDB(CustomerBase)` with `id`, `password_hash`, `internal_notes`; `CustomerOut(CustomerBase)` with `id` only; in-memory `CUSTOMERS`; `@app.post("/customers", response_model=CustomerOut, status_code=201)` that hashes (hashlib), stores `CustomerInDB`, returns it; `@app.get("/customers/{cid}", response_model=CustomerOut)` with 404. Notes explain: why `Out` is built from `Base`, why `status_code=201`, why the handler may return the full `InDB` object and still not leak, what the 404 detail should not reveal.

### `docs_card` (as_of 2026-12; all VERIFY by fetching)

| # | signature | params / gotcha | url |
| :- | :--- | :--- | :--- |
| 1 | `@app.get(path, *, response_model=..., status_code=..., response_model_exclude_unset=False, response_model_exclude_none=False)` | gotcha: "response_model filters AND validates; inherit from a secret-free base." | `https://fastapi.tiangolo.com/tutorial/response-model/` |
| 2 | `pydantic.Field(default, *, ge, le, min_length, max_length, pattern, exclude)` | `exclude=True` hides a field from serialization | `https://docs.pydantic.dev/latest/api/fields/` |
| 3 | `BaseModel.model_validate(obj, *, strict=None, from_attributes=None)` | `from_attributes=True` reads ORM-like objects | `https://docs.pydantic.dev/latest/api/base_model/` |
| 4 | `ConfigDict(extra='ignore' | 'forbid' | 'allow', from_attributes=...)` | default `extra` is `ignore` (VERIFY) | `https://docs.pydantic.dev/latest/api/config/` |
| 5 | `HTTPException(status_code, detail=None, headers=None)` | detail goes to the client: no internals | `https://fastapi.tiangolo.com/tutorial/handling-errors/` |
| 6 | `response: Response` parameter, `response.headers["Location"] = ...` | set headers without building a response | `https://fastapi.tiangolo.com/advanced/response-headers/` |

### Transfer lab `lab-response-model-wallet` (Domain B: fintech wallet), `kind: build`

Scaffold (given): `app`, `WALLETS: dict[int, dict]`, `NEXT_ID = itertools.count(1)`, helper `hash_pin(pin) -> str` (hashlib), request/response example docstring, the route decorators already written **with no `response_model`**. Slot `core` (reference 18 to 24 lines): define `WalletCreate` (owner, `opening_balance: int = Field(ge=0)`, `pin: str = Field(pattern=r"^\d{4}$")`), `WalletInDB`, `WalletOut` (no `pin_hash`, no `internal_flags`), the create handler (201 + `Location: /wallets/{id}`), the get handler (404 when missing).

| Scenario (visible unless noted) | Steps and checks |
| :--- | :--- |
| `create returns 201 and Location` | POST `/wallets` `{owner: "Asha", opening_balance: 500, pin: "4821"}` → status 201, `headers: {Location: "/wallets/1"}`, `json_subset: {id: 1, owner: "Asha", balance: 500}` |
| `response never leaks secrets` | POST then GET `/wallets/1` → `json_lacks: [pin, pin_hash, internal_flags]` on **both** responses |
| `missing wallet is 404` | GET `/wallets/99` → 404 |
| `negative opening balance is 422` | POST with `opening_balance: -5` → 422 |
| `second wallet gets id 2` (**hidden**) | two POSTs → second `json_subset: {id: 2}`, `Location: /wallets/2` |

Rules: none. Stub failures: stub returns the raw dict → fails `response never leaks secrets` and the 201 scenario. **Each slot must matter** (one slot, so the whole body).

### Review lab `lab-response-model-pr-clinic` (Domain C: healthcare clinic), `kind: review`

`review.base_code`: a working patient-notes API (`PatientOut` built from a secret-free base, `response_model` set, `POST` → 201). `starter_code` (the PR, "add patient search, AI-assisted"): three planted defects.

| # | Bug | Where | `fails` |
| :- | :--- | :--- | :--- |
| 1 | `class PatientOut(PatientInDB): pass` | model block | scenario `profile hides secrets` (`json_lacks: [ssn, password_hash]`) |
| 2 | new `POST /patients/search` returns the stored rows with no `response_model` | new route | scenario `search hides secrets` |
| 3 | create handler returns the default 200 | create route | scenario `create is 201` |

Scenarios (visible): `profile hides secrets`, `search hides secrets`, `create is 201`, plus hidden `unknown patient is 404`.

---

## 2. Pilot 2: `backend-m4-def-vs-async-def` (Asyncio, stage `handler`)

**Concept:** `async def` runs **on** the event loop, `def` runs **off** it in a threadpool; a blocking call inside `async def` stops every request.

| Item | Spec |
| :--- | :--- |
| `question` | "Two routes call the same slow function. One freezes the whole server. Which?" |
| `idea` | (1) event loop = one thread, many requests, switching at each `await`; (2) `def` handlers are run in a worker thread (AnyIO threadpool), so blocking there blocks only that thread (limit: **VERIFY the default of 40 tokens before writing any number**); (3) fix a blocking call in `async def` by using the async library, `await asyncio.to_thread(...)`, or by making the route `def`. |
| `analogy` | One waiter, many tables: a waiter who stands still at table 1 for ten minutes starves the room; `def` = hire a helper for that table. `breaks`: threads are limited and share memory. |
| `example` | Three routes side by side (see annotated example). |
| `visual` | `FlowDiagram` of the loop with three lanes; predict: "Which of the three variants lets request B finish while A is waiting?" exact. Numbers shown (heartbeat 3 vs ~15,000) come from the lab runner, **re-measured at authoring**, written "measured by Claude on <date>". |
| `lifecycle` | `handler` (`lifecycle_note`: "Your handler runs inside the event loop unless it is a plain `def`."). |
| `real_life` | `illustrative`: a PDF export calling `requests.get` inside `async def` froze the health check, the orchestrator killed the pod. |
| `checks` | (1) MCQ: three snippets, which one blocks (the `async def` + `time.sleep`). (2) **Typed:** "Which `asyncio` call runs a blocking function in a worker thread?" accept `^(asyncio\.)?to_thread(\(\))?$`; show `asyncio.to_thread`. |
| `practice.labs` | transfer `lab-async-availability-clinic`, review `lab-async-pr-courier`. |
| `signals` | "`requests.get` inside `async def`" → "blocks the loop"; "`time.sleep` in a handler" → "blocks the loop"; "sequential `await` of independent calls" → "use gather"; "no timeout on an outbound call" → "request can hang forever". |
| `patterns` | primary `async-event-loop`. Tracks `fast7`, `full30`. Prereq (see_also) `os-m5-threading-multiprocessing-asyncio` (OS owns the loop mechanism). |

### Domain A annotated example (e-commerce inventory): `GET /stock/{sku}`

~30 lines: a scaffolded `legacy_price_client.fetch(sku)` (sync, `time.sleep(0.05)`), `async def stock_async` using `await asyncio.sleep(0.05)`, `def stock_threaded` calling the sync client, and the **wrong** `async def stock_blocked` calling the sync client directly (marked `# ✗ blocks the loop`). Notes: why each is right or wrong; the fourth variant `await asyncio.to_thread(legacy_price_client.fetch, sku)`; where `gather` goes for two independent lookups.

### `docs_card` (VERIFY each)

| # | signature | gotcha | url |
| :- | :--- | :--- | :--- |
| 1 | `asyncio.gather(*aws, return_exceptions=False)` | first exception cancels nothing by default; use `return_exceptions=True` to collect | `https://docs.python.org/3/library/asyncio-task.html` |
| 2 | `asyncio.timeout(delay)` (async context manager, Python 3.11+) | raises `TimeoutError` on expiry; cancels the inner await | same page |
| 3 | `asyncio.to_thread(func, /, *args, **kwargs)` | runs in the default executor; the function must be thread-safe | same page |
| 4 | `starlette.concurrency.run_in_threadpool(func, *args, **kwargs)` | what FastAPI uses for `def` routes (VERIFY) | `https://www.starlette.io/threadpool/` |
| 5 | `asyncio.sleep(delay, result=None)` | `time.sleep` blocks; this does not | docs.python.org page |
| 6 | FastAPI "Concurrency and async / await" | "if unsure, use `def`" guidance (VERIFY wording; paraphrase, never quote) | `https://fastapi.tiangolo.com/async/` |

### Transfer lab `lab-async-availability-clinic` (Domain B: healthcare appointment booking), `kind: build`

Scaffold (given): `legacy_calendar.fetch(doctor_id)` (**sync**, `time.sleep(0.05)`), `async def insurance_check(patient_id)` (`await asyncio.sleep(0.05)`), `async def clinic_load(delay: float)` (`await asyncio.sleep(delay)`), a stats object recording **max in-flight calls** and exposed on a scaffold route `GET /_stats`. The route `GET /availability/{doctor_id}?patient_id=&clinic_delay=` signature is given; the body is the slot (reference 17 to 22 lines): run the three sources **concurrently**, move the sync call off the loop, wrap everything in a 0.3 s timeout, return `{doctor_id, slots, insurance, clinic}` or **504** with `{"detail": "clinic timed out"}`.

| Scenario | Checks |
| :--- | :--- |
| `availability merges three sources` | GET `/availability/7?patient_id=3` → 200, `json_subset: {doctor_id: 7, insurance: "ok"}` |
| `loop stays free under five requests` | `concurrent: 5`, `status_counts: {"200": 5}`, `min_heartbeat: 100` |
| `sources run at the same time` | one request, then GET `/_stats` → `json_subset: {max_in_flight: 3}` (sequential awaits give 1; deterministic, no timing) |
| `slow clinic times out as 504` | GET with `clinic_delay=5` → 504, `json_subset: {detail: "clinic timed out"}` |
| `bad doctor id is 404` (**hidden**) | doctor 0 → 404 |

Rules: `blocking_call_in_async`. Stub (pass) fails scenarios 1, 3, 4. Note `max_in_flight` is a counter incremented/decremented around each source in the scaffold, so no clock is involved. A `def` route is allowed by the scenarios except 4 (timeout needs `async`).

### Review lab `lab-async-pr-courier` (Domain C: logistics, "shipment ETA from three carriers"), `kind: review`

`base_code`: working aggregator using `asyncio.gather`, `httpx.AsyncClient` with a mock transport, CORS with explicit origins. PR defects:

| # | Bug | `fails` |
| :- | :--- | :--- |
| 1 | `requests.get(...)` inside `async def` (the AI "simplified" the client) | rule `blocking_call_in_async` and scenario `loop stays free` |
| 2 | `allow_origins=["*"]` with `allow_credentials=True` | rule `cors_wildcard_credentials` |
| 3 | carriers awaited one after another in a `for` loop | scenario `carriers run at the same time` (`max_in_flight: 3`) |

Rules: `blocking_call_in_async`, `cors_wildcard_credentials`.

---

## 3. Pilot 3: `backend-m8-redis-rate-limiter` (Rate limiting and idempotency, stage `middleware`)

**Concept:** a limiter's counter update must be **one atomic step with its expiry**, or concurrent requests and crashes break it.

| Item | Spec |
| :--- | :--- |
| `question` | "Ten requests arrive at once; the limit is three. How many get through?" |
| `idea` | (1) fixed window: key per client per window, count with `INCR`, give the key a TTL on the first hit; (2) read-then-write (`GET` then `SET`) lets a whole burst through; (3) `INCR` and `EXPIRE` as two calls can leave a key **without a TTL** if the process dies between them; use a transaction (`MULTI`/`EXEC` through a pipeline), `SET ... NX EX`, or `EXPIRE ... NX` (Redis 7+, **VERIFY**). Return 429 + `Retry-After`. |
| `analogy` | A turnstile with a counter on a clipboard: two people reading the clipboard at once both see "2 of 3". `breaks`: Redis commands themselves are atomic, so the single `INCR` is the turnstile. |
| `example` | The annotated example (below). |
| `visual` | `FlowDiagram` of 10 concurrent requests through (a) GET/SET and (b) INCR; predict "How many pass?" exact: 10 and 3 (**the lab runner's numbers**, re-run at authoring). |
| `lifecycle` | `middleware` (rate limiting runs before routing and validation). |
| `real_life` | `illustrative`: a counter key with no TTL locked one customer out until someone deleted it by hand. |
| `checks` | (1) MCQ: which sequence can leave an immortal key (`INCR` then `EXPIRE` as separate calls). (2) **Typed:** "Which response header tells a client when to retry?" accept `^retry-after$` (case-insensitive); show `Retry-After`. |
| `practice.labs` | transfer `lab-rate-limit-transfers`, review `lab-rate-limit-pr-saas`. |
| `signals` | "`await r.get(...)` then `await r.set(...)`" → "race"; "`incr` and `expire` in separate awaits" → "key may never expire"; "429 without `Retry-After`" → "client cannot back off"; "limit keyed by IP only behind a proxy" → "everyone shares one key". |
| `patterns` | primary `caching-rate-limiting`, also `queues-fault-tolerance`. Tracks `fast7`, `full30`. Prereqs `backend-m8-rate-limit-algorithms`, `backend-m7-cache-aside` (see_also DBMS Redis lesson). |

### Domain A annotated example (e-commerce checkout): `POST /checkout` limited to 5 per minute per IP

~34 lines: imports; `redis.asyncio` client; `LIMIT = 5`, `WINDOW = 60`; a dependency `rate_limit(request)` building key `rl:{ip}`, using `async with r.pipeline(transaction=True) as p: p.incr(key); p.expire(key, WINDOW, nx=True); count, _ = await p.execute()`; `if count > LIMIT: raise HTTPException(429, headers={"Retry-After": str(await r.ttl(key))})`; the route using `Depends(rate_limit)`. Notes: why one pipeline, what `nx=True` does, why 429 and not 403, why not trusting `X-Forwarded-For` blindly (point to lesson on proxies; no claim without a source).

### `docs_card` (VERIFY each)

| # | signature | gotcha | url |
| :- | :--- | :--- | :--- |
| 1 | `INCR key` | creates the key at 0 first; returns the new value; atomic | `https://redis.io/docs/latest/commands/incr/` |
| 2 | `EXPIRE key seconds [NX | XX | GT | LT]` | the option flags need Redis 7.0+ (VERIFY) | `https://redis.io/docs/latest/commands/expire/` |
| 3 | `TTL key` | `-1` no expiry, `-2` missing | `https://redis.io/docs/latest/commands/ttl/` |
| 4 | `SET key value [NX | XX] [EX seconds | PX ms]` | `NX` = only if absent; one atomic command | `https://redis.io/docs/latest/commands/set/` |
| 5 | `Redis.pipeline(transaction=True)` then `await pipe.execute()` (redis-py asyncio) | commands are queued, not awaited, until `execute()` | `https://redis.readthedocs.io/en/stable/` (VERIFY the exact page) |
| 6 | `HTTPException(status_code, detail=None, headers=None)` | `headers={"Retry-After": "60"}` | `https://fastapi.tiangolo.com/tutorial/handling-errors/` |

### Transfer lab `lab-rate-limit-transfers` (Domain B: fintech wallet), `kind: build`

Scaffold: `app`, `fake Redis client` via `import redis.asyncio as redis`, `POST /transfers` (`X-Account` header = key owner) returning 201, and `rl_key(account) -> "rl:{account}"`; limit constants `LIMIT = 3`, `WINDOW = 60`. Slot `core` (reference 16 to 22 lines): the `rate_limit` dependency (count atomically, set TTL, raise 429 with `Retry-After` = remaining TTL).

| Scenario | Checks |
| :--- | :--- |
| `first three transfers pass` | 3 POSTs with `X-Account: acct-1` → 201 each |
| `fourth is 429 with Retry-After` | 4th POST → 429, `headers: {Retry-After: "60"}` |
| `limit resets after the window` | 3 OK, 4th 429, `advance: 61`, 5th → 201 |
| `burst lets exactly three through` | `concurrent: 10` → `status_counts: {"201": 3, "429": 7}`, `redis_ttl: {"rl:acct-1": 60}` |
| `a dropped EXPIRE does not lock the account` | `faults: [{drop: expire, times: 1}]` (WO-B05), POST (`status_in: [201, 500, 503]`), `advance: 61`, then 3 POSTs → 201 each |
| `accounts are independent` (**hidden**) | acct-1 exhausted, acct-2 → 201 |

Valid solutions that must all pass: pipeline `INCR` + `EXPIRE`; `SET key 0 EX 60 NX` then `INCR`; and not valid: `GET`/`SET` (fails the burst scenario), separate `INCR` then `EXPIRE` (fails the dropped-EXPIRE scenario). The worker proves this by writing the reference plus **three alternative solutions and two wrong ones** as `scripts`-free test fixtures inside `test_backend_pilot.py` (see § 4).

### Review lab `lab-rate-limit-pr-saas` (Domain C: multi-tenant SaaS API), `kind: review`

`base_code`: a per-tenant limiter with an atomic pipeline. PR defects:

| # | Bug | `fails` |
| :- | :--- | :--- |
| 1 | `get` then `set` instead of `incr` | scenario `burst lets exactly three through` |
| 2 | key built from the path only (`rl:/export`), not the tenant | scenario `tenants are independent` (one tenant exhausts everyone) |
| 3 | 429 returned without `Retry-After` | scenario `fourth is 429 with Retry-After` |

---

## 4. Tests (`backend/tests/test_backend_pilot.py`)

- Every pilot lab: **reference passes all checks; stub fails; each slot needed; broken PR fails each named check** (calls `validate_content.validate`).
- Pilot 3: three alternative correct bodies pass, two wrong bodies fail the named scenarios (these bodies live in the test file, not in the content).
- Each lesson loads (`LessonV3`), `check_labs` is clean, `practice.labs` slugs exist, docs hosts are on the list.
- Determinism: run each lab's reference **5 times**, identical results (no flakiness).
- Numbers: the heartbeat readout in lesson 2's text equals the order of magnitude the runner reports (assert `< 100` for the blocking variant, `>= 100` for the others; the exact numbers are not asserted).
- Honesty grep (CI): `grep -n -i "second\|faster\|measured\| ms\b" <lesson files>` must be reviewed by hand (HANDOFF § 6 step 4).

## 5. Acceptance (when released)

```bash
$PY scripts/validate_curriculum.py | tail -1                 # OK, three more lessons than before
$PY scripts/validate_content.py lab-response-model-wallet lab-response-model-pr-clinic \
    lab-async-availability-clinic lab-async-pr-courier lab-rate-limit-transfers lab-rate-limit-pr-saas   # 6 checked, 0 failed
cd backend && $PY -m pytest -q                               # all pass, incl. test_backend_pilot.py
```

Browser check on the scratch backend (after WO-B03b): each lesson, both labs, 1440 and 375 px, light + dark; mastery gate flips after the transfer lab passes. **Owner reads all nine artefacts, then decides** whether to continue by module ([05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) § 8).

## 6. Measure during the pilot (unmeasured today, write the numbers in the report)

Minutes the owner needs per lesson (read), per transfer lab, per review lab; how often the Docs Drawer is opened before the first hint; runner time per lab (today about 0.5 s start-up for trivial apps). These feed the 7-day plan's day sizes in 05b § 6.

## 7. Report back

Per pilot: commit, validator output, the lab runner numbers quoted in lessons with the date they were run, the list of docs pages fetched, anything in the order that could not be done.
