# FastAPI & Backend: Active Implementation Loop plan (PLAN ONLY)

> **Status:** drafted 12 Dec 2026 by Claude. **Approved by owner 12 Dec 2026** (see § 10). Spike done (§ 10); next is WO-B01/B02 and UI-B1 mockups.
> **Extends** `05_FASTAPI_AND_INFRA.md` (blueprint of 7 Dec). Does not replace it: the blueprint owns lesson IDs, tiers, migration table and the Infra split (D6). This file adds the 4-step loop, the new lab runner, and a re-cut module order.
> **Input gap:** the owner's brief was cut off in the middle of "Module 5 (SQLAlchemy 2.0 session ...)". Modules 6 to 10 below are **my inference** from the topic list in the brief (HTTP, CORS, Auth, FastAPI core, background jobs, Redis, rate limiting). Please confirm or send the missing text.

---

## 1. Audit: what exists today

### 1.1 Syllabus and docs

| Where | What | Use |
| :--- | :--- | :--- |
| `docs/curriculum/05_FASTAPI_AND_INFRA.md` | Blueprint: 6 backend modules, 28 lessons (tiers B/C, 4 Tier A simulators), Infra track, migration table, source list. **Never built** (status "drafted", needs approval) | Base. Keep IDs `backend-mN-*` |
| `content/learning_paths.yaml` | 2 old backend lessons (`backend-http`, `backend-status`) + 4 `devops-*` | Migrate per blueprint § 3.3 |
| `content/questions/20-backend-fastapi/` | 6 puzzle-style problems: `http-status-code-diagnostics`, `cors-preflight-evaluator`, `idempotency-key-store`, `jwt-auth-role-guard`, `async-job-queue-polling`, `redis-sliding-window-rate-limiter` | Blueprint D12: archive puzzles, keep build labs |
| `docs/RFC_W17_HTTP_LIFECYCLE_SPEC.md` | Old HTTP lifecycle spec with "Mode B: isolated FastAPI lab" idea. Never integrated | Idea only |
| `content/genai/m4-working-with-models/ai-service-fastapi.lesson.yaml` | One FastAPI lesson already live in GenAI | `See also` link |
| Frontend | `HTTPPacketLifecycleVisualizer.tsx`, `FastApiAsyncDefMotionGraphic`, `RateLimiterMotionGraphic` (named in the blueprint) | Reference for 2 simulators |

No `fastapi_backend.md` or `syllabus*.md` exists. The blueprint is the only draft.

### 1.2 How a lesson works now (v3)

- One file per lesson: `content/<track>/<module>/<slug>.lesson.yaml`, validated by `backend/app/curriculum_schema.py` (`LessonV3`).
- Tier A/B = fixed 10-step arc (question, idea, analogy + `breaks`, example, visual + predict, real life, engineer note, checks, deck, resources). Tier C = reference card.
- **Hard limits that matter for this plan:** `minutes ≤ 8`, ≤ 3 sentences per paragraph, `code` figure ≤ 16 lines × 64 cols, `checks` ≤ 2, `resources` ≤ 2, steps 1 to 4 ≈ 400 words.
- `practice` block links a lesson to problems (`asked` slugs, `first`). Frontend renders lessons in `LessonV3Body.tsx` with figures from `Figures.tsx`, `FlowDiagram.tsx` and one simulator per Tier A lesson.

### 1.3 How a problem (drill) works now

- `content/questions/<NN-world>/<slug>.yaml`, schema `backend/app/content_schema.py` (`QuestionContent`): `concept`, `statement`, quizzes, `function` spec, `starter_code`, `tests` (`args` → `expected`), `solution`, optional `drills`.
- `runner_type` per question: `python_trace` (sys.settrace, DSA), `python_practical` (pandas/asyncio/OOP), `sql_sqlite`. Routed by `runner/dispatcher.py`.
- Spaced repetition: `services/spaced_repetition.py`, progress in `progress_service.py`.

### 1.4 How user code runs: the hard limit (key finding)

`python_practical` (`practical_runner.py`):
- Runs in a subprocess with rlimits, timeout, `python -I`. **Not a security sandbox** (file says so). Local mode only; `hosted` mode already gates runners in `routers/questions.py`.
- AST blocklist forbids `socket`, `http`, `urllib`, `subprocess`, `open`, `eval`, `exec`, `__globals__` ...
- Pre-injects only `pd, np, ET, io, json, asyncio, threading, re, math, functools`. **No `fastapi`, `httpx`, `pydantic`, `sqlalchemy`, `redis`.**
- Test model = "call one function with `args`, compare result JSON to `expected`". There is no HTTP request, no status code, no header, no app state, no `pytest`.
- It can `asyncio.run` a coroutine function, so async logic works.
- Installed in the backend venv today: `fastapi 0.143`, `starlette 1.8`, `httpx 0.28`, `pydantic 2.14`, `SQLAlchemy 2.1`, `pytest 9`. **No `redis` or `fakeredis`.**

