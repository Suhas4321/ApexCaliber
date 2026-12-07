# Sprint 4 — DBMS & Classic SQL Arena (PGlite)

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval.**
> **Track:** `dbms` · **Citadel ID (kept):** `sql_dbms` → display name **"Databases & SQL"**.
> **SQL dialect label (everywhere in UI and content):** **"PostgreSQL (via PGlite)"**.
> **Hard rule:** learner SQL **never** runs against the app's SQLite or Supabase database. It runs in **PGlite inside a Web Worker**, lazy-loaded (integration path: [MASTER_PLAN § 3.6](./MASTER_PLAN.md#36-recommended-integration-path-pglite-and-dbml-decided-in-principle-built-in-sprints-0-and-4)).

---

## 1. SQL Arena runner (new in this sprint)

| Piece | Spec |
| :--- | :--- |
| Worker | `frontend/src/features/sql-arena/pglite.worker.ts` (`worker({ init })` from `@electric-sql/pglite/worker`); in-memory DB; fresh instance (or `DROP SCHEMA … CASCADE` reset) per run |
| Loading | `import()` only on arena routes; spinner with text status; the main thread stays responsive (verified in browser check 7) |
| Problem file | `content/dbms/arena/<slug>.sql.yaml`: `schema` (DDL), `visible_dataset`, `hidden_datasets[]` (each a list of `INSERT`s), `reference_sql`, `ordered: bool`, `float_tolerance`, `statement_timeout_ms`, `row_cap`, `hints[]`, `explanation` |
| Grading | Run the learner SQL and `reference_sql` on each dataset → normalize (column order by name, types to canonical JSON, floats rounded) → compare **as multisets** unless `ordered: true` (then compare sequences). Pass = all datasets match |
| Honesty | Hidden datasets are shipped to the browser, so they are **best-effort anti-hardcoding, not security**. The UI never claims "verified". Server-side grading is a later upgrade |
| Guards | Single statement (or a declared list for DML/transaction problems); `SET statement_timeout`; row cap; no `COPY`, no extensions, no `LISTEN/NOTIFY` |
| Validator | `validate-curriculum.ts` runs every `reference_sql` in PGlite under Node against all datasets, and **fails** if the reference doesn't pass its own grading. It also runs `EXPLAIN` sanity checks where a problem asserts a plan shape |

---

## 2. Module & lesson plan

