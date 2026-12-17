# Sprint 4 — Databases & SQL

> **Status:** blueprint **v2 approved 11 Dec 2026** (all four § 12 recommendations). Replaces v1 (7 Dec 2026). Built: figures, M0 (4 lessons, Claude), QueryPipelineStepper, JoinMatchSimulator and WindowFunctionStepper (worker, reviewed), **M1 all 7 lessons (worker, reviewed, `450790a`)**, **M2 all 6 lessons (built by Claude 11 Dec, Antigravity out of quota; every query run in SQLite; self-reviewed, owner read pending; `recursive-cte` is Tier B, not A, because Tier A needs a simulator)**. **M3 all 5 lessons (built by Claude 11 Dec, self-reviewed, owner read pending)**. **M4 all 6 lessons (built by Claude 11 Dec, self-reviewed, owner read pending)**. **BPlusTreeSimulator built (11 Dec, tested against an independent Python oracle). M5 all 6 lessons (built by Claude 11 Dec, self-reviewed, owner read pending)**. **IsolationTimeline built (11 Dec; a small MVCC engine, its 5 x 4 outcome matrix is tested against PostgreSQL/Hermitage results). M6 (5 lessons) and M7 (7 lessons) built by Claude 11 Dec, self-reviewed, owner read pending.** **M8 (6 lessons) and M9 (3 lessons) built by worker (Antigravity), reviewed and fixed by Claude 11 Dec (SQL re-run in SQLite, PostgreSQL/Redis/Citus docs fetched, 13 practice slugs checked; owner read pending).** 55 of 55 lessons written and reviewed. **Next: migration dry run on a copy of the real DB (needs owner OK), then browser check of both simulators.** *(Status updated 11 Dec 2026.)*
> **Track:** `dbms` · **Citadel ID (kept):** `sql_dbms`, display name **"Databases & SQL"**.
> **Focus:** how a database works inside, PostgreSQL in production, and the SQL patterns interviews test. **Not here:** SQLAlchemy sessions and Alembic migrations stay in Backend (`backend-m5-session-per-request`); this track links to them once, from `dbms-m7-acid`.
> **Teaching method:** the 10-step arc, two depths and psychology rules of [01_GENAI.md § 2](./01_GENAI.md), as applied in [02_OS_AND_LINUX.md § 2](./02_OS_AND_LINUX.md). Step 7 is "**Backend engineer must know**".
> **Who writes what:** Claude researches, writes this blueprint, builds the two new figure kinds (§ 6.1) and reviews every draft. The Antigravity worker drafts lessons and simulator logic from it (a `04_DBMS_WORKER_BRIEF.md` follows approval). Lesson text goes in `content/dbms/`, never here.

**Guardrails (enforced in review):**
- Teach **PostgreSQL** behaviour. When MySQL/InnoDB differs (default isolation, clustered primary key, page size), say so in one sentence.
- Teach the clause order as the **logical** order, never as "how the engine runs it". The planner may reorder anything that gives the same result.
- `REPEATABLE READ` in PostgreSQL is snapshot isolation: no phantoms, but **write skew is still possible**. Only `SERIALIZABLE` prevents it.
- Version-dated facts carry `as_of: 2026-12`: B-tree skip scan (PostgreSQL 18+), `REPACK` (PostgreSQL 19, released 19 Nov 2026; `CLUSTER` is now its alias).
- No Venn diagrams for joins. Venn diagrams are only for `UNION` / `INTERSECT` / `EXCEPT` (§ 1.3).

---

## 1. Audit and research (11 Dec 2026)

### 1.1 What v1 got right (kept)
The track boundary, the Tier A ideas (pipeline, B+ tree, two-session timeline), the v1 problem lists, the honest note that hidden datasets shipped to a browser are not security, and the migration inventory (20 questions in 7 worlds, 9 concept lessons).

### 1.2 What v1 was missing or got wrong
| Gap | Fix in v2 |
| :--- | :--- |
| No on-ramp. It opened with "DBMS vs RDBMS" and "SQL sublanguages", the two driest topics. | New **M0 Start here**: why a database at all, tables, relations, your first query. Sublanguages become a Tier C interview card. |
| No levels, analogies, fast track or go-deeper links (the format OS and Networking now use). | Every row has Lvl, analogy, visual and Deeper key. ★ fast track = 25 lessons. |
| Visuals were "Mermaid" and "DBML". **Neither exists** in the v3 renderer (it has `flow`, `bars`, `tokens`, `vectors`, `code`, `command`). | Two new dependency-free figure kinds, `table` and `schema` (§ 6.1), built by Claude before M0. No `@dbml/core` or React Flow. |
| Missing topics: aggregates and `GROUP BY` as their own lesson, `COALESCE`/`NULLIF`, MVCC internals (row versions, `VACUUM`, bloat), WAL and crash recovery as a visual, index types beyond B-tree (GIN, BRIN, partial, expression), planner statistics, EXPLAIN join nodes, partitioning, replication in depth, upserts, data types for money and time, `SKIP LOCKED` job queues, backups. | Added across M1–M8 (§ 4). |
| Joins taught with Venn-style pictures (the old `db-join` model). | Row-matching grid simulator (§ 6.2, research § 1.3). |
| PGlite runner specified but never built, while the existing server runner already runs every SQL practice query. | Owner decision Q1 (§ 12). Recommendation: practise on the existing runner now, PGlite later. |
| Redis caching (2 lessons + a Tier A simulator) pulled the track away from databases. | One Tier B lesson in M8; the stampede simulator moves to System Design. Owner decision Q3. |
| Stale facts: skip scan marked "verify"; `CLUSTER` described as its own command. | Verified: skip scan shipped in PostgreSQL 18; in PostgreSQL 19 `CLUSTER` = `REPACK … USING INDEX`, still a one-time reorder. |

### 1.3 What the best visual explainers do (and what we copy)
Every page below loaded on 11 Dec 2026 (§ 8). I did **not** watch YouTube videos; the two channels are listed as go-deeper resources only, and no visual below is credited to a video I have not seen.

