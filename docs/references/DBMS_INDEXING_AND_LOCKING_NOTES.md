# DBMS, Indexing, Sharding & Locking Study Notes

> **Curriculum v3 note (7 Dec 2026):** these are background study notes, not rendered lesson content. The owning plan is [04_DBMS_AND_SQL.md](../curriculum/04_DBMS_AND_SQL.md). Concept homes follow the Concept Ownership Matrix in [MASTER_PLAN § 2](../curriculum/MASTER_PLAN.md#2-concept-ownership-matrix). Version-sensitive claims here (GIL, HTTP/3, MCP, OWASP, etc.) must be re-checked against the sprint fact-check lists before they go into a lesson.


> **Purpose:** Dedicated topic reference for ApexCaliber's Data Storage & Database Engineering curriculum (Schema Modeling, SQL vs. NoSQL, B-Tree & Specialized Indexes, Replication, Sharding, Caching, and Transaction Locking).
> **Primary Video Grounding:** AlgoMaster (`https://youtu.be/s9Qh9fWeOAk` — Groups 3 & 4), Piyush Garg (`https://youtu.be/lFeYU31TnQ8` — Phase 4 DB Scaling), Shivansh Vasu (`https://youtu.be/AA24OlKrRfo` — `01:05:40` Schema Modeling, `04:01:00–05:20:05` SQL vs. NoSQL/Sharding/Replication), ByteByteGo Playlist (`https://youtube.com/playlist?list=PLCRMIe5FDPsd0gVs500xeOewfySTsmEjf` — Sharding, Caching, Vector DBs, Payment Consistency).

---

## 1. Progressive Data Evolution (How Storage Grows Under Traffic)

Follow Piyush Garg + ByteByteGo progression: never jump straight to sharded NoSQL when one indexed Postgres instance solves 90% of day-one workloads.

```text
Phase 1: Single Primary DB (Indexed Tables, ACID Transactions)
   |  Bottleneck: Read queries (90% of traffic) compete with checkout writes
   v
Phase 2: Primary (Writes) ===WAL/binlog===> Read Replicas (Reads) + Redis Hot Cache
   |  Bottleneck: Dataset exceeds single disk/RAM or write IOPS saturates Primary
   v
Phase 3: Horizontal Sharding (Partitioned by tenant_id / user_id via Consistent Hashing)
```

---

## 2. Schema Modeling & SQL vs. NoSQL (Shivansh Vasu `01:05:40` & `04:01:00`)

### Schema-First Habit (`01:05:40`)
Before choosing a database vendor, lock down:
1. **Entities & Relationships:** `1:1`, `1:N`, `M:N` join tables (`users`, `orders`, `order_items`, `ledger_entries`).
2. **Access Patterns:** Exact top 3 queries (`GET /orders?user_id=... ORDER BY created_at DESC LIMIT 20`).
3. **Consistency Requirement:** Financial ledgers and inventory locks require strict **ACID transactions**; activity feeds or analytics logs tolerate eventual consistency.

### Decision Matrix: Postgres vs. Document (MongoDB) vs. Redis

| Storage Engine | Core Strength | Ideal Production Fit | Classic Mistake to Avoid |
| :--- | :--- | :--- | :--- |
| **PostgreSQL (Relational)** | Strict ACID, joins, foreign keys, `SELECT ... FOR UPDATE`, JSONB + GIN/B-Tree/H3 extensions. | Orders, payments, seat inventory, user accounts, SaaS multi-tenant state. | Skipping composite indexes and doing full table scans (`Seq Scan`) at 5M rows. |
| **NoSQL Document / Wide-Column** | Flexible schema per record, built-in horizontal partition scaling, high write ingestion. | Event telemetry, IoT payloads, catalog attributes with wildly varying shape. | Using NoSQL for relational ledger data and manually fighting broken joins / partial writes in app code. |
| **Redis (In-Memory)** | Sub-millisecond key/value + atomic Lua/TTL (`SET key val NX EX 300`). | OTP codes with auto-expiry TTL, shared rate-limiter counters, distributed locks, hot session cache. | Treating volatile Redis RAM as the primary database of record for irreplaceable financial records. |

---

## 3. Indexing Internals (Why Queries Go From 4,000ms to 2ms)

- **B-Tree Index (AlgoMaster Group 3 — Standard SQL Index):**
  - Balanced multi-way search tree keeping keys sorted on disk pages (`O(log N)` traversal instead of `O(N)` full table scan).
  - Supports equality (`=`), range scans (`BETWEEN`, `>`), and prefix sorting (`ORDER BY created_at DESC`).
  - **Leftmost Prefix Rule (Composite Index `(user_id, created_at)`):** Fast for filtering by `user_id` or `user_id + created_at`, useless if a query skips `user_id` and filters only on `created_at`.
  - **Write Cost Trade-Off:** Every `INSERT / UPDATE / DELETE` must update every index on the table — over-indexing hurts write throughput.
- **Beyond B-Tree (ApexCaliber Curriculum Bridges):**
  - **GIN / Inverted Index:** Full-text keyword search, array containment, Postgres `JSONB` queries.
  - **Spatial / Hex Grid Indexing (e.g., Uber H3 / PostGIS):** Nearby driver lookup maps 2D coordinates to spatial grid buckets instead of scanning all GPS rows.
  - **Vector Index (`HNSW / IVF`, ByteByteGo RAG):** Fast approximate nearest-neighbor search over high-dimensional embeddings in RAG pipelines.

---

## 4. Replication, Partitioning & Sharding (AlgoMaster Group 3 & 5)

### Primary-Replica Replication
```text
[ Write API ] ---> [ Primary DB ]
                        |
                        +---async WAL stream---> [ Replica 1 ] <--- [ Read API ]
                        +---async WAL stream---> [ Replica 2 ] <--- [ Analytics ]
```
- **Replication Lag Trap (`Read-Your-Own-Writes`):** Async replicas lag by milliseconds to seconds. After a user saves a record on Primary, immediately routing their next `GET` to a lagging Replica makes their edit "disappear."
  - **Fix:** Route a user's reads to Primary for a short write-window (e.g., 5s after mutation) or return mutated entity state directly in the `POST/PUT` response.

### Partitioning vs. Sharding & Consistent Hashing
- **Vertical Partitioning:** Split wide tables (e.g., move rarely accessed heavy blobs/descriptions into a separate table).
- **Horizontal Sharding:** Split rows across independent DB machines by `shard_key`.
- **Shard Key Mistake (`Celebrity Hot Shard`):** Sharding tweets/orders by `date` puts today's entire write load on 1 hot shard. Sharding by high-cardinality `user_id` or hashing keys across virtual nodes spreads load evenly.
- **Consistent Hashing (AlgoMaster Group 5):** Places servers and keys on a hash ring so adding/removing 1 shard moves only `~1/K` keys instead of rehashing all data (`hash(key) % N`).

---

## 5. Caching Patterns & Concurrency Locking (ApexCaliber Core Modules)

### Caching Strategies (AlgoMaster Group 4)
- **Cache-Aside (Lazy):** `Read Cache -> Miss -> Query DB -> Populate Cache -> Return`.
- **Write-Through:** `Write Cache + DB together` (fresh reads, higher write latency).
- **TTL + Jitter:** Randomize cache expiry slightly (`300s + jitter(0..30s)`) to prevent **Cache Stampede** when thousands of keys expire together.

### Pessimistic vs. Optimistic Locking (Real Inventory & Booking)
- **Problem Scenario:** Two users click **"Confirm Seat A12"** on BookMyShow at the exact same millisecond.
- **Pessimistic Locking (`SELECT ... FOR UPDATE`):** Locks the seat row for the active DB transaction so the second writer waits (or fails fast with `NOWAIT / SKIP LOCKED`). Best when contention on the same row is high (flash sales, seat reservation).
- **Optimistic Locking (`version` column check):** `UPDATE seats SET owner_id = :u, version = version + 1 WHERE id = :s AND version = :expected`. Zero lock hold during read/think time; retries if `rows_affected == 0`. Best when collisions are rare.
- **7-Minute Seat Hold Architecture (ApexCaliber Curriculum Pattern):**
  1. Combine short TTL hold (`expires_at = now + 7 min` or Redis TTL hold + DB `HELD` status).
  2. Checkout validates unexpired hold owned by `user_id` inside an ACID transaction (`status = BOOKED` only if still held by that user).

---

## 6. ApexCaliber Curriculum & `<StoryDeck/>` Hooks (For Checkpoint 7)

- **Case 1: The Disappearing Save (`Replication Lag`)** — User updates profile on Primary, refreshes screen, Replica returns old name.
- **Case 2: The Double-Booked Concert Seat (`Lost Update`)** — Read-then-write without `FOR UPDATE` or optimistic `version` check sells Seat A12 twice.
- **Case 3: 4 PM Cache Stampede (`Redis Outage Cascade`)** — Unjittered TTL expiration triggers 10k simultaneous SQL fallbacks and exhausts DB connections.
- **SQL Window Function Drill Focus:** Teach `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, and `LAG()`/`LEAD()` on realistic event/order logs rather than synthetic toy tables.
