# DBMS + DDIA 2E + Backend: one registry, three paces, six pattern views (PLAN ONLY)

> **Status: owner approved all defaults D1 to D12 on 13 Dec 2026. WO-D01 (registry, patterns, validator) is built on `wo/d01-registry`; WO-D02 to D08 are written and not started.** Everything else below is still plan. Branch of the plan: `wo/b01-fastapi-lab`; nothing pushed, nothing merged.
> **Inputs:** [`docs/knowledge/ddia-2e-digest.md`](../knowledge/ddia-2e-digest.md) (the book, in my words), [05b roadmap](./05b_BACKEND_DDIA_MASTER_ROADMAP.md) (40 backend lessons), [04 DBMS blueprint](./04_DBMS_AND_SQL.md) (55 live lessons), [WO-B01..B05](../work-orders/).
> **Numbers:** every count in this file was computed by a script from the registry table in Appendix A (`python3 -I`). Time estimates are labelled *planning only, unmeasured*.
> **Language rule:** stories (loan limits, KYC, webhooks) are labelled `illustrative`; no real company or regulation claims.

## 0. What the owner gets, in 8 lines

1. **One registry** of **85 lessons** (37 live DBMS, 28 planned backend, 20 new). One lesson id = one progress row = shows ticked in every view.
2. **Three paces** read from tags on that registry: **7-Day Fast-Track 24**, **30-Day Core 47**, **Deep-Dive 85**. Each pace contains the smaller one.
3. **Six pattern views** (the six names you gave) replace the six names in 05b § 6.3.
4. **DDIA 2E chapter tag** on every lesson (chapters 1 to 13 covered; chapter 14 is a talking point, § 6).
5. **12 drills** mapped to the anti-vibe 4-step loop, with the three fintech cases you named (credit-limit race, webhook retries, stale-replica KYC).
6. **Runner plan:** a deterministic scheduler plus a small MVCC model, replica model and fault/clock levers; no wall-clock timers anywhere.
7. **8 work orders** (WO-D01 to D08), written, not started. D01 and D02 are cheap and make the DBMS-only slice of the 7-day plan usable before any backend lab exists.
8. **12 decisions** for you at the end.

## 1. STEP 0: audit summary

### 1.1 Repo hygiene

| Check | Result |
| :--- | :--- |
| `books/*.pdf` ignored | **Done.** `.gitignore` line 30 now has `books/*.pdf` (`git check-ignore -v books/ddia-2e.pdf` confirms). The PDF is a local copy at `books/ddia-2e.pdf`. |
| PDF never committed or quoted | `git status` shows only `.gitignore` and the new docs. The digest is own-words. |
| Tooling | `pymupdf` and `pypdf` are not installed; `pdftotext` and `pdfinfo` were used. No dependency added. |

### 1.2 How the DSA multi-view architecture works (what we can reuse, what we cannot)

| Piece | Where | What it does | Reuse for data systems |
| :--- | :--- | :--- | :--- |
| Lesson registry | `content/dsa/plan.yaml` | one row per lesson: id, position, patterns, legacy ids, prereqs, module status | **Pattern to copy**: the registry owns tags; lesson files own teaching text. |
| Live-module list | `content/dsa/track.yaml` | which modules the app loads | Same idea, already used by `content/dbms/track.yaml`. |
| Pattern index | `content/patterns/dsa.yaml`  | pattern rows: id, name, priority, order, requires, lessons, starters; per-problem tags | Copy the **row shape** for the six new patterns. |
| Interview sets | `content/prep_sets/dsa.yaml`, `backend/app/prep_schema.py` | sets of **question slugs** (Top 30/50/100, Campus 40), `refresher` lesson link | **Cannot be reused as is.** `validate_prep_sets.py` rule P02 requires every entry to be a live **problem** of the file's track. Paces are lists of **lessons**. We need a lesson-level validator (§ 3.4), and we leave `prep_sets` alone. |
| Pattern mastery | `backend/app/services/patterns.py::mastery` | levels `none, started, practised, spotted, strong` computed from **problem tags** and first-try results | **Level names reusable; the function is not** (its input is problem tags). Data systems need a lesson-and-lab version (§ 3.5). |
| Progress | `student_lesson_progress` (per lesson id), `student_progress` (per question slug), `routers/learning.py::check_lesson` | one row per lesson per user | **Reused unchanged**: a lesson id is the sync key, so every view that lists the id shows the same state. No new table (the real DB has no migration mechanism). |
| Validators | `scripts/validate_dsa.py` (D01 to D26), `validate_prep_sets.py` (P-rules), `validate_curriculum.py` | gates before merge | Add `scripts/validate_data_systems.py` (§ 3.4). |
| Track order and prereq rule | HANDOFF § 2 | `foundation → genai → os → networking → dbms → backend → infra → dsa`; a prereq may point only to its own track or an earlier one | Applies as is: DBMS concept lessons come first, backend lessons depend on them. |

### 1.3 DBMS and backend, what exists today

| Area | Fact (read from the repo on 13 Dec 2026) |
| :--- | :--- |
| DBMS track | 55 lessons live in 10 modules (`content/dbms/m0..m9`), 5 simulators: `QueryPipelineStepper`, `JoinMatchSimulator`, `WindowFunctionStepper`, `BPlusTreeSimulator`, `IsolationTimeline`. |
| `IsolationTimeline` | A TypeScript mini-MVCC (`frontend/src/components/curriculum/isolation.ts`) with **5 scenarios** (dirty read, non-repeatable read, phantom, lost update, write skew) at **4 levels**, checked against a Hermitage-style matrix. So lost update and write skew are already *shown*; what is missing is *practice* (labs). |
| DBMS questions | worlds 17 (1), 18 (3), 22 (3), 23 (3), 24 (5), 25 (3: includes `sql-lost-update-optimistic-lock`), plus 26/27 concurrency worlds (Python threads) and 39 Redis caching (2). Runner: `sql_sqlite`. |
| Backend track | 05b: 40 lessons planned, 35 of them lab lessons (70 labs). WO-B01 (schema) and WO-B02 (`fastapi_lab` runner) **built, unmerged**; B03 to B05 written, not released. |
| Overlap | DBMS M7 (transactions) and 05b M5 both teach isolation and locking. They stay separate (concept in DBMS, practice in backend) and are linked with `see_also` and a `drill` id (§ 7). |

### 1.4 What each runner can and cannot do for the concurrency drills

| Runner | Can | Cannot (honest) |
| :--- | :--- | :--- |
| `python_trace` | step-by-step trace of one program | no concurrency model |
| `python_practical` | pure functions with pandas/numpy/asyncio/threading; `python -I`, AST blocklist, rlimits (not a real sandbox) | no FastAPI, no httpx, no Redis; threads are scheduler-dependent, so tests of races are flaky unless modelled |
| `sql_sqlite` | one in-memory SQLite session, `schema_sql`/`seed_sql`, reference query, intermediate tables | **one session only**; SQLite is serializable with one writer, has **no `SELECT ... FOR UPDATE`**, no snapshot isolation, no write skew, no replicas |
| `fastapi_lab` (built, WO-B02) | ASGI app in a subprocess via `httpx.ASGITransport`, FakeRedis with a virtual clock and atomic commands, event-loop starvation check, declarative scenarios incl. `concurrent` | no database yet (LabDB is spec only, WO-B05 § B), no isolation levels, no replica, no fault injection (WO-B05 § A) |

