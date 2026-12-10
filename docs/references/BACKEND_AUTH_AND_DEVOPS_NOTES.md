# Backend APIs, Auth, Reliability & DevOps Study Notes

> **Curriculum v3 note (7 Dec 2026):** these are background study notes, not rendered lesson content. The owning plan is [05_FASTAPI_AND_INFRA.md](../curriculum/05_FASTAPI_AND_INFRA.md) (Backend + the new Infrastructure & Messaging track); RAG/AI parts → [01_GENAI.md](../curriculum/01_GENAI.md). Concept homes follow the Concept Ownership Matrix in [MASTER_PLAN § 2](../curriculum/MASTER_PLAN.md#2-concept-ownership-matrix). Version-sensitive claims here (GIL, HTTP/3, MCP, OWASP, etc.) must be re-checked against the sprint fact-check lists before they go into a lesson.


> **Purpose:** Dedicated topic reference for ApexCaliber's Backend Engineering, Security/Auth, Distributed Reliability, AI/RAG Architecture, and DevOps/Resume Defense modules.
> **Primary Video Grounding:** AlgoMaster (`https://youtu.be/s9Qh9fWeOAk` — Groups 2 & 6), Piyush Garg (`https://youtu.be/lFeYU31TnQ8` — Ch. 6 Async Queues), Shivansh Vasu (`https://youtu.be/AA24OlKrRfo` — `02:31:16` HTTP/REST/RPC, `05:28:31` Queues/PubSub, `06:08:48` API Gateway & Rate Limiting), ByteByteGo Playlist (`https://youtube.com/playlist?list=PLCRMIe5FDPsd0gVs500xeOewfySTsmEjf` — Rate Limiter, Payment Consistency, Docker, Kafka, API Gateway, AI/RAG).

---

## 1. API Design & Communication (AlgoMaster Group 2 + Shivansh Vasu)

### REST vs. GraphQL vs. gRPC
| Style | Transport & Contract | Strengths | Avoid When |
| :--- | :--- | :--- | :--- |
| **REST (`JSON/HTTP`)** | Resource URLs + HTTP verbs (`GET/POST/PUT/DELETE`) + standard status codes (`200, 201, 400, 401, 404, 429, 503`). | Universal browser/CDN cacheability, clear semantics, trivial debugging. | Deeply nested multi-entity graphs causing 10 round-trips or massive over-fetching on mobile. |
| **GraphQL** | Single endpoint + strongly typed client query schema. | Client fetches exact fields needed (`no under/over-fetching`). | Simple public CRUD APIs where HTTP caching and strict rate-cost per query are critical (N+1 resolver risk!). |
| **gRPC (`Protobuf / HTTP/2`)** | Binary schema contract + multiplexed streaming. | Very low serialization overhead, strict typed stubs across internal microservices. | Direct browser frontends without gRPC-Web proxy or human-readable public partner APIs. |

---

## 2. Production API Reliability Must-Haves

### 2.1 Idempotency & Payment Safety (AlgoMaster Group 2 + ByteByteGo Payment Consistency)
```text
[ Client ] --POST /pay (Idempotency-Key: pay_89f2)--> [ Gateway / Payment API ]
                                                            |
                                        +-------------------+-------------------+
                                        | (Key unseen)                          | (Key seen)
                                        v                                       v
                          [ Atomic Ledger Write + Outbox ]             [ Return Stored Response ]
```
- **Why it breaks without it:** Network timeout drops the HTTP `200 OK` *after* the bank charged the card. Mobile client retries `POST /pay` -> customer gets billed **twice**.
- **Rule:** Mutations with side effects (`charge card`, `create booking`, `place order`) take an `Idempotency-Key` stored with the outcome inside the same transactional boundary.

### 2.2 Rate Limiting & API Gateway (Shivansh Vasu `06:08:48` + ByteByteGo Rate Limiter)
- **Gateway Responsibilities:** Auth/JWT validation, TLS termination, request schema sanitization, distributed throttling, observability tracing (`X-Request-ID`).
- **Rate-Limiting Algorithms:**
  - **Token Bucket:** Bucket holds up to `B` tokens, refills at `R/sec` — permits short legitimate bursts (page load loading 5 assets) while bounding steady rate.
  - **Leaky Bucket:** Fixed-rate queue drain — smooths spiky input into a constant downstream stream.
  - **Fixed / Sliding Window Counters:** Fast per-window counting in Redis (`INCR + EXPIRE` or sliding sorted-set log to avoid boundary-edge double bursts).

### 2.3 Circuit Breakers & Timeouts (AlgoMaster Group 6)
```text
  (Failure % > Threshold)             (Cooldown Elapsed)            (Probe Fails)
[ CLOSED ] ------------------> [ OPEN ] --------------------> [ HALF-OPEN ] -----------> [ OPEN ]
(Normal traffic)         (Fail fast + fallback)            (Allow limited probes)
      ^                                                                 |
      +---------------------------(Probes Succeed)----------------------+
```
- **Why timeouts + circuit breakers go together:** Without timeouts, 1 frozen external service ties up every thread/connection across upstream callers until the entire platform cascades down.

---

## 3. Event-Driven Systems & Async Queues (Piyush Garg Ch. 6 + ByteByteGo Kafka)

- **Queue vs. Pub/Sub (`Shivansh Vasu 05:28:31`):**
  - **Point-to-Point Work Queue (`SQS / RabbitMQ / BullMQ`):** Each message processed once by one available worker in a pool (e.g., send invoice email).
  - **Event Log / Pub/Sub (`Kafka`):** Partitioned append-only log consumed independently by multiple consumer groups (Orders -> Analytics Group, Fraud Group, Notification Group all react to `OrderPlaced` independently).
- **Transactional Outbox Pattern:** Never write to SQL *then* publish to Kafka in two uncoordinated steps — if the process crashes in between, DB and Kafka diverge permanently. Write both order + `outbox_events` row in one DB transaction, then relay asynchronously.

---

## 4. Auth, DevOps & AI Infrastructure Modules (ApexCaliber Curriculum Completion)

### 4.1 Auth & JWT Lifecycle (ApexCaliber Auth Module)
- **Access Token (Short TTL, e.g., 15m) + Refresh Token (HTTP-only Secure Cookie, rotated & hashed in DB):**
  - **Stateless vs. Revocable Trade-off:** Pure JWTs cannot be revoked instantly on password change or stolen laptop without either short expiry + refresh-token revocation list or Redis session blacklist (`jti`).
- **RBAC / AuthZ Check:** Never trust `user_id` or `role` from JSON request body; derive actor identity exclusively from verified token/session claims and verify ownership on every resource query (`IDOR` prevention).

### 4.2 DevOps & Observability Essentials (ByteByteGo Infra + ApexCaliber Track)
- **Docker Containers vs. VMs:** Containers share the host Linux kernel via namespaces + cgroups (fast startup, consistent env parity); keep images minimal (multi-stage builds, non-root user, zero baked `.env` secrets).
- **Zero-Downtime Deploys & Health Checks:** Readiness probe (`/readyz` verifies DB/Redis reachable before LB routes traffic) vs. Liveness probe (`/healthz`).
- **Three Pillars of Observability:** Structured JSON Logs (with `request_id` correlation), Metrics (`RED`: Rate, Errors, p95/p99 Duration), and Distributed Traces across gateway -> API -> worker.

### 4.3 AI / RAG Systems Architecture (ByteByteGo Playlist)
- **Two Separate Pipelines:**
  1. **Offline Ingestion:** Document loader -> Chunker (overlap tuning) -> Embedding model -> Vector DB (`HNSW`) + metadata store.
  2. **Online Query:** User prompt -> Embed query -> Hybrid Retrieval (Vector similarity + BM25 keyword filter) -> Optional Re-ranker -> Grounded prompt -> Streaming SSE response.

---

## 5. Resume Defense Prompts ("Why X Instead of Y?") — Checkpoint 7 Bridge

Include a compact comparison card in every Backend/DevOps module so learners can defend real engineering decisions cleanly:
- *"Why did we put Email & Receipt generation on a queue instead of awaiting SMTP in the `/checkout` endpoint?"*
- *"Why short-lived JWT + revocable Refresh Token instead of 30-day stateless JWT?"*
- *"Why Token Bucket in Redis instead of an in-memory Python dictionary inside each FastAPI pod?"*
- *"Why Postgres + `FOR UPDATE` / optimistic version check for inventory instead of eventual-consistency NoSQL?"*
