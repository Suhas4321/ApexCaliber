# Sprint 5 — FastAPI, HTTP Lifecycle & Auth + Infrastructure & Messaging split

> **Status:** blueprint drafted (7 Dec 2026). M1 and M2 built 16 Dec 2026 on `feat/backend-m1-m2-lessons` (pull request, not merged). M3 and `CorsPreflightSimulator` built 16 Dec 2026 on `feat/backend-m3-browser-security`, stacked on that branch (pull request, not merged). M4 and `TokenRotationSimulator` built 16 Dec 2026 on `feat/backend-m4-auth`, stacked on the M3 branch (pull request, not merged). M5 and `EventLoopStarvationSimulator` built 16 Dec 2026 on `feat/backend-m5-internals`, stacked on the M4 branch (pull request, not merged). **Still needs owner approval** for decision **D6** (Infra as its own track) and D12 (lab migration).
> **Tracks:**
> - `backend` · Citadel ID (kept) `backend_apis` → display **"Backend & APIs (FastAPI)"**
> - `infra` · **new** citadel `infra_messaging` → display **"Infrastructure & Messaging"** (Docker, Kubernetes, Kafka, CI/CD). Decoupled from FastAPI and System Design.
> **Update 16 Dec 2026:** cross-track prereq IDs corrected to the lesson IDs that exist on main (`net-m5-type-a-url`, `net-m5-tls`, `os-m7-asyncio-event-loop`, `os-m8-namespaces-cgroups`, `net-m6-load-balancers`, `os-m5-oom-and-leaks`). Backend M1 and M2 (9 lessons) are built in `content/backend/`. M3 (4 lessons: cors-preflight, csrf, xss, owasp) and `CorsPreflightSimulator` are built on a stacked branch; the OWASP lesson uses the 2025 edition (verified 16 Dec 2026). M4 (4 lessons: sessions-vs-jwt, oauth2, rbac, refresh-rotation) and `TokenRotationSimulator` are built on a branch stacked on M3. M5 (8 lessons, folder `m5-fastapi-internals`) and `EventLoopStarvationSimulator` are built on a branch stacked on M4; the simulator's timings match real Uvicorn runs. M6, `RateLimiterSimulator` and the lab migration are not built; `sync-vs-async-handler-throughput` is not archived and `pydantic-payload-validator` is not mapped yet (D12); `cors-preflight-evaluator` and `hmac-signed-jwt-engine` are not archived and the M4 labs are not mapped yet (D12).
> **Ownership reminders:** HTTP versions → Networking. SQL injection → DBMS M2. Event-loop mechanism → OS M5 (this track owns only the `def` vs `async def` pitfall). Redis caching → DBMS M6 (this track links for rate-limit storage).

---

## 1. Backend track: module & lesson plan

> **Joined 16 Dec 2026:** the backend track now follows the local layout (10 modules, `content/backend/track.yaml`). Lesson ids in this table were updated to the live ids; the module rows still show the original plan, so some live ids appear twice. Old ids open their lesson through `legacy_ids`.