**Gap:** the three fintech cases need (a) interleaving control, (b) a model with at least read committed, snapshot and serializable, (c) a leader and a lagging follower, (d) faults and a virtual clock. (d) is mostly specified in WO-B05 § A; (a) to (c) are new (§ 8).

## 2. STEP 1 result: the book (summary; full text in the digest)

- 673 PDF pages, 14 chapters; the 2E titles you listed all match the printed table of contents, page for page.
- **Renumbering matters.** 05b § 4 used 1E numbers (storage was "Ch 3", transactions "Ch 7", faults "Ch 8 and 9", streams "Ch 11"). In 2E they are **Ch 4, 8, 9 and 10, 12**. Appendix B gives the relabel table; WO-D01 fixes 05b.
- **New in 2E** (not in the 1E map we used): durable execution and workflows (Ch 5), sync engines and local-first (Ch 6), sharding for multitenancy (Ch 7), ID generators and logical clocks (Ch 10), vector embeddings (Ch 4), the end-to-end argument for request ids (Ch 13), and a chapter on cloud versus self-hosting (Ch 1).
- **Highest-leverage twelve concepts** are ranked in the digest § 3; the registry's Tier 1 covers the first ten of them.

## 3. STEP 2: the registry and its tags

### 3.1 Principles

1. **A lesson file never carries pacing or pattern tags.** Tags live in the registry; changing a pace never edits a lesson file (same rule as 05b § 5.1).
2. **The lesson id is the progress key.** Views are overlays: they list ids; they never own state.
3. **Containment:** `fast7 ⊂ core30 ⊂ deep`. `deep` is every row of the registry.
4. **One primary pattern per lesson**, optional `also` (same rule as DSA problems).
5. **Counts are derived**, never typed (the repo audit in MASTER_PLAN lists hardcoded counters as a bug class).

### 3.2 Files

| File | Role | Mirrors |
| :--- | :--- | :--- |
| `content/data_systems/registry.yaml` | **The registry.** One row per lesson (DBMS and backend, live or planned). | `content/dsa/plan.yaml` |
| `content/data_systems/patterns.yaml` | The six pattern rows (name, order, requires, starter labs). | `content/patterns/dsa.yaml` |
| `content/dbms/track.yaml`, `content/backend/track.yaml` | unchanged: which modules are live | existing |
| lesson files | unchanged teaching content | existing |

`content/backend/plan.yaml` from 05b § 5.2 keeps only **structure** (position inside the module, `labs`, `domains`, `needs`); its `tracks`, `day`, `patterns`, `ddia` fields **move** here. This is decision D1.

### 3.3 Row schema

```yaml
# content/data_systems/registry.yaml  (SKETCH, not created)
- id: backend-m5-lost-update-locking     # progress key; must equal the lesson file id when live
  home_track: backend                    # dbms | backend  (course that owns the file)
  status: planned                        # planned | live | new   (new = needs a blueprint approval first)
  tier: B                                # A | B | C   (equals the lesson file when live)
  tracks: [fast7, core30, deep]          # pace membership; deep is implied for every row
  day7: 2                                # only if fast7: 1..7
  day30: 9                               # only if core30: 1..30
  patterns: {primary: transactions-isolation-concurrency, also: []}
  ddia_2e_chapters: [8]                  # integers 1..14
  prerequisites: [backend-m5-transactions-acid, dbms-m7-isolation-levels]
  see_also: [dbms-m7-locking]
  drill: lost-update-credit-limit        # id from § 7, or null
  needs: [labdb.tx, scheduler.explore]   # fixtures the lab uses (validated against what the runner supports)
```

Compatibility: `LessonV3` and `QuestionContent` are **unchanged**. When a lesson is `live`, the validator checks that `prerequisites` equals the lesson file's `prereqs`, and `tier` equals its `tier`.

### 3.4 Validator `scripts/validate_data_systems.py` (rules, for WO-D01)

| Rule | Check |
| :--- | :--- |
| DS01 | ids unique; prefix matches `home_track` (`dbms-`, `backend-`) |
| DS02 | `live` ⇔ the lesson file exists **and** its module is in that track's `track.yaml`; `planned`/`new` rows must not have a file yet |
| DS03 | `tier`, `prerequisites` equal the lesson file's `tier`, `prereqs` when live |
| DS04 | `patterns.primary` ∈ the six ids; `also` ⊆ six, ≠ primary |
| DS05 | `ddia_2e_chapters` ⊆ 1..14; an empty list is a **warning** (reported count), not an error |
| DS06 | prerequisite graph is acyclic; a prerequisite's `home_track` is the same or earlier in the HANDOFF order |
| DS07 | `fast7 ⊂ core30`; every row has `deep` (implied); counts: fast7 **20 to 25**, core30 **45 to 50**, deep **85 to 100** (your ranges) |
| DS08 | `day7` present iff `fast7`, in 1..7, every day non-empty; `day30` present iff `core30`, in 1..30, every day non-empty **except** the declared `review_days30` (12, 27, 28, 29, 30), which hold no lesson |
| DS09 | a prerequisite's day is ≤ the lesson's day, in every pace that contains both |
| DS10 | every pattern's lessons are exactly the rows with that primary; pattern order respects `requires` |
| DS11 | `see_also` ids exist in the registry or in any live track (any track allowed) |
| DS12 | `needs` ⊆ fixtures the runner supports; a lesson with an unsupported fixture must not be `live` |
| DS13 | `drill` exists in the registry's `drills` list and a Tier C row has no drill |
| DS14 | every 2E chapter 1 to 13 has ≥ 1 lesson (chapter 14 exempt) |
| DS15 | every live DBMS lesson of M3 to M9 is in the registry, or in an explicit `excluded:` list with a reason (so nothing is silently dropped) |
| DS16 | derived counts printed (`85 rows · fast7 24 · core30 47 · deep 85`); information only |

### 3.5 Progress sync and mastery (proposal)

- **Sync:** every API view joins the registry with `student_lesson_progress` on the lesson id. One user action updates one row; all views show it. A test (`test_data_systems_progress_sync`) ticks a lesson through the existing check endpoint and asserts it appears mastered in the 7-day, 30-day, deep and pattern views.
- **Lab gate** (WO-B03 § 7) applies unchanged to backend lessons: `mastered` needs the transfer lab solved.
- **Pattern mastery** (names reused, thresholds are a **proposal** for the owner): `started` = any lesson of the pattern opened; `practised` = ≥ 1 lesson mastered; `spotted` = ≥ 1 review-lab (broken PR) solved on the first try; `strong` = all `core30` lessons of the pattern mastered **and** ≥ 2 review labs solved on the first try. Computed by a new function in `progress_service.py`; `patterns.py::mastery` is not touched.
- **DSA and other tracks:** read-only overlay. A DSA problem may carry a `ddia_2e_chapters` tag in the registry-side file `content/data_systems/overlay.yaml` (WO-D07); no DSA file is edited.