| Source | What it shows well | What we copy |
| :--- | :--- | :--- |
| Julia Evans, "SQL queries don't start with SELECT" (R3) | One picture of the clause order, with `FROM` first | QueryPipelineStepper: each clause is a step with its own result grid |
| Lukas Eder, "Say NO to Venn diagrams when explaining JOINs" (R4) | Joins are row pairs (a cross product filtered by `ON`), not set overlaps; Venn fits `UNION`/`INTERSECT`/`EXCEPT` | JoinMatchSimulator: a left × right grid where matching pairs light up; duplicates visibly multiply rows |
| David Galles, B+ tree visualization (R10) | Inserts that split nodes, and the path a lookup takes | BPlusTreeSimulator: inserts with splits, lookup path, pages-read counter |
| Markus Winand, *Use The Index, Luke* (R8, R9) | Leaf nodes as a linked list; the leftmost-prefix rule with a phone book; keyset paging | Range scans walk the leaf chain; phone-book analogy; keyset pagination lesson |
| Martin Kleppmann, Hermitage (R14) | Each anomaly as a two-column script: session 1 left, session 2 right, one step per line | IsolationTimeline: the same layout; outcomes per level match Hermitage's PostgreSQL results |
| Phil Eaton, "Implementing MVCC and major SQL isolation levels" (R15) | Row versions stamped with the creating and deleting transaction | Row-versions panel (`xmin`/`xmax`) in the MVCC lesson and the timeline |
| explain.dalibo.com (R13) | A plan as a tree with estimated vs actual rows on each node | EXPLAIN lesson: plan-tree `flow` figure with both numbers on each node |

---

## 2. How lessons teach

Same arc, depths, levels, routes and psychology rules as OS and Networking. Additions for this track:

