# HANDOFF: read this first (new agent, new session)

> **Written:** 11 Dec 2026 by Claude (Opus, Claude Code desktop) for the next agent, which runs on a different inference provider with **no chat history**. Everything you need is in files; this page tells you which ones, what is done, what is waiting, and how to work.
> **Keep this file alive.** After every finished step, edit § 4 "Now / next" and add one line to § 11 "Update log" (date, what, commit). Also update the status line in `docs/work-orders/QUEUE.md` (DSA) or `docs/curriculum/MASTER_PLAN.md` (other tracks), in the **same commit** as the work.

---

## 0. Your first 10 minutes (do these in order, read nothing else yet)

1. `git status` and `git log --oneline -8` in `/home/suhas/Desktop/DSA` (branch should be `feat/dsa-concept-first`). Only `.claude/launch.json` should show as modified; **never commit it**.
2. Read this file to the end.
3. Read `AGENTS.md` (project contract), then `docs/work-orders/QUEUE.md` (DSA status table), then `docs/work-orders/README.md` and `docs/work-orders/REVIEW_PROTOCOL.md`.
4. Only then open the specific order or file your task needs. Do **not** read all work orders or the whole `content/` tree: it costs tokens and you do not need it.
5. Ask the owner which item in § 4 to do, unless they already said.

---

## 1. Who is who and how the owner wants to work

- **Owner:** Suhas, a job-seeking engineer in Bengaluru (SDE-1 interviews). Builds **ApexCaliber**, an interactive learning studio (DSA, Python, SQL, OS, Networking, Backend, AI, System Design) at `/home/suhas/Desktop/DSA`.
- **Roles:**
  - **Claude (you)** = architect, planner and reviewer. You write work orders (WO) and the ready-to-paste prompt for the worker, review the worker's branch, fix small things yourself, merge, and keep status lines.
  - **Antigravity** (Google, free) = the worker. It implements lessons, backend and content from your work orders. It cannot see your chat; give it a short pasteable prompt that points at the order file.
  - Claude also does **UI work** itself (owner preference), with the reference-first flow below.
- **Reply style ("caveman"):** short, plain words, bullet points, explain any jargon in one line. The owner often dictates by voice. Think critically like a principal engineer; disagree when something is wrong, but say why simply.
- **Don't keep the worker idle:** always have the next 1–2 work orders written before the worker finishes the current one. Give one prompt that covers them.
- **UI changes:** reference links → owner picks → mockup images (desktop + phone, light + dark) → owner approves → build. Never jump from text plan to code. Never remove something the owner said they like.
- **Status rule:** every step (written / implemented / reviewed / merged / owner signed off) gets one dated line in `QUEUE.md` or `MASTER_PLAN.md` the same day, so a new agent never has to guess.

## 2. Hard rules (never break)