**Consequence:** the brief's Step 3 ("`pytest` + `httpx.AsyncClient` assertions on status codes, headers, state") and Step 4 (patch a broken app) **cannot run on the current runner.** A new runner is the main engineering item.

### 1.5 UI we can reuse vs build

| Reuse | Build new |
| :--- | :--- |
| `CodeEditor.tsx` (Monaco, has `readOnly` + decorations API), `RunResults.tsx`, workspace panes (`LeetCodeLeftPanel/RightPanel`, `ResizableSplit`), `SolutionLadder.tsx` (hint ladder), `Quiz.tsx`, `LessonV3Body`, `FlowDiagram.tsx` (+ dashes/dot/draw), Radix Dialog for drawers | **Request-lifecycle strip** ("you are here" on the ASGI pipeline); **Docs Drawer** (right drawer, Radix); **Annotated code figure** (line-by-line notes); **TODO-slot view** (editable regions inside a locked scaffold: Monaco hidden areas/decorations, **to verify in a spike**); **HTTP result panel** (request → status/headers/body diff, state diff); **PR review view** (diff with clickable lines + patch box); 4 simulators from blueprint |

UI rule in HANDOFF applies: references → owner picks → mockups (desktop + phone, light + dark) → approve → code. So no component is built before mockups.

---

## 2. The 4-step loop, fitted to our system

The loop does **not** fit inside one `LessonV3` (≤ 8 min, 16-line code, 2 resources). So we split it:

| Loop step | Lives in | Why |
| :--- | :--- | :--- |
| 1 Mental model + lifecycle | **Lesson** (`question`, `idea`, `visual` = lifecycle strip with "you are here", trade-offs and failure modes in `engineer_note` / `idea`) | Fits the 10-step arc |
| 2 Worked example (Domain A) + Docs Drawer | **Lesson** `example` + new fields `annotated_example` and `docs_card` | Needs schema additions (§ 4) |
| 3 Transfer challenge (Domain B, `# TODO`) | **Problem** `runner_type: fastapi_lab`, linked by `practice.first` | Needs the new runner (§ 3) |
| 4 Debug the vibe-coded PR | **Problem** `runner_type: fastapi_lab`, `kind: review`, 2nd item in `practice.asked` | Same runner + `review` UI |

**Anti-vibe mechanics (cheap, reuse what exists):**
1. *Predict before reveal:* the lifecycle strip asks "where does this run?" before showing it (existing predict pattern).
2. *Blank-page first:* the challenge opens with the docs card **closed**. Ladder (reuse `SolutionLadder`): docs card → hint → skeleton of the TODO → reference solution. Each rung is logged.
3. *Domain switch:* A and B never share nouns (checkout vs wallet), enforced by an authoring checklist, not code.
4. *No paste-friendly worked example:* annotated example is read-only, no copy button; the challenge has no "paste from lesson" path.
5. *Typed-recall check:* one of the 2 `checks` asks for a signature or status code from memory (typed answer, not MCQ), later reused as a spaced-repetition card.

---

## 3. The new runner: `fastapi_lab` (recommended design)

Reject "run real `pytest` in the subprocess": heavy, output parsing is brittle, learner could edit tests, `pytest` rewrites asserts. Instead:

- **Declarative scenarios in YAML**, executed by a new harness (same pattern as `harness.py`, `python -I`, rlimits, process group kill):
  ```yaml
  runner_type: fastapi_lab
  lab:
    entry: app            # name of the FastAPI app the learner's code must define
    fixtures: [wallet_db, fake_redis]   # shipped by us, in-memory, no network
    scenarios:
      - name: transfer happy path
        steps:
          - request: {method: POST, path: /transfers, json: {...}, headers: {Idempotency-Key: k1}}
            expect: {status: 201, json_subset: {...}, headers: {Location: "/transfers/1"}}
          - request: {same as above}
            expect: {status: 200, header_absent: Location}
        state: {wallet_db.balance.a: 70}
      - name: 5 concurrent requests, one wins
        concurrent: 5
        ...
  ```