| Module | Lesson ID | Concept | Tier | Prereqs |
| :--- | :--- | :--- | :---: | :--- |
| **M1 HTTP Anatomy** | `backend-m1-http-semantics` | Request/response anatomy; methods; safe vs idempotent | B | `net-m5-type-a-url` |
| | `backend-m1-status-codes` | Status code classes and the ones that matter (200/201/204/301/304/400/401/403/404/409/422/429/500/502/503/504) | B | `backend-m1-http-semantics` |
| | `backend-m1-headers` | Headers that matter (content negotiation, caching, auth, correlation IDs) | C | `backend-m1-http-semantics` |
| | `backend-m1-cookies-vs-storage` | Cookies (`HttpOnly`, `Secure`, `SameSite`) vs `localStorage` | B | `backend-m1-headers` |
| | `backend-m8-idempotency-keys` | Idempotency keys for unsafe retries | B | `backend-m1-status-codes` |
| **M2 REST Contracts** | `backend-m1-resource-design` | Resources, verbs, status semantics | B | `backend-m1-status-codes` |
| | `backend-m3-pagination-filtering` | Pagination (offset vs cursor), filtering, sorting | B | `backend-m1-resource-design`, `dbms-m6-pagination` |
| | `backend-m2-schema-evolution` | API versioning strategies | C | `backend-m1-resource-design` |
| | `backend-m2-errors` | Error contracts (Problem Details) | B | `backend-m1-resource-design` |
| **M3 Browser Security** | `backend-m1-cors-preflight` | Same-origin policy, CORS, preflight | **A** (**CorsPreflightSimulator**) | `backend-m1-headers` |
| | `backend-m6-csrf-and-secure-headers` | CSRF (why cookies make it possible; tokens and SameSite) | B | `backend-m1-cookies-vs-storage` |
| | `backend-m6-xss` | XSS (stored/reflected/DOM), output encoding, CSP | B | `backend-m1-cookies-vs-storage` |
| | `backend-m6-owasp` | OWASP Top 10 overview (→ `See also` SQLi in DBMS M2) | C | `backend-m6-xss` |
| **M4 Authentication & Authorization** | `backend-m6-sessions-and-tokens` | Server sessions vs JWTs (revocation, size, storage) | B | `backend-m1-cookies-vs-storage` |
| | `backend-m6-oauth2` | OAuth 2.0 authorization code + PKCE (who talks to whom) | B | `backend-m6-sessions-and-tokens`, `net-m5-tls` |
| | `backend-m6-authz-rbac-idor` | Authorization: RBAC (and when ABAC) | C | `backend-m6-sessions-and-tokens` |
| | `backend-m6-refresh-rotation` | Access + refresh tokens; rotation and reuse detection | **A** (**TokenRotationSimulator**) | `backend-m6-sessions-and-tokens` |
| **M5 FastAPI Internals** | `backend-m1-asgi-lifecycle` | ASGI; Uvicorn workers; Gunicorn as process manager | B | `os-m7-asyncio-event-loop` |
| | `backend-m2-validators` | Pydantic validation & 422s | B | `backend-m1-status-codes` |
| | `backend-m3-depends-tree` | `Depends`: request-scoped dependencies, `yield` cleanup | B | `backend-m1-asgi-lifecycle` |
| | `backend-m1-asgi-lifecycle` | Middleware order; request/response hooks | C | `backend-m1-asgi-lifecycle` |
| | `backend-m4-def-vs-async-def` | `def` vs `async def` (threadpool vs event loop; blocking calls starve the loop) | **A** (**EventLoopStarvationSimulator**) | `backend-m1-asgi-lifecycle`, `os-m7-asyncio-event-loop` |
| | `backend-m5-session-per-request` | SQLAlchemy sessions per request; Alembic migrations | B | `backend-m3-depends-tree`, `dbms-m7-acid` |
| | `backend-m10-testing-and-overrides` | `pytest` + `TestClient`; dependency overrides | B | `backend-m3-depends-tree` |
| | `backend-m10-observability-and-serving` | Structured logging, request IDs, metrics, traces | C | `backend-m1-asgi-lifecycle` |
| **M6 Async Work & Rate Limiting** | `backend-m6-background-jobs` | `BackgroundTasks` vs a queue + worker; 202 + polling | B | `backend-m4-def-vs-async-def` |
| | `backend-m6-rate-limit-algorithms` | Token bucket vs fixed window vs sliding window (log & counter) | **A** (**RateLimiterSimulator**) | `backend-m1-status-codes` |
| | `backend-m6-rate-limit-redis` | Implementing a limiter on Redis (atomicity, TTL) → `See also` DBMS M8 | B | `backend-m6-rate-limit-algorithms`, `dbms-m8-caching` |

**Proposed Tier A (4):** `backend-m1-cors-preflight`, `backend-m6-refresh-rotation`, `backend-m4-def-vs-async-def`, `backend-m6-rate-limit-algorithms`.

### Simulator intent
- **CorsPreflightSimulator:** pick origin, method, headers, and credentials; it shows whether the browser sends a preflight, what the server must answer, and whether JS can read the response. *Predict:* "`fetch` with `Content-Type: application/json`: preflight or not?" → preflight.
- **TokenRotationSimulator:** a timeline with a client, an attacker copy of the refresh token, and the auth server. *Predict:* "The attacker uses the old refresh token after the client rotated. What should the server do?" → detect reuse and revoke the whole token family.
- **EventLoopStarvationSimulator:** one event-loop lane plus threadpool lanes; handlers of type `async def` + `time.sleep`, `async def` + `await asyncio.sleep`, and `def` + `time.sleep`. *Predict:* "Which variant blocks every other request?" (The existing `FastApiAsyncDefMotionGraphic.tsx` is a reference.)
- **RateLimiterSimulator:** a request stream with bursts; side-by-side token bucket and sliding window counters. *Predict:* "Burst of 10 at t=0 with capacity 5 and refill 1/s: how many pass?" (The existing `RateLimiterMotionGraphic.tsx` is a reference.)

---

## 2. Infrastructure & Messaging track (new, `infra`)