- **No destructive commands** (`DROP`, `DELETE`, `rm -rf`, `git reset --hard`, force-push, branch delete) without the owner saying yes in chat.
- **Never push and never merge into `main`** without the owner. All recent work is local on `feat/dsa-concept-first`.
- **Never edit the real database by hand** (`backend/patternforge.db`). It is changed only by the app's startup sync, and only after a dry run on a copy + owner go. A scratch DB in your temp folder is fine.
- **Lesson text lives in `content/**.yaml` only**, never in `.md` docs. The DB is generated from content by an idempotent seed.
- **Honesty:** never invent numbers, timings, company incidents or testimonials. Every number in a lesson is run with `python3 -I` before it goes into an order. Stories are labelled `illustrative`.
- **UI:** no violet; keep native `<select>`; modals and drawers use Radix Dialog; run `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` in `frontend/` before finishing any UI change.
- **Passwords:** never type the owner's passwords. Test users only on a localhost scratch server.
- Commit trailer for your commits: `Co-Authored-By: <your model> <noreply@anthropic.com>` (or your provider's equivalent). Worker commits carry `Work-Order: WO-xx`.

## 3. Map of the repo (only what you need)

| What | Where |
| :--- | :--- |
| Project contract, stack, design invariants | `AGENTS.md`, `DESIGN.md`, `UX-CONTRACT.md`, `.agents/rules/` |
| Product vocabulary and journey | `PRODUCT.md` |
| **DSA work-order status (main tracker)** | `docs/work-orders/QUEUE.md` |
| Worker rules, house style, review steps | `docs/work-orders/README.md`, `GOLDEN_REFERENCE.lesson.yaml`, `REVIEW_PROTOCOL.md` |
| Each DSA order | `docs/work-orders/WO-*.md` |
| All-tracks status (GenAI, OS, Networks, DBMS, Backend) | `docs/curriculum/MASTER_PLAN.md` |
| Lesson schema, tiers, validator rules | `docs/curriculum/PEDAGOGY_GUIDE.md`, `backend/app/curriculum_schema.py` |
| UI plan and phases | `docs/ui/UI_UX_PLAN.md` |
| DSA lesson plan (every lesson's id, problems, prereqs, legacy ids, module status) | `content/dsa/plan.yaml` |
| DSA live module list (what the app loads) | `content/dsa/track.yaml` (created by WO-14a) |
| DSA lessons | `content/dsa/m0-start-here/` … `content/dsa/m10-extras/` |
| Problems (191 DSA + other tracks) | `content/curriculum.json` (index) + `content/questions/<world>/<slug>.yaml` |
| Pattern tags per problem | `content/patterns/dsa.yaml` |
| Interview sets | `content/prep_sets/dsa.yaml` |
| Old (pre-v3) lessons of all tracks | `content/learning_paths.yaml` |

**Scripts you will use** (run from the repo root; Python is `backend/.venv/bin/python`):

| Script | Checks |
| :--- | :--- |
| `scripts/review_gate.py WO-xx <branch> [--base X]` | The gate: G1 branch contains base · G2 `Work-Order:` trailer · G3 only files listed in the order's "Files to create / change" table · G4 `content/dsa/track.yaml` unchanged unless order is `WO-14*` · G5 validators · G6 backend tests · G7 tsc/build if frontend changed. Default base `feat/dsa-concept-first`. |
| `scripts/validate_dsa.py <paths>` (`--final` at the very end) | DSA lesson rules D01–D26 (word counts, hooks ≤ 40 words with one "?", ≤ 3 sentences per paragraph, banned words, figures run, plan match, D10 `done` modules have no `TODO(owner)`, D26 track.yaml matches plan status). |
| `scripts/validate_curriculum.py` | All v3 lessons of all tracks load. |
| `scripts/validate_prep_sets.py` | Interview sets (P10: refreshers are real lesson ids). |
| `scripts/validate_content.py [slugs]` | Problems: schema, reference + brute-force pass tests. Full run ≈ 3 min (last full run 11 Dec: 282 checked, 0 failed). |
| `scripts/migrate_lesson_aliases.py --db backend/patternforge.db` | **Dry run** of the lesson switch on a temp copy. Never writes the real DB. |
| `scripts/review_order_facts.py <order.md> <lesson folder>` | Claude's helper: hook exact? predicts present? every question with its marked answer, every python figure's output. |
| Backend tests | `cd backend && .venv/bin/python -m pytest -q` (132 pass on the WO-14a branch, 128 on feat). |

**Branches and worktrees:** each worker order has its own worktree, e.g. `/home/suhas/Desktop/DSA-wo14a` on `wo/14a-switch-m3-m7`. `git worktree list` shows them. Never edit inside a worker's worktree while the worker is writing there. `wo/01` … `wo/12` are merged; they can be cleaned up later **only with owner OK**.

## 4. Now / next (keep this section current)

### 4.0e Backend M6 built (16 Dec); stacked pull request, not merged

Branch `feat/backend-m6-async-rate-limits`, cut from `feat/backend-m5-internals` (PR 13, at `d1dc9b7` with the owner's PR 13 fixes and the M4 merge), so its PR targets the M5 branch and merges after PRs 10 to 13. **Not merged; the real DB is untouched.** This completes the 28 backend lessons and the 4 backend simulators.

- 3 lessons in `content/backend/m6-async-rate-limits/`: background-jobs (B), rate-limit-algorithms (Tier A), rate-limit-redis (B). Module `backend-m6` added to `content/backend/track.yaml`.
- `RateLimiterSimulator`: pure logic `frontend/src/components/curriculum/rateLimit.ts` (token bucket, fixed window, sliding log, sliding counter; limit 5 per 5 s; 3 traffic patterns), view, CSS, 3 registrations (schema `Simulator` + `RateLimitConfig`, `learningTypes.ts`, `LessonV3Body.tsx`), 6 tests in `frontend/tests/rateLimit.test.mjs`. Every decision in all 3 patterns matches an independent Python model (exact fractions).
- Measured findings taught: BackgroundTasks lost on SIGKILL and when `--timeout-graceful-shutdown` runs out; enqueue before commit makes the worker find no row; `\d` in a Pydantic pattern accepts full-width digits; 2 Uvicorn workers with an in-memory bucket let through about twice the limit; GET-then-INCR let 15 to 47 of 50 through with a limit of 10; a process killed between INCR and EXPIRE leaves a key with TTL -1; a sorted-set log with the timestamp as member let all 50 through; redis-py 8's default 10 retries made a fail-open request take about 4 s with Redis down (about 3 ms with `Retry(NoBackoff(), 0)`).
- All stories are labelled illustrative; Stripe's and Cloudflare's engineering posts are cited for facts, not as incidents.

**7-rule status for M6:**

1. Sources: **done.** Every claim checked against its page: FastAPI and Starlette background tasks, MDN 202 / 429 / Retry-After, Redis LMOVE, INCR, EXPIRE, ZADD, Scripting with Lua, the redis-py Production usage guide, Celery's introduction, Stripe's and Cloudflare's rate limiting posts. Titles are the pages' own, with dates or "read 16 Dec 2026". Other claims are marked as measured or as simulator results.
2. Phone check: **390 px check: not done.** This cloud session has no browser; the reviewer does it. Done statically, as a help only: the simulator's chips and state lines wrap, cards are one column under 640 px, radio buttons and buttons get `min-height: 44px` under 520 px, and inline code already wraps through `.cv-lesson :not(pre) > code`. Needs a real 390 px check of all 3 lessons and the simulator.
3. Screen readers: **done.** The simulator's `aria-live` line reads "At 5.5 s: 5 requests arrive. Token bucket allows 1 (0 tokens left); fixed window allows 5 (…); sliding log allows 0 (…); sliding counter allows 1 (estimate 5.5 of 5).", with the explanation at the end. Each chip has an `aria-label` such as "Request 7 at 5.5 s: refused with 429".
4. Code samples: **done.** All 3 code figures were run with bad inputs (missing, empty, 65-character and non-ASCII keys; empty, wrong-type, full-width-digit and broken JSON bodies; job IDs `abc`, `-1`, 23 digits). None gives a 500. Two fixes came from it: the job ID path parameter is bounded (`ge=1, le=2**31 - 1`) and the month pattern uses `[0-9]`; `TokenBucket(5, 0)` now raises `ValueError` at startup instead of dividing by zero later.
5. Versions: **done.** Captions name FastAPI 0.168.1, Uvicorn 0.58.0, SQLAlchemy 2.1.10, redis-py 8.2.1 and Redis 7.0.15, each in a separate install, not this repo's `backend/.venv`.
6. Disabled controls: **done.** The simulator disables no option. The limit is not a control; the text states the value in use ("5 requests per 5 s; the bucket holds 5 tokens and gains 1 each second").
7. Handoff: **done** (this list).

**6-slip status for M6 (§4.0d, second list):**

1. Captions match tests run: **done.** Each caption claim was re-read against the run that produced it (7 fast requests gave 200 five times, then 429 with `Retry-After: 1`; bad keys and bodies gave 422; the 23-digit job ID gave 422 after the bound was added; the registered script still ran after `SCRIPT FLUSH`).
2. Links opened: **done.** Every M6 source and resource URL was opened at its exact address on 16 Dec 2026.
3. One date per page, resources match sources: **done.** Two resource titles carried extra words in brackets (`INCR`, `LMOVE`); they now match their source entries exactly.
4. Shared buttons 44 px: **done in the CSS, not checked in a browser.** Lesson buttons are `ds-btn` and `cv-tab` (44 px under 520 px, owner's rule), `cv-icon-btn` (44 × 44), `ds-choice` answer buttons (48 px always) and the deeper-section trigger (14 px padding plus two text lines). The simulator's `cv-btn` and `cv-seg__btn` get 44 px under 520 px.
5. Fixes from branches below merged first: **done.** The branch was rebased onto `d1dc9b7` (the owner's M5 fixes with the M4 merge) before it was pushed.
6. PR says "390 px check: not done": **done.**

- **Left:** review of this PR; a 390 px browser check of the 3 M6 lessons and RateLimiterSimulator; D12 lab mapping (`http-202-polling-backoff` after background-jobs, `redis-sliding-window-rate-limiter` after rate-limit-redis, archive `async-job-queue-polling`) is still undecided; the D6 Infra split is next. **Main has only M1–M2:** PRs 11 to 13 were merged into the branch below each one after PR 10 had already merged, so M3, M4 and M5 sit on `feat/backend-m1-m2-lessons`, `feat/backend-m3-browser-security` and `feat/backend-m4-auth` and still need a way into main.

### 4.0d Owner's 7 rules: finish no lesson or simulator without them (16 Dec)

1. **Sources:** every claim is in the page you link. Copy the page's exact title and date. If the page doesn't say it, drop the claim or reword it.
2. **Phone check:** open the page at 390 px. No sideways scroll anywhere, including long inline code in questions. Every button at least 44 px tall. Same rule on older simulators you touch.
3. **Screen readers:** the `aria-live` line says what just happened (who did what, the result), not only "Step N of M".
4. **Code samples:** also test one bad input (empty, non-ASCII, wrong type). A sample must never crash with a 500.
5. **Versions:** only name versions from this repo's own `backend/.venv`. If you used another install, say so.
6. **Disabled controls:** show the value that is really in use.
7. **Handoff:** list each check above as done or not done. Never write "no browser check" and stop.

**Owner's 6 review slips (16 Dec, from the reviews of PRs 11–13): avoid them in every PR from now on.**

1. **Captions:** every caption claim matches a test you actually ran. ("A wrong format argument still gave a JSON line" was false: Python drops the line.)
2. **Links:** open every link before citing it. starlette.io/middleware was dead; use starlette.dev.
3. **Dates:** one page gets one date everywhere, and resource entries carry the same title and date as their source entry.
4. **Shared buttons:** check every button in a lesson, not only your simulator's. All must be 44 px tall at 390 px.
5. **Stacked branches:** after a reviewer pushes fixes to a branch below yours in the stack, merge them into your branch before you push again.
6. **No browser:** write "390 px check: not done" in the PR. The reviewer does it.

The plan each PR is checked against is `docs/PHASED_PLAN.md`.

### 4.0c Backend M5 built (16 Dec); stacked pull request 13, not merged

Branch `feat/backend-m5-internals`, cut from `feat/backend-m4-auth` (PR 12, on PR 11, on PR 10), so PR 13 targets the M4 branch and merges after all three. **Not merged; the real DB is untouched.**

- 8 lessons in `content/backend/m5-fastapi-internals/`: asgi-servers (B), pydantic (B), dependency-injection (B), middleware (C), def-vs-async-def (Tier A), sqlalchemy-alembic (B), testing (B), observability (C). Module `backend-m5` added to `content/backend/track.yaml`.
- `EventLoopStarvationSimulator`: pure logic `frontend/src/components/curriculum/starvation.ts` (event loop plus a token-limited thread pool, AnyIO default 40), view, CSS, 3 registrations (schema `Simulator` + `StarvationConfig`, `learningTypes.ts`, `LessonV3Body.tsx`), 6 tests in `frontend/tests/starvation.test.mjs`. All 12 settings match timings measured on real Uvicorn 0.58.0 (script kept outside the repo).
- Cited story: LiteLLM's April 2026 incident report (a blocking Prisma disconnect froze the loop and failed liveness probes); the other stories are labelled illustrative.
- Key finding taught in the DI lesson: a `yield` dependency that commits after `yield` at the default scope returns 200 even when the commit fails; `Depends(get_db, scope="function")` surfaces it. The figure now flushes and answers 409 for a duplicate.

**7-rule status for M5 (second pass, 16 Dec):**

1. Sources: **done.** All 8 lessons re-read against their pages; every source title is the page's exact title with its date or "read 16 Dec 2026" where the page is undated. Unsupported claims were dropped or reworded, or marked as measured.
2. Phone check: **done 16 Dec (Claude review, see below).** First pass, not in a browser: This cloud session cannot download a browser. Done statically instead: `.cv-lesson :not(pre) > code` wraps long inline code, the simulator's radio buttons and buttons get `min-height: 44px` under 520 px, its code block wraps. Needs a real 390 px check of all 8 lessons.
3. Screen readers: **done.** The simulator's `aria-live` line now reads "At 1.0 s: R1 sends its response. R2 runs on the loop and calls time.sleep(1)…", with the verdict appended at the end.
4. Code samples: **done.** Every code figure was run with bad inputs (empty, non-ASCII, wrong type, broken JSON, oversized); none gives an unplanned 500. Two samples changed because of it (DI: 409 on duplicate instead of 500; pydantic: `age` capped so a 40-digit number is a 422).
5. Versions: **done.** Every caption says the run used FastAPI 0.168.1 / Starlette 1.10.0 / SQLAlchemy 2.1.10 / Uvicorn 0.58.0 / pytest 9.2.0 (OpenTelemetry 1.46.1, instrumentation 0.67b1 for the observability checks) in a separate install, not this repo's `backend/.venv`, which does not exist in the cloud session.
6. Disabled controls: **done.** The simulator disables no option; for the two `async def` endpoints the text now says the pool size changes nothing.
7. Handoff: **done** (this list).

**Reviewed 16 Dec (Claude), all 7 rules checked on a scratch DB with this repo's `backend/.venv`:**

1. Sources: **done.** Spot-checked LiteLLM (29 Apr 2026, 30–120 s, 10006 → 52.7 ms), the Alembic 1.20.1 autogenerate table, Prometheus (naming, alerting quotes), OWASP Logging, Grafana RED (2018-08-03), AnyIO threads, FastAPI 0.118.0 note: all match. Fixed: Starlette middleware link was dead (`starlette.io`), now `starlette.dev` with the exact title; SQLAlchemy Session Basics had two different dates, now its release date (4 Dec 2026) in both; resource titles in observability, testing and sqlalchemy-alembic now carry dates like their sources.
2. Phone check: **done.** All 8 M5 lessons, one DBMS (sharding) and one networking lesson (packet-capture) at 390 px, everything opened: page width 390, nothing past the edge; `.cv-lesson :not(pre) > code` wraps in old lessons too. Starvation simulator with def + 6 + pool 40: 7 lanes, results and log fit. Fixed: lesson buttons shared by every lesson (Check answer 32 px, deck tabs 28 px, figure play 28 px) are now 44 px under 520 px. Not done: the app header's "Lessons" button (32 px) is outside lessons.
3. Screen readers: **done.** Accessibility tree read "At 1.0 s: R1 sends its response. R2 runs on the loop and calls time.sleep(1). Nothing else can run." and the last step ends with the verdict. The timeline's `aria-label` now sits on `role="group"`.
4. Code samples: **done.** DI (dup → 409; empty, non-ASCII, number, broken JSON, no body → 422/201), pydantic (huge age, broken JSON, list → 422) and the JSON log formatter rerun. Fixed: the observability caption claimed a wrong format argument still gave a JSON line; it does not (Python prints `--- Logging error ---`), caption now says so.
5. Versions: **done.** `backend/.venv` has FastAPI 0.143.1, Starlette 1.8.0, Pydantic 2.14.1, SQLAlchemy 2.1.4: the DI scope rows (default 200, function 500, flush 409), the swallowed-exception 500 and the once-per-request cache all match, so no caption needs a note. That venv's TestClient warns that `httpx` is deprecated in favour of `httpx2`.
6. Disabled controls: **done**, nothing disabled.
7. Handoff: **done** (this list).

- **Left:** reviews of PRs 10, 11, 12 and 13; a 390 px browser check of M1–M5; rebase onto the reviewer's fixes for PRs 11 and 12; D12 lab mapping (`pydantic-payload-validator` after pydantic) and archive of `sync-vs-async-handler-throughput`. M6 and `RateLimiterSimulator` next.

### 4.0b Backend M4 built (16 Dec); stacked pull request, not merged

Branch `feat/backend-m4-auth`, cut from `feat/backend-m3-browser-security` (PR 11, itself on PR 10), so its PR targets the M3 branch and merges after both. **Not merged; the real DB is untouched.**

- 4 lessons in `content/backend/m4-auth/`: sessions-vs-jwt (B), oauth2 (B, code flow + PKCE, BFF per RFC 10017), rbac (C), refresh-rotation (Tier A). Module `backend-m4` added to `content/backend/track.yaml`.
- `TokenRotationSimulator`: pure logic `frontend/src/components/curriculum/rotation.ts` (rules from RFC 9700 § 4.14.2 and Auth0's family revocation and overlap period), view, CSS, 3 registrations (schema `Simulator` + `RotationConfig`, `learningTypes.ts`, `LessonV3Body.tsx`), 9 tests in `frontend/tests/rotation.test.mjs`. An independent Python model agreed on all 92 steps of 4 scenarios x 4 server settings (script kept outside the repo). The CORS simulator's radio group moved to a shared `SegRadios.tsx` (classes `cv-cors__field/seg` renamed `cv-radios`/`cv-radios__seg`). Rendered server-side; **no browser check yet**.
- Cited stories: JWT library flaws 2015 (alg none, RSA/HMAC confusion), Booking.com OAuth takeover (Salt Labs 2023), Salesloft Drift token theft (Google GTIG 2025). PyJWT, PKCE (RFC 7636 test vector), RBAC and refresh-endpoint figures were run.
- **Reviewed 16 Dec (Claude):** all checks pass; rotation rules hold (family revoke, rotation-only refuses the 2nd presenter, overlap forgives only the token just replaced). Browser check of refresh-rotation at 1440 and 390 px, all 4 scenarios x 4 server settings, keyboard OK. Fixed on this branch: the step announcer now reads out each event's result; the 2015 JWT source title now matches the oss-security post; rbac no longer says OWASP lists the object check first. Then: the greyed-out overlap control shows Off unless reuse detection is on; the `exp` check now cites RFC 7519.
- **Left:** PR 10 review; owner yes to push this fix commit; D12 lab mapping (`jwt-auth-role-guard` after rbac, `refresh-token-rotation-reuse` after refresh-rotation) and archive of `hmac-signed-jwt-engine`. M5, M6 and 2 simulators not started.

### 4.0a Backend M3 built (16 Dec); stacked pull request, not merged

Branch `feat/backend-m3-browser-security`, cut from `feat/backend-m1-m2-lessons` (PR 10), so its PR targets that branch and must merge after it. **Not merged; the real DB is untouched.**

- 4 lessons in `content/backend/m3-browser-security/`: cors-preflight (Tier A), csrf (B), xss (B), owasp (C, OWASP Top 10:2025). Module `backend-m3` added to `content/backend/track.yaml`.
- `CorsPreflightSimulator`: pure logic `frontend/src/components/curriculum/cors.ts` (browser rules from MDN; server side copies Starlette 1.10 `CORSMiddleware`), view, CSS, 3 registrations (schema `Simulator` + `CorsConfig`, `learningTypes.ts`, `LessonV3Body.tsx`), 10 tests in `frontend/tests/cors.test.mjs`. The server model matched real Starlette output on all 150 origin/method/header combinations tried (script kept outside the repo). Rendered server-side for 5 cases; **no browser check yet**.
- Cited stories: PortSwigger 2016 (CORS origin reflection), Princeton 2008 (CSRF on ING Direct, YouTube, MetaFilter, NYT), Samy worm 2005 (XSS). CSRF and XSS code figures were run on FastAPI 0.168.1.
- **Reviewed 16 Dec (Claude):** all checks pass; `cors.ts` matched real Starlette 1.8.0 on 120 cases; browser check of the CORS simulator at 1440 and 390 px, light and dark, keyboard OK. Fixed: phone overflow from a long inline `fetch` in predict 1, 44 px simulator buttons on phones, CSRF sample now compares bytes (a non-ASCII token gave 500, now 403), plus 3 wording nits.
- **Left:** PR 10 review; browser check of M1–M2; decide D12 before archiving the old `cors-preflight-evaluator` challenge. M4–M6 and 3 simulators not started.

### 4.0 Backend M1–M2 built (16 Dec); pull request open, not merged

Branch `feat/backend-m1-m2-lessons` (off `main`), pull request open for Claude Code review. **Not merged; the real DB is untouched.**

- 9 lessons in `content/backend/` (new `track.yaml`, `citadel_id: backend_apis`): M1 HTTP anatomy (http-anatomy, status-codes, headers, cookies-vs-storage, idempotency-keys) and M2 REST contracts (resource-design, pagination-filtering, versioning, errors). Tier A/B/C as in `05_FASTAPI_AND_INFRA.md`; no simulators (none planned for M1–M2).
- Every FastAPI claim and code figure was run on FastAPI 0.168.1 / Starlette 1.10 / Pydantic 2.14 (Python 3.13). Cited stories only where a public source was read (37signals 2005 prefetch, Chrome 2020 SameSite rollback, Slack 2017 pagination, Steam 2015 caching in `deeper`); the rest are labelled illustrative.
- Old `backend-web-basics` module (`backend-http`, `backend-status`) removed from `learning_paths.yaml`; both ids are `legacy_ids`, so progress moves and old URLs open the new lessons at the next backend restart. `devops-docker` and challenge `http-status-code-diagnostics` now require `backend-m1-status-codes`; the DevOps module moved to position 9. `net-m4-http-wire` see_also updated.
- 05 plan: 7 out-of-date cross-track prereq ids fixed.
- **Left:** owner/Claude Code review of the PR; browser check of the 9 lessons on a scratch DB (not done); then merge and restart. M3–M6, the 4 simulators, the Infra split (D6) and the lab migration (D12) are not started.

### 4.1 WO-14a merged (11 Dec); backend restarted, DB synced

Done: merged into `feat` (`b6c8163`), DB copied to `backend/patternforge.before-14a.db` (md5 `77ebabfe…` same as real DB), dry run re-run: 20 rows / 14 lessons, matches. Backend restarted by Claude (owner OK): 20 migration lines, 14 lessons removed, 238 lessons, matches. Real DB is now changed; rollback copy is `backend/patternforge.before-14a.db`. **Left:** open `/tracks/dsa` and one lesson in the browser, then mark WO-14a fully done. Old instructions below kept for reference.

WO-14a switches the reviewed DSA modules on for learners. **Status:** reviewed by Claude, dry run clean, waiting for the owner to say go.

- Branch `wo/14a-switch-m3-m7` (worktree `/home/suhas/Desktop/DSA-wo14a`), tip `472f747`. Gate: 6/6 pass, 132 tests.
- What it does: `content/dsa/track.yaml` lists M0, M2–M10 (positions 1, 3–11; slot 2 kept for M1); `plan.yaml` marks them `status: live`; deletes the whole old `dsa-foundations` module (14 old lessons) from `learning_paths.yaml`; `contains-duplicate` lock → `dsa-m3-hash-map-set`; 160 set refreshers → v3 ids (Claude did this, `472f747`); backend: practice problems now show on v3 lessons (`practice.asked`), `practice_signals` hides `TODO(owner)`, prereqs to planned-but-not-live lessons are skipped.
- Dry run (11 Dec, on a copy): 20 progress rows moved, all mastered (3 learners), 14 old lessons + 1 module removed, lessons 208 → 238, modules 43 → 52. Real DB md5 before and after: `77ebabfe7b2c183aff19a2ebe84e536f` (unchanged).

**When the owner says go** (do exactly this, report each step):
1. `git merge --no-ff wo/14a-switch-m3-m7` into `feat/dsa-concept-first` (message: `merge: WO-14a switch on M0, M2–M10 (reviewed, dry run clean)`).
2. Back up the real DB: `cp backend/patternforge.db backend/patternforge.before-14a.db` (a copy, not a move).
3. Re-run the dry run on `feat` and confirm it still says 20 rows / 14 lessons (the DB may have changed since).
4. The owner restarts the backend (or you do, if they ask) and you read the `lesson migration:` log lines; they must match the dry run.
5. Open `/tracks/dsa` in the browser: M0, M2 … M10 appear, no old "Start here" module; open one lesson and check practice problems are listed.
6. Update QUEUE (WO-14a → done, merged `<commit>`) and § 11 below.

### 4.2 WO-13 done (Claude built it, 11 Dec; Antigravity out of quota)

Branch `wo/13-m1-basics` (5 commits) merged into `feat`; M1 switched on (`track.yaml` pos 2, plan `status: live`), tests updated for 47 lessons / 288 problems. `validate_dsa` 47 checked, 0 failed; backend 132 pass. Lessons were written and checked by the same agent (no second review); owner may want a read of the 3 M1 lessons. The real DB gets the 3 new lessons at the next backend restart (no legacy ids, so no progress moves).

### 4.3 Campus-40 set v2: done (11 Dec)

Owner chose option A: the 6 star problems replace 6 non-warm-up problems (`set-mismatch leaders-in-an-array plus-one search-insert-position maximum-average-subarray-i find-the-index-of-the-first-occurrence-in-a-string`); `version: 2`; refreshers `dsa-m1-pattern-printing`. `validate_prep_sets.py` passes again.

### 4.4 Owner tasks (remind them; don't do them yourself)

- **Review the 19 signals** (Claude drafted all 19 on 11 Dec; edit any you disagree with, in each lesson's `practice.signals`). `validate_dsa.py content/dsa --final` now passes. When you are happy, set the modules to `status: done` in `plan.yaml` (and keep `track.yaml` in step, rule D26).
- **Sign off UI-2** (not yet reviewed by the owner): mode bar (connected strip, design A), six interview-set cards with "View problems" drawer, soft "Quick idea first?" screen, Patterns tab levels, Mixed Review page `/mixed-review/dsa` with 20-min timer, "Due for review" box. Commits `b7a354f`, `4b2467a`.
- **Decide when to merge `feat/dsa-concept-first` into `main` and push.** Nothing from 11 Dec is pushed.

### 4.5 Later DSA work (plan, then order)

- **UI-3** (Claude builds, reference-first flow): concept rows on the roadmap, a skip check (4 questions, pass at 3), refresher link, "2 fails → offer the lesson" nudge, inline lesson offer in sets, and **show `practice_signals` and `practice_questions` on the lesson page** (the API returns them since WO-14a; the frontend does not show them yet).
- Retire merged worktrees/branches `wo/01`…`wo/12` (owner OK first).

## 5. DSA concept-first: what is done (11 Dec 2026)

| Piece | State |
| :--- | :--- |
| WO-01 pattern tags API, WO-02 interview sets API, WO-03 Mixed Review + mastery + review list API, WO-04 schema/validators/plan | done and merged into `feat`. `main` has WO-01, WO-02, WO-04, WO-05 and UI-2 part 1 (merge `ffca20b`); WO-03 and everything after are only on `feat` |
| WO-05 M3 linear (6) · WO-06 M4 patterns (9) · WO-07 M5+M6 (4) · WO-08 M7 trees/heaps (6) · WO-09 M8 graphs (5) · WO-10 M9 greedy/DP (4) · WO-11 M10 extras (2) · WO-12 M0+M2 (8) | all reviewed and merged into `feat` (44 lessons, 0 failed, 19 waiting for owner signals) |
| UI-2 part 1 + 1b + 2 | built by Claude, on `feat`, owner sign-off pending |
| WO-14a switch | reviewed, waiting for owner go (§ 4.1) |
| WO-13 M1 | written, not started |
| WO-14 final, UI-3 | queued |

**Owner decisions to respect** (all 11 Dec 2026):
- Lessons are **offered, never required**, for interview-set problems (server skips the 409 for prep-set problems; page shows a skippable "Quick idea first?" screen with `?via=prep`).
- **Per-module switch:** each module goes live once reviewed. `status: live` = switched on, owner signals may be pending; `status: done` = live and no `TODO(owner)` (validator D10).
- Mode bar design A (connected strip). Interview-set cards show one coverage line ("Covers 12 of 12 core patterns · you've started N. See them in Patterns"), not chips.

## 6. How to review a worker's branch (the routine that worked)

1. Read the worker's report, but trust only what you re-run.
2. Gate: `backend/.venv/bin/python scripts/review_gate.py WO-xx <branch> --base <base>`. The base is what the order says (stacked orders: WO-08 base `wo/07…`, etc.). **G1 fails falsely** when you committed to `feat` after the worker cut its branch; check `git log feat..branch` and rerun with `--base <the commit it was cut from>`.
3. Facts: `python3 scripts/review_order_facts.py docs/work-orders/WO-xx.md <worktree>/content/dsa/<module>`. Check every marked answer by hand (run it in `python3 -I` if unsure), that hooks are EXACT, answer positions vary, figures print what the lesson claims.
4. Grep for unmeasured claims: `grep -n -i "second\|faster\|measured\|ms\b" <files>`. Remove any number nobody ran.
5. Read one lesson's prose in full for house style (short sentences, terms explained, illustrative story).
6. Small fixes: commit them yourself **on the worker's branch** with the `Work-Order:` trailer. Bigger ones: send back with a precise note.
7. Merge with `git merge --no-ff <branch>`, then on `feat` run `validate_dsa.py content/dsa`, `validate_curriculum.py`, `validate_prep_sets.py`, and the backend tests.
8. Status line in QUEUE (accepted / merged commit / fixes) + § 11 here.

**Mistakes the worker made before (watch for them):** old order versions (tell it to pull first); `simply`/em-dash (D19); hooks over 3 sentences (D01: check your own orders with a script before sending); figures that state results in comments but do not print; code that mutates its input by aliasing (`out = [intervals[0]]`); unverified speed claims.

**Mistakes Claude made before (don't repeat):** an order said `status: done` for live modules (clashed with D10); a hook with 4 sentences; forgot that removing old lessons breaks set refreshers (P10). Before sending any order: run every number, check hooks with a script, run `review_gate.allowed_files('WO-xx')` to confirm the gate parses its file table, and think through which validators the change will touch.

## 7. How to write a DSA lesson work order (pattern of WO-06 … WO-13)

- Plan rows in `content/dsa/plan.yaml` already fix id, title, position, prereqs, legacy ids, first problem, asked list (≤ 6, Easy → Medium → Hard), patterns. The order adds: exact hook (≤ 40 words, exactly one "?", ≤ 3 sentences, unique first 6 words), the one idea, idea figure, fixed analogy + `breaks`, example figure (must print), visual bars with run numbers, 2 predicts (some exact), 2 checks (trap + task fit), when-not-to-use, illustrative story, deck card, deeper, 2 docs resources, signals (or `TODO(owner)` for Core/Important patterns).
- Every number: run it with `python3 -I` and state "run by Claude on <date>" in the order.
- Files table under `## Files to create / change` with backticked paths (the gate parses it). "Do not touch" section. Acceptance commands with exact expected output. "Report back" list.

## 8. Other tracks (from `docs/curriculum/MASTER_PLAN.md`)

| Track | State | Next |
| :--- | :--- | :--- |
| GenAI | M0–M11, 54 lessons, verified 10 Dec, merged to `main` | owner review; dry run of retiring old `ai-*` lessons |
| OS & Linux | done 10 Dec, 54 lessons, 4 simulators | — |
| Networking | done, 45 lessons, merged to `main` 11 Dec | — |
| DBMS & SQL | in progress on `curriculum/sprint-4-dbms` (worktrees `DSA-dbms`, `DSA-dbms-worker` on `worker/dbms`): M0 (4) + M1 (7) reviewed + M2 to M7 (34 lessons) built by Claude 11 Dec (self-reviewed) + M8, M9 (9 lessons) built by Antigravity, reviewed and fixed by Claude 11 Dec = **55 of 55 lessons**; all 5 simulators built (QueryPipelineStepper, JoinMatchSimulator, WindowFunctionStepper, BPlusTreeSimulator, IsolationTimeline) | **Migration APPLIED to the real DB on 11 Dec (backup `backend/patternforge.before-dbms-genai.db`), both simulators browser-checked; DBMS and GenAI now live in the app. Owner reads M2 to M9 lessons. `feat` merged into `main` and pushed 11 Dec (owner yes, `origin/main` = `258c841` + this note). Next: owner picks stale branches to delete (list first, delete only with yes), then interview prep** (blueprint rows in `docs/curriculum/04_DBMS_AND_SQL.md` § 4). M2 to M7 live on `worker/dbms` and `curriculum/sprint-4-dbms` (not on `feat`/`main`) |
| Backend / FastAPI + Infra split | blueprint `05_FASTAPI_AND_INFRA.md`; **M1 + M2 (9 lessons) built 16 Dec** on `feat/backend-m1-m2-lessons`, PR open, not merged; **M3 (4 lessons) + CorsPreflightSimulator** on stacked `feat/backend-m3-browser-security`, PR open, not merged; **M4 (4 lessons) + TokenRotationSimulator** on stacked `feat/backend-m4-auth`, PR open, not merged; **M5 (8 lessons) + EventLoopStarvationSimulator** on stacked `feat/backend-m5-internals`, PR open, not merged | PR reviews and browser check; then M6 and RateLimiterSimulator; decisions D6 (Infra split) and D12 (lab migration) |
| System Design content, Python & Data | still old syllabus, no blueprint | write blueprints when the owner asks |

## 9. Local dev and browser checks

- `.claude/launch.json` (owner's file, uncommitted) has a `backend-scratch` config: serves `frontend/dist` on port 8011 with a scratch DB. Use it for UI checks; never point it at the real DB.
- The test user on the scratch DB was created in-page with a random password; make a new one if needed (never type the owner's password).
- After UI edits: `cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build`, then check 1440 / 1024 / 768 / 375 px, light + dark, no sideways scroll, console clean.

## 10. Token-saving tips for the next agent

- Use `grep -n` and `sed -n 'a,bp'` instead of reading whole files; `content/learning_paths.yaml` is ~4,000 lines and `content/prep_sets/dsa.yaml` ~1,100.
- The gate runs the whole backend suite (~1 min each). Run it once per branch, not per commit.
- `validate_content.py` with no args takes ~3 minutes; pass slugs.
- Don't re-review merged orders; QUEUE says what is accepted.

## 11. Update log (newest last; one line per step)

- 11 Dec 2026 · Claude · WO-06…WO-12 reviewed and merged into `feat` (2 small fixes by Claude). WO-13 and WO-14a written. WO-14a reviewed, refresher fix `472f747`, dry run clean (20 rows). Waiting for owner go. Handoff written.
- 11 Dec 2026 · Claude · Owner said go: WO-14a merged into `feat` (`b6c8163`), DB backup made, dry run re-run clean. Real DB still unsynced until backend restart.
- 11 Dec 2026 · Claude · Backend restarted (owner OK). Real DB synced, log matches dry run (20 rows, 14 lessons, 238 total). Browser check pending.
- 11 Dec 2026 · Claude · WO-13 built by Claude (6 problems, 3 lessons) and merged into `feat`; M1 switched on; tests bumped to 47 lessons / 288 problems; 132 pass. Campus-40 v2 vs P07 open (owner decision).
- 11 Dec 2026 · Claude · Campus-40 v2 done (owner chose A), P07 passes.
- 11 Dec 2026 · Claude · Drafted the 19 TODO(owner) signals (4 each) at owner request; `validate_dsa --final` passes (47 checked, 0 incomplete). Owner review pending.
- 11 Dec 2026 · Claude · DBMS M2 (6 window-function lessons) built by Claude because Antigravity is out of quota; every SQL run in SQLite; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `64b3649`). `recursive-cte` is Tier B (no simulator). Owner read pending.
- 11 Dec 2026 · Claude · DBMS M3 (5 lessons: writes, constraints, data-types, sql-injection, sublanguages) built by Claude, every SQL run; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `18c0dfd`). 22 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · DBMS M4 (6 lessons: anomalies, normal-forms, denormalization, modeling, views, triggers-procedures) built by Claude, every SQL run, PostgreSQL docs facts checked by fetching them; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `1d385fe`). 28 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · BPlusTreeSimulator (pure logic `bplustree.ts`, view, 9 tests checked against an independent Python oracle, 3 registrations) and DBMS M5 (6 lessons: pages-heap, btree, composite-covering, index-types, index-costs, clustered) built by Claude; SQL run in SQLite, PostgreSQL/MySQL doc facts fetched. tsc, build, journey tests (116) and lesson validators pass; simulator render smoke-tested server-side only (DBMS lessons are not in the DB until the migration, so no browser check). On `worker/dbms` + `curriculum/sprint-4-dbms` (tip `81724f0`). 34 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · IsolationTimeline (mini MVCC engine, 6 tests incl. the 5 x 4 outcome matrix vs PostgreSQL/Hermitage), DBMS M6 (5 lessons) and M7 (7 lessons) built by Claude; SQL run in SQLite, PostgreSQL/PgBouncer docs facts fetched. tsc, build, journey tests (122) and validators pass; server-side render smoke test only (DBMS not in the DB until the migration). On `worker/dbms` + `curriculum/sprint-4-dbms`. 46 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · Reviewed Antigravity's DBMS M8 (6) and M9 (3). Validators pass (208 lessons). All M9 SQL re-run in SQLite (outputs match), 13 practice slugs exist, PostgreSQL/Redis/Citus docs fetched (`WAIT FOR LSN`, partitioning, PITR, isolation table, eviction policies confirmed; `REPACK` is new in PG 19, wording fixed). Fixed: replication table `off` row, sharding alt text, `ELSE 0`, isolation alt text, resolved 2 `# VERIFY` notes (1 left: CAP/Jepsen). Merged into `worker/dbms` and `curriculum/sprint-4-dbms` (tip `672df59`). DBMS 55 of 55 written. Owner read of M2 to M9 pending. Next: migration dry run (owner OK needed).
- 11 Dec 2026 · Claude · Migration dry run, found and fixed a gap: no DBMS or GenAI lesson had `legacy_ids`, so the 9 old `db-*` and 12 old `ai-*` lessons would have stayed next to the new ones, and 6 practice problems still required old ids. On branch `integration/dsa-dbms-for-main` (= `feat` + `curriculum/sprint-4-dbms` merged, 2 fix commits; the two branches conflict in `content/learning_paths.yaml` only, resolved there): added `legacy_ids`, removed the 6 old modules, remapped prerequisites. `validate_curriculum` OK (255 lessons). Dry run on a copy of the real DB: lessons 241 -> 271, modules 53 -> 56, 21 old lessons removed, 2 unmastered progress rows dropped (`db-table`, `ai-model`, both mastered 0). Real DB untouched. **Waits for owner yes:** back up the real DB, apply (backend restart), browser-check both simulators, full build/tests, merge into `main`, push.
- 11 Dec 2026 · Claude · **DBMS + GenAI migration APPLIED** (owner yes). Real DB backed up to `backend/patternforge.before-dbms-genai.db` (integrity ok, 241 lessons, 23 progress rows) first. `integration/dsa-dbms-for-main` merged into `feat` locally (nothing pushed, `main` untouched). Backend on 8010 restarted: 21 old lessons and 6 old modules removed, 2 unmastered progress rows dropped; real DB now 271 lessons, 56 modules (55 DBMS, 54 GenAI, 0 old `db-*`/`ai-*`), integrity ok. Browser check on a scratch copy + scratch test user (not the real DB): BPlusTreeSimulator (split on 4th key, lookup 2 pages, range scan 3 pages) and IsolationTimeline (write skew happens at Read Committed/Repeatable Read, PostgreSQL serialization error at Serializable) work at 1440 px and 390 px, no horizontal scroll, no console errors, native `<select>`. tsc, build, 122 journey tests, 132 backend tests, validate_curriculum (255), validate_dsa --final (47, 0 incomplete), validate_prep_sets pass. 7 old backend tests that assumed the retired `db-*`/`ai-*` modules were updated to the migrated state (no behaviour change). Rollback: stop backend, restore the backup file over `backend/patternforge.db`.
- 11 Dec 2026 · Claude · Merged `feat/dsa-concept-first` into `main` (no conflicts, trees identical) and pushed to `origin/main` (owner yes). Old branches NOT touched. Next: list stale branches for the owner; he decides.
- 16 Dec 2026 · Claude · Backend M5 (8 lessons) and EventLoopStarvationSimulator built on `feat/backend-m5-internals`, stacked on PR 12; simulator matched real Uvicorn timings on all 12 settings. validate_curriculum (280), validate_prep_sets, 132 backend tests, tsc, build, 147 journey tests pass; lint warnings unchanged (115). PR 13 opened, not merged.
- 16 Dec 2026 · Claude · PR 13 brought up to the owner's 7 rules (§4.0d): all 8 M5 lessons re-sourced with exact titles, every code figure bad-input tested, simulator aria-live and phone CSS fixed. Rules 1, 3–7 done; rule 2 (390 px browser check) not done, no browser in the cloud session. Same checks pass.
- 16 Dec 2026 · Claude · Backend M4 (4 lessons) and TokenRotationSimulator built on `feat/backend-m4-auth`, stacked on PR 11; rotation model matched an independent Python model on 92 steps. validate_curriculum (272), validate_prep_sets, 132 backend tests, tsc, build, 141 journey tests pass; lint warnings unchanged. PR opened, not merged; no browser check.
- 16 Dec 2026 · Claude · Backend M3 (4 lessons) and CorsPreflightSimulator built on `feat/backend-m3-browser-security`, stacked on PR 10; simulator's server model checked against real Starlette (150 cases). Validators, backend tests, tsc, build and journey tests pass. PR opened, not merged; no browser check.
- 16 Dec 2026 · Claude · Reviewed PR 11 (Backend M3) and fixed it on `feat/backend-m3-browser-security`: predict 1 overflow at 390 px, 44 px CORS buttons on phones, CSRF sample bytes compare (ran: 500 before, 403 after), Starlette echo wording, Vary caption, `null` origin wording. Pushed on owner yes.
- 16 Dec 2026 · Claude · Backend M1 (5) and M2 (4) lessons built on `feat/backend-m1-m2-lessons`, every FastAPI claim run; old `backend-http`/`backend-status` retired by alias; 05 prereq ids fixed. validate_curriculum (264), validate_prep_sets, 132 backend tests, tsc, build, 122 journey tests pass. PR opened, not merged; no browser check; real DB untouched.
- 16 Dec 2026 · Claude · Reviewed PR 12 (Backend M4): checks green, browser check of TokenRotationSimulator at 1440/390 px. Fixed 3 bugs on `feat/backend-m4-auth`: rotation step announcer (aria-live) now says the result; JWT story source title; rbac OWASP claim. Not pushed.
- 16 Dec 2026 · Claude · PR 12 nits: overlap control shows the value in use (Off) when disabled; sessions-vs-jwt cites RFC 7519 § 4.1.4 for `exp` and RFC 8725 §§ 3.8–3.9 for iss/aud. Pushed on owner yes.
- 16 Dec 2026 · Claude · Reviewed PR 13 (Backend M5) against the 7 rules on a scratch DB: 390 px check of 8 M5 + 2 old lessons, live line, 5 sources, 3 code figures on backend/.venv. Fixed: dead Starlette link, SQLAlchemy dates, undated resources, wrong log caption, 44 px lesson buttons, timeline role. Merged PR 11 fixes into M4 first.
- 16 Dec 2026 · Claude · Backend M6 (3 lessons) and RateLimiterSimulator built on `feat/backend-m6-async-rate-limits`, stacked on PR 13; every simulator decision matches an independent Python model; Redis behaviour measured on Redis 7.0.15. validate_curriculum (283), validate_prep_sets, 132 backend tests, tsc, build, 153 journey tests pass; lint warnings unchanged (115). PR opened, not merged; 390 px browser check not done (no browser here).
- 16 Dec 2026 · Claude · PR 14: added `docs/PHASED_PLAN.md` (the phased plan, Phases 1–8 and open decisions, with a status table) and the owner's 6 review slips to §4.0d. Rechecked M6 against them: two resource titles fixed to match their sources; PR text now says "390 px check: not done". M5 fixes were already in (rebased onto `d1dc9b7`).