## 4. STEP 2: the three paces

*Planning-only, unmeasured estimates:* a DBMS concept lesson ≤ 8 minutes read plus ~15 minutes practice; a backend lab lesson ≈ 45 minutes (reading 8, transfer lab 25, review lab 10). Upper bound used below: 45 minutes per lesson.

| Pace | Lessons | Window | Upper-bound study time | Idea |
| :--- | :-: | :--- | :--- | :--- |
| **Tier 1: 7-Day Fast-Track** (`fast7`) | **24** | 7 days | 24 × 45 min = **18 h** (≈ 2.6 h/day) | The ten interview-critical concepts, concept then drill, two tracks interleaved. |
| **Tier 2: 30-Day Core** (`core30`) | **47** | 30 days | 47 × 45 min ≈ **35 h** (≈ 1.2 h/day, 2 lessons a day) | Tier 1 plus the supporting lessons, in pattern order, with review days. |
| **Tier 3: Deep-Dive** (`deep`) | **85** | self-paced | 85 × 45 min ≈ **64 h** (upper bound; Tier C cards are far shorter) | Everything in the registry. |

### 4.1 Tier 1: 7-Day Fast-Track (24 lessons)

`D` = DBMS (home track `dbms`), `B` = backend (lab lesson). Day 7 ends with a **mock round** (3 random review labs, 15-minute budget; reuse 05b § 6.1).

| Day | Pattern focus | Lessons (concept → drill) | N |
| :-: | :--- | :--- | :-: |
| 1 | Storage, indexing, query execution | D `m5-btree`, D `m5-composite-covering`, D `m6-explain`, B `m5-n-plus-one` | 4 |
| 2 | Transactions I: ACID, MVCC, lost update | D `m7-acid`, D `m7-mvcc`, B `m5-transactions-acid`, B `m5-lost-update-locking` | 4 |
| 3 | Transactions II: isolation levels, locks, write skew | D `m7-isolation-levels`, D `m7-locking`, B `m5-write-skew-isolation` | 3 |
| 4 | Replication, sharding, consistency | D `m8-replication`, D `m8-sharding`, B `m5-replication-read-your-writes` | 3 |
| 5 | Caching, rate limiting, event loop | B `m7-cache-aside`, B `m8-rate-limit-algorithms`, B `m8-redis-rate-limiter`, B `m4-def-vs-async-def` | 4 |
| 6 | Contracts, idempotency, leases | B `m2-schema-evolution`, B `m8-idempotency-keys`, B `m8-locks-leases-fencing` | 3 |
| 7 | Queues, outbox, theory map, **mock round** | D `m9-theory-map`, B `m9-retries-dlq-at-least-once`, B `m9-transactional-outbox` | 3 |

Split by home track: **10 DBMS (live today)** and **14 backend (planned)**. So the DBMS half of Tier 1 can be offered as soon as WO-D01 and D02 land ("Tier 1-lite", § 9).

### 4.2 Tier 2: 30-Day Core (47 lessons)

The 47 are the 24 above plus 23 supporting lessons (marked `core30` in Appendix A). Order follows pattern `requires`; two lessons a day on average; review days re-run earlier review labs (spaced, reuse the DSA review-due logic).

| Days | Block | Lessons | N |
| :-: | :--- | :--- | :-: |
| 1 to 6 | Storage, indexing, query execution | 12 (2 a day) | 12 |
| 7 to 11 | Transactions, isolation, concurrency | 11 (3 on day 7, then 2 a day) | 11 |
| 12 | **Review day 1** and mock (5 random review labs) | none new | 0 |
| 13 to 15 | Replication, sharding, consistency | 6 | 6 |
| 16 to 18 | API contracts, encoding, schema evolution | 3 | 3 |
| 19 to 22 | Caching, rate limiting, async | 7 | 7 |
| 23 to 26 | Faults, durable execution, queues | 8 | 8 |
| 27 to 29 | **Review days 2 to 4:** all review labs not yet first-try | none new | 0 |
| 30 | Final mock round (10 labs, 40-minute budget; estimate, unmeasured) | none new | 0 |

(12 + 11 + 6 + 3 + 7 + 8 = 47.) The `day30` values are in the registry (assigned by a script that sorts by pattern order and prerequisites); review days are listed in `review_days30` and hold no lesson.

### 4.3 Tier 3: Deep-Dive (85 lessons), module-by-module

Deep-Dive is the registry. It is grouped for reading by **six pattern views** (§ 5) and, inside each, by DDIA chapter. The 85 split by source: **37 live DBMS** (M3 to M9; M0 to M2 are SQL basics and stay prerequisites outside this registry, DS15), **28 planned backend**, **20 new** (17 DBMS-hosted in new modules M10 to M12, 3 backend-hosted). Tier mix: **5 A, 67 B, 13 C** (tiers of live lessons are read from the lesson files; `dbms-m9-theory-map` is Tier B). The one live M3 to M9 DBMS lesson left out is `dbms-m9-sql-pattern-map` (SQL interview moves, not data systems); it goes in the `excluded:` list (DS15).

New DBMS modules (decision D2; home track `dbms`, concept-first, existing runners only, § 7.2):

| Module | Title | Lessons | DDIA 2E |
| :--- | :--- | :-: | :--- |
| M10 | Replication, sharding and consistency in depth | 6 | Ch 6, 7 |
| M11 | Storage engines and data models in depth | 5 | Ch 1, 3, 4, 12 |
| M12 | Faults, consensus, transactions across services, derived data | 6 | Ch 8 to 13 |

New backend lessons (home track `backend`, full 4-step loop): `m2-encoding-formats-compat`, `m8-timeouts-retries-backoff`, `m9-durable-execution`.

## 5. STEP 2: six pattern views

These **replace** the six names in 05b § 6.3 (decision D5). Auth, CORS and DI lessons are outside this registry's scope (they stay in the backend track's own module list); the one auth-adjacent lesson present is `dbms-m3-sql-injection` (view 4).

| # | Pattern id | Name | Requires | Lessons (deep) | in core30 | in fast7 |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: |
| 1 | `storage-indexing-query` | Storage, Indexing & Query Execution | none | **29** | 12 | 4 |
| 2 | `transactions-isolation-concurrency` | Transactions, Isolation & Concurrency Control | 1 | **14** | 11 | 8 |
| 3 | `replication-sharding-consistency` | Replication, Sharding & Consistency | 2 | **12** | 6 | 3 |
| 4 | `api-contracts-encoding-evolution` | API Contracts, Encoding & Schema Evolution | none | **7** | 3 | 1 |
| 5 | `caching-ratelimit-async` | Caching, Rate Limiting & Async Event Loop | 4 | **10** | 7 | 4 |
| 6 | `faults-durable-queues` | Distributed Faults, Durable Execution & Queues | 2, 3 | **13** | 8 | 4 |

(29 + 14 + 12 + 7 + 10 + 13 = 85.) View 1 is large because DBMS M3 to M6 modelling and indexing lessons all land there. Two placements were forced by the real lesson prerequisites, which the validator checks (DS09): `dbms-m6-connection-pooling` is a prerequisite of `dbms-m7-acid`, so it sits in view 1; `dbms-m7-wal-recovery` needs `dbms-m7-acid` (durability is the D in ACID), so it sits in view 2.

