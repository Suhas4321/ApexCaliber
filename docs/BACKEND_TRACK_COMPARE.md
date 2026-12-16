# Two backend tracks, side by side (16 Dec 2026)

> **Decision, 16 Dec 2026 (owner): option A, local leads.**

**L = local `main`** is the track that was never pushed. Antigravity built it from plan `05b_BACKEND_DDIA_MASTER_ROADMAP.md`. It has 43 lessons in 10 modules, 77 content files with FastAPI labs and 1 simulator.

**G = GitHub `main`** is the track Duet built, now merged. It follows plan `05_FASTAPI_AND_INFRA.md`. It has 25 lessons in 5 modules, 3 simulators and no labs. All of it was reviewed against the 7 rules and checked at 390 px.

Both tracks use the module ids `backend-m1` to `backend-m5`, but for different topics. One lesson id, `backend-m1-status-codes`, exists in both.

## Same topic in both (18 G lessons ↔ 23 L lessons)

| Topic | L (local) | G (GitHub) | Note |
|---|---|---|---|
| HTTP methods | m1-http-semantics | m1-http-anatomy | |
| Status codes | m1-status-codes | m1-status-codes | **same id** |
| CORS | m1-cors-preflight | m3-cors-preflight (A, **CorsPreflightSimulator**) | G has the simulator |
| ASGI, middleware | m1-asgi-lifecycle | m5-asgi-servers, m5-middleware | |
| Pydantic, in/out models | m2-dto-separation, m2-response-model, m2-validators | m5-pydantic | L is deeper |
| Versioning | m2-schema-evolution, m2-encoding-formats-compat | m2-versioning | L is deeper |
| Pagination | m3-pagination-filtering | m2-pagination-filtering | |
| Depends, yield | m3-depends-tree, m3-yield-dependencies | m5-dependency-injection | |
| def vs async def | m4-def-vs-async-def, m4-threadpool-limits | m5-def-vs-async-def (A, **EventLoopStarvationSimulator**) | G has the simulator |
| Sessions, migrations | m5-session-per-request, m5-migrations-expand-contract | m5-sqlalchemy-alembic | |
| Sessions vs tokens | m6-sessions-and-tokens | m4-sessions-vs-jwt | |
| RBAC, IDOR | m6-authz-rbac-idor | m4-rbac | |
| Refresh rotation | m6-refresh-rotation | m4-refresh-rotation (A, **TokenRotationSimulator**) | G has the simulator |
| CSRF | m6-csrf-and-secure-headers | m3-csrf | |
| Idempotency keys | m8-idempotency-keys | m1-idempotency-keys | |
| Testing | m10-testing-and-overrides | m5-testing | |
| Observability | m10-observability-and-serving | m5-observability | |
| Rate limits | m8-rate-limit-algorithms (A, **RateLimiterSimulator**) | Duet's M6, in progress | **built twice** |

## Only in G (7 lessons)

These lessons are not in L:

- m1-cookies-vs-storage
- m1-headers
- m2-resource-design
- m2-errors (Problem Details)
- m3-xss
- m3-owasp (Top 10:2025)
- m4-oauth2 (PKCE)

## Only in L (20 lessons)

- **Layers and async:**
  - m3-layers-router-service-repo
  - m4-async-http-client
  - m4-gather-timeouts-partial-failure
- **Persistence:**
  - m5-indexes-btree-lsm
  - m5-transactions-acid
  - m5-lost-update-locking
  - m5-write-skew-isolation
  - m5-n-plus-one
  - m5-replication-read-your-writes
- **Caching:**
  - m7-cache-aside
  - m7-stampede-and-ttl
  - m7-redis-data-model
- **Reliability:**
  - m8-locks-leases-fencing
  - m8-redis-rate-limiter
  - m8-timeouts-retries-backoff
- **Queues:**
  - m9-background-tasks-202
  - m9-retries-dlq-at-least-once
  - m9-transactional-outbox
  - m9-durable-execution