- **Show the rows.** Every SQL lesson shows input rows → output rows with the `table` figure. Tables stay tiny (≤ 6 rows, ≤ 4 columns) so the learner can check every row by eye.
- **`NULL` is visible.** In every grid `NULL` is a labelled chip, never a blank cell.
- **Query Cards** (this track's Command Card): situation, SQL, result grid, "Look for". Output only PostgreSQL produces (EXPLAIN plans, lock errors, serialization errors) is labelled **"simulated output"**.
- **Predict the output.** Checks give a 4-row table and a query and ask for the row count or one value. The question must make sense without the figure.
- **Two interview flavours** where they differ: a theory card ("What is 3NF?") and a backend card ("Your orders page got slow at 1M rows: what do you check first?").
- **One analogy family**, reused so lessons build on each other: a **library**. Table = shelf, row = book, primary key = call number, index = card catalogue, page = one shelf section, WAL = the librarian's logbook, MVCC = dated photocopies.

**Levels:** Beginner (understand it), Builder (job-ready), Advanced (stand out).
**Routes:** ★ fast track (25 lessons, about a week) · Builder route (all Beginner and Builder) · Full route.

---

## 3. Module overview

| Module | Lessons | Tier A simulator | Practice |
| :--- | :---: | :--- | :--- |
| M0 Start here: why databases | 4 | — | — |
| M1 Reading data: core SQL | 7 | QueryPipelineStepper, JoinMatchSimulator | Core SQL set (12) |
| M2 Analytical SQL: window functions | 6 | WindowFunctionStepper | Analytical set (10) |
| M3 Writing data safely | 5 | — | Writes set (4) |
| M4 Schema design | 6 | — | Schema set (2) |
| M5 Storage and indexes | 6 | BPlusTreeSimulator | — |
| M6 Query performance | 5 | — | N+1 problem (1) |
| M7 Transactions and concurrency | 7 | IsolationTimeline | — |
| M8 Scaling past one server | 6 | — | Redis labs (optional, Q3) |
| M9 Interview prep | 3 | — | Pattern map links every problem |
| **Total** | **55** | **5** | **29** |

---

## 4. Lesson plan, beginner to advanced

Columns: **Lvl** B = Beginner, J = Builder, A = Advanced. **Tier** A = flagship with a simulator; B = full arc; C = card. **Deeper** keys into § 8. ★ = fast track (25).

### M0 · Start here: why databases

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m0-why-database` ★ | Why not just save a file? Many users at once, crashes, and finding one record among millions | B | B | Every API you build stores its truth in a database | A pile of notebooks vs a library with a librarian | Flow (app → database server → disk) | R1 |
| `dbms-m0-tables-rows` ★ | Tables, rows, columns, and the primary key that names each row | B | B | `id` columns, and why they never change | A library shelf; the call number on each book | Table | R1, R2 |
| `dbms-m0-relations` ★ | Linking tables with foreign keys: one-to-many, and many-to-many through a join table | B | B | Users and orders; students and courses | A library card points at a member; it doesn't copy them | Schema | R2 |
| `dbms-m0-first-query` ★ | Your first query: `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`. SQL says *what* you want, not *how* to find it | B | B | Most endpoints run one query | Asking the librarian instead of walking every shelf | Table (in → out) + Query Card | R3 |

### M1 · Reading data: core SQL

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m1-logical-order` ★ | The logical order: `FROM` → `JOIN` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`; why a `SELECT` alias fails in `WHERE` | B | **A** | Reading any query; most "column does not exist" errors | An assembly line: each station gets the previous one's output | **QueryPipelineStepper** | R3, R19 |
| `dbms-m1-null-logic` ★ | `NULL` means "unknown": three-valued logic, `IS NULL`, `COALESCE`, `NULLIF`, the `NOT IN` trap | B | B | Optional fields; divide-by-zero guards | A blank form field is not the word "blank" | Table (NULL chips) | R5, R6 |
| `dbms-m1-aggregates` ★ | `COUNT(*)` vs `COUNT(col)`, `SUM`/`AVG`, `GROUP BY`, and `WHERE` vs `HAVING` | B | B | Dashboards and reports | Sorting books into piles, then counting each pile | Table (rows → groups) | R7 |
| `dbms-m1-joins` ★ | Joins as matching rows: inner, left, right, full, cross; why duplicate keys multiply rows; `NULL` never matches | B | **A** | Every page that shows data from two tables | Matching guests to tables with the seating chart | **JoinMatchSimulator** | R4 |
| `dbms-m1-self-anti-semi` | Self join (employee → manager), anti join ("never ordered": `LEFT JOIN … IS NULL` or `NOT EXISTS`), semi join (`EXISTS`) | J | B | "Users with no orders" is a classic interview and product query | Checking the guest list against who actually came | Table | R4 |
| `dbms-m1-case-union` | `CASE`, conditional aggregation (pivots), `UNION` vs `UNION ALL`, `INTERSECT`/`EXCEPT` (the one place a Venn diagram fits) | J | B | Status counts in one query; merging two sources | Sorting mail into labelled trays | Table + Venn (sets only) | R6, R16 |
| `dbms-m1-subqueries-ctes` ★ | Subqueries (scalar, `IN`, `EXISTS`, correlated) vs CTEs (`WITH`); a simple CTE is folded into the main query unless you write `MATERIALIZED` | J | B | Readable reports; the "a CTE is always slower" myth | Writing a sub-answer on a sticky note first | Flow (query tree) | R17 |

### M2 · Analytical SQL: window functions

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m2-window-basics` ★ | A window function sees nearby rows **without** collapsing them: `OVER (PARTITION BY … ORDER BY …)` | J | **A** | Leaderboards; "rank within team" | Looking at your neighbours while staying in your seat | **WindowFunctionStepper** | R18, R19 |
| `dbms-m2-ranking` ★ | `ROW_NUMBER` vs `RANK` vs `DENSE_RANK` on ties; top-N per group; Nth highest salary | J | B | "Top 3 products per category" | A photo finish: shared medals or not | Table (tie column) | R18 |
| `dbms-m2-lag-lead-running` ★ | `LAG`/`LEAD`, running totals, and the frame trap: with `ORDER BY`, the default frame includes tied rows | J | B | Day-over-day growth; account balances | A bank statement's running balance | Table (frame highlighted) | R18, R19 |
| `dbms-m2-gaps-islands` | Streaks and gaps: the row-number difference trick | A | B | Login streaks; consecutive free seats | Counting unbroken runs of dominoes | Table (island bands) | R18 |
| `dbms-m2-duplicates` | Find duplicates (`GROUP BY … HAVING COUNT(*) > 1`), then keep one row (`ROW_NUMBER` or a self-join delete) | J | B | Cleaning imported data before adding `UNIQUE` | Two library cards for the same person | Table (struck rows) | R7, R18 |
| `dbms-m2-recursive-cte` | Recursive `WITH`: org charts and category trees | A | C | Comment threads, folder trees | Asking "who is your manager?" up the chain | Flow (tree) | R17 |

### M3 · Writing data safely

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m3-writes` ★ | `INSERT`, `UPDATE`, `DELETE` with `RETURNING`; upsert with `INSERT … ON CONFLICT`; `DELETE` vs `TRUNCATE` vs `DROP` | B | B | Create/update endpoints; repeatable imports | Adding, correcting and removing catalogue cards | Table (before → after) | R20 |
| `dbms-m3-constraints` | Let the database guard the truth: `PRIMARY KEY`, `FOREIGN KEY` (`ON DELETE`), `UNIQUE`, `NOT NULL`, `CHECK` | B | B | Two sign-ups with one email at the same moment | A doorman who checks every guest, even ones the app forgot | Schema (constraint badges) | R2 |
| `dbms-m3-data-types` | Picking types: `numeric` for money (never float), `timestamptz`, `text`, `uuid`; a note on `jsonb` | J | B | Rounding bugs in invoices; time-zone bugs | Weighing flour instead of guessing | Table | R22 |
| `dbms-m3-sql-injection` ★ | SQL injection and parameterized queries | B | B | The most important rule when code builds SQL | Filling in a form vs letting a stranger rewrite it | Flow (input → query) | R23 |
| `dbms-m3-sublanguages` | DDL / DML / DCL / TCL | B | C | Interview vocabulary | — | — | R20 |

### M4 · Schema design

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m4-anomalies` | Why one big table hurts: insert, update and delete anomalies | B | B | A renamed product showing two names | One phone number written in five notebooks | Table (one wide table) | R2 |
| `dbms-m4-normal-forms` ★ | 1NF → 2NF → 3NF → BCNF in plain words: every fact in one place, depending on the whole key | J | B | Designing tables for a new feature | Each fact gets exactly one home | Schema (before / after) | R2 |
| `dbms-m4-denormalization` | Breaking the rules on purpose: cached counters, read models, OLTP vs OLAP (row vs column stores) | J | B | A feed that needs one fast read | A desk photocopy, knowing it can go stale | Schema + Bars | R25 |
| `dbms-m4-modeling` | Modelling relationships: 1:1, 1:N, M:N, soft delete, audit columns | J | B | Most schema-design interview rounds | — | Schema | R2 |
| `dbms-m4-views` | Views vs materialized views (`REFRESH … CONCURRENTLY`) | J | B | A precomputed report table | A saved search vs a printed report | Flow | R24, R25 |
| `dbms-m4-triggers-procedures` | Triggers and stored procedures: what they are, and why many teams keep logic in the app | A | C | Audit logs | — | — | R24 |

### M5 · Storage and indexes

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m5-pages-heap` ★ | Data lives in pages (usually 8 kB); a table is a heap of pages; a sequential scan reads them all | B | B | Why "just one row" can still read the whole table | Reading every shelf to find one book | Bars (pages read) | R26 |
| `dbms-m5-btree` ★ | The B-tree index: a short, wide tree; a lookup reads a few pages; leaves are linked for range scans | B | **A** | Why `WHERE email = …` becomes instant | The library card catalogue | **BPlusTreeSimulator** | R8, R10, R27 |
| `dbms-m5-composite-covering` | Composite indexes and the leftmost-prefix rule; covering indexes (`INCLUDE`) and index-only scans (the visibility map); skip scan in PostgreSQL 18+ | J | B | Indexing the exact query an endpoint runs | A phone book sorted by last name, then first name | Simulator replay (composite mode) | R8, R27, R28 |
| `dbms-m5-index-types` | Hash, GIN (arrays, `jsonb`, full text), GiST, BRIN (huge, naturally ordered tables), partial and expression indexes | A | B | Search boxes and tag filters | Separate catalogues by title, subject and date | Table (type → good for) | R27, R29 |
| `dbms-m5-index-costs` | Every index slows writes and takes space; unused and low-selectivity indexes | J | B | The write path slowed after "adding an index to be safe" | Updating five catalogues for every new book | Bars | R8 |
| `dbms-m5-clustered` | Clustered vs heap tables: InnoDB stores rows inside the primary-key index; PostgreSQL keeps a separate heap and reorders it only once with `REPACK … USING INDEX` (`CLUSTER`) | A | C | Interview comparison | — | — | R30 |

### M6 · Query performance

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m6-explain` ★ | Reading `EXPLAIN ANALYZE`: Seq Scan, Index Scan, Index Only Scan, Bitmap scans; Nested Loop, Hash Join, Merge Join; estimated vs actual rows | J | B | The first thing to run on a slow endpoint | A satnav's planned route vs the trip you drove | Flow (plan tree, both row counts) + Query Card (simulated) | R11, R12, R13 |
| `dbms-m6-planner-stats` | Why the planner picks a seq scan: statistics, `ANALYZE`, selectivity; finding slow queries with `pg_stat_statements` | A | B | "The index exists but isn't used" | A satnav with an old map | Bars (estimate vs actual) | R11, R31 |
| `dbms-m6-n-plus-one` ★ | The N+1 query problem, and the one-query fix (a join or `IN`) | J | B | The most common ORM slowdown | A separate trip to the library for each book | Flow (sequence of round trips) | R11 |
| `dbms-m6-pagination` | `OFFSET` gets slower page by page; keyset (cursor) pagination stays fast | J | B | Infinite scroll and API cursors | "Skip the first 10,000 books" vs "start after this call number" | Bars (rows read per page) | R9 |
| `dbms-m6-connection-pooling` | Each connection is a server process; `max_connections` is typically 100; pools and PgBouncer's session/transaction modes | J | B | Serverless functions running out of connections | A restaurant with 100 tables and a host who seats people | Flow | R33, R34 |

### M7 · Transactions and concurrency

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m7-acid` ★ | Transactions and ACID: `BEGIN`/`COMMIT`/`ROLLBACK`; the money transfer | B | B | Any multi-step write (sessions: see `backend-m5-session-per-request`) | Both halves of a trade happen, or neither | Table (two balances) | R35 |
| `dbms-m7-wal-recovery` | Write-ahead log: log first, data pages later; crash recovery replays the log; checkpoints | J | B | Why a committed write survives a power cut | The librarian's logbook, written before shelving | Flow (dot: log → disk → replay) | R36 |
| `dbms-m7-mvcc` ★ | MVCC: an update writes a new row version; each transaction reads a snapshot; readers don't block writers | J | B | Long reads don't freeze your writes | Dated photocopies: you read the copy from when you started | Table (versions with `xmin`/`xmax`) | R15, R1 |
| `dbms-m7-isolation-levels` ★ | Anomalies (dirty read, non-repeatable read, phantom, lost update, write skew) and what each PostgreSQL level prevents | J | **A** | Double-booking and overselling bugs | Two clerks editing one ledger | **IsolationTimeline** | R14, R35 |
| `dbms-m7-locking` | Row locks with `SELECT … FOR UPDATE`; optimistic locking with a version column; job queues with `FOR UPDATE SKIP LOCKED` | J | B | Stock decrements; background workers | Reserving a book vs checking nobody changed it | Flow (two sessions) | R38 |
| `dbms-m7-deadlocks` | Database deadlocks: checked after `deadlock_timeout` (1 s by default), one transaction is aborted; fix with a consistent lock order and retries | J | B | Random "deadlock detected" errors in logs | Two cars meeting on a one-lane bridge | Flow (cycle) | R38, R39 |
| `dbms-m7-vacuum` | `VACUUM` and bloat: dead row versions, autovacuum, why long transactions hurt | A | B | A table that keeps growing on disk | Throwing out photocopies nobody can still be reading | Bars (live vs dead rows) | R40 |

### M8 · Scaling past one server

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m8-replication` ★ | Primary and replicas: streaming replication, async vs sync, replication lag, read-your-writes | J | B | Reading from replicas without showing stale data | A head office and branch copies of the catalogue | Flow (dot: WAL → replicas) | R41 |
| `dbms-m8-partitioning` | Partitioning one big table (range, list, hash); partition pruning; dropping old data cheaply | A | B | Time-series and audit tables | One shelf per year | Schema (parent + partitions) | R42 |
| `dbms-m8-sharding` | Sharding across servers: a shard key, hot shards, cross-shard queries; PostgreSQL needs an extension (e.g. Citus) or app-level routing | A | B | The step after replicas and partitions | Splitting the library across towns by surname | Flow | R43 |
| `dbms-m8-sql-nosql-cap` | SQL vs NoSQL by access pattern; CAP in plain words, and its limits | J | B | Picking a store for a new service | — | Table (comparison) | R37 |
| `dbms-m8-caching` | A cache in front of the database: cache-aside, TTL, invalidation, stampedes (deeper in System Design) | J | B | Hot read endpoints | A desk copy of the most-borrowed books | Flow | R45 |
| `dbms-m8-backups` | Backups and point-in-time recovery: a base backup plus the WAL archive | A | C | "Restore to 10:41, just before the bad migration" | — | — | R46 |

### M9 · Interview prep

| ID | Lesson | Lvl | Tier | Backend angle | Analogy | Visual | Deeper |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `dbms-m9-sql-pattern-map` ★ | 15 SQL interview patterns: which tool answers which question, each linked to its practice problem | J | B | Live SQL rounds | — | Table (pattern → tool → problem) | R3, R18 |
| `dbms-m9-theory-map` ★ | 20 DBMS theory questions (ACID, isolation, normal forms, indexes, WAL, replication) with short model answers | J | B | Campus and backend theory rounds | — | — | R35, R27 |
| `dbms-m9-design-schema` | Capstone: design the schema, indexes and key queries for a small booking app, and defend each choice | A | B | System-design-lite rounds | — | Schema | R2, R8 |

**★ per module:** M0 4 · M1 5 · M2 3 · M3 2 · M4 1 · M5 2 · M6 2 · M7 3 · M8 1 · M9 2 = **25**.

---

## 5. Order and prerequisites

Within a module each lesson requires the one before it unless listed. Cross-module and cross-track edges:

- `dbms-m1-logical-order` ← `dbms-m0-first-query`. `dbms-m1-joins` ← `dbms-m0-relations`, `dbms-m1-logical-order`.
- `dbms-m2-window-basics` ← `dbms-m1-aggregates`. `dbms-m2-recursive-cte` ← `dbms-m1-subqueries-ctes`.
- `dbms-m3-constraints` ← `dbms-m0-relations`. `dbms-m4-anomalies` ← `dbms-m3-constraints`.
- `dbms-m5-pages-heap` ← `dbms-m0-first-query`; `see_also: [os-m6-page-cache-fsync]` (not required).
- `dbms-m6-explain` ← `dbms-m5-composite-covering`. `dbms-m6-n-plus-one` ← `dbms-m1-joins`. `dbms-m6-connection-pooling` ← `net-m2-connection-reuse`.
- `dbms-m7-acid` ← `dbms-m3-writes`. `dbms-m7-isolation-levels` ← `dbms-m7-mvcc`, `os-m3-race-conditions`. `dbms-m7-deadlocks` ← `dbms-m7-locking`, `os-m4-deadlock`.
- `dbms-m8-replication` ← `dbms-m7-wal-recovery`.
- Done in this commit: Backend blueprint references renamed (`dbms-m5-pagination` → `dbms-m6-pagination`, `dbms-m6-acid-wal` → `dbms-m7-acid`, `dbms-m6-cache-aside-stampede` → `dbms-m8-caching`), and the PEDAGOGY_GUIDE example `dbms-m6-isolation-levels` → `dbms-m7-isolation-levels`.

---

## 6. Interactives and figures

All simulators follow the OS and Networking ones: logic in a `.ts` file with a `frontend/tests/*.test.mjs` test, a view with `cv-sim … data-zone="night"`, hairline grids and sequence layouts (no scaled SVG), runtime palette, one green accent, no violet, keyboard-operable, no colour-only state (struck-through rows, labels and check marks carry meaning), nothing looping under reduced motion. No new dependency.

### 6.1 New figure kinds (Claude builds these before M0)
- **`table`** (built 11 Dec): one or two grids (`tables`), each with `title`, ≤ 5 `columns`, ≤ 8 `rows` and optional `highlight` columns. A row has `cells`, `state` (`kept`, `removed` = struck through, `added` = "+"), `group` (1–6) and a short `note`. `null` renders as a `NULL` chip. Two grids plus `step` (e.g. `WHERE salary > 40000`) show input → output, always stacked. Renderer: `ResultGrid.tsx`, which the SQL simulators reuse.
- **`schema`** (built 11 Dec): 1–5 tables listing columns with `type` and `PK` / `FK` / `UNIQUE` badges; an FK names its `ref` (`table.column`, checked). Links are written out as `orders.customer_id  N ── 1  customers.id`, not drawn as lines, so they stay readable when boxes wrap on a phone. Optional `after` tables show a redesign (Before / After).
- Both get a schema check in `curriculum_schema.py` and a renderer test. They replace v1's Mermaid/DBML plan.

### 6.2 Tier A simulators (5)
- **QueryPipelineStepper** (`dbms-m1-logical-order`):
  - Tables `employees` (6 rows) and `departments` (3). One query uses every clause. Each step shows the rows after that clause: removed rows struck through, groups banded and labelled, the `SELECT` step shows only the chosen columns.
  - Toggle "use the `SELECT` alias in `WHERE`" → the step shows the error and why (the alias doesn't exist yet).
  - *Predict:* "Can `WHERE` filter on `COUNT(*)`?" → no, groups don't exist yet; use `HAVING`.
  - Test: row count after each step for two fixed queries; expected values produced by running the SQL in SQLite, stored in the test.
  - Reference: the existing `visualizers/SQLPipelineVisualizer.tsx` (reuse its data shapes, not its styling).
- **JoinMatchSimulator** (`dbms-m1-joins`):
  - `customers` (4 rows) and `orders` (5 rows: customer 2 has two orders, one order has a `NULL` customer). A left × right grid: each cell is a pair; pairs that satisfy `ON` get a check mark.
  - Join type selector: inner, left, right, full, cross. The output grid shows `NULL` chips for unmatched rows.
  - *Predict:* "Left join: how many output rows for customer 2?" → 2. "Does a `NULL` key match a `NULL` key?" → no.
  - Test: output rows for all five join types on the fixed data.
- **WindowFunctionStepper** (`dbms-m2-window-basics`; reused in `dbms-m2-ranking` and `dbms-m2-lag-lead-running`):
  - `salaries` (7 rows, two departments, one tie). Function: `ROW_NUMBER`, `RANK`, `DENSE_RANK`, running `SUM`, `LAG`. `PARTITION BY` on/off. Frame: default (`RANGE`) or `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.
  - Stepping through rows highlights the current row's partition and frame; the result column fills in.
  - *Predict:* "Running `SUM` ordered by salary with the default frame: do the two tied rows show the same total?" → yes, the default `RANGE` frame includes peers.
  - Test: the output column for every function × frame × partition setting; expected values from SQLite, checked against the PostgreSQL window docs.
- **BPlusTreeSimulator** (`dbms-m5-btree`; replayed in `dbms-m5-composite-covering`):
  - At most 3 keys per node. Insert keys one by one; a full node splits and pushes a key up. Lookup highlights the root-to-leaf path and counts pages read; a range scan walks the leaf links.
  - Composite mode: index on `(city, age)`; queries `city = …`, `city = … AND age > …`, `age = …`. Covering toggle → index-only scan, with the note "only if the visibility map marks the page all-visible".
  - *Predict:* "Index on `(city, age)`: can it seek `WHERE age = 30` alone?" → not as a direct seek; PostgreSQL 18+ may skip-scan when there are few distinct cities.
  - Test: tree shape after inserting 1–10 in order and in one fixed shuffled order; pages read for a lookup and a range scan.
- **IsolationTimeline** (`dbms-m7-isolation-levels`; row-versions panel reused in `dbms-m7-mvcc`):
  - Two sessions side by side (Hermitage layout), one step per line. Scenarios: dirty read, non-repeatable read, phantom, lost update, write skew (two doctors on call both go off duty). Level selector: Read Uncommitted, Read Committed, Repeatable Read, Serializable, with PostgreSQL rules (Read Uncommitted behaves as Read Committed).
  - Outcome per run: "anomaly happened", "prevented", or "transaction aborted: could not serialize access" (simulated output).
  - Row-versions panel: each version with `xmin`/`xmax`, and which session's snapshot can see it.
  - *Predict:* "Read Committed: T1 reads, T2 updates and commits, T1 reads again. Same value?" → no, each statement takes a new snapshot.
  - Test: the 5 × 4 outcome matrix equals Hermitage's PostgreSQL results (Read Committed allows lost update and write skew; Repeatable Read prevents lost update but allows write skew; Serializable prevents all).

**Dropped from v1:** CacheStampedeSimulator → System Design (Q3).

---

## 7. Practice

### 7.1 Runner (owner decision Q1)
- **Recommended now:** the existing server runner (`backend/app/runner/sql_runner.py`, `runner_type: sql_sqlite`, SQLite 3.46.1). It already runs the 14 SQL practice questions, and supports window functions, CTEs, `RIGHT`/`FULL` joins, `ON CONFLICT` and triggers (checked 11 Dec). Reference queries use the **portable subset** (`COALESCE` not `IFNULL`, standard `CASE`, no SQLite date functions), so they return the same rows on PostgreSQL. The editor label reads **"Runs on SQLite; the SQL is PostgreSQL-compatible"**.
- PostgreSQL-only behaviour (EXPLAIN plans, locks, isolation) is taught with simulators and simulated Query Cards, never graded against SQLite.
- **Later:** PGlite in a Web Worker (MASTER_PLAN § 3.6; `@electric-sql/pglite` 0.6.3 is current on npm) as its own build item, when a real PostgreSQL in the browser earns its 3–4 MB.

### 7.2 Problem sets (statements written from scratch; never copy LeetCode text)

**Core SQL (M1), 12:** Nth highest salary (from `sql-second-highest-salary`, generalized) · employees earning more than their managers (existing) · customers who never ordered (existing) · conditional-aggregation pivot (existing) · highest salary per department, ties included · managers with ≥ 5 reports · find duplicate values · left join keeping unmatched rows · day-over-day comparison with a self join · `NOT IN` with a `NULL` vs `NOT EXISTS` · `UNION` vs `UNION ALL` counts · average order value per customer, `NULL`-safe with `COALESCE`.

**Analytical SQL (M2), 10:** top 3 per department with `DENSE_RANK` (existing) · consecutive free seats (existing) · running total and month-over-month with `LAG` (existing) · 7-day rolling sum · login streaks · first purchase per user · `ROW_NUMBER` vs `RANK` vs `DENSE_RANK` on ties · median by the middle-rows method (SQLite has no `PERCENTILE_CONT`; the explanation shows the PostgreSQL one-liner) · recursive org-chart depth · users active in consecutive months.

**Writes (M3/M7), 4:** delete duplicates keeping the lowest id (existing; graded on the final table) · upsert counts with `ON CONFLICT` · atomic money transfer (existing; graded on final balances, including a failing transfer) · optimistic lock with a version column (existing; concurrency is simulated in sequence, and the statement says so).

**Schema (M4), 2:** 3NF decomposition with a lossless-join check (existing) · view + audit trigger (existing).

**Performance (M6), 1:** eliminate N+1 (existing).

---

## 8. Go-deeper resources (all returned HTTP 200 on 11 Dec 2026)

| Key | Resource | Kind |
| :--- | :--- | :--- |
| R1 | [PostgreSQL docs: Architectural fundamentals (client/server)](https://www.postgresql.org/docs/current/tutorial-arch.html) · [MVCC introduction](https://www.postgresql.org/docs/current/mvcc-intro.html) | docs |
| R2 | [PostgreSQL docs: Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) | docs |
| R3 | [Julia Evans: SQL queries don't start with SELECT](https://jvns.ca/blog/2019/10/03/sql-queries-don-t-start-with-select/) | article |
| R4 | [Lukas Eder: Say NO to Venn diagrams when explaining JOINs](https://blog.jooq.org/say-no-to-venn-diagrams-when-explaining-joins/) | article |
| R5 | [PostgreSQL docs: Comparison functions and operators](https://www.postgresql.org/docs/current/functions-comparison.html) | docs |
| R6 | [PostgreSQL docs: Conditional expressions (`CASE`, `COALESCE`, `NULLIF`)](https://www.postgresql.org/docs/current/functions-conditional.html) | docs |
| R7 | [PostgreSQL docs: Aggregate functions](https://www.postgresql.org/docs/current/functions-aggregate.html) | docs |
| R8 | [Use The Index, Luke: concatenated keys](https://use-the-index-luke.com/sql/where-clause/the-equals-operator/concatenated-keys) · [the tree](https://use-the-index-luke.com/anatomy/the-tree) | article |
| R9 | [Use The Index, Luke: No offset](https://use-the-index-luke.com/no-offset) | article |
| R10 | [David Galles: B+ tree visualization](https://www.cs.usfca.edu/~galles/visualization/BPlusTree.html) | tool |
| R11 | [PostgreSQL docs: Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) | docs |
| R12 | [PostgreSQL docs: `EXPLAIN`](https://www.postgresql.org/docs/current/sql-explain.html) | docs |
| R13 | [explain.dalibo.com](https://explain.dalibo.com/) (paste a plan, see the tree) | tool |
| R14 | [Martin Kleppmann: Hermitage](https://github.com/ept/hermitage) | tool |
| R15 | [Phil Eaton: Implementing MVCC and major SQL isolation levels](https://notes.eatonphil.com/2024-05-16-mvcc.html) | article |
| R16 | [PostgreSQL docs: Combining queries (`UNION`, `INTERSECT`, `EXCEPT`)](https://www.postgresql.org/docs/current/queries-union.html) | docs |
| R17 | [PostgreSQL docs: `WITH` queries](https://www.postgresql.org/docs/current/queries-with.html) | docs |
| R18 | [PostgreSQL docs: Window functions tutorial](https://www.postgresql.org/docs/current/tutorial-window.html) · [Window functions list](https://www.postgresql.org/docs/current/functions-window.html) | docs |
| R19 | [PostgreSQL docs: Value expressions (window frames)](https://www.postgresql.org/docs/current/sql-expressions.html) · [`SELECT` (processing order)](https://www.postgresql.org/docs/current/sql-select.html) | docs |
| R20 | [PostgreSQL docs: `INSERT` (`ON CONFLICT`)](https://www.postgresql.org/docs/current/sql-insert.html) | docs |
| R22 | [PostgreSQL docs: Numeric types](https://www.postgresql.org/docs/current/datatype-numeric.html) | docs |
| R23 | [OWASP: SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) | docs |
| R24 | [PostgreSQL docs: `CREATE VIEW`](https://www.postgresql.org/docs/current/sql-createview.html) | docs |
| R25 | [PostgreSQL docs: Materialized views](https://www.postgresql.org/docs/current/rules-materializedviews.html) | docs |
| R26 | [PostgreSQL docs: Database page layout](https://www.postgresql.org/docs/current/storage-page-layout.html) | docs |
| R27 | [PostgreSQL docs: Index types](https://www.postgresql.org/docs/current/indexes-types.html) · [Multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html) · [Index-only scans](https://www.postgresql.org/docs/current/indexes-index-only-scans.html) | docs |
| R28 | [PostgreSQL 18 release notes (skip scan)](https://www.postgresql.org/docs/release/18.0/) | docs |
| R29 | [PostgreSQL docs: GIN](https://www.postgresql.org/docs/current/gin.html) · [BRIN](https://www.postgresql.org/docs/current/brin.html) | docs |
| R30 | [PostgreSQL docs: `REPACK`](https://www.postgresql.org/docs/current/sql-repack.html) · [PostgreSQL 19 release news](https://www.postgresql.org/about/news/postgresql-19-released-3449/) | docs |
| R31 | [PostgreSQL docs: `pg_stat_statements`](https://www.postgresql.org/docs/current/pgstatstatements.html) | docs |
| R33 | [PostgreSQL docs: Connection settings (`max_connections`)](https://www.postgresql.org/docs/current/runtime-config-connection.html) | docs |
| R34 | [PgBouncer: Features (pool modes)](https://www.pgbouncer.org/features.html) | docs |
| R35 | [PostgreSQL docs: Transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) | docs |
| R36 | [PostgreSQL docs: Write-ahead logging](https://www.postgresql.org/docs/current/wal-intro.html) | docs |
| R37 | [Jepsen: Consistency models](https://jepsen.io/consistency) | article |
| R38 | [PostgreSQL docs: Explicit locking](https://www.postgresql.org/docs/current/explicit-locking.html) | docs |
| R39 | [PostgreSQL docs: Lock management (`deadlock_timeout`)](https://www.postgresql.org/docs/current/runtime-config-locks.html) | docs |
| R40 | [PostgreSQL docs: Routine vacuuming](https://www.postgresql.org/docs/current/routine-vacuuming.html) | docs |
| R41 | [PostgreSQL docs: High availability and replication](https://www.postgresql.org/docs/current/high-availability.html) · [Log-shipping standby servers](https://www.postgresql.org/docs/current/warm-standby.html) | docs |
| R42 | [PostgreSQL docs: Table partitioning](https://www.postgresql.org/docs/current/ddl-partitioning.html) | docs |
| R43 | [Citus docs](https://docs.citusdata.com/en/stable/) | docs |
| R45 | [Redis docs: Key eviction](https://redis.io/docs/latest/develop/reference/eviction/) | docs |
| R46 | [PostgreSQL docs: Continuous archiving and point-in-time recovery](https://www.postgresql.org/docs/current/continuous-archiving.html) | docs |
| V1 | [Hussein Nasser on YouTube](https://www.youtube.com/@hnasr) (backend and database engineering) | video |
| V2 | [ByteByteGo on YouTube](https://www.youtube.com/@ByteByteGo) (system-design animations) | video |
| Also | [SQLite window functions](https://www.sqlite.org/windowfunctions.html) · [PGlite docs](https://pglite.dev/docs/) | docs |

Rules: the worker may cite a specific V1/V2 video only after Claude has opened it and checked it covers the lesson. MySQL docs block automated checks, so InnoDB facts are checked by hand before use.

---

## 9. Fact-check list (checked 11 Dec 2026)

| Claim | Source | Status |
| :--- | :--- | :--- |
| PostgreSQL default isolation is Read Committed; Read Uncommitted behaves as Read Committed; Repeatable Read allows no phantoms in PostgreSQL; Serializable allows no anomalies | R35 (table: "Allowed, but not in PG") | ✓ |
| Repeatable Read still allows write skew; Serializable prevents it | R14, R35 | ✓ |
| In Read Committed each statement sees a snapshot taken when it starts | R35 | ✓ |
| Pages are usually 8 kB (a compile-time option) | R26 | ✓ |
| Index-only scans need the visibility map to mark the page all-visible | R27 | ✓ |
| B-tree skip scan arrived in PostgreSQL 18 (released 25 Sep 2025) | R28 | ✓ |
| PostgreSQL 19 released 19 Nov 2026; `CLUSTER` = `REPACK … USING INDEX`; clustering is a one-time operation | R30 | ✓ |
| Hash indexes store a 32-bit hash code and support only equality | R27 | ✓ |
| A non-recursive, side-effect-free CTE referenced once is folded into the parent query; `MATERIALIZED` / `NOT MATERIALIZED` override | R17 | ✓ |
| With `ORDER BY`, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (includes peers) | R19 | ✓ |
| `deadlock_timeout` default 1 s | R39 | ✓ |
| `max_connections` default typically 100 | R33 | ✓ |
| PgBouncer pool modes session / transaction / statement; transaction mode never supports `SET`/`RESET` or `LISTEN` | R34 | ✓ |
| `NOT IN` against a list containing `NULL` returns no rows | R5; ran in SQLite 3.46 | ✓ |
| SQLite 3.46 runner: `ON CONFLICT` works; `PERCENTILE_CONT` and `median` are missing | ran 11 Dec | ✓ |
| PostgreSQL rejects a `SELECT` alias in `WHERE`/`HAVING` (allowed in `ORDER BY`/`GROUP BY`); **SQLite accepts it**, so the runner won't show this error. Teach the PostgreSQL rule; the alias error in QueryPipelineStepper is labelled simulated PostgreSQL output | R19 (`SELECT` docs); ran in SQLite | ✓ |
| `numeric` is exact and recommended for money; floating types are inexact | R22 | check exact wording while authoring |
| InnoDB: default page 16 kB, default isolation Repeatable Read, clustered primary key | MySQL docs (blocked to scripts) | check by hand before use |

---

## 10. Migration (old content → new IDs)

Inventory read from `content/curriculum.json` on 11 Dec 2026. Before applying: re-run the progress check and the alias dry run (`scripts/migrate_lesson_aliases.py` on a copy of the real database).

### 10.1 Questions (20 in 7 worlds)

| Slug | World | Runner | Action |
| :--- | :--- | :--- | :--- |
| `heap-pages-and-scans` | W17 | python | archive → taught by `dbms-m5-pages-heap` |
| `btree-vs-hash-indexes`, `composite-index-left-prefix` | W22 | python | archive → BPlusTreeSimulator |
| `sql-explain-composite-index` | W22 | sqlite | archive: SQLite plan output would teach the wrong format; EXPLAIN is taught with simulated PostgreSQL plans |
| `database-normalization` | W23 | python | archive → `dbms-m4-normal-forms` |
| `sql-decompose-3nf-lossless-join`, `sql-view-and-audit-trigger` | W23 | sqlite | keep → Schema set (M4) |
| `sql-customers-never-order`, `sql-employees-earning-more-than-managers`, `sql-conditional-aggregation-pivot` | W18 | sqlite | keep → Core set (M1) |
| `sql-second-highest-salary` | W24 | sqlite | keep, generalize to Nth → Core set |
| `sql-department-top-three-salaries`, `sql-consecutive-available-seats`, `sql-running-total-mom-lag` | W24 | sqlite | keep → Analytical set (M2) |
| `sql-delete-duplicate-emails` | W24 | sqlite | keep → Writes set |
| `sql-acid-money-transfer`, `sql-lost-update-optimistic-lock` | W25 | sqlite | keep → Writes set |
| `sql-prevent-n-plus-one-join` | W25 | sqlite | keep → Performance (M6) |
| `redis-cache-aside-strategy`, `redis-cache-stampede-mutex` | W39 | python | Q3: optional labs after `dbms-m8-caching` (recommended), or move to System Design |

Worlds: W17 and W22 archived; W18 → "Core SQL practice", W24 → "Analytical SQL practice", W25 → "Writes and transactions practice", W23 → "Schema practice", W39 per Q3. Slugs never change (progress-safe); only `world_id`, position and display names. Every kept problem is re-run against its reference SQL in the portable subset.

### 10.2 Concept lessons → new IDs (by `legacy_ids`, as in OS and Networking)

| Old ID | New ID |
| :--- | :--- |
| `db-table` (had 1 progress row on 7 Dec) | `dbms-m0-tables-rows` |
| `db-key` | `dbms-m0-relations` |
| `db-query` | `dbms-m0-first-query` |
| `db-join` | `dbms-m1-joins` |
| `db-normalization` | `dbms-m4-normal-forms` |
| `db-index` | `dbms-m5-btree` |
| `db-pages` | `dbms-m5-pages-heap` |
| `db-transaction` | `dbms-m7-acid` |
| `db-isolation` | `dbms-m7-isolation-levels` |

The three old modules (`db-foundations`, `db-queries-and-storage`, `db-data-correctness-and-storage`) are removed in the same commit that adds the `legacy_ids` (the loader rejects a legacy ID that is still live).

---

## 11. Definition of Done, and who builds what

- Every Tier A and B lesson follows the arc, has ≥ 1 checked resource and an interview ladder with a follow-up, and passes `check_lessons`, `validate_curriculum` and `prose_check`.
- Every SQL example and practice reference query has been **run** (SQLite runner, and PostgreSQL where a fact depends on it), and its output matches the figure.
- `table` and `schema` figures render at 1440 px and 390 px; the five simulators have logic tests and pass browser checks with reduced motion and a clean console.
- Migration done after a dry run on a copy of the real database; old lesson URLs open their replacement.

| Work | Owner |
| :--- | :--- |
| Research, this blueprint, worker brief and prompts | Claude |
| `table` and `schema` figure kinds (schema check, renderer, test) | Claude, before M0 |
| M0 lessons (the gold example for the worker) | Claude |
| M1–M9 lesson YAML, one module per commit; simulator logic + tests | Antigravity worker; Claude reviews every commit |
| New practice problems (statement, datasets, reference SQL) | Antigravity drafts; Claude runs and verifies |
| Migration, tests, MASTER_PLAN, merges | Claude |

Build order: figures → M0 → M1 (quality gate) → M2–M9.

---

## 12. Owner decisions (11 Dec 2026)

Approved with the recommended answer to all four.


1. **Runner:** practise on the existing SQLite runner with PostgreSQL-compatible SQL now, and build PGlite later (recommended)? Or build PGlite first (a large build before any lesson ships)?
2. **Size and Tier A:** 55 lessons, 25 on the fast track, 5 simulators (pipeline, joins, windows, B-tree, isolation). OK?
3. **Caching:** one Tier B lesson in M8, the 2 Redis labs kept as optional practice, and the stampede simulator moved to System Design (recommended)? Or move all caching to System Design?
4. **Figures:** build the dependency-free `table` and `schema` figure kinds instead of v1's DBML + React Flow plan (recommended)?
