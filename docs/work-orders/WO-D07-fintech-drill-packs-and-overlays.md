# WO-D07: The 12 drill labs, backend lessons wired in, DSA and System Design overlays (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 7. Extends the content orders **B10 to B14** (05b § 8): those orders write the lessons; this order adds the DDIA-specific labs and hidden scenarios inside them. Depends on WO-B03a, the WO-B04 pilot (**owner go/no-go**), WO-D03, WO-D04.
> **Who:** Antigravity drafts, Claude reviews every scenario, number and docs signature. **Branch:** one per drill group: `wo/d07a-txn-labs` (drills 1, 2), `wo/d07b-idempotency-replica` (3, 4), `wo/d07c-faults-queues` (5, 6, 11, 12), `wo/d07d-contracts-storage-limits` (7, 8, 9, 10).
> **Never touch** `backend/patternforge.db`.

## Goal

Ship the 12 drills of plan § 7.2 as labs of the backend lessons they belong to, with the three fintech cases first: **credit-limit race (drill 1), webhook retries and idempotency keys (drill 3), stale read-replica KYC (drill 4)**.

## 0. RE-SCOPE 14 Dec 2026 (Claude): most of this order is already built

WO-B06 batches A to F built the labs for drills **1, 2, 3, 4, 5, 6, 7 (part), 8, 9** inside their lessons (`lost-update-locking`, `write-skew-isolation`, `idempotency-keys`, `replication-read-your-writes`, `locks-leases-fencing`, `transactional-outbox`, `schema-evolution`, `indexes-btree-lsm`, `rate-limit-algorithms`/`redis-rate-limiter`). What is left of D07 and is released now (**WO-D07 part 1**):

| Drill | New backend lesson (registry row exists, status `new`, flips to `live`) | Labs |
| :-: | :--- | :-- |
| 7 | `backend-m2-encoding-formats-compat` | transfer + review |
| 12 | `backend-m8-timeouts-retries-backoff` | transfer + review |
| 11 | `backend-m9-durable-execution` | transfer + review (needs the `durable_log` fixture of WO-D04) |

= 3 lessons, 6 labs. **Not in part 1:** drill 10 (`shard-key-hot-spot`) belongs to the DBMS lesson `dbms-m10-shard-keys-hot-spots` (WO-D06); the DDIA overlay (`overlay.yaml`, needs a validator change) becomes its own small order later. Rows 7 to 9 of the old table below are superseded by this section.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/backend/m2-schemas/encoding-formats-compat.lesson.yaml` | new lesson |
| `content/backend/m8-rate-limiting/timeouts-retries-backoff.lesson.yaml` | new lesson (existing folder name `m8-rate-limiting`) |
| `content/backend/m9-background-queues/durable-execution.lesson.yaml` | new lesson |
| `content/questions/47-fastapi-labs/*.yaml` | six labs (world 47) |
| `content/curriculum.json` | six question entries (next free `lc`, check the file) |
| `content/data_systems/registry.yaml` | flip the 3 rows `new` -> `live`; the lesson's `tier` and `prereqs` must equal the row |
| `content/backend/track.yaml` | only if a module entry needs the new lesson listed |
| `docs/work-orders/QUEUE.md` | your status row |

## Spec

1. Every lab follows WO-B04 § 0 (domains A ≠ B ≠ C, slot 15 to 30 lines, ≥ 3 visible scenarios, hidden scenarios ≤ half, `bugs[]` with named checks, typed-recall check, signals).
2. **Concurrency labs** use `schedule: explore` with an invariant (WO-D03); **replica labs** use the `replica` fixture (WO-D04); no assertion ever reads elapsed time.
3. **Fintech scenarios** (`illustrative`): drill 1 limit 50,000 with two disbursements of 30,000; drill 3 a repayment webhook delivered twice and concurrently; drill 4 a KYC status read after the write. Numbers come from the lab runs.
4. **Docs cards:** official page fetched before merge (FastAPI, SQLAlchemy, PostgreSQL, Redis, Pydantic as each drill lists); `as_of: 2026-12`.
5. **Overlay:** `overlay.yaml` maps DSA problem slugs and System Design topic ids to chapters; validated by `validate_data_systems.py` (ids must exist); DSA and System Design files are not edited.

## Tests

Per lab: stub fails, each slot needed, solution passes, broken PR fails exactly its named checks (`validate_content.py <slug>`); `validate_curriculum.py` (`check_labs`); `validate_data_systems.py`; backend suite.

## Acceptance

Per drill group: validators green, `review_gate.py` 7/7, **owner solves drills 1, 3, 4 by hand** before the rest is released.

## Questions for the owner

1. Which of the three fintech cases do you want built first? Default: credit-limit race (drill 1).