- Requests go through `httpx.AsyncClient(transport=httpx.ASGITransport(app=app))`: **no sockets**, so the socket/`http` AST rules stay. The AST check applies to learner code only; our harness may import `httpx`.
- **Fixtures we ship, not install:** a small in-memory `FakeRedis` (`INCR`, `EXPIRE`, `SET NX`, `EVAL` simulated, `pipeline`/`MULTI`) and a SQLite `:memory:` wallet DB. No new pip dependency. Redis atomicity bugs (`INCR` + `EXPIRE` race) are tested by `asyncio.gather` with a fake that yields between calls, so the race is **deterministic** (event ordering), never wall-clock.
- **Event-loop starvation test without timing:** the fixture counts how many other coroutines made progress while the handler ran (a heartbeat task). Blocking `time.sleep` in `async def` gives heartbeat = 0. No sleeps compared to thresholds, no flaky CI.
- **Extra assertion kinds:** `ast_forbid` (e.g. `requests.get` inside `async def`, `allow_origins=["*"]` + `allow_credentials=True`), `response_lacks_field` (`password_hash`), `openapi_has` (declared `response_model`).
- **Result shape:** same as other runners (`results[]` with `passed/expected/actual/error`), plus `http` block per step (request, status, headers, body) so `RunResults` can show it. The reference solution and the "broken PR" are both executed by `scripts/validate_content.py` (broken must FAIL a named scenario, fixed must pass: this is the existing validator pattern).
- Wire: add one branch in `dispatcher.py`, one file `runner/fastapi_runner.py`, one `lab` model in `content_schema.py`. DSA runner untouched.
- **Hosted mode:** `fastapi_lab` stays disabled there (same gate as the other runners). Local-only until the owner decides on real isolation.

**Spike first (1 day, before any lesson):** prove (a) ASGITransport scenario with 3 asserts, (b) heartbeat starvation detection, (c) FakeRedis race caught and fixed by a Lua-free atomic pattern, (d) Monaco locked scaffold with editable TODO regions. If (d) fails, fallback = show scaffold read-only above and give the learner a smaller editor for the TODO block only; harness stitches them.

---

## 4. Schema changes (small, validated)

`LessonV3` (additive, optional, so old lessons still pass):
- `annotated_example`: `{title, domain, lines: [{code, note?}]}`, **≤ 45 lines**, ≤ 64 cols, ≥ 1 note per 3 lines (validator). The old 16-line `code` figure stays for tiny snippets.
- `docs_card`: `{title, entries: [{signature, params: [{name, meaning}], gotcha?, url}]}`, ≤ 6 entries, **every `url` must be on an allow-list** of official docs (FastAPI, Starlette, Pydantic, SQLAlchemy, redis-py, httpx, MDN, RFC), `as_of` required.
- `lifecycle`: `{stage_id}` pointing to a stage of one shared pipeline definition (see § 5), so every lesson highlights the same strip.
- `practice.labs`: `{transfer: slug, review: slug}` (backend lessons need both).

`QuestionContent` (additive): `lab` (above), `kind: build | review`, `scaffold` + `slots[]` (line ranges the learner edits, 15 to 30 lines each, validator checks the count), `diff` (for review: the PR as unified diff + `bugs[]` with line, class, and accepted fix assertions).

Validators to add to `scripts/validate_curriculum.py` / `validate_content.py`: domain A ≠ domain B (declared `domain` tags differ), reference passes all scenarios, **stub fails ≥ 1 scenario per slot**, broken PR fails its named scenario, every number or status quoted in prose was run (existing honesty rule).

---

## 5. Curriculum: modules, bottom-up

Shared pipeline (one definition, reused by every lifecycle strip):
`Server (Uvicorn/ASGI) → Middleware (CORS, request-id, rate limit) → Routing → Dependencies (auth, DB session) → Pydantic validation → Handler → Transaction → response_model serialization → Middleware out`.