| Module | Lesson ID | Concept | Tier | Prereqs | Visual |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **M1 Relational Foundations (DBML)** | `dbms-m1-dbms-vs-rdbms` | DBMS vs RDBMS; tables, rows, relations | B | — (on-ramp) | DBML |
| | `dbms-m1-keys-constraints` | PK, FK, UNIQUE, NOT NULL, CHECK; candidate/surrogate keys | B | `dbms-m1-dbms-vs-rdbms` | DBML |
| | `dbms-m1-sql-sublanguages` | DDL / DML / DCL / TCL | C | `dbms-m1-dbms-vs-rdbms` | — |
| | `dbms-m1-delete-truncate-drop` | DELETE vs TRUNCATE vs DROP | C | `dbms-m1-sql-sublanguages` | — |
| | `dbms-m1-sql-vs-nosql-cap` | SQL vs NoSQL; CAP intuition (and its limits) | B | `dbms-m1-keys-constraints` | Mermaid |
| **M2 Core SQL Arena (live)** | `dbms-m2-logical-order` | Logical execution order (FROM → … → LIMIT) | **A** (**QueryPipelineStepper**) | `dbms-m1-keys-constraints` | Stepper + arena |
| | `dbms-m2-null-traps` | NULL traps (`= NULL`, `NOT IN` with NULLs, `COUNT(col)`) | B | `dbms-m2-logical-order` | Mermaid |
| | `dbms-m2-joins` | Inner/left/self/anti joins; join cardinality | B | `dbms-m2-logical-order` | DBML + Mermaid |
| | `dbms-m2-case-when` | `CASE WHEN`; conditional aggregation | C | `dbms-m2-logical-order` | — |
| | `dbms-m2-subqueries` | Correlated subqueries; `IN` vs `EXISTS` | B | `dbms-m2-joins` | Mermaid |
| | `dbms-m2-union` | `UNION` vs `UNION ALL` | C | `dbms-m2-logical-order` | — |
| | `dbms-m2-sql-injection` | SQL injection & parameterized queries (**owner**) | B | `dbms-m2-logical-order` | Mermaid sequence |
| **M3 Analytical SQL Arena (live)** | `dbms-m3-ctes` | CTEs & recursive CTEs | B | `dbms-m2-subqueries` | Mermaid |
| | `dbms-m3-window-functions` | `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `LEAD`, `LAG` | B | `dbms-m2-logical-order` | Mermaid |
| | `dbms-m3-window-frames` | Frames (`ROWS BETWEEN …`), running totals | B | `dbms-m3-window-functions` | Mermaid |
| **M4 Schema Design (DBML)** | `dbms-m4-anomalies` | Insert/update/delete anomalies | B | `dbms-m1-keys-constraints` | DBML |
| | `dbms-m4-normal-forms` | 1NF → 2NF → 3NF → BCNF | B | `dbms-m4-anomalies` | DBML (before/after) |
| | `dbms-m4-denormalization` | Denormalization (when and why) | B | `dbms-m4-normal-forms` | DBML |
| | `dbms-m4-oltp-olap` | OLTP vs OLAP (row vs column stores) | B | `dbms-m4-denormalization` | Mermaid |
| | `dbms-m4-views` | Views vs materialized views | B | `dbms-m3-ctes` | Mermaid |
| | `dbms-m4-triggers-procedures` | Triggers & stored procedures | C | `dbms-m4-views` | — |
| **M5 Indexing & Performance** | `dbms-m5-disk-pages` | Disk pages & heap files (**former W17**; page size typically 4–16 KB: PostgreSQL 8 KB, InnoDB 16 KB) | B | `dbms-m2-logical-order`, `os-m4-fd-select-poll-epoll` | Mermaid / DBML-free diagram |
| | `dbms-m5-btree-indexes` | B+ tree vs hash; composite & leftmost prefix; covering indexes | **A** (**BPlusTreeLookupSimulator**) | `dbms-m5-disk-pages` | Simulator |
| | `dbms-m5-clustered` | Clustered vs non-clustered (InnoDB clustered PK vs Postgres heap + indexes) | B | `dbms-m5-btree-indexes` | Mermaid |
| | `dbms-m5-explain` | `EXPLAIN ANALYZE` reading | B | `dbms-m5-btree-indexes` | Arena (plan-shape problem) |
| | `dbms-m5-n-plus-one` | N+1 queries | B | `dbms-m2-joins` | Mermaid sequence |
| | `dbms-m5-pagination` | OFFSET vs keyset pagination | B | `dbms-m5-btree-indexes` | Mermaid |
| | `dbms-m5-connection-pooling` | Connection pooling | B | `dbms-m5-n-plus-one`, `net-m3-keepalive-reuse` | Mermaid |
| **M6 Transactions, Concurrency & Caching** | `dbms-m6-acid-wal` | ACID & WAL | B | `dbms-m5-disk-pages` | Mermaid |
| | `dbms-m6-isolation-mvcc` | Isolation levels & anomalies; MVCC snapshots | **A** (**TwoSessionTimeline**) | `dbms-m6-acid-wal`, `os-m3-race-conditions` | Simulator |
| | `dbms-m6-locking` | Optimistic vs pessimistic locking (`SELECT … FOR UPDATE`, version columns) | B | `dbms-m6-isolation-mvcc` | Mermaid |
| | `dbms-m6-db-deadlocks` | DB deadlocks (detection and retry) | B | `dbms-m6-locking`, `os-m3-deadlock` | Mermaid |
| | `dbms-m6-replicas-sharding` | Read replicas, replication lag, sharding (**owner of fundamentals**) | B | `dbms-m6-acid-wal` | Mermaid |
| | `dbms-m6-cache-aside-stampede` | Redis cache-aside, TTL, stampede (single-flight/locks) | **A** (**CacheStampedeSimulator**) | `dbms-m5-n-plus-one`, `os-m3-mutex-semaphore-monitor` | Simulator |
| | `dbms-m6-cache-write-eviction` | Write-through / write-behind; eviction (LRU/LFU, `maxmemory-policy`) | B | `dbms-m6-cache-aside-stampede` | Mermaid |

**Proposed Tier A (4):** `dbms-m2-logical-order`, `dbms-m5-btree-indexes`, `dbms-m6-isolation-mvcc`, `dbms-m6-cache-aside-stampede`. Alternate: `dbms-m2-sql-injection`.

### Simulator intent
- **QueryPipelineStepper:** a small table pair; each logical clause is one step showing the intermediate row set (the existing `SQLPipelineVisualizer.tsx` is a reference). *Predict:* "Can `WHERE` filter on `COUNT(*)`?" → no, use `HAVING`.
- **BPlusTreeLookupSimulator:** fan-out-3 B+ tree; lookup path highlights pages read; composite index `(city, age)` toggles; queries `city=…`, `age=…`, `city=… AND age>…`. *Predict:* "Can the index serve `WHERE age = 30` alone?" → not as a seek (leftmost prefix). Then a covering-index toggle shows "index-only".
- **TwoSessionTimeline:** two transactions on one row/table; isolation-level selector; operations placed on a timeline; it reports dirty read, non-repeatable read, phantom, lost update, or write skew. *Predict:* "Postgres READ COMMITTED: does T1's second SELECT see T2's committed update?" → yes.
- **CacheStampedeSimulator:** N requests hit an expired key; toggles for single-flight lock, TTL jitter, and stale-while-revalidate; DB load meter (labelled numbers, not color). *Predict:* "1,000 requests, no lock: how many DB queries?"

---

## 3. SQL Arena problem lists (statements written from scratch; never copy LeetCode text)

**M2 Core (target 12):**

| # | Problem | Source of item |
| :--- | :--- | :--- |
| 1 | Nth highest salary (DISTINCT + OFFSET; NULL when absent) | migrate `sql-second-highest-salary` (generalize to N) |
| 2 | Employees earning more than their managers (self join) | migrate `sql-employees-earning-more-than-managers` |
| 3 | Customers who never ordered (anti join / `NOT EXISTS`) | migrate `sql-customers-never-order` |
| 4 | Delete duplicates keeping the lowest id | migrate `sql-delete-duplicate-emails` (DML; graded on final table state) |
| 5 | Conditional aggregation pivot (`CASE WHEN`) | migrate `sql-conditional-aggregation-pivot` |
| 6 | Department highest salary (ties included) | new |
| 7 | Managers with ≥ 5 direct reports | new |
| 8 | Find duplicate values (`GROUP BY … HAVING`) | new |
| 9 | LEFT JOIN keeping unmatched rows (NULL-aware) | new |
| 10 | Day-over-day comparison via self join on dates | new |
| 11 | `NOT IN` with NULLs vs `NOT EXISTS` (trap problem) | new |
| 12 | `UNION` vs `UNION ALL` row counts | new |

**M3 Analytical (target 10):**

| # | Problem | Source of item |
| :--- | :--- | :--- |
| 1 | Top 3 salaries per department (`DENSE_RANK`) | migrate `sql-department-top-three-salaries` |
| 2 | Consecutive available seats / gaps-and-islands | migrate `sql-consecutive-available-seats` |
| 3 | Running total and month-over-month growth (`LAG`) | migrate `sql-running-total-mom-lag` |
| 4 | 7-day rolling sum (frame `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`, or a date-range frame) | new |
| 5 | Login streaks (islands) | new |
| 6 | Median and percentile (`PERCENTILE_CONT`) | new |
| 7 | First purchase per user (`ROW_NUMBER`) | new |
| 8 | Recursive org chart depth (recursive CTE) | new |
| 9 | `RANK` vs `DENSE_RANK` vs `ROW_NUMBER` on ties | new |
| 10 | Retention: users active in consecutive months | new |

**M5 plan-shape problem:** migrate `sql-explain-composite-index` → rewrite for Postgres `EXPLAIN` (grade on presence of `Index Scan`/`Index Only Scan`; datasets must be large enough, or use `SET enable_seqscan = off` **only** with an explanation, so the planner choice is stable). Verify in PGlite.

---

## 4. Migration Table (real data, 7 Dec 2026)

Progress check: **no `sql_dbms` question has progress/submissions/drafts** locally. Lesson `db-table` has 1 progress row (not mastered), so it must migrate via alias. All existing SQL questions run on the **server SQLite runner** (`sql_runner.py`) today; migrated ones move to PGlite and must be **re-validated in the Postgres dialect** (e.g. `LIMIT/OFFSET` OK; `IFNULL` → `COALESCE`; date functions differ).

### 4.1 Questions (20, plus 1 arriving from OS)

| old_id | world | title | action | reason |
| :--- | :--- | :--- | :--- | :--- |
| `heap-pages-and-scans` | W17 | 8KB Disk Heap Pages & Sequential Scans | archive | Directive: W17 becomes Tier B lesson `dbms-m5-disk-pages` |
| `sql-customers-never-order` | W18 | Customers Who Never Placed Orders | migrate → arena M2 #3 (PGlite) | Classic |
| `sql-employees-earning-more-than-managers` | W18 | Employees Earning More Than Their Managers | migrate → arena M2 #2 | Classic |
| `sql-conditional-aggregation-pivot` | W18 | Test Run Status Conditional Pivot | migrate → arena M2 #5 | `CASE WHEN` |
| `btree-vs-hash-indexes` | W22 | B-Tree vs Hash Index Benchmark | archive | Non-SQL coding puzzle; concept → `dbms-m5-btree-indexes` simulator |
| `composite-index-left-prefix` | W22 | The Leftmost Prefix Composite Rule | archive | Non-SQL coding puzzle; concept → simulator |
| `sql-explain-composite-index` | W22 | EXPLAIN QUERY PLAN Composite Index Evaluation | migrate → arena M5 plan-shape problem (rewrite for Postgres `EXPLAIN`) | SQLite `EXPLAIN QUERY PLAN` output differs from Postgres |
| `database-normalization` | W23 | Schema Decomposition to 3NF | archive | Non-SQL puzzle; concept → `dbms-m4-normal-forms` (DBML before/after) |
| `sql-decompose-3nf-lossless-join` | W23 | 3NF Decomposition & Lossless Join Verification | archive | Same |
| `sql-view-and-audit-trigger` | W23 | Database View & Audit Trigger Verification | migrate → arena M4 optional (PL/pgSQL trigger) | Keep only if PGlite trigger support is verified (Q3); else archive |
| `sql-second-highest-salary` | W24 | Second Highest Salary (Window & Offset) | migrate → arena M2 #1 | Generalized to Nth |
| `sql-department-top-three-salaries` | W24 | Department Top Three Salaried Employees | migrate → arena M3 #1 | |
| `sql-consecutive-available-seats` | W24 | Consecutive Available Cinema Seats | migrate → arena M3 #2 | |
| `sql-running-total-mom-lag` | W24 | Running Total & MoM Growth with LAG | migrate → arena M3 #3 | |
| `sql-delete-duplicate-emails` | W24 | Purge Duplicate Rows Keeping Lowest Identifier | migrate → arena M2 #4 | DML graded on resulting table |
| `sql-acid-money-transfer` | W25 | ACID Atomic Money Transfer & Rollback | migrate → arena M6 (transaction block; graded on final balances, including a failing-transfer dataset) | Single connection is fine for atomicity |
| `sql-lost-update-optimistic-lock` | W25 | Optimistic Locking & Lost Update Prevention | migrate → arena M6 (version-column `UPDATE … WHERE version = $v`, graded on affected rows / final state) | Concurrency is simulated sequentially; say so |
| `sql-prevent-n-plus-one-join` | W25 | Eliminate N+1 Queries with Relational Aggregation | migrate → arena M5 | |
| `redis-cache-aside-strategy` | W39 | Redis In-Memory Cache-Aside Pattern | keep (optional lab after `dbms-m6-cache-aside-stampede`, policy D12) | Realistic build lab, not a puzzle |
| `redis-cache-stampede-mutex` | W39 | Cache Stampede Mutex & Thundering Herd | keep (optional lab, D12) | Realistic build lab; the simulator teaches first |
| `single-flight-cache-lock` | (W30, from OS) | Single-Flight Lock & Stampede Prevention | archive | Duplicate of `redis-cache-stampede-mutex` (see 02_OS § 2.1) |

### 4.2 Worlds → Arena structure

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| W17 `dbms-storage` | Disk Storage & Heap Pages | archive | Moved out of the opening slot → M5 lesson |
| W18 `sql-arena` | Core SQL Arena | keep → becomes **"Core SQL Arena (M2)"** holding M2 problems | Slug kept |
| W24 `analytical-sql` | Analytical SQL Arena | keep → **"Analytical SQL Arena (M3)"** | Slug kept |
| W22 `indexing` | Indexing & Leftmost Prefix | keep → **"Performance Arena (M5)"** (explain + N+1) | Rename |
| W25 `transactions-acid` | Transactions & ACID Mastery | keep → **"Transactions Arena (M6)"** | Rename |
| W23 `normalization-views` | Normalization & Schema Design | archive (or keep for the trigger problem, Q3) | |
| W39 `redis-caching` | Redis & In-Memory Caching | keep → **"Caching Labs (M6)"** | 2 optional labs remain (D12); if D12 is rejected, archive |

Moved questions keep their slugs (progress-safe); only `world_id` and `position` change. `citadels[sql_dbms].tiers/edges` get rebuilt for the 4 arenas.

### 4.3 Concept lessons (all 9)

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `db-table` | What is a table? | migrate → `dbms-m1-dbms-vs-rdbms` | **Has progress** → alias |
| `db-key` | How do keys identify and connect rows? | migrate → `dbms-m1-keys-constraints` | |
| `db-join` | How do we answer a question across tables? | migrate → `dbms-m2-joins` | The existing `visual.kind: join` model feeds the lesson |
| `db-transaction` | How do several changes succeed together? | migrate → `dbms-m6-acid-wal` | |
| `db-query` | How do we ask a table a question? | migrate → `dbms-m2-logical-order` | Upgraded to Tier A |
| `db-index` | Why use an index? | migrate → `dbms-m5-btree-indexes` | Upgraded to Tier A |
| `db-normalization` | Why split repeated facts into related tables? | migrate → `dbms-m4-normal-forms` | |
| `db-isolation` | What if two transactions change the same data? | migrate → `dbms-m6-isolation-mvcc` | Cross-track prereq `os-race` → `os-m3-race-conditions` |
| `db-pages` | Why does a database read pages instead of one byte? | migrate → `dbms-m5-disk-pages` | Cross-track prereq `os-files` → `os-m4-fd-select-poll-epoll` |

---

## 5. Concept ownership (this track)

Owns: `relational-model`, `keys-constraints`, `sql-logical-order`, `joins`, `null-semantics`, `sql-injection`, `window-functions`, `normalization`, `views`, `disk-pages`, `btree-indexes`, `explain`, `n-plus-one`, `pagination`, `connection-pooling`, `acid-wal`, `isolation-mvcc`, `db-locking`, `sharding-read-replicas`, `redis-caching-patterns`.
`See also`: OS deadlock (concept) ↔ DB deadlocks; GenAI vector stores ↔ index types; FastAPI SQLAlchemy sessions; System Design (distributed trade-offs).

---

## 6. Definition of Done

Sprint 0 gates, plus: PGlite loads lazily in a worker and never blocks the UI (browser check 7) · every arena `reference_sql` passes its own grading on all datasets in the validator · dialect label shows "PostgreSQL (via PGlite)" · 4 Tier A lessons · DBML diagrams render through `DbmlSchema` (no Graphviz) · W17/W23/W39 handled per the table with redirects · counters derived.

---

## 7. Sources & fact-check list

| Claim | Source | Notes / as of Dec 2026 |
| :--- | :--- | :--- |
| PostgreSQL default page (block) size 8 KB | PostgreSQL docs: "Database Page Layout"; `BLCKSZ` | |
| InnoDB default page size 16 KB | MySQL docs: `innodb_page_size` | |
| SQLite default page size 4096 bytes | sqlite.org `PRAGMA page_size` | Mention only for contrast |
| Postgres default isolation = READ COMMITTED; REPEATABLE READ = snapshot isolation (no phantoms in PG); SERIALIZABLE = SSI | PostgreSQL docs: "Transaction Isolation" | Differs from the SQL standard's minimums and from InnoDB (default REPEATABLE READ with next-key locks) |
| MVCC row versions; `ctid` is physical and volatile | PostgreSQL docs (MVCC, system columns) | |
| Leftmost-prefix rule; covering / index-only scans | *Use The Index, Luke*; PostgreSQL docs "Index-Only Scans" | Postgres can sometimes use a non-leading column via a full index scan or skip scan (PostgreSQL 18 added B-tree skip scan; **verify**). Phrase "seek" precisely |
| Logical query processing order | Standard SQL semantics; PostgreSQL `SELECT` docs | Teach as *logical*, not physical execution |
| `NOT IN` with a NULL in the subquery returns no rows | Three-valued logic, PostgreSQL docs | |
| Keyset pagination | *Use The Index, Luke*: "Paging Through Results" | |
| Redis eviction policies (`allkeys-lru`, `allkeys-lfu`, `volatile-*`, `noeviction`) | Redis docs: "Key eviction" | Redis licensing changes are irrelevant here; don't mention |
| PGlite: Postgres compiled to WASM; single exclusive connection; worker API; Vite config `optimizeDeps.exclude` + `worker.format: 'es'` | pglite.dev docs (bundler support, multi-tab worker) | Record the PGlite version and its underlying Postgres major version at install. Verify PL/pgSQL trigger support (Q3) |
| CAP intuition and its limits | Brewer 2000/2012 ("CAP twelve years later"); Kleppmann's critique; DDIA ch. 9 | Teach PACELC only as a footnote if at all |

---

## 8. Open questions

1. Approve the 4 Tier A picks?
2. Arena target sizes (12 + 10) OK? New problems are authored from scratch (no copied statements).
3. Keep `sql-view-and-audit-trigger` as an optional M4 trigger problem if PGlite PL/pgSQL works, or archive?
4. Display name "Databases & SQL" for `sql_dbms`?