- **Rate limits:**
  - m8-rate-limit-algorithms (its topic is also Duet's M6; its simulator exists only in L)

Most of L's labs hang off these 20 lessons and the shared ones.

## Choices

**A. L leads (recommended).**
- L stays the spine: its 10 modules, its 77 lab files, and the ids the real DB may already hold progress for.
- The 7 G-only lessons slot into L's modules:
  - cookies, headers, resource design and errors go to m1 and m2;
  - xss, owasp and oauth2 go to m6.
- For the 3 topics where G has a simulator (CORS, def vs async def, refresh rotation), G's lesson text and simulator go into L's lesson, under L's id.
- G's ids become `legacy_ids`. No one has progress on them yet, because the real DB was never restarted on them.
- The other 15 overlaps: compare one pair at a time and keep the better text.
- Duet stops M6, because L already has rate limits, Redis and background jobs.

**B. G leads.**
- G's 5 modules stay as they are.
- L's persistence, caching, reliability and queues lessons become G's M6 to M10.
- L's 23 overlapping lessons are archived as `legacy_ids`, and their labs are remapped to G's lessons.
- This means more remapping, and it risks progress already on L's ids.

**Either way:**
- Nothing is pushed until the joined track passes validate, pytest, the journey tests and a 390 px check on a scratch DB.
- The backend restart comes after that.
- L's lessons were never checked against the 7 rules. Under either choice, the ones that stay need that review.

## Worker prompt for option A (for Claude Duet)

```
Join the two backend tracks. The owner chose: the LOCAL track leads.

Base: branch `local-main` (the owner's unpushed local main, tip afc5923).
Make branch `integrate/backend-local-leads` from it, then merge origin/main into it.
Read docs/BACKEND_TRACK_COMPARE.md first; its tables name every lesson below.

1. Conflicts:
   - content/backend/track.yaml: keep L's 10 modules.
   - curriculum_schema.py, learningTypes.ts, LessonV3Body.tsx, curriculum.css:
     keep both sides (all 4 simulators, and the M5 and phone CSS).
   - HANDOFF.md, MASTER_PLAN.md: keep both sides' log lines.
2. Delete G's module folders m1-http-anatomy, m2-rest-contracts,
   m3-browser-security, m4-auth and m5-fastapi-internals, after you move out
   the lessons below.
3. Move G's 7 lessons that L lacks into L's modules. Keep their ids or rename
   them to L's pattern, and set module, position and prereqs:
   - cookies-vs-storage, headers, resource-design and errors go to backend-m1
     or backend-m2.
   - xss, owasp and oauth2 go to backend-m6.
4. Three topics take G's text and simulator, under L's id:
   - backend-m1-cors-preflight takes CorsPreflightSimulator.
   - backend-m4-def-vs-async-def takes EventLoopStarvationSimulator.
   - backend-m6-refresh-rotation takes TokenRotationSimulator.
   Put the G id in legacy_ids. Keep L's labs linked.
5. The other 15 overlaps: keep L's lesson and add the G id to its legacy_ids.
   backend-m1-status-codes is one id with two files: keep L's file and add
   `backend-status` to its legacy_ids. List in the PR any G paragraph worth
   porting, but do not port it.
6. Keep the legacy_ids G added for the old `backend-http` and `backend-status`.
7. Fix every prereq and see_also that names a removed G id, in all tracks
   (dbms n-plus-one and acid, networking http-wire, learning_paths.yaml) and
   in 05_FASTAPI_AND_INFRA.md.
8. Stop M6 on feat/backend-m6-async-rate-limits. L already has rate limits,
   RateLimiterSimulator, Redis and background jobs. Do not open PR 14.
9. Checks: validate_curriculum, validate_prep_sets, check_lessons and
   prose_check on every changed lesson, pytest, tsc, build, test:journey,
   and the 4 simulator tests. No lesson id may appear twice, and no
   legacy_id may equal a live id.
10. Open a PR into `local-main` (not main). Report the owner's 7 rules as done
   or not done. 390 px: say "not done", because the reviewer does it.
Never touch backend/patternforge.db. Never push to main.
```