| # | Module (blueprint ID base) | Lessons (first-pass; blueprint IDs in `()`) | Tier A simulator |
| :-- | :--- | :--- | :--- |
| 1 | **HTTP, ASGI, status codes, CORS** (`backend-m1`, `m3` CORS part) | http-anatomy, methods + idempotency (PUT vs PATCH), status-codes (201/204/400/401/403/404/409/422/429), custom exception handlers, cors-preflight, wsgi-vs-asgi | CorsPreflightSimulator |
| 2 | **Schemas and validation, Pydantic v2** (`m5-pydantic`, `m2-errors`) | Create/Update/Internal/Response DTOs, `response_model` filtering, validators, structured 422 | none (Tier B) |
| 3 | **Dependency injection and layers** (`m5-dependency-injection`) | `Depends` tree and per-request cache, `yield` deps, Router → Service → Repository, pagination dependency (`m2-pagination-filtering`) | none |
| 4 | **Asyncio and concurrency** (`m5-def-vs-async-def`) | def vs async def, starvation, `gather`, timeouts, `httpx.AsyncClient` | EventLoopStarvationSimulator |
| 5 | **Persistence, transactions, migrations** (`m5-sqlalchemy-alembic`, DBMS M7 link) | SQLAlchemy 2.0 session per request, transaction boundary, lost update, Alembic | none |
| 6* | **Auth and security** (`m4`, `m3-csrf/xss/owasp`) | sessions vs JWT, OAuth2+PKCE, RBAC, refresh rotation, cookies, CSRF, XSS | TokenRotationSimulator |
| 7* | **Caching and Redis** (link DBMS M6/M8) | cache-aside, TTL + stampede, atomic ops, Lua / `SET NX` | none |
| 8* | **Rate limiting and idempotency** (`m6-rate-limit-*`, `m1-idempotency-keys`) | token bucket vs window, Redis limiter atomicity, idempotency keys | RateLimiterSimulator |
| 9* | **Background jobs and workers** (`m6-background-jobs`) | `BackgroundTasks` vs queue, 202 + polling, retries, outbox → Infra link | none |
| 10* | **Testing, observability, serving** (`m5-testing`, `m5-observability`, `m5-asgi-servers`) | dependency overrides, structured logs + request id, Uvicorn/Gunicorn | none |

`*` = inferred, brief was cut. Lessons per module ≈ 4 to 6, so **~40 lessons** (blueprint had 28; the extra ones are the Domain A/B split and DTO/`Depends` depth). Infra (Docker/K8s/Kafka/CI) stays its own track (D6).

**Cost reality:** each lesson now needs 3 authored artifacts (lesson, transfer lab, broken PR) = ~120 items. Do not build all. See § 6.

---

## 6. Delivery plan (work orders, small and reviewable)

| Step | What | Who | Gate |
| :--- | :--- | :--- | :--- |
| P0 | Owner approves this plan, D6, D12, module order | Owner | yes in chat |
| P1 | **Spike** § 3 (a to d), report only | Claude | spike works or fallback chosen |
| P2 | **WO-B01** schema additions + validators + tests | Antigravity from my order | `review_gate.py`, 132+ tests |
| P3 | **WO-B02** `fastapi_runner.py`, FakeRedis, scenario format, `dispatcher` branch, runner tests | Claude (security-sensitive) | tests incl. escape attempts |
| P4 | **UI-B1** references → mockups of Docs Drawer, TODO-slot editor, HTTP result panel, PR review view, lifecycle strip | Claude | **owner picks, then approves** (no code before) |
| P5 | **Pilot, 3 lessons** (all 4 steps each): `response_model` leak (M2, build + review), `def vs async def` (M4, concurrency probe), `redis rate limiter` (M8, atomic race). Chosen because together they exercise every runner capability | Antigravity writes, Claude reviews every number | validators + owner reads |
| P6 | **Owner review stop.** Decide to continue by module (M1, M2, M4, M8 first) | Owner | |
| P7 | Migration of the 6 old questions per blueprint § 3 (dry run on DB copy, owner yes) | Claude | never real DB without yes |

Every step gets its status line in `QUEUE.md` / `MASTER_PLAN.md` and a line in `HANDOFF.md` § 11.

---

## 7. Risks

1. **Security:** `fastapi_lab` executes learner code that builds an app. Same "not a sandbox" level as today. Keep local-only; AST blocklist stays; no network in fixtures.
2. **Flaky tests:** avoid every wall-clock assertion; use event ordering and heartbeats.
3. **Monaco locked regions** may be awkward (unverified). Fallback in § 3.
4. **Content volume:** 120 artifacts. Mitigation: pilot, then module by module.
5. **Version drift:** FastAPI/Pydantic/SQLAlchemy facts need `as_of: 2026-12` and a docs fetch before each claim (the blueprint § 5 list). Docs card URLs are validated against an allow-list but not fetched by CI.
6. **Overlap:** HTTP versions (Networking M4), SQL injection (DBMS M3), event-loop mechanism (OS M5), Redis caching (DBMS M6). Link with `see_also`, do not re-teach.

---

## 8. Definition of done (pilot)

3 lessons with all 4 steps · new schema fields validated · `fastapi_lab` runner with tests (reference passes, stub fails, broken PR fails the named scenario) · no wall-clock assertions · every quoted number run with `python3 -I` · UI mockups approved before UI code · browser check of drawer, TODO editor, result panel at 1440 and 390 px, light + dark · `tsc` + build + all validators + backend tests pass.

---

## 9. Questions for the owner