| Module | Lesson ID | Concept | Tier | Prereqs |
| :--- | :--- | :--- | :---: | :--- |
| **M1 Containers** | `infra-m1-containers` | Image vs container; layers & cache; a container = namespaces + cgroups | B | `os-m8-namespaces-cgroups` |
| | `infra-m1-dockerfile` | Dockerfile practices (multi-stage, non-root, `.dockerignore`) | C | `infra-m1-containers` |
| | `infra-m1-compose` | Docker Compose for local stacks | C | `infra-m1-containers` |
| **M2 Orchestration** | `infra-m2-kubernetes-basics` | Pods, Deployments, Services | B | `infra-m1-containers`, `net-m6-load-balancers` |
| | `infra-m2-probes-shutdown` | Liveness / readiness / startup probes; rolling updates; `SIGTERM` → grace period → `SIGKILL` | **A** (**RollingUpdateFlow**) | `infra-m2-kubernetes-basics`, `os-m1-signals` |
| | `infra-m2-resources-oom` | Requests/limits; `OOMKilled`; CPU throttling | B | `infra-m2-kubernetes-basics`, `os-m5-oom-and-leaks` |
| **M3 Messaging** | `infra-m3-queues-vs-logs` | Queues vs logs (RabbitMQ/SQS vs Kafka) | B | `backend-m6-background-jobs` |
| | `infra-m3-kafka` | Topics, partitions, consumer groups, offsets, lag | **A** (**KafkaPartitionSimulator**) | `infra-m3-queues-vs-logs` |
| | `infra-m3-delivery-semantics` | At-most/at-least/exactly-once; idempotent consumers; outbox pattern | B | `infra-m3-kafka`, `backend-m8-idempotency-keys` |
| **M4 Delivery** | `infra-m4-ci-cd` | CI/CD with GitHub Actions; lockfiles; caching | B | `infra-m1-containers` |
| | `infra-m4-safe-migrations` | Expand/contract DB migrations; zero-downtime deploys | B | `infra-m4-ci-cd`, `backend-m5-session-per-request` |

**Proposed Tier A (2 of max 4):** `infra-m2-probes-shutdown`, `infra-m3-kafka`.
**Track order:** `infra` may require `backend` (and earlier tracks); `backend` must not require `infra`.

---

## 3. Migration Table (real data, 7 Dec 2026)

Progress check: **no `backend_apis` question has progress/submissions/drafts** locally, and **no progress** on `backend-*` or `devops-*` lessons.

**Policy D12 (proposed, applies to every non-DSA, non-SQL track):** archive *puzzles* that re-implement a concept the lesson or simulator now teaches. **Keep** realistic *build labs* that sit after their concept lesson, such as the Redis rate limiter after the algorithms lesson, as the directive implies.

### 3.1 Questions (12)

| old_id | world | title | action | reason |
| :--- | :--- | :--- | :--- | :--- |
| `http-status-code-diagnostics` | W20 | HTTP 4xx & 5xx Status Code Diagnostics | archive | Puzzle; taught by `backend-m1-status-codes` |
| `idempotency-key-store` | W20 | HTTP Idempotency Key Store | keep (lab after `backend-m8-idempotency-keys`) | Realistic build |
| `cors-preflight-evaluator` | W20 | CORS Preflight OPTIONS Decision Engine | archive | Replaced by CorsPreflightSimulator |
| `jwt-auth-role-guard` | W31 | Stateless JWT Auth & Role-Based Access Guard | keep (lab after `backend-m6-authz-rbac-idor`) | Realistic build |
| `hmac-signed-jwt-engine` | W31 | HMAC-SHA256 Stateless Token Engine | archive | Hand-rolling token crypto is an anti-pattern to train; use a vetted library |
| `refresh-token-rotation-reuse` | W31 | Refresh Token Rotation with Replay Detection | keep (lab after `backend-m6-refresh-rotation`) | Realistic build; the simulator teaches, the lab practices |
| `pydantic-payload-validator` | W32 | Pydantic Schema Validation & HTTP 422 | keep (lab after `backend-m2-validators`) | |
| `dependency-injection-resolver` | W32 | FastAPI Dependency Injection Resolver | archive | Re-implements framework internals; puzzle |
| `sync-vs-async-handler-throughput` | W32 | Sync vs Async Def Event Loop Starvation | archive | Replaced by EventLoopStarvationSimulator |
| `async-job-queue-polling` | W33 | Asynchronous Job Dispatch & 202 Polling Pattern | archive | Duplicate of `http-202-polling-backoff` |
| `http-202-polling-backoff` | W33 | HTTP 202 Polling with Exponential Backoff | keep (lab after `backend-m6-background-jobs`) | |
| `redis-sliding-window-rate-limiter` | W34 | Redis Sliding Window Log Rate Limiter | keep (lab after `backend-m6-rate-limit-redis`) | The directive's "algorithms before Redis implementation" |

