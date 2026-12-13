# DDIA 2nd edition: study digest (own words)

> **Status: written 13 Dec 2026 by Claude (PLAN-ONLY step). No app code, no lesson YAML.**
> **Source:** *Designing Data-Intensive Applications*, 2nd edition, Martin Kleppmann and Chris Riccomini, O'Reilly, February 2026 (673 PDF pages, 14 chapters). The PDF is a **local copy** at `books/ddia-2e.pdf`, git-ignored (`books/*.pdf`). It is never committed and never quoted.
> **How this was made:** `pdftotext -layout`, then a script that locates chapter starts and the "Summary" page of every chapter; then targeted page reads (transactions 299 to 307, replication lag 209 to 214, fencing 374 to 377, durable execution 187 to 189, exactly-once 334, end-to-end argument 564 to 566). Page numbers below are the **printed** page numbers (PDF page = printed + 24).
> **Where the book lives (updated 13 Dec 2026, owner request):** the book PDF (673 pages, md5 `9f9b32db687e6c13a941acc13423d299`) is kept as **`ddia-2e.pdf` in the repo root** (`/home/suhas/Desktop/DSA/ddia-2e.pdf`, the owner's copy, restored) and as a second copy `books/ddia-2e.pdf` inside the Claude worktree. Both are git-ignored (`/*.pdf` and `books/*.pdf` in `.gitignore` on `main`). Never commit or quote the file. To re-extract text: `pdftotext -layout ddia-2e.pdf all.txt` (no Python PDF library is installed); chapter starts are PDF pages 25, 57, 89, 139, 185, 221, 275, 301, 369, 425, 475, 511, 563, 609 and PDF page = printed page + 24.
> **Copyright rule:** this is a study digest in my own words: ideas, trade-offs, failure modes. No passages, no figures, no tables are copied. Lessons built from it must also be written fresh, with every number run by us (HANDOFF § 2).
> **Not verified:** I read the chapter summaries and the sections named above in full, and the table of contents in full. The other sections are summarised from their headings and summaries; before a lesson leans on a specific claim from one of them, the worker re-reads those pages (the page ranges are in § 2).

## 1. Edition map (read this before citing "Chapter N")

The owner's list of 2E chapters matches the printed table of contents (checked against pages xi to xv). The 1E numbers used in [05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) § 4 are **old**; use the 2E column in anything a learner sees, or better, cite by topic.

| 2E ch | 2E title | printed pages | 1E equivalent (05b used these) |
| :--- | :--- | :--- | :--- |
| 1 | Trade-Offs in Data Systems Architecture | 1 to 25 | new (parts of 1E Ch1) |
| 2 | Defining Nonfunctional Requirements | 33 to 56 | 1E Ch1 (reliable, scalable, maintainable) |
| 3 | Data Models and Query Languages | 65 to 107 | 1E Ch2 |
| 4 | Storage and Retrieval | 115 to 150 | **1E Ch3** |
| 5 | Encoding and Evolution | 161 to 191 | **1E Ch4** (+ durable execution is new) |
| 6 | Replication | 197 to 243 | **1E Ch5** (+ sync engines, local-first is new) |
| 7 | Sharding | 251 to 271 | **1E Ch6 "Partitioning"** |
| 8 | Transactions | 277 to 335 | **1E Ch7** |
| 9 | The Trouble with Distributed Systems | 345 to 388 | **1E Ch8** |
| 10 | Consistency and Consensus | 401 to 440 | **1E Ch9** |
| 11 | Batch Processing | 451 to 481 | 1E Ch10 |
| 12 | Stream Processing | 487 to 529 | **1E Ch11** |
| 13 | A Philosophy of Streaming Systems | 539 to 579 | 1E Ch12 "The Future of Data Systems" |
| 14 | Doing the Right Thing | 585 to 597 | 1E Ch12 (ethics part), expanded |

Rule of thumb: for 1E Ch3 to Ch9 add **1**; for 1E Ch10 to Ch11 add **1**. The 05b map must be re-labelled by topic (done in the 06 plan, WO-D01).

## 2. Chapter digests

Each entry: **Core ideas** (what to teach) · **Trade-off** (the either/or) · **Failure modes** (what breaks) · **Drill hook** (fits the 4-step loop; fintech where it fits).

### Ch 1: Trade-Offs in Data Systems Architecture (p. 1 to 25)

- **Core ideas.** Two kinds of systems: operational (OLTP, many small reads and writes by users) and analytical (OLAP, few big scans by analysts). Data warehouses and lakes get fed from operational systems by ETL. A *system of record* holds the truth; *derived data* (caches, indexes, views, warehouse tables) can be rebuilt from it. Cloud versus self-hosting is a cost, control and skill decision; cloud-native systems split storage from compute. Distributed is not free: network faults, partial failure, harder debugging; a single machine goes a long way. Data also has legal weight: privacy law, data minimisation, audit duties.
- **Trade-off.** Cloud service (less ops, less control, lock-in) vs self-host. Single node (simple, limited) vs distributed (scale, availability, latency, complexity).
- **Failure modes.** Treating a derived store as the truth; going distributed too early; storing data that is a liability.
- **Drill hook.** Tier C reference card ("system of record vs derived data"), plus a Domain-B question: which table in the lending service is the truth and which can be rebuilt?

### Ch 2: Defining Nonfunctional Requirements (p. 33 to 56)

- **Core ideas.** A worked case (a social timeline: compute on read vs materialise on write) shows that "fast" needs a definition. Performance is described by **percentiles of response time** (median, p95, p99), not the average; tail latency matters because a page needs many calls. Throughput is a different number from latency. Reliability = continuing to work when parts fail: hardware faults are mostly independent, software faults are correlated; humans are the biggest source of outages (blameless post-mortems). Scalability = performance stays acceptable as load grows; know your *load parameters* first. Shared-memory, shared-disk and shared-nothing are the three architectures. Maintainability = operability, simplicity (hide complexity behind good abstractions), evolvability (avoid irreversible steps).
- **Trade-off.** Precompute (fast read, costly write, fan-out problems for popular accounts) vs compute at read time. Retries help or hurt: unbounded retries can keep an overloaded system down (metastable failure).
- **Failure modes.** Averages hide the slow tail; retry storms; one slow dependency stalls a request that waits for many.
- **Drill hook.** Backend: percentile calculation from a latency list; `Retry-After` plus backoff with jitter; load shedding. Reuse: System Design (SLO wording), Networking (tail latency).

### Ch 3: Data Models and Query Languages (p. 65 to 107)

- **Core ideas.** Relational vs document: object-relational mismatch, normalisation vs denormalisation, many-to-one and many-to-many, star and snowflake schemas for analytics, "schema on write" vs "schema on read". Graph models (property graphs, Cypher, SQL recursive queries, triples and SPARQL, Datalog), GraphQL, **event sourcing and CQRS** (append-only events, read-optimised views built from them), DataFrames and arrays as a bridge to ML. Finance note: ledgers with double-entry accounting are a data model of their own.
- **Trade-off.** Document (locality, flexible, weak joins) vs relational (joins, constraints) vs graph (many hops). Explicit vs implicit schema.
- **Failure modes.** Denormalised copies drifting from the source; "schemaless" that still has a hidden schema in code.
- **Drill hook.** DBMS M4 already covers normal forms; add one lesson "ledger as events" (double-entry, immutable rows, balance as a derived view). Reuse: DBMS M2 (recursive CTE ties to graph queries), GenAI (DataFrames).

### Ch 4: Storage and Retrieval (p. 115 to 150)

- **Core ideas.** OLTP engines come in two families. **Log-structured** (append only, sorted runs, merge in the background: SSTables, LSM-trees) gives high write throughput and compacts later. **Update-in-place** (fixed pages, B-trees) is the default in relational databases and tends to read faster. Compare by read, write and space amplification. Secondary and multicolumn indexes, covering columns, in-memory stores. Analytics: column-oriented storage, compression, vectorised or compiled execution, materialised views and data cubes. Special indexes: multidimensional (R-tree), full-text, **vector embeddings** (similarity search).
- **Trade-off.** LSM (write-optimised, compaction cost, read checks several files) vs B-tree (read-optimised, write amplification, page splits). Row vs column layout.
- **Failure modes.** An index that cannot serve the query (function on the column, wrong column order); too many indexes slow writes; compaction stalls.
- **Drill hook.** Backend: query-plan assertion; N+1 with `max_queries`. Reuse: DBMS M5/M6 (B-tree simulator exists), GenAI (vector index lesson), DSA (LSM merge = k-way merge; skip list; Bloom filter fits hashing).

### Ch 5: Encoding and Evolution (p. 161 to 191)

- **Core ideas.** In-memory structures must become bytes for the wire or the disk. Language-specific serialisation is brittle and unsafe. JSON/XML/CSV are human-readable but vague about numbers and binary. Schema-driven binary formats (Protocol Buffers with field tags; Avro with writer and reader schemas) give compact data and clear rules. The heart: **backward compatibility** (new code reads old data) and **forward compatibility** (old code reads new data), needed because rollouts are rolling and different versions run at once. Dataflow modes: through a database, through services (REST, RPC), through brokers. New in 2E: **durable execution and workflows** (a workflow engine logs every step, replays after a crash and skips calls already done) and event-driven architectures.
- **Trade-off.** Readability vs size and strictness. Durable execution gives exactly-once-like workflows but demands deterministic workflow code, idempotent external calls, and careful versioning of running workflows.
- **Failure modes.** Renaming a field breaks old clients; an unknown field crashes a strict parser; an old service rewrites a record and drops a new field; reordering steps in a workflow breaks replay of in-flight runs; a clock or random call inside a workflow.
- **Drill hook.** Backend M2: tolerant reader, additive changes, deprecation window; payout workflow with a retried charge step. Reuse: Python (Pydantic, `json` number traps), Networking (HTTP/REST), Infra (rolling deploys).

### Ch 6: Replication (p. 197 to 243)

- **Core ideas.** Why copy data: availability, durability, offline work, latency, read scaling. Three designs. **Single-leader**: writes go to the leader, followers copy the change log; sync vs async copying; adding followers; handling node outages and failover; replication-log formats. **Replication lag** causes three user-visible anomalies and three guarantees against them: *read-after-write* (see my own write), *monotonic reads* (time must not go backwards), *consistent prefix reads* (a reply must not appear before its question). **Multi-leader**: several regions, conflict handling (last-write-wins loses data; merge with CRDTs or operational transformation; or ask a human); **sync engines and local-first** apps are new in 2E. **Leaderless**: quorum reads and writes, read repair, anti-entropy, sloppy quorums, detecting concurrent writes with version vectors.
- **Trade-off.** Sync (no loss on failover, lower availability) vs async (fast, may lose recent writes when a follower is promoted). Single-leader simplicity vs multi-leader/leaderless resilience at the price of conflicts.
- **Failure modes.** Stale replica read right after a write ("my KYC status vanished"); promoted follower missing commits; split brain; LWW silently drops a concurrent update; clock skew picks the wrong winner.
- **Drill hook.** Fintech: stale read-replica KYC status; read-your-writes with a log-position token. Reuse: DBMS M8 replication lesson (extend with the three guarantees), System Design.

### Ch 7: Sharding (p. 251 to 271)

- **Core ideas.** Split data when one machine cannot hold or serve it. Multitenancy sharding (one shard or group per tenant). Key-value sharding: **by key range** (ordered, range scans work, hot spots when keys are sequential) vs **by hash** (even spread, range scans lost); consistent hashing and fixed-shard-count schemes; a compound key (partition key + sort key) keeps range scans inside one shard. Skew and **hot spots** (a celebrity key) need explicit relief. Rebalancing automatic vs manual. **Request routing** (client, any-node, routing tier, coordination service). **Secondary indexes** on a sharded store: *local* (cheap write, scatter-gather read) vs *global* (single-shard read, multi-shard write).
- **Trade-off.** Range vs hash; local vs global index; auto vs manual rebalance (auto can cascade when a node is merely slow).
- **Failure modes.** Time-ordered keys all hit the newest shard; `hash(key) % N` reshuffles almost everything when N changes; cross-shard writes cannot be atomic without help.
- **Drill hook.** Backend/DSA-flavoured: implement a consistent-hash ring (ties to DSA hashing and binary search), pick a shard key for loans. Reuse: DBMS M8 sharding, System Design, DSA.

### Ch 8: Transactions (p. 277 to 335)

- **Core ideas.** ACID read honestly (the "C" belongs to the application; "I" has levels). Single-object vs multi-object operations. **Weak isolation levels**: read committed (no dirty reads or writes), **snapshot isolation / repeatable read** (consistent snapshot via MVCC; the SQL-standard name is ambiguous and engines differ), **preventing lost updates** (atomic UPDATE, explicit `FOR UPDATE`, automatic detection by some engines but not all, compare-and-set or version column), **write skew and phantoms** (two transactions read the same condition, write different rows, break a rule that spans rows; locking rows does not help when the check is for *absence*; fixes: serializable, materialise the conflict, or a unique constraint). **Serializability**, three ways: actual serial execution, two-phase locking, **serializable snapshot isolation** (optimistic, aborts on conflict, so callers must retry). **Distributed transactions**: two-phase commit and why a stuck coordinator hurts; across different systems it is fragile. Revisited: **exactly-once without distributed transactions** by recording processed message ids in the same database transaction.
- **Trade-off.** Lower isolation = speed, more anomalies the app must handle; serializable = safe, retry cost or lock waits. Pessimistic locks vs optimistic detection.
- **Failure modes.** Read-modify-write in application code (ORMs hide it); two concurrent withdrawals both pass the check; double booking; claimed username; "balance never below zero" check done by SELECT then INSERT.
- **Drill hook.** The main fintech drills (credit limit race, group limit write skew, dedupe table). Reuse: DBMS M7 (isolation simulator already checks a matrix), OS (locks), Python (threads).

### Ch 9: The Trouble with Distributed Systems (p. 345 to 388)

- **Core ideas.** Partial failure is the defining feature. Networks lose, delay, duplicate and reorder; a missing reply tells you nothing about whether the request ran; timeouts are guesses, and a slow node is harder than a dead one. Clocks: time-of-day vs monotonic, synchronisation error, why timestamps cannot order events safely. **Process pauses** (garbage collection, VM stalls) mean a node can act on stale beliefs. Knowledge in a cluster: majority rules; **leases** expire; **fencing tokens** (an increasing number checked by the storage side) stop a zombie leaseholder; Byzantine faults are out of scope for most systems. System models and testing: formal methods, randomised and deterministic simulation testing.
- **Trade-off.** Short timeout (fast failure detection, false alarms) vs long (slow detection). Lease length vs failover speed.
- **Failure modes.** Retry after timeout runs the effect twice; two workers both believe they hold the lock; last-write-wins with skewed clocks; a long pause then a stale write.
- **Drill hook.** Payout worker with a lease and a fencing token (virtual clock, `advance`); webhook retries needing idempotency keys. Reuse: Networking (TCP limits, timeouts), OS (scheduling pauses), System Design.

### Ch 10: Consistency and Consensus (p. 401 to 440)

- **Core ideas.** **Linearizability** = the system behaves as if there is one copy and operations happen one at a time; useful for locks, uniqueness, leader election; costs latency and availability. ID generators and logical clocks: Lamport and hybrid logical clocks keep causal order but not real-time order; linearizable ID generators. **Consensus** = nodes agree on one value or one sequence; many problems reduce to it (compare-and-set, locks, uniqueness, shared logs, atomic commit, fetch-and-add). Raft and Paxos are single-leader replication plus automatic election; coordination services (ZooKeeper, etcd) wrap them.
- **Trade-off.** Strong consistency vs availability during partitions and vs latency across regions.
- **Failure modes.** Assuming a replicated store is linearizable when it is not; using wall-clock timestamps as ids; running your own consensus.
- **Drill hook.** Mostly Tier C reference and Tier B "unique id generator" (Snowflake-style, logical clock). Reuse: DSA (heaps and ordering), System Design (ID generation).

### Ch 11: Batch Processing (p. 451 to 481)

- **Core ideas.** Unix pipelines as the model (sort, count, join); batch jobs read bounded, immutable input and write new output, so re-runs are safe. Distributed filesystems and object stores, job orchestration and workflow orchestrators. MapReduce, then dataflow engines; the **shuffle** is the key primitive for grouping and joins. SQL and DataFrame layers. Use cases: ETL, analytics, machine learning, populating serving databases.
- **Trade-off.** Latency (hours) vs simplicity and reproducibility.
- **Failure modes.** Non-idempotent loads that double-count on a re-run; skewed keys that make one task slow.
- **Drill hook.** Python/SQL: a nightly reconciliation job that is safe to re-run. Reuse: GenAI (data prep), Python (pandas), DBMS (OLAP).

### Ch 12: Stream Processing (p. 487 to 529)

- **Core ideas.** Two broker styles: **AMQP/JMS-style** (per-message ack, deleted after, good for task queues) vs **log-based** (ordered per shard, offsets, retained, replayable). Databases as streams: keeping systems in sync, **change data capture**, event sourcing, log compaction. Processing: complex event processing, windowed aggregates, event time vs processing time and late events, three join kinds (stream-stream, stream-table, table-table), and fault tolerance (microbatch, checkpoints, transactions, idempotent writes).
- **Trade-off.** At-least-once with idempotent consumers vs hard-to-get exactly-once; ordering vs parallelism.
- **Failure modes.** Dual write (write DB, then publish; one fails); ack before the effect; redelivery duplicates; an unbounded retry loop with no dead-letter queue; late events dropped from a window.
- **Drill hook.** Transactional outbox, idempotent consumer, DLQ. Reuse: Infra (Kafka), System Design, Networking.

### Ch 13: A Philosophy of Streaming Systems (p. 539 to 579)

- **Core ideas.** No single tool fits all, so compose systems by **deriving** data from a system of record through logs; derived views can be rebuilt by replaying. "Unbundling" a database into storage, indexing, caching and so on. Push changes all the way to the client (offline-capable UIs). **Correctness end to end**: a database that is serializable does not protect against a client that retries; the fix is a **request id carried from the client to the database with a uniqueness constraint** (the table of request ids doubles as an event log). Enforcing constraints (uniqueness) asynchronously: *timeliness* (how fresh) vs *integrity* (never wrong); "apologise later" is sometimes the right business choice. Trust but verify: audits and end-to-end checksums.
- **Trade-off.** Strong constraint checks (blocking, coordination) vs asynchronous checks with compensation.
- **Failure modes.** A form re-submitted after a timeout is a brand-new request to every layer below; silent corruption nobody checks for.
- **Drill hook.** The idempotency-key lesson (already in 05b M8) gets its end-to-end framing from here. Reuse: Networking (why TCP is not enough), System Design (payments).

### Ch 14: Doing the Right Thing (p. 585 to 597)

- **Core ideas.** Predictive analytics (bias, accountability, feedback loops), privacy and tracking, surveillance, consent, data as an asset and a liability, legislation. Short chapter, not a coding topic.
- **Drill hook.** One Tier C reference card in the backend or GenAI track (PII handling, data minimisation, retention, audit log) and an interview-prep talking point.

## 3. High-leverage concepts (what to teach even in the 7-day plan)

Ranked by interview payoff and by "bug that really ships":

1. **Lost update** and its four fixes: atomic update, `FOR UPDATE`, version check (optimistic), automatic detection (depends on the engine). Ch 8.
2. **Write skew / phantom** with a rule that spans rows ("sum across lines ≤ limit", "one doctor on call"). Ch 8.
3. **Idempotency key plus unique constraint** as the end-to-end answer to retries; the processed-message-id table for consumers. Ch 8 (p. 334), Ch 13.
4. **Replication lag guarantees**: read-your-writes, monotonic reads, consistent prefix. Ch 6.
5. **Timeout is not failure**; lease plus **fencing token**. Ch 9.
6. **Indexes**: B-tree vs LSM, covering, left-prefix, N+1. Ch 4.
7. **Backward and forward compatibility** in a rolling deploy. Ch 5.
8. **Dual write and the outbox**; at-least-once plus idempotent consumer; DLQ. Ch 12, 13.
9. **Percentiles, tail latency, retry storms**. Ch 2.
10. **Sharding**: range vs hash, hot keys, local vs global index. Ch 7.
11. **Durable execution** (new in 2E): replay, determinism, idempotent activities. Ch 5.
12. **Linearizability vs consensus** as vocabulary. Ch 10.

## 4. Data we can reuse elsewhere in the project

The owner asked: "see if there is any data which we can use somewhere else also". Findings, grouped by where it fits. Each item is a **topic or structure to teach from**, not copied text.

| Target | What the book gives us | Where it lands |
| :--- | :--- | :--- |
| **DBMS track (55 live lessons)** | The book's anomaly table (dirty read, read skew, phantom, lost update, write skew against four levels) matches the shape of our `IsolationTimeline` matrix, which **already has** the five scenarios (dirty read, non-repeatable read, phantom, lost update, write skew) at four levels (`frontend/src/components/curriculum/isolation.ts`). What the book adds is the "engine differs" caveat: it says lost-update detection exists under repeatable read in some engines and not in others (it names PostgreSQL and MySQL/InnoDB as an example pair); the lesson must re-check that against each engine's current docs before stating it. Replication-lag guarantees extend `dbms-m8-replication`. Local vs global secondary index extends `dbms-m8-sharding`. Event sourcing / CQRS extends `dbms-m4-views`. | WO-D05, D06 |
| **Backend track (40 planned)** | The loan-limit lost update, group-limit write skew, idempotency key plus unique constraint, processed-id table, lease plus fencing, outbox. 05b already holds most; this digest fixes the chapter labels and adds durable execution and encoding evolution drills. | 05b, WO-D03 |
| **System Design (27 topics, still in TypeScript)** | A tested vocabulary for trade-off answers: system of record vs derived data, percentile SLOs, fan-out on write vs read (the timeline case study), hot-key relief, global vs local index, ID generation, exactly-once via idempotency. Becomes a per-topic "trade-off card" when System Design content is extracted (Sprint 7, D7). | Later sprint; WO-D09 writes the cards as data only |
| **Networking track** | TCP limits (a reply lost does not mean the request failed), tail latency, timeouts, rolling-upgrade compatibility. Each is a `see_also` from a Networking lesson, no new lesson. | `see_also` edges (WO-D01) |
| **OS track** | Process pauses (GC, VM stall, scheduler), locks and deadlocks vs database locks, the page cache vs B-tree pages. `see_also` only. | `see_also` edges |
| **Python track** | `decimal` vs float money (Ch 5 numeric vagueness), `json` big-number trap, determinism rules for replay (no `random`, no clock). | Existing Python lessons, one `deeper` line each; no new lesson |
| **GenAI track** | Vector embeddings and similarity search (Ch 4), derived data as a rebuildable index (the RAG index is derived data), DataFrames, batch ETL for training data. | `see_also` from the vector-db lesson |
| **DSA track** | LSM compaction = k-way merge; SSTable lookup = binary search; Bloom filter = hashing; consistent hashing = sorted ring + binary search; skip list; rate limiter = sliding window / token bucket; ID generators; heaps for scheduling. Candidates for a "systems flavour" problem tag, not for new problems yet. | Tag `ddia_2e_chapters` on matching DSA problems (read-only overlay, no edits to DSA lessons) |
| **Infra track (planned)** | Rolling deploys and compatibility (Ch 5), Kafka log model (Ch 12), batch orchestration (Ch 11), coordination services (Ch 10), blameless post-mortems (Ch 2). | Infra blueprint inputs |
| **Interview prep (private)** | The twelve concepts in § 3 as a one-page "say it in 60 seconds" sheet; the fintech loan scenarios as resume stories (labelled `illustrative`). | `private/interview-prep` (not in git; owner decides) |
| **Resume / project defence** | Each lab's "what would break in production" line is a defence answer. | Existing `ai-resume-defense` flow |

## 5. What this digest does not claim

- No statistic from the book is repeated here. If a lesson needs one (for example a latency figure), the worker takes it from the book's cited source or measures it, and labels it.
- Engine behaviour (which database prevents which anomaly) is taken from the book's statements and must be re-checked against the engine's **current official docs** before a lesson states it (HANDOFF § 2).