1. Send the rest of the brief (Modules 5 to end), or accept my inferred M6 to M10?
2. Approve the **`fastapi_lab` declarative runner** (not real `pytest` in the subprocess)? It shows `pytest`-style output but is our harness.
3. Backend labs **local-only** for now (hosted stays off)? OK?
4. Is a lesson **mastered only after its transfer lab passes** (stricter than DSA, where lessons are offered, never required)?
5. Approve pilot of 3 lessons (§ 6 P5) before writing more?
6. Approve D6 (Infra split) and D12 (archive puzzles, keep labs) from the blueprint?

---

## 10. Owner decisions and spike result (12 Dec 2026)

**Approved by the owner:** `fastapi_lab` in-memory runner, **local-only** (same as other runners) · inferred Modules 6 to 10 accepted · Infra stays separate (D6) · archive the 6 old puzzles (D12) · **mastery requires the transfer lab to pass** · 1-day spike, then 3-lesson pilot.

**Spike (scratch files outside the repo, run on the repo venv: fastapi 0.143, httpx 0.28):**

| Probe | Result |
| :--- | :--- |
| (a) `httpx.ASGITransport` scenario, 200 + 404 asserts, no sockets | works |
| (b) heartbeat starvation, 3 concurrent requests, 3 runs | `async def` + `time.sleep`: heartbeat **3** every run. `async def` + `await asyncio.sleep`: about 15,000. `def` + `time.sleep`: about 15,000. Rule: starved if heartbeat < 100. Wide margin, no wall-clock threshold. (The handler still sleeps 50 ms; a later version can use an `Event` for zero sleeping.) |
| (c) FakeRedis race, 10 concurrent requests, limit 3, 2 runs | non-atomic `GET` then `SET`: **10 pass** (bug caught). Atomic `INCR` + `EXPIRE` on first hit: **3 pass**, TTL 60 set. Same numbers both runs, so it is deterministic |
| (d) Monaco locked TODO regions | **Not run in a browser.** Monaco 0.57 has no public read-only-range API (no `setHiddenAreas` in the typings). Decision: use the **fallback** as the design: scaffold shown read-only above and below, small editor for the TODO block only, harness stitches the three parts, then AST checks run on the whole file. Robust on phones too |

Still unmeasured: runner start-up cost per run and the AST allow-list for the lab (`fastapi`, `httpx`, `pydantic`, `sqlalchemy` imports must be allowed in `fastapi_lab` only). First thing in WO-B02.

**Built 12 Dec 2026 on branch `wo/b01-fastapi-lab` (unmerged):** WO-B01 and WO-B02 as planned, with these differences from § 3 and § 4:
- Fixture list is **`fake_redis` only** for now. The SQLite wallet fixture waits until a lab needs it; the runner's import allow-list has no `sqlite3` or `sqlalchemy` yet.
- FakeRedis has `get/set/incr/incrby/decr/expire/ttl/delete/exists`, a few sorted-set commands and `pipeline()` (atomic on `execute`). `eval` (Lua) raises with a message; it is not simulated.
- Requests: `body` (not `json`). A step is a request or `advance` (moves the fake clock). `concurrent`, `status_counts`, `min_heartbeat`, `redis`, `redis_ttl` live on the scenario. Rules: `blocking_call_in_async`, `cors_wildcard_credentials`.
- `tests` of a lab question are made from its scenarios and rules, so routers and `validate_content.py` needed no special case. Review labs list `bugs[].fails` (a scenario or rule the broken PR must fail).
- Stitching: slots are `# TODO-BEGIN id` / `# TODO-END id` comments; the front end will send the whole file (stitching is the UI's job; helpers `lab_slots`, `lab_scaffold`, `lab_with_slot` exist).
- **Not done:** mastery-needs-transfer-lab rule, UI, pilot lessons, runner start-up measurement for heavy apps (each run is one fresh process: measured 12 Dec, about 0.5 s for 1 or 5 trivial scenarios, 3 runs each, so start-up dominates).

**Follow-up documents (12 Dec 2026):** full 40-lesson roadmap with DDIA drills, tracks and pattern views: [05b](./05b_BACKEND_DDIA_MASTER_ROADMAP.md). Work orders: [WO-B01](../work-orders/WO-B01-lab-schema-validators.md), [WO-B02](../work-orders/WO-B02-fastapi-lab-runner.md), [WO-B03](../work-orders/WO-B03-lab-ux-and-mastery-gate.md), [WO-B04](../work-orders/WO-B04-pilot-three-lessons.md), [WO-B05](../work-orders/WO-B05-sqlite-fixture-and-legacy-migration.md). Where 05b and the module table in § 5 differ, 05b wins.