Each view lists lessons in **prerequisite order** (derived), shows its **drills** (labs) and its **mastery level** (§ 3.5). The API and UI mirror DSA's pattern page; UI changes follow the reference-first rule (WO-D08, mockups first).

## 6. DDIA 2E chapter coverage (from the registry)

| 2E ch | Title | Lessons tagged |
| :-: | :--- | :-: |
| 1 | Trade-Offs in Data Systems Architecture | 1 |
| 2 | Defining Nonfunctional Requirements | 9 |
| 3 | Data Models and Query Languages | 10 |
| 4 | Storage and Retrieval | 21 |
| 5 | Encoding and Evolution | 9 |
| 6 | Replication | 6 |
| 7 | Sharding | 4 |
| 8 | Transactions | 17 |
| 9 | The Trouble with Distributed Systems | 8 |
| 10 | Consistency and Consensus | 4 |
| 11 | Batch Processing | 1 |
| 12 | Stream Processing | 6 |
| 13 | A Philosophy of Streaming Systems | 7 |
| 14 | Doing the Right Thing | **0** |

(A lesson may carry more than one chapter, so the column does not sum to 85.) Honest reading: chapters **1, 11 and 14** are thin. Ch 1 has one lesson (`m11-column-stores-olap`, Tier B, a partial fit for the OLTP/OLAP idea), Ch 11 has one Tier C card, Ch 14 has none. Option for the owner (D8): add one Tier C card "data minimisation, PII, retention, audit log" in the backend track (would make Deep-Dive 86), or keep ethics as an interview talking point only.

## 7. STEP 3: the anti-vibe drill engine, per concept

### 7.1 The four steps and who hosts them

