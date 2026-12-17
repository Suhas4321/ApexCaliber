# WO-B06: Backend content batches (all remaining backend lessons and labs)

> **Status: written 14 Dec 2026 by Claude (owner: "we will do this"); ready to release batch by batch.** Replaces B06 to B14 of the 05b ladder (the registry, validator and API views in the old B06 were built as WO-D01/D02; the MVCC and replica fixtures as WO-D03/D04; the pilots as WO-B04). Simulators (CorsPreflight, EventLoopStarvation, TokenRotation, RateLimiter) are **not** in this order: the four Tier A lessons ship as Tier B first, exactly like pilot 2.
> **Who:** Antigravity drafts, Claude reviews every batch (HANDOFF § 6 plus the checklist at the end of [LAB_AUTHORING_RULES.md](./LAB_AUTHORING_RULES.md)).
> **Blocked by:** nothing. WO-B03, B04, B05, D03, D04 are merged.
> **Spec of each lesson:** the row in [05b](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md) § 3 (domain A example, domain B transfer lab, planted defects, DDIA topic, pattern). Shape and rules: the three merged pilots plus [LAB_AUTHORING_RULES.md](./LAB_AUTHORING_RULES.md).

## 0. Scope

37 lessons remain (40 minus the 3 pilots): 32 lessons with two labs each (64 labs) and 5 reference cards (tier C, no labs). Six batches, one branch each, merged one at a time:

| Batch | Branch | Modules | Lessons |
| :-: | :--- | :--- | :--- |
| A | `wo/b06a-http-schemas` | Module 1 (HTTP, ASGI, status codes, CORS) and Module 2 rest (schemas) | 7 lessons: `m1-http-semantics`, `m1-status-codes`, `m1-cors-preflight`, `m1-asgi-lifecycle`, `m2-dto-separation`, `m2-validators`, `m2-schema-evolution` |
| B | `wo/b06b-di-asyncio` | Module 3 (dependency injection and layers) and Module 4 rest (asyncio) | 7 lessons: `m3-depends-tree`, `m3-yield-dependencies`, `m3-layers-router-service-repo`, `m3-pagination-filtering`, `m4-gather-timeouts-partial-failure`, `m4-async-http-client`, `m4-threadpool-limits` |
| C | `wo/b06c-persistence-1` | Module 5 first part (persistence, indexes, transactions) | 6 lessons: `m5-session-per-request`, `m5-indexes-btree-lsm`, `m5-n-plus-one`, `m5-transactions-acid`, `m5-lost-update-locking`, `m5-migrations-expand-contract` |
| D | `wo/b06d-persistence-2-auth` | Module 5 rest (write skew, replication) and Module 6 (auth and security) | 6 lessons: `m5-write-skew-isolation`, `m5-replication-read-your-writes`, `m6-sessions-and-tokens`, `m6-authz-rbac-idor`, `m6-refresh-rotation`, `m6-csrf-and-secure-headers` |
| E | `wo/b06e-caching-ratelimit` | Module 7 (caching and Redis) and Module 8 rest (rate limiting, idempotency, faults) | 6 lessons: `m7-cache-aside`, `m7-stampede-and-ttl`, `m7-redis-data-model`, `m8-rate-limit-algorithms`, `m8-idempotency-keys`, `m8-locks-leases-fencing` |
| F | `wo/b06f-queues-serving` | Module 9 (background jobs, queues) and Module 10 (testing, observability, serving) | 5 lessons: `m9-background-tasks-202`, `m9-retries-dlq-at-least-once`, `m9-transactional-outbox`, `m10-testing-and-overrides`, `m10-observability-and-serving` |

Order of work: A, B, C, D, E, F (each needs the earlier ones merged because they all edit `track.yaml`, the registry and `curriculum.json`). After F every backend lesson is live.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `content/backend/*/*.lesson.yaml` | the batch's lessons; also pilot lessons only to restore prerequisite edges (rule 5) |
| `content/backend/track.yaml` | module entries, added with each module's first lesson |
| `content/questions/47-fastapi-labs/*.yaml` | the batch's labs (world 47) |
| `content/curriculum.json` | question entries in world 47 |
| `content/data_systems/registry.yaml` | flip rows `planned` -> `live`, tier A rows to B, restore prerequisite edges |
| `backend/tests/test_backend_labs.py` | new in batch A: one data-driven test over all world-47 labs |
| `docs/work-orders/QUEUE.md` | the batch's status row |
| `backend/tests/test_data_systems_api.py`, `backend/tests/test_data_systems_registry.py` | only to stop a test assuming a specific lesson is still `planned` (Claude does this at review) |

## Do not touch

Runner, schemas, `content_schema.py`, frontend, other tracks, `learning_paths.yaml`, the real DB, `docs/HANDOFF.md`, the order file. Existing tests: if a hard-coded count in an old test breaks, **stop and report** (Claude edits it on `main`, as happened in B04).

## 1. Rules

All rules in [LAB_AUTHORING_RULES.md](./LAB_AUTHORING_RULES.md) are binding (16 rules; the first 8 for lessons, the rest for labs). Per-batch notes (fixtures to read, DDIA chapters, one-off tasks) are in each batch's prompt file `prompts/WO-B06<letter>-antigravity-prompt.md`.

## 2. Acceptance (per batch)

```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1        # OK, more lessons than before
backend/.venv/bin/python scripts/validate_data_systems.py                # OK 85 rows
backend/.venv/bin/python scripts/validate_content.py <the batch's lab slugs>   # 0 failed
cd backend && .venv/bin/python -m pytest -q                              # all pass
backend/.venv/bin/python scripts/review_gate.py WO-B06 <branch> --base main    # 7/7
```

## 3. Review and merge

Claude reviews each batch (gate, spot-fetch of docs pages, spoiler read of every task text, one lesson and two labs in a scratch app), fixes small things on the branch, and asks the owner "merge?". The owner reads lessons in the app at their own pace; reading is not a stop between batches unless the owner says so.

## 4. Report back

Per batch: commits, validator outputs, docs pages fetched / not fetched, skipped lessons, every number in prose with its command.