### 3.2 Worlds

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| W20 `backend-fastapi` | HTTP & Status Codes | keep → "HTTP Labs" | 1 lab remains |
| W31 `auth-security` | Auth & Security | keep → "Auth Labs" | 2 labs |
| W32 `fastapi-pydantic` | FastAPI & Pydantic | keep → "FastAPI Labs" | 1 lab |
| W33 `async-jobs-polling` | Async Jobs & Polling | keep | 1 lab |
| W34 `redis-rate-limiter-boss` | Redis & Rate Limiting Boss | keep → "Rate Limiting Lab" ("Boss" wording dropped) | 1 lab |

Consider consolidating W20/W32/W33 into one "FastAPI Labs" world in the UI pass. Slugs stay stable either way.

### 3.3 Concept lessons (6)

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `backend-http` | What is an HTTP request? | migrate → `backend-m1-http-semantics` | Prereq `net-client-server` → resolved via the Networking alias |
| `backend-status` | What does a response status tell the client? | migrate → `backend-m1-status-codes` | |
| `devops-docker` | Docker containers, layers, and cgroup limits | migrate → `infra-m1-containers` (**track change → `infra_messaging`**) | D6 |
| `devops-kafka` | Kafka logs, partitions, and consumer lag | migrate → `infra-m3-kafka` | Upgraded to Tier A |
| `devops-kubernetes` | Kubernetes pods, probes, and graceful shutdown | migrate → `infra-m2-probes-shutdown` | Upgraded to Tier A |
| `devops-cicd` | GitHub Actions CI/CD, lockfiles, and safe migrations | migrate → `infra-m4-ci-cd` | "Safe migrations" half → `infra-m4-safe-migrations` |

Modules `backend-web-basics` and `backend-devops-mental-models` are archived after migration. `curriculum.json` gains a citadel entry `infra_messaging` (lessons-only; no worlds).

---

## 4. Definition of Done

Sprint 0 gates, plus: 4 backend Tier A + 2 infra Tier A lessons with predicts · Infra appears as its own track with derived counters · archived questions redirect to the owning lesson · kept labs show a "Learn first" link to their concept lesson (challenge→lesson mapping) · `as_of` on OWASP, OAuth BCP, Kafka (KRaft), and Kubernetes claims · browser checks for all simulators.

---

## 5. Sources & fact-check list

| Claim | Source | Notes / as of Dec 2026 |
| :--- | :--- | :--- |
| Safe and idempotent methods | RFC 9110 § 9.2 | |
| Problem Details for HTTP APIs | RFC 9457 (obsoletes 7807) | |
| Cookie attributes, `SameSite` | RFC 6265 + the `rfc6265bis` draft; MDN | Check whether 6265bis has been published as an RFC before saying "standard" |
| CORS & preflight rules ("simple requests") | WHATWG Fetch standard; MDN CORS | |
| OAuth 2.0; PKCE for all clients; implicit grant deprecated; refresh token rotation/sender-constraining | RFC 6749; RFC 7636; RFC 9700 (OAuth 2.0 Security BCP, Jan 2025) | |
| JWT structure and pitfalls (`alg: none`, key confusion) | RFC 7519, RFC 8725 (JWT BCP) | |
| OWASP Top 10 (web) | owasp.org/Top10 | **Verify the current edition (2021 vs the 2025 release) before naming categories** |
| FastAPI runs `def` endpoints in a threadpool; blocking inside `async def` blocks the loop | FastAPI docs "Concurrency and async / await"; Starlette / AnyIO docs | AnyIO's default thread limiter is 40 tokens; verify before quoting the number |
| Uvicorn workers; Gunicorn + Uvicorn worker class; `fastapi run` | Uvicorn / FastAPI deployment docs | Recommendations have shifted; verify current guidance |
| Token bucket vs sliding window | Standard algorithms; IETF `draft-ietf-httpapi-ratelimit-headers` for headers | The header draft's status must be verified; don't call it a standard |
| Kubernetes termination: `SIGTERM`, `terminationGracePeriodSeconds` default 30 s, then `SIGKILL`; probe types | kubernetes.io "Pod Lifecycle", "Configure Liveness, Readiness and Startup Probes" | |
| Kafka consumer groups, partitions, offsets; ZooKeeper removed (KRaft only) in Kafka 4.0 | kafka.apache.org docs | **As of Dec 2026**, verify the 4.x release notes |
| Transactional outbox | Chris Richardson, microservices.io | Pattern reference |
| Containers = namespaces + cgroups; cgroup v2 | `namespaces(7)`, `cgroups(7)`; Docker docs | |

---

## 6. Open questions

1. **D6:** create the `infra_messaging` citadel (recommended), or keep Infra as a module inside `backend_apis`?
2. Approve **policy D12** (archive puzzles, keep build labs) for Backend, and apply it retroactively to GenAI (01) and DBMS (04)?
3. Approve the Tier A picks (4 backend, 2 infra)?
