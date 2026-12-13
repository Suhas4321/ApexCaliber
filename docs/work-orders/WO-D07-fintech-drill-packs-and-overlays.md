# WO-D07: The 12 drill labs, backend lessons wired in, DSA and System Design overlays (SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 7. Extends the content orders **B10 to B14** (05b § 8): those orders write the lessons; this order adds the DDIA-specific labs and hidden scenarios inside them. Depends on WO-B03a, the WO-B04 pilot (**owner go/no-go**), WO-D03, WO-D04.
> **Who:** Antigravity drafts, Claude reviews every scenario, number and docs signature. **Branch:** one per drill group: `wo/d07a-txn-labs` (drills 1, 2), `wo/d07b-idempotency-replica` (3, 4), `wo/d07c-faults-queues` (5, 6, 11, 12), `wo/d07d-contracts-storage-limits` (7, 8, 9, 10).
> **Never touch** `backend/patternforge.db`.

## Goal

Ship the 12 drills of plan § 7.2 as labs of the backend lessons they belong to, with the three fintech cases first: **credit-limit race (drill 1), webhook retries and idempotency keys (drill 3), stale read-replica KYC (drill 4)**.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/backend/m5-persistence/*.lesson.yaml` | lessons `lost-update-locking`, `write-skew-isolation`, `replication-read-your-writes` (labs, docs card, annotated example, lifecycle) |
| `content/backend/m8-rate-limit-idempotency/*.lesson.yaml` | `idempotency-keys`, `locks-leases-fencing`, `timeouts-retries-backoff` (folder name per 05b § 2; WO-B04 spells it `m8-rate-limiting`, reconcile at release) |
| `content/backend/m9-background-queues/*.lesson.yaml` | `transactional-outbox`, `durable-execution` |
| `content/backend/m2-schemas/*.lesson.yaml` | `schema-evolution`, `encoding-formats-compat` |
| `content/questions/35-fastapi-labs/*.yaml` | two labs per lesson (transfer, review): about 22 files |
| `content/curriculum.json` | entries for the new labs |
| `content/data_systems/overlay.yaml` | new: read-only `ddia_2e_chapters` tags on DSA problems and System Design topic ids (no DSA or TypeScript file edited) |
| `content/data_systems/registry.yaml` | flip rows to `live` per lesson |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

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