1. **Mental model and failure mode** (the lesson's `lifecycle` stage, a figure, one named failure).
2. **Domain A worked example + docs card:** `annotated_example` in domain A (e-commerce, healthcare) and a `docs_card` from the **official** docs; every signature fetched live before merge (HANDOFF § 2).
3. **Domain B `# TODO` slot:** 15 to 30 lines in a fintech scenario, scaffold supplied, hidden scenarios, no wall-clock.
4. **Debug the vibe-coded PR (Domain C):** a plausible AI-written change with 2 to 3 planted defects, each named in `bugs[]`.

**Hosting rule (decision D3).** The loop fields (`lifecycle`, `annotated_example`, `docs_card`, `practice.labs`) exist only for `track: backend` (WO-B01). So: **backend lessons carry the full loop**; **new DBMS lessons (M10 to M12) are concept lessons** that practise with the *existing* `python_practical` and `sql_sqlite` runners and point to their backend **drill partner** with `see_also`. No schema change.

### 7.2 The 12 drills (fintech scenarios are `illustrative`)

All slots are 15 to 30 non-blank lines (WO-B01 rule). "Docs card" lists the **official page to fetch** at authoring time; no URL or signature is asserted here.

| # | Drill id · concept (2E ch) | 1. Mental model and failure | 2. Domain A + docs card | 3. Domain B slot (fintech) | 4. Domain C broken PR | Fixture and deterministic assertion |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `lost-update-credit-limit` · lost update (8) | Read, compute, write: two requests both pass the check. | E: last item oversold (stock 1). Docs: SQLAlchemy `with_for_update`, PostgreSQL explicit row locks. | **L: Fintech Loan Disbursement and Credit-Limit.** Limit 50,000; two concurrent disbursements of 30,000 (sum 60,000 > 50,000): exactly one 201, one 409, limit never exceeded. Slot: pick one of three fixes (guarded atomic `UPDATE` + `rowcount`, `FOR UPDATE`, version check + bounded retry). | SaaS seat quota: check then act in a loop, two commits, no retry. | `labdb.tx` + `scheduler.explore`; invariant `sum(accepted) ≤ limit` over **all** interleavings (20 for two 3-step sessions). |
| 2 | `write-skew-group-limit` · write skew, phantoms (8) | Two transactions read the same rule, write different rows. | H: two on-call doctors. Docs: PostgreSQL transaction isolation. | **L:** two credit lines of one customer; rule "drawn across lines ≤ 50,000". Fix: lock the parent customer row, or serializable + retry. | SaaS "at least one admin" check. | `mvcc` snapshot vs serializable; invariant over all interleavings; serializable run must **abort one** and the slot must retry at most N times. |
| 3 | `webhook-idempotency` · idempotency, end-to-end request id (8, 13) | A timeout makes the sender retry; every layer sees a new request. | E: checkout with `Idempotency-Key`. Docs: FastAPI, the payment provider's idempotency doc named in the lesson. | **L: repayment webhook** delivered twice and concurrently: one ledger row; replay returns the stored result. Slot: insert the key under a unique constraint **in the same transaction** as the effect. | check-then-insert (race); key stored before the effect (lost effect on crash). | `labdb.engine` unique + `concurrent: 5` same key → exactly 1 effect; `faults.crash_after_effect` → retry replays. |
| 4 | `stale-replica-kyc` · replication lag guarantees (6) | Async follower is behind; user sees their write vanish. | E: address change then read. Docs: SQLAlchemy engine routing / the framework's DB docs. | **KYC status** `pending` after submit; the next read must not show `none`. Slot: carry a log-position token and read from the leader until the follower has applied it. | healthcare allergy read always from replica. | `replica` fixture: lag is a **number of log entries**, advanced by `replicate: n` steps; assertions for read-your-writes and monotonic reads. |
| 5 | `lease-fencing-payout` · leases, fencing (9, 10) | A paused holder wakes up and writes. | E: nightly job lock with TTL. Docs: Redis `SET` options. | **Payout worker:** lease expires during a pause (`advance`), second worker takes over; the store rejects the stale token. | lock without TTL, release without owner check. | FakeRedis + `labclock`; fencing check in the scaffolded storage; no real time. |
| 6 | `outbox-consumer-dedupe` · dual write, at-least-once (12, 13) | DB commit and publish are two writes. | E: "order placed" event. | **"Transfer completed"** event: row + outbox row in one transaction; consumer dedupes by event id; 3 failures → DLQ. | publish after commit; ack before the effect. | `labdb` + queue stub; `faults.drop_ack`; assertion on effect count. |
| 7 | `encoding-compat` · backward/forward compatibility (5) | Rolling deploys run two versions at once. | E: field rename with deprecation window. Docs: Pydantic (aliases, extra). | **Loan application v1/v2:** old client sends the old field; new client sends an unknown field; neither may break. | `extra="forbid"` on a response model clients send back. | `fastapi_lab` scenarios with both payload versions; `json_subset`. |
| 8 | `index-and-plan` · indexes, N+1 (4) | The query shape decides if the index helps. | E: orders by customer and date. | **shipments** `(carrier, status, updated_at)`: leftmost prefix, covering. | function on an indexed column; lazy load in a loop. | `labdb.query_plan`, `max_queries` (SQLite planner; stated in the lesson). |
| 9 | `rate-limit-retry-after` · overload, backoff (2) | A limit is a promise to the next caller. | E: fixed window per IP. | **transfers 3 per minute:** `Retry-After`; a dropped `EXPIRE` must not lock the account. | `get`/`set` non-atomic; real `time.time()`. | FakeRedis + `labclock`. |
| 10 | `shard-key-hot-spot` · sharding (7) | Range keeps order, hash spreads load; sequential keys pile on one shard. | E: user id hash ring. | **loan ledger:** choose a shard key; one big tenant must not melt a shard; adding a node must move only a bounded fraction of keys. | `hash(key) % N`. | `python_practical`; **sha256, not Python `hash()`**; fixed key set; asserted max/min load ratio and moved-key fraction (numbers computed at authoring with `python3 -I`). |
| 11 | `durable-replay-payout` · durable execution (5) | The engine replays; code must be deterministic and steps idempotent. | E: fulfilment workflow. Docs: the workflow engine's official docs named in the lesson. | **Payout workflow:** fraud check → debit → deposit; crash after the debit; resume must not debit twice. | `datetime.now()`/`random` in the workflow body; reordered steps. | `durable_log` fixture (new, small): history list, replay, nondeterminism detector. |
| 12 | `retry-budget-backoff` · tail latency, retry storms (2, 9) | Retries multiply load. | E: client with timeouts. | **payout client:** backoff + jitter (seeded), retry budget, no retry on 4xx. | immediate unbounded retries. | `labclock`, `faults.delay`; assertion on **attempt count**, never elapsed time. |

### 7.3 Drill partners for the 17 new DBMS lessons (no loop, existing runners)

| New lesson | Runner and practice | Drill partner |
| :--- | :--- | :--- |
| `m10-replication-lag-guarantees` (A, `ReplicaLagSimulator`) | simulator + 2 `python_practical` questions | drill 4 |
| `m10-failover-split-brain` | `python_practical` (promote a stale follower, count lost writes) | drill 5 |
| `m10-multi-leader-conflicts-crdt` | `python_practical` (LWW vs set-union vs counter merge) | none |
| `m10-quorums-leaderless` | `python_practical` (W + R > N arithmetic, read repair) | none |
| `m10-shard-keys-hot-spots` | `python_practical` | drill 10 |
| `m10-secondary-indexes-sharded` (C) | card | none |
| `m11-lsm-trees-sstables` | `python_practical` (memtable flush, k-way merge with tombstones; ties to DSA merge) | drill 8 (`see_also`) |
| `m11-column-stores-olap` | `python_practical` (row vs column layout cost model; honest: SQLite is a row store) | none |
| `m11-event-sourcing-cqrs-ledger` | `sql_sqlite` (balance = fold over events; replay) | drill 6 |
| `m11-data-models-documents-graphs` (C), `m11-vector-and-fulltext-indexes` (C) | cards; link GenAI vector lesson | none |
| `m12-unreliable-networks-timeouts` | `python_practical` (timeout does not mean failure) | drill 12 |
| `m12-clocks-and-ordering` | `python_practical` (Lamport/vector clock, LWW with skew) | none |
| `m12-linearizability-consensus` (C), `m12-batch-vs-stream-derived-data` (C) | cards | none |
| `m12-two-phase-commit-sagas` | `python_practical` (coordinator crash; saga compensation) | drills 3, 11 |
| `m12-cdc-and-change-streams` | `sql_sqlite` (trigger-built change log → projection) | drill 6 |

Plan estimate (unmeasured): about **25 new practice questions** for these 17 lessons (3 for the simulator lesson, 2 for each of the 11 Tier B lessons) plus **6 new labs** for the 3 new backend lessons.

### 7.4 Syllabus by pattern view

Source tag: **D** live DBMS, **B** planned backend, **N** new. `A→B` is the Domain A example then the Domain B transfer (drill number from § 7.2); lessons without a drill use existing in-lesson practice or are Tier C cards. The **full per-lesson table with tier, pace, chapter and day** is Appendix A (85 rows).

**View 1: Storage, Indexing & Query Execution (29)** · Ch 3, 4
D `m3-data-types`, `m3-sublanguages`(C) · D `m4-anomalies`, `m4-denormalization`, `m4-modeling`, `m4-normal-forms`, `m4-views` · D `m5-btree`(A), `m5-clustered`(C), `m5-composite-covering`, `m5-index-costs`, `m5-index-types`, `m5-pages-heap` · D `m6-explain`, `m6-n-plus-one`, `m6-pagination`, `m6-planner-stats` · D `m6-connection-pooling`, `m7-vacuum` · D `m9-design-schema` · B `m3-pagination-filtering`, `m5-session-per-request`, `m5-indexes-btree-lsm`, `m5-n-plus-one` (A→B: E orders → G shipments, drill 8) · N `m11-lsm-trees-sstables`, `m11-column-stores-olap`, `m11-event-sourcing-cqrs-ledger`, `m11-data-models-documents-graphs`(C), `m11-vector-and-fulltext-indexes`(C).

**View 2: Transactions, Isolation & Concurrency Control (14)** · Ch 4, 8
D `m3-constraints`, `m3-writes`, `m4-triggers-procedures`(C), `m7-acid`, `m7-deadlocks`, `m7-isolation-levels`(A), `m7-locking`, `m7-mvcc`, `m7-wal-recovery`, `m9-theory-map` · B `m5-transactions-acid` (E reserve stock → W wallet transfer), `m5-lost-update-locking` (E oversold → **L credit limit**, drill 1), `m5-write-skew-isolation` (H on-call → **L group limit**, drill 2) · N `m12-two-phase-commit-sagas`.

**View 3: Replication, Sharding & Consistency (12)** · Ch 6, 7, 10
D `m8-partitioning`, `m8-replication`, `m8-sharding`, `m8-sql-nosql-cap` · B `m5-replication-read-your-writes` (E address → **KYC status**, drill 4) · N `m10-replication-lag-guarantees`(A), `m10-failover-split-brain`, `m10-multi-leader-conflicts-crdt`, `m10-quorums-leaderless`, `m10-shard-keys-hot-spots` (drill 10), `m10-secondary-indexes-sharded`(C), `m12-linearizability-consensus`(C).

**View 4: API Contracts, Encoding & Schema Evolution (7)** · Ch 5
D `m3-sql-injection` · B `m2-dto-separation`, `m2-response-model` (pilot), `m2-validators`, `m2-schema-evolution` (E rename → **loan application v1/v2**, drill 7), `m5-migrations-expand-contract`(C) · N `m2-encoding-formats-compat` (drill 7).

**View 5: Caching, Rate Limiting & Async Event Loop (10)** · Ch 2, 4, 13
D `m8-caching` · B `m4-def-vs-async-def` (A→B), `m4-async-http-client`, `m4-threadpool-limits`(C), `m7-cache-aside`, `m7-stampede-and-ttl`, `m7-redis-data-model`(C), `m8-rate-limit-algorithms`(A), `m8-redis-rate-limiter` (E checkout → W transfers, drill 9), `m10-observability-and-serving`(C).

**View 6: Distributed Faults, Durable Execution & Queues (13)** · Ch 2, 5, 9, 10, 11, 12, 13
D `m8-backups`(C) · B `m4-gather-timeouts-partial-failure`, `m8-idempotency-keys` (E checkout → **L repayment webhook**, drill 3), `m8-locks-leases-fencing` (drill 5), `m9-background-tasks-202`, `m9-retries-dlq-at-least-once`, `m9-transactional-outbox` (drill 6) · N `m12-unreliable-networks-timeouts`, `m12-clocks-and-ordering`, `m12-cdc-and-change-streams`, `m12-batch-vs-stream-derived-data`(C), `m8-timeouts-retries-backoff` (drill 12), `m9-durable-execution` (drill 11).

(Backend ids above omit the `backend-` prefix and DBMS ids the `dbms-` prefix for width; Appendix A has full ids.)

## 8. Runner and fixture extension plan

Principle: **no wall-clock, no threads, no sockets, no randomness without a fixed seed.** Everything a lab observes is a function of (the learner's code, a fixed schedule).

### 8.1 Fixture ladder (builds on WO-B05; nothing here duplicates B05 § A and § B)

| Layer | Fixture | Purpose | Status |
| :--- | :--- | :--- | :--- |
| L0 | `fake_redis`, virtual clock | rate limiter, lease, cache | **built** (WO-B02) |
| L1 | `faults`, `labclock`, expire flags | drop, delay, duplicate, crash-after-effect; time as a counter | spec WO-B05 § A (D04 consumes it) |
| L2 | `labdb.engine` (SQLite, sync SQLAlchemy) | unique constraint, atomic `UPDATE`, `EXPLAIN QUERY PLAN`, query counts | spec WO-B05 § B |
| L3 | `labdb.tx` (read-committed facade, table-level lock) | lost-update labs | spec WO-B05 § B |
| L4 | **`scheduler`** (new) | interleaving control, § 8.2 | **WO-D03** |
| L5 | **`mvcc`** (new, pure Python) | read committed, snapshot, serializable, `FOR UPDATE`, deadlock detection | **WO-D03** |
| L6 | **`replica`** (new) | leader log, followers with an applied position | **WO-D04** |
| L7 | **`durable_log`** (new, small) | replay, nondeterminism check | **WO-D04** |

### 8.2 Deterministic interleavings (the key design)

- Each "session" is a coroutine. **Every fixture call is a yield point.** The scheduler decides who runs next; there is no event-loop race and no timer.
- A scenario states `schedule: fixed [A1, B1, A2, B2, ...]` **or** `schedule: explore` (all interleavings of the sessions' steps, in a fixed lexicographic order, with a cap). The assertion is an **invariant** that must hold in every explored schedule (for example `sum(accepted) ≤ 50,000`).
- Size of `explore` (computed with `python3 -I`, number of ways to interleave two sessions of *n* steps each = C(2n, n)): n = 2 → **6**, n = 3 → **20**, n = 4 → **70**, n = 5 → **252**. The cap is 252 schedules per scenario; labs keep sessions to ≤ 5 steps. One run ≈ 0.5 s overhead was measured for trivial `fastapi_lab` scenarios (logged in 05a, runner start-up note); the per-schedule cost for the scheduler is **unmeasured** and is measured in WO-D03 before any cap is final.
- **Locks:** a session that requests a held lock is *blocked*; the scheduler runs another; on release the waiter resumes. All sessions blocked → deadlock → the scheduler aborts the **youngest** transaction with a named error. No timeout is involved.
- **`SELECT ... FOR UPDATE` semantics modelled:** row lock held until commit or rollback; under read committed the waiter re-reads the row after the lock is granted (sees the committed value); under snapshot the waiter gets a serialization failure if the row changed since its snapshot. Where this simplifies real engines (table-level in `labdb.tx`, no gap locks, no lock timeouts) the lesson says so in `engineer_note` (honesty rule from WO-B05 § B1).
- **Lost-update tests:** (1) a failing baseline (read-modify-write) must be caught **in at least one schedule**; (2) each accepted fix must hold in **all schedules**; (3) the broken PR must fail named checks. This is how "stub fails, solution passes, PR fails the named bugs" (existing `validate_content`) extends to concurrency.
- **Write-skew tests:** run the same schedules under `snapshot` (both commit → rule broken) and `serializable` (one aborts → slot must retry); the lesson shows both outcomes.

### 8.3 Truth checks for the models (no unverified model ships)

- **`mvcc` oracle:** the Python model must reproduce the outcome matrix of the existing TypeScript `IsolationTimeline` model (5 scenarios × 4 levels) exported to a JSON fixture; a test fails if they disagree. The TS model is itself checked against the Hermitage-style matrix (HANDOFF).
- **Engine claims** (which real database prevents what) are fetched from the engine's official docs before any lesson states them; stored in the lesson's `docs_card` with `as_of`.
- **`replica`**: lag is expressed in **log entries**, never milliseconds; so tests do not depend on time.

### 8.4 Security and limits

All new fixtures run inside the existing `fastapi_runner` / `python_practical` subprocess (`python -I`, AST import allow-list, rlimits, 3 s alarm). They are **not a real sandbox** (HANDOFF) and stay local-only; hosted mode keeps returning 503 for runs (existing behaviour).

## 9. Work-order ladder (all written, none started)

Existing B-ladder (05b § 8) stays. D-orders sit beside it. "Unblocks" says what the owner can use after each.

| WO | Title | Depends on | Who | Unblocks | Owner gate |
| :-: | :--- | :--- | :-: | :--- | :--- |
| [WO-D01](../work-orders/WO-D01-registry-and-validator.md) | Registry, pattern file, validator, 05b relabel (rescopes WO-B06) | none | Claude | the three paces as data; **Tier 1-lite = 10 live DBMS lessons** | owner yes on D1, D2, D5 |
| [WO-D02](../work-orders/WO-D02-views-api-and-progress-sync.md) | Views API, progress sync, pattern mastery | D01 | W / Claude | API for paces, patterns, chapters | no |
| [WO-D03](../work-orders/WO-D03-scheduler-and-mvcc-fixture.md) | `scheduler` + `mvcc` fixtures, oracle test | B02 merged | Claude | drills 1, 2 | no |
| [WO-D04](../work-orders/WO-D04-replica-durable-log-fixtures.md) | `replica`, `durable_log`, `explore` scenario kind | B05a, D03 | Claude | drills 4, 11 | no |
| [WO-D05](../work-orders/WO-D05-dbms-extension-and-edges.md) | Existing DBMS lessons: `see_also` edges, chapter relabel, engine-difference lines | D01 | W + Claude | cross-track links | review per file |
| [WO-D06](../work-orders/WO-D06-dbms-m10-m12-new-modules.md) | New DBMS modules M10 to M12 (17 lessons) in three parts | D01, owner **blueprint** approval | W + Claude | Deep-Dive 85 | **blueprint approval per module first** |
| [WO-D07](../work-orders/WO-D07-fintech-drill-packs-and-overlays.md) | The 12 drills as labs inside the backend modules (extends B10 to B14), DSA/System Design overlays | B03a, B04 (pilot), D03, D04 | W + Claude | Tier 1 backend half | pilot go/no-go |
| [WO-D08](../work-orders/WO-D08-paces-and-patterns-ui.md) | UI: pace picker, pattern pages, chapter map | D02, UI mockups | Claude | owner-facing views | **mockups first, owner signs off** |

**Suggested order:** D01 → D02 (cheap; ships Tier 1-lite) in parallel with B04 pilot → D03 → D05 → D06a (M10) → D04 → D07 with B10/B11 → D06b/c → D08.

## 10. Reuse elsewhere (the owner's extra question)

Full table in the digest § 4. In one line each: **DBMS** gets chapter tags and engine-difference notes; **System Design** gets a trade-off vocabulary and 27 topic cards when its content leaves TypeScript (D7 in MASTER_PLAN); **Networking/OS** get `see_also` edges (TCP limits, tail latency, process pauses); **Python** gets `decimal`/JSON number traps; **GenAI** gets vector-index and derived-data links; **DSA** gets read-only `ddia_2e_chapters` overlay tags (LSM = k-way merge, consistent hashing = ring + binary search, rate limiter = window); **Infra** gets rolling-deploy, log-broker and coordination-service inputs; **interview prep** gets a one-page "say it in 60 seconds" sheet of the twelve concepts (private; owner decides).

## 11. Risks

| Risk | Mitigation |
| :--- | :--- |
| A simplified model teaches something false | oracle test against the existing matrix (§ 8.3); every lesson states how the real engine differs; engine claims fetched from official docs |
| Scope: 20 new lessons on top of 40 planned backend lessons | D06 is split in three parts, each behind its own blueprint approval; Tier 1 needs **zero** new lessons (all 24 exist or are already planned) |
| `explore` mode is slow or blows up | cap 252 schedules, ≤ 5 steps per session; per-schedule cost measured in D03 before the cap is fixed |
| Duplicated teaching between DBMS M7 and backend M5 | concept in DBMS, practice in backend, linked by `see_also` and `drill`; D05 adds the edges |
| Two registries drifting (05b `plan.yaml` vs this one) | D1: tags live here only; validator DS03 compares with lesson files; D01 edits 05b |
| Copyright | digest is own-words; PDF git-ignored; lessons are written fresh; no figure or table copied; our tables are our own |
| 85 is the bottom of the 85 to 100 range | listed as D4; room to add the ethics card, a batch lesson and a "systems-flavoured DSA" overlay without new modules |

## 12. Decisions for the owner

| # | Question | My default |
| :-: | :--- | :--- |
| D1 | One registry owns pace, pattern, chapter and prerequisite tags; 05b's `plan.yaml` keeps structure only (rescopes WO-B06) | **yes** |
| D2 | Host the 17 new concept lessons as DBMS modules M10 to M12 (not a new track) | **yes** |
| D3 | New DBMS lessons use existing runners with no loop; only backend lessons carry the 4-step loop | **yes** |
| D4 | Deep-Dive at 85 is acceptable now; room to grow to 100 later | **yes** |
| D5 | The six pattern names above replace 05b's six; auth/CORS/DI stay outside this registry | **yes** (or rebalance view 1) |
| D6 | Pattern mastery thresholds in § 3.5 | **approve or edit** |
| D7 | Build `mvcc` + `replica` (D03, D04) for the write-skew and stale-replica labs, accepting a model rather than a real Postgres | **yes**; fallback: Tier 1 ships with lost-update lab only |
| D8 | Chapter 14 ethics: add one Tier C card (86 lessons) or keep it as an interview point only | **keep as interview point** |
| D9 | Fintech lending as the standard Domain B for DDIA labs (all `illustrative`) | **yes** |
| D10 | Start order: D01 + D02 first (ships Tier 1-lite quickly), in parallel with the B04 pilot | **yes** |
| D11 | The 12-concept "60 seconds" sheet goes to private interview prep, not into the repo | **yes** |
| D12 | After approval, who builds D01/D02: Claude or Antigravity | **Claude for D01, Antigravity for D02** (D02 is routine API work) |

**Approved 13 Dec 2026 (all defaults).** WO-D01 released first; the other orders wait for their dependencies.

---

## Appendix A: registry table (85 rows, generated by script from the same data as the counts above)

`tier` A/B/C; `status` live / planned / new; pattern codes: STO = storage-indexing-query, TXN = transactions-isolation-concurrency, RSC = replication-sharding-consistency, API = api-contracts-encoding-evolution, CAC = caching-ratelimit-async, FLT = faults-durable-queues. `fast7 day` is the Tier 1 day; `core30 day` is the Tier 2 day (empty = not in Tier 2; Tier 1 lessons are always in Tier 2). This table is a copy of `content/data_systems/registry.yaml`; the registry wins.

| # | id | tier | status | primary pattern | 2E ch | fast7 day | core30 day |
| :-: | :--- | :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | `dbms-m3-constraints` | B | live | TXN | 8, 13 |  | 7 |
| 2 | `dbms-m3-data-types` | B | live | STO | 3, 5 |  |  |
| 3 | `dbms-m3-sql-injection` | B | live | API | - |  |  |
| 4 | `dbms-m3-sublanguages` | C | live | STO | - |  |  |
| 5 | `dbms-m3-writes` | B | live | TXN | 8 |  |  |
| 6 | `dbms-m4-anomalies` | B | live | STO | 3 |  |  |
| 7 | `dbms-m4-denormalization` | B | live | STO | 3 |  | 1 |
| 8 | `dbms-m4-modeling` | B | live | STO | 3 |  |  |
| 9 | `dbms-m4-normal-forms` | B | live | STO | 3 |  |  |
| 10 | `dbms-m4-triggers-procedures` | C | live | TXN | 8 |  |  |
| 11 | `dbms-m4-views` | B | live | STO | 3, 4 |  |  |
| 12 | `dbms-m5-btree` | A | live | STO | 4 | 1 | 1 |
| 13 | `dbms-m5-clustered` | C | live | STO | 4 |  |  |
| 14 | `dbms-m5-composite-covering` | B | live | STO | 4 | 1 | 2 |
| 15 | `dbms-m5-index-costs` | B | live | STO | 4 |  | 2 |
| 16 | `dbms-m5-index-types` | B | live | STO | 4 |  |  |
| 17 | `dbms-m5-pages-heap` | B | live | STO | 4 |  |  |
| 18 | `dbms-m6-connection-pooling` | B | live | STO | 2 |  | 6 |
| 19 | `dbms-m6-explain` | B | live | STO | 4 | 1 | 3 |
| 20 | `dbms-m6-n-plus-one` | B | live | STO | 4 |  |  |
| 21 | `dbms-m6-pagination` | B | live | STO | 4 |  | 3 |
| 22 | `dbms-m6-planner-stats` | B | live | STO | 4 |  | 4 |
| 23 | `dbms-m7-acid` | B | live | TXN | 8 | 2 | 7 |
| 24 | `dbms-m7-deadlocks` | B | live | TXN | 8 |  |  |
| 25 | `dbms-m7-isolation-levels` | A | live | TXN | 8 | 3 | 10 |
| 26 | `dbms-m7-locking` | B | live | TXN | 8 | 3 | 11 |
| 27 | `dbms-m7-mvcc` | B | live | TXN | 8 | 2 | 10 |
| 28 | `dbms-m7-vacuum` | B | live | STO | 8 |  |  |
| 29 | `dbms-m7-wal-recovery` | B | live | TXN | 4, 8 |  | 7 |
| 30 | `dbms-m8-backups` | C | live | FLT | 2 |  |  |
| 31 | `dbms-m8-caching` | B | live | CAC | 4, 13 |  | 19 |
| 32 | `dbms-m8-partitioning` | B | live | RSC | 7 |  | 14 |
| 33 | `dbms-m8-replication` | B | live | RSC | 6 | 4 | 13 |
| 34 | `dbms-m8-sharding` | B | live | RSC | 7 | 4 | 15 |
| 35 | `dbms-m8-sql-nosql-cap` | B | live | RSC | 3, 10 |  |  |
| 36 | `dbms-m9-design-schema` | B | live | STO | 3 |  |  |
| 37 | `dbms-m9-theory-map` | B | live | TXN | 8 | 7 | 8 |
| 38 | `backend-m2-dto-separation` | B | planned | API | 5 |  |  |
| 39 | `backend-m2-response-model` | B | planned | API | 5 |  |  |
| 40 | `backend-m2-validators` | B | planned | API | 5 |  |  |
| 41 | `backend-m2-schema-evolution` | B | planned | API | 5 | 6 | 16 |
| 42 | `backend-m3-pagination-filtering` | B | planned | STO | 4 |  | 4 |
| 43 | `backend-m4-def-vs-async-def` | A | planned | CAC | 2, 9 | 5 | 19 |
| 44 | `backend-m4-gather-timeouts-partial-failure` | B | planned | FLT | 9 |  | 23 |
| 45 | `backend-m4-async-http-client` | B | planned | CAC | 9 |  |  |
| 46 | `backend-m4-threadpool-limits` | C | planned | CAC | 2 |  |  |
| 47 | `backend-m5-session-per-request` | B | planned | STO | 8 |  | 6 |
| 48 | `backend-m5-indexes-btree-lsm` | B | planned | STO | 4 |  | 5 |
| 49 | `backend-m5-n-plus-one` | B | planned | STO | 4 | 1 | 5 |
| 50 | `backend-m5-transactions-acid` | B | planned | TXN | 8 | 2 | 8 |
| 51 | `backend-m5-lost-update-locking` | B | planned | TXN | 8 | 2 | 9 |
| 52 | `backend-m5-write-skew-isolation` | B | planned | TXN | 8 | 3 | 11 |
| 53 | `backend-m5-replication-read-your-writes` | B | planned | RSC | 6 | 4 | 13 |
| 54 | `backend-m5-migrations-expand-contract` | C | planned | API | 5 |  | 17 |
| 55 | `backend-m7-cache-aside` | B | planned | CAC | 4, 13 | 5 | 20 |
| 56 | `backend-m7-stampede-and-ttl` | B | planned | CAC | 2 |  | 20 |
| 57 | `backend-m7-redis-data-model` | C | planned | CAC | 4 |  |  |
| 58 | `backend-m8-rate-limit-algorithms` | A | planned | CAC | 2 | 5 | 21 |
| 59 | `backend-m8-redis-rate-limiter` | B | planned | CAC | 2 | 5 | 21 |
| 60 | `backend-m8-idempotency-keys` | B | planned | FLT | 8, 13 | 6 | 23 |
| 61 | `backend-m8-locks-leases-fencing` | B | planned | FLT | 9, 10 | 6 | 24 |
| 62 | `backend-m9-background-tasks-202` | B | planned | FLT | 5, 12 |  | 24 |
| 63 | `backend-m9-retries-dlq-at-least-once` | B | planned | FLT | 12 | 7 | 25 |
| 64 | `backend-m9-transactional-outbox` | B | planned | FLT | 12, 13 | 7 | 25 |
| 65 | `backend-m10-observability-and-serving` | C | planned | CAC | 2 |  | 22 |
| 66 | `dbms-m10-replication-lag-guarantees` | A | new | RSC | 6 |  | 14 |
| 67 | `dbms-m10-failover-split-brain` | B | new | RSC | 6, 9 |  |  |
| 68 | `dbms-m10-multi-leader-conflicts-crdt` | B | new | RSC | 6 |  |  |
| 69 | `dbms-m10-quorums-leaderless` | B | new | RSC | 6 |  |  |
| 70 | `dbms-m10-shard-keys-hot-spots` | B | new | RSC | 7 |  | 15 |
| 71 | `dbms-m10-secondary-indexes-sharded` | C | new | RSC | 7 |  |  |
| 72 | `dbms-m11-lsm-trees-sstables` | B | new | STO | 4 |  |  |
| 73 | `dbms-m11-column-stores-olap` | B | new | STO | 1, 4 |  |  |
| 74 | `dbms-m11-event-sourcing-cqrs-ledger` | B | new | STO | 3, 12 |  |  |
| 75 | `dbms-m11-data-models-documents-graphs` | C | new | STO | 3 |  |  |
| 76 | `dbms-m11-vector-and-fulltext-indexes` | C | new | STO | 4 |  |  |
| 77 | `dbms-m12-unreliable-networks-timeouts` | B | new | FLT | 9 |  | 26 |
| 78 | `dbms-m12-clocks-and-ordering` | B | new | FLT | 9, 10 |  |  |
| 79 | `dbms-m12-linearizability-consensus` | C | new | RSC | 10 |  |  |
| 80 | `dbms-m12-two-phase-commit-sagas` | B | new | TXN | 8, 13 |  | 9 |
| 81 | `dbms-m12-cdc-and-change-streams` | B | new | FLT | 12 |  |  |
| 82 | `dbms-m12-batch-vs-stream-derived-data` | C | new | FLT | 11, 12, 13 |  |  |
| 83 | `backend-m2-encoding-formats-compat` | B | new | API | 5 |  | 18 |
| 84 | `backend-m8-timeouts-retries-backoff` | B | new | FLT | 2, 9 |  |  |
| 85 | `backend-m9-durable-execution` | B | new | FLT | 5 |  | 26 |

## Appendix B: relabel 05b § 4 from 1E to 2E chapter numbers (done in WO-D01)

| 05b label (1E) | Topic | Correct 2E label |
| :--- | :--- | :--- |
| Ch 3 | Storage and indexing | **Ch 4** Storage and Retrieval |
| Ch 4 | Encoding and evolution | **Ch 5** Encoding and Evolution (adds durable execution) |
| Ch 5 | Replication | **Ch 6** Replication (adds sync engines, local-first) |
| Ch 6 | Partitioning | **Ch 7** Sharding |
| Ch 7 | Transactions | **Ch 8** Transactions |
| Ch 8 and 9 | Distributed faults; consistency | **Ch 9** Trouble with Distributed Systems; **Ch 10** Consistency and Consensus |
| Ch 10 | Batch processing | **Ch 11** Batch Processing |
| Ch 11 | Streams and messaging | **Ch 12** Stream Processing; idempotent request ids are **Ch 13** |
| Ch 1 and 2 | Data models; reliability | **Ch 3** Data Models; **Ch 2** Nonfunctional Requirements |
