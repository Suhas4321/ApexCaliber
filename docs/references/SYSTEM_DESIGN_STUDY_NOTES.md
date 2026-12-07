# System Design Study Notes & ByteByteGo Diagram Playbook

> **Curriculum v3 note (7 Dec 2026):** these are background study notes, not rendered lesson content. The owning plan is System Design (unscheduled in v3; see [MASTER_PLAN D7](../curriculum/MASTER_PLAN.md)). Concept homes follow the Concept Ownership Matrix in [MASTER_PLAN § 2](../curriculum/MASTER_PLAN.md#2-concept-ownership-matrix). Version-sensitive claims here (GIL, HTTP/3, MCP, OWASP, etc.) must be re-checked against the sprint fact-check lists before they go into a lesson.


> **Purpose:** Curated study synthesis for upcoming ApexCaliber System Design upgrades (**Checkpoint 5: Interactive Progressive Stepper** and **Checkpoint 7: Production Architecture & Trade-Off Stories**).
> **Design Standard:** Follow [DESIGN.md](../../DESIGN.md) and [01-design-invariants.md](../../.agents/rules/01-design-invariants.md) — progressive left-to-right flows, Cobalt Studio semantic colors (Cobalt, Emerald, Amber, Crimson; zero violet), zero `Math.random()` fake telemetry, and plain-English "why it broke before we added it" storytelling.

---

## 1. Verified Reference Sources Analyzed

| Source | Author / Channel | URL | What We Extracted for ApexCaliber |
| :--- | :--- | :--- | :--- |
| **System Design was HARD until I Learned these 30 Concepts** | **AlgoMaster** (Ashish Pratap Singh) | `https://youtu.be/s9Qh9fWeOAk` | 30 foundational concepts organized cleanly into 6 progressive capability groups. |
| **System Design for Beginners** | **Piyush Garg** | `https://youtu.be/lFeYU31TnQ8` | Bottleneck-driven single-server-to-distributed progression with concrete request flows. |
| **Learn System Design Fundamentals in One Video (FAANG Prep 2026)** | **Shivansh Vasu** | `https://youtu.be/AA24OlKrRfo` | Timestamped HLD + LLD + Schema Modeling pairing from requirements to production scaling. |
| **System Design Playlist** | **ByteByteGo** (Alex Xu & Sahn Lam) | `https://youtube.com/playlist?list=PLCRMIe5FDPsd0gVs500xeOewfySTsmEjf` | Signature left-to-right layered diagrams, progressive component reveal, short node labels, active packet pulse metaphor, and canonical real-world designs. |

---

## 2. The ByteByteGo Diagram & Visual Grammar (How ApexCaliber Must Draw Systems)

ByteByteGo diagrams work because a learner's eye scans **cause -> effect** without getting lost in spiderweb arrows:

1. **Strict Left-to-Right Layered Topology:**
   - **Far Left:** Clients (`Mobile`, `Browser`, `Webhook Caller`)
   - **Middle-Left:** Edge / Routing (`DNS`, `CDN`, `API Gateway`, `Load Balancer`)
   - **Center:** Stateless Compute & Coordination (`App Services`, `Workers`, `Message Queue / Event Bus`)
   - **Right:** Stateful Persistence (`Primary/Replica DB`, `Cache`, `Object/Blob Storage`, `Vector Store`)
2. **Progressive Disclosure (Never Show All 12 Boxes on Slide 1):**
   - Step 1 shows **only** what is needed for 100 users (`Client -> Single Server + DB`).
   - Each next step names **one concrete bottleneck** (traffic spike, hot reads, slow external API, write lock) and drops in **one new box** to fix it.
3. **Ultra-Short Box Labels + Detail on Click:**
   - Diagrams show short names (`LB`, `Redis Cache`, `Order Worker`, `Primary DB`) instead of paragraphs inside boxes.
   - Detailed explanation (`why it exists`, `what fails without it`, `latency/cost trade-off`) lives in the inspector/drawer when clicked.
4. **Animated Flow Pulses = State Story:**
   - Color-coded active request paths show *where the packet goes* (e.g., Cobalt for normal request, Emerald for cache hit, Amber for queued/async background path, Crimson for dropped/rate-limited/failed SPOF).
5. **Semantic Container Boundaries:**
   - Group tightly coupled nodes inside dashed boundary boxes (`Edge Tier`, `Compute Pool`, `Async Worker Tier`, `Data Tier`) so mental boundaries stay crisp.

---

## 3. Progressive Scaling Ladder (Merged Synthesis: Piyush Garg + AlgoMaster + Shivansh Vasu)

### Step 1: Day-Zero Monolith (1 -> 1,000 Users)
- **What exists:** Client resolves domain via DNS, hits 1 application server + 1 database on the same host or paired instance.
```text
[ Client ] --HTTPS--> [ API + Worker Process ] ---> [ Single DB ]
```
- **When it breaks (Single Point of Failure / SPOF):** At 10k+ concurrent users or one heavy export query, CPU/RAM/disk saturates and the single box drops every endpoint at once.

### Step 2: Vertical vs. Horizontal Scaling + Load Balancer + Reverse Proxy
- **Vertical Scaling (Scale Up):** Bigger CPU/RAM on one machine. Zero code change, hits a hardware ceiling and keeps a single point of failure.
- **Horizontal Scaling (Scale Out):** Multiple stateless app instances behind a **Reverse Proxy / Load Balancer**.
- **Routing Algorithms (Piyush Garg Ch. 4–5 + AlgoMaster Group 4):**
  - `Round Robin` — Even rotation when instances have equal capacity and short uniform requests.
  - `Least Connections` — Sends traffic to the least-busy server when request durations vary wildly.
  - `IP Hash` — Pins a client IP to the same server (useful for sticky local state, risky behind shared NAT).
  - **Path-Based Routing (L7 Load Balancer — Shivansh Vasu `03:07:18` & Piyush Garg Ch. 5):** Route `/auth/*` to the Auth pool and `/api/orders/*` to the Order pool so heavy checkout traffic never starves login.
```text
                        +---> [ Auth Pool (x2) ]
[ Client ] --> [ L7 LB ]
                        +---> [ Order Pool (x4) ] ---> [ DB ]
```

### Step 3: Caching & CDN (Kill Read Latency Before Touching Disk)
- **CDN (Edge Cache):** Static media, JS bundles, and cacheable GET payloads served physically close to users.
- **In-Memory Cache (Redis / Memcached):** Sub-millisecond key-value lookup in front of disk-backed SQL.
- **Core Strategies (AlgoMaster Group 4):**
  - `Cache-Aside` (Lazy Load): Check cache -> miss -> query DB -> write cache -> return.
  - `Write-Through`: Write cache and DB synchronously together (stronger freshness, slower writes).
  - `LRU Eviction`: Drop least-recently-used keys when RAM fills.
- **Production Trap (`Cache Stampede`):** Popular key expires at once -> 5,000 requests miss simultaneously and slam the DB. Fix with per-key lock / request coalescing / staggered TTL jitter.

### Step 4: Database Replication, Partitioning & Sharding (Fix the Data Bottleneck)
- **Primary-Replica Replication:** 1 Primary accepts writes and streams WAL/binlog to Read Replicas (`Read-heavy workloads scale horizontally`).
  - **Pitfall:** *Replication lag* — user updates profile on Primary, refreshes page immediately, hits lagging Replica, sees old data (`Read-Your-Own-Writes` bug).
- **Partitioning & Sharding:** Split one huge table across nodes by `shard_key` (e.g., `tenant_id` or `user_id`).
  - **Consistent Hashing (AlgoMaster Group 5):** Virtual ring avoids remapping nearly all keys when a shard node is added or dies.
  - **CAP Theorem:** Under a network partition (`P`), a distributed store chooses either **Consistency (`C`)** (refuse stale reads/writes) or **Availability (`A`)** (serve best-known state and reconcile).

### Step 5: Message Queues & Async Decoupling (Piyush Garg Ch. 6 + ByteByteGo)
- **Rule:** Keep the critical path synchronous (validate + write order row + return `202 / 201`); push slow side effects to queues.
```text
[ Client ] --> [ Order API ] --sync--> [ Orders DB ]
                     |
                     +---publish---> [ Queue: Kafka / RabbitMQ / SQS / BullMQ ]
                                           |---> [ Email Worker ]
                                           +---> [ Inventory Worker ]
```
- **Push vs. Pull Consumers (Piyush Garg Ch. 6):** Queues buffer traffic spikes so downstream SMTP/ERP services never get overwhelmed.
- **Reliability Rules:** Workers must be **idempotent** (safe to run the same message twice on retry) and route poison messages to a **Dead-Letter Queue (DLQ)**.

### Step 6: Distributed Microservices, Reliability & Consensus
- **Monolith -> Microservices (Shivansh Vasu `02:05:25`):** Start modular monolith; split only when independent deploy cadence, team ownership, or isolated scaling bottlenecks justify network hops.
- **API Gateway & Rate Limiting (AlgoMaster Group 2 + Shivansh Vasu `06:08:48`):** Auth, TLS termination, throttling (`Token Bucket` / `Leaky Bucket`), schema validation at the edge.
- **Circuit Breaker:** Stop calling a failing downstream dependency repeatedly once failure rate crosses a threshold; fail fast or return degraded fallback, probe gently (`Half-Open`) before restoring.
- **Consensus (`Raft / Paxos`):** Leader election and replicated logs for coordination metadata when split-brain cannot be tolerated.

---

## 4. HLD + LLD + Schema Pairing (Shivansh Vasu + ByteByteGo Playlist)

Shivansh Vasu's interview flow (`00:55` -> `01:05:40` -> `06:16:00`) pairs **system boxes** with **concrete code boundaries and schemas** so architecture stays real:

1. **Clarify Scope & Constraints (`00:55`):** Functional requirements (exact user actions) + Non-functional requirements (latency, throughput, consistency vs. availability, durability).
2. **HLD Topology (`03:50`):** Draw the left-to-right pipeline first for happy path, then add redundancy, caches, queues, and monitoring.
3. **LLD Class/Module Boundaries (`01:00:21`):** Map each core service to clean interfaces (Strategy, Factory, Observer, RateLimiter interface) so swaps stay isolated.
4. **Data Schema Modeling (`01:05:40`):** Explicit tables/collections, primary keys, foreign keys, secondary indexes, and partition/shard keys *before* guessing database scale.

### Canonical ByteByteGo Architectures to Model in ApexCaliber

| System | Key Progressive Layers | Defining Design Insight |
| :--- | :--- | :--- |
| **URL Shortener** | API Gateway -> App Pool -> Redis Hot Cache -> Partitioned SQL/NoSQL | Read:Write asymmetry (`100:1`+); base62/hash collision avoidance vs. pre-generated key ranges. |
| **Rate Limiter** | Edge Middleware / Gateway -> Redis Lua Atomic Counters -> Services | `Token Bucket` (allows controlled bursts) vs. `Leaky Bucket` (smooth steady outflow); must live outside app RAM so instances share state. |
| **YouTube / Video Pipeline** | Upload -> Object Storage -> Async Transcode DAG -> CDN Edge | Split control metadata (DB) from heavy binary blobs (S3 + CDN); fan-out parallel chunk encoding via workers. |
| **Real-Time Chat** | Persistent WebSocket Gateway -> Presence/Session Store -> Pub/Sub -> Message DB | Stateful socket tier separated from stateless HTTP APIs; ordered message IDs per conversation partition. |
| **Payment System** | Checkout API -> Idempotency Key + Ledger DB -> Payment PSP -> Outbox / Queue | Prevent double charges on client retries; double-entry ledger + async reconciliation. |
| **Web Crawler** | URL Frontier Queue -> Deduplicator -> DNS Cache -> Fetcher Pool -> Content Hash Store | Politeness per domain + Bloom filter/hash deduplication so the crawler avoids infinite link traps. |
| **AI / RAG System** | Ingestion Chunker -> Embedding Worker -> Vector DB -> Query Retriever + LLM Gateway | Offline indexing pipeline separated from low-latency online retrieval + prompt context window budgeting. |

---

## 5. Direct Curriculum Map to AlgoMaster's 30 Concepts

| Group | Concepts Covered | Primary ApexCaliber Home |
| :--- | :--- | :--- |
| **1. Networking Foundations** | Client-Server, IP, DNS, Proxy vs. Reverse Proxy, Latency, HTTP/HTTPS | [NETWORKING_AND_PROTOCOLS_NOTES.md](./NETWORKING_AND_PROTOCOLS_NOTES.md) |
| **2. APIs & Communication** | APIs, REST vs. GraphQL, WebSockets, Webhooks, Idempotency, Rate Limiting | [BACKEND_AUTH_AND_DEVOPS_NOTES.md](./BACKEND_AUTH_AND_DEVOPS_NOTES.md) |
| **3. Data Storage** | SQL vs. NoSQL, B-Tree Indexing, Primary-Replica Replication, Partitioning & Sharding | [DBMS_INDEXING_AND_LOCKING_NOTES.md](./DBMS_INDEXING_AND_LOCKING_NOTES.md) |
| **4. Scaling & Building Blocks** | Vertical/Horizontal Scaling, Load Balancing, Caching (`Cache-Aside`, `Write-Through`, `LRU`), CDN | This file (Checkpoint 5 Stepper) |
| **5. Distributed Systems** | Scalability/Availability/Reliability, SPOF, Consistent Hashing, CAP, Message Queues (`Kafka`, `RabbitMQ`) | This file (Checkpoint 5 Stepper & HLD) |
| **6. Architecture & Reliability** | Microservices, Serverless, Event-Driven Architecture, Circuit Breaker, Consensus (`Raft`/`Paxos`) | This file + [BACKEND_AUTH_AND_DEVOPS_NOTES.md](./BACKEND_AUTH_AND_DEVOPS_NOTES.md) |

---

## 6. How Checkpoint 5 & Checkpoint 7 Use This Material

1. **System Design Stepper (Checkpoint 5):**
   - Instead of showing a finished 12-box architecture immediately, give the user **3–4 traffic/bottleneck steps** (`100 users` -> `10k users / CPU spike` -> `Read-heavy lag` -> `Async side-effects`) inspired directly by Piyush Garg + ByteByteGo.
   - Each node uses short labels, interactive inspection (clicking `Redis` or `L7 LB` shows *Why We Added It* + *What Breaks Without It*), and semantic pulse flows.
2. **Production `<StoryDeck/>` Incidents (Checkpoint 7):**
   - Pair every concept with a 4-card production story (`Symptom` -> `Root Cause` -> `Architecture Fix` -> `Result`), e.g.:
     - *Checkout double-charge* (missing Idempotency-Key on retry)
     - *Stale profile after save* (Primary-Replica replication lag)
     - *Email outage crashing order checkout* (synchronous SMTP call instead of queue)
     - *Cascade failure across 4 microservices* (missing Circuit Breaker + timeout budget)
