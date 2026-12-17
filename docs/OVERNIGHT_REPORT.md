# Overnight report

Started 16 Dec 2026, 19:10 UTC, from the owner's overnight instructions. Every step gets its own
branch and pull request. Each PR's base is the branch of the step before it, so the PRs stack on
the joined backend line. Nothing is based on `main`, and nothing is pushed to `main` or
`local-main`. No PR is merged by me.

## NOW

**Step 9d, Phase 8: DSA story cards, worlds 6 to 10** on `feat/phase8-dsa-story-cards-w06-10`, stacked on the worlds 1 to 5 PR. The 193 stories of worlds 6 to 10 were read. The two world 9 stories that compared an invented solver to Cloudflare's July 2019 regex outage keep the comparison without the company, lose their undated link and are tagged ILLUSTRATIVE (the Cloudflare page, re-read today, backs the comparison; owner question 1 offers citing it instead). Product claims the docs did not back were reworded: Redis's "16-entry eviction pool" and lock contention (the Redis page gives memory as the reason and no pool size), Git in a lockstep-comparison title, RocksDB runs "that exceed main memory", Airflow and `npm` rejecting cycles. Five kept as uses (Redis, RocksDB twice with LevelDB once, H3, Terraform), each with the doc page read named in `KEEP_AS_USE`. Story ids unchanged (snapshot recorded before the edits). Worlds 6 to 10 left `PENDING_WORLDS`; a new test proves the company list on the old Cloudflare trap text. 9 owner questions in HANDOFF § 4.50 (the Cloudflare choice, the removed "16", 7 unsourced figures, a title and context that name different words).

## NEXT

**Step 9d, Phase 8: DSA story cards, worlds 11, 12 and 44 to 46 (`feat/phase8-dsa-story-cards-w11-46`)**, which empties `PENDING_WORLDS`, stacked on this branch.

## THEN

| # | Step | Branch | PR base | Builds | Depends on |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 3a | Phase 1 onto the joined line | `spike/phase1-tracer-test-joined` (new PR) | `fix/backend-local-seven-rules` | A new branch on the joined line with PR 9's commits merged in. PR 9 stays open and unchanged, with a comment linking the new PR. Scope unchanged | 2 |
| 3b | Phase 2 onto the joined line | `feat/phase2-fast-track-levels-joined` (new PR) | `spike/phase1-tracer-test-joined` | Same for PR 8, which stays open and unchanged | 3a |
| 4 | Phase 3: trace engine v2 | `feat/phase3-trace-engine-v2` | `feat/phase2-fast-track-levels-joined` | Program mode in the harness, async and thread lanes, output and HTTP log, stop at first failure; real practical traces; golden traces for the 5 spike programs | 3a (spike results) |
| 5 | Phase 4: browser runner | `feat/phase4-browser-runner` | `feat/phase3-trace-engine-v2` | Pyodide in a Web Worker, today's step cap and time limit (D4) | 4 |
| 6 | Phase 5: lesson format v3.1 | `feat/phase5-lesson-v3-1` | `feat/phase4-browser-runner` | `worked_scenario` and `practice` in the schema, validator and renderer; one golden lesson per coding track | 4 |
| 7a | Phase 6: 504 streaming incident module | `feat/phase6-504-streaming` | `feat/phase5-lesson-v3-1` | Incident module "measure where the stream is held before changing config" | 6 |
| 7b–7j | Phase 6: backend lessons to v3.1 | `feat/phase6-backend-v3-1-m1` … `-m9` (M10 is tier C only, no PR) | the PR before it | One local backend module per PR, converted to v3.1 | 7a |
| 8a | Phase 7: Gen AI incidents | `feat/phase7-genai-incidents-projects` | `feat/phase6-backend-v3-1-m9` | New module `genai-m12`: 4 v3.1 incident lessons with traced programs, scripted model replies only (D3) | 6 |
| 8b | Phase 7: Gen AI projects | `feat/phase7-genai-projects` | `feat/phase7-genai-incidents-projects` | New module `genai-m13`: 4 v3.1 project lessons (RAG service, streaming chatbot with memory, AI in a FastAPI service, ingestion pipeline), scripted replies only | 8a |
| 8c | Phase 7 clean-up (in PHASED_PLAN Phase 7) | `feat/phase7-genai-cleanup` | `feat/phase7-genai-projects` | Link the 3 unlinked Gen AI labs, move the MCP lab to the current protocol version, remove unsourced company names | 8b |
| 9a | Phase 8: Gen AI retrofit | `feat/phase8-genai-<module>` | the PR before it | One Gen AI module per PR: tier A/B lessons in m0 to m9 move to v3.1 (m10 and m11 are tier C only). The 01_GENAI § 9.3 archive items were already done (GEPA and resume-grill in world 38) | 8c |
| 9b | Phase 8: DBMS retrofit and the 16 missing SQL problems | `feat/phase8-dbms-<module>` | the PR before it | One DBMS module per PR | 9a |
| 9c | Phase 8: Python and Data | `feat/phase8-python-data-<module>` | the PR before it | One module per PR | 9b |
| 9d | Phase 8: DSA story cards | `feat/phase8-dsa-story-cards-<topic>` | the PR before it | Story cards (D8/D9 naming rule) | 9c |
| 9e | Phase 8: OS and Networking | `feat/phase8-os-<module>`, `feat/phase8-net-<module>` | the PR before it | Scenario and practice using their simulators | 9d |
| 9f | Infra track (D5) | `feat/infra-<module>` | the PR before it | The 11 lessons and 2 simulators from 05 section 2, one module per PR | 9e |
| 4b | SQL clause-by-clause traces (found during step 4) | with a later step, where it fits | – | Replace the SQL runner's three fixed steps with one step per clause | 4 |
| 5b | Browser runner follow-ups (found during step 5) | with a later step, where it fits | – | A first-load wait message (NEEDS DESIGN PASS); a per-test stop in the browser (SharedArrayBuffer, needs COOP/COEP headers); SQL in the browser (sql.js) | 5 |
| 7x | Question tests that expect `null` (found during step 7a) | with a later step, where it fits | – | The practical runner treats `expected: None` as "check nothing", so 20 question files have tests that pass any answer (contains-duplicate, mutex-protected-counter, LCA of a BST and others). Decide per test: a real expected value, or a sentinel for "no check" | 7a |
| 7w | Hash-seed check for traces (found during step 7i) | with a later step, where it fits | – | A worked program that iterates a `set` of strings gives a different trace order in each process, because string hashes are random per run. `build_lesson_traces.py --check` passed or failed by chance. Run the check under two `PYTHONHASHSEED` values in CI, or warn on set iteration in worked code | 4 |
| 7y | Deterministic async traces (found during step 7c) | with a later step, where it fits | – | The parity check's `asyncio-event-loop-semaphore` case differs about 1 run in 6 under load: `asyncio.sleep(0.001)` wakes by real time, so the order of resume events in the trace changes. Give traced asyncio a virtual clock so traces don't depend on load | 4 |
| 7z | Older backend prose (found during step 7b) | owner decision | – | 29 older backend lessons fail `prose_check` in their existing teaching text (base state). The owner rule says not to rewrite teaching text, so they are left as they are | – |
| 8d | Invented numbers and resume names in Gen AI lab stories (found during step 8c) | owner decision | – | Lab stories and concept text state percentages with no source (fallback router: 99.99% and 99.95% uptime, "cut wasted error traffic by 95%"; embeddings: 40% of latency). The rule against changing numbers while editing wording kept them. Several Gen AI lab stories name WisdomBot, Drizz and FitLabs, which come from the owner's resume; kept. The GEPA lab credits Promptbreeder to Microsoft; it was already archived (world 38, owner-only) before tonight | – |
| 9g | Plans only | `docs/plans-system-design-python-capstones` | the PR before it | Plans, not builds, for System Design, Python and Data, and capstones | 9f |
| 10a | Study timer, Part A (A1 to A6) | built in the owner's own Claude Code session, from `main` | – | Moved off this list on 17 Dec at the owner's word. I don't touch its files (`stats.py`, `streak.ts`, the study table, the backup change) | – |
| 10b | Book additions, Part B (the 9 items, ranked order of section 4) | `feat/book-<item>` | `main`, or the last Phase 9 branch if that isn't merged | One item per PR, after Phase 9; gap checks re-run against the newest `main` first | 9g |

**If a step is blocked:** it opens as a draft titled "BLOCKED: <why>". The next step is based on
the last READY branch, not the blocked one, unless it needs the blocked work; then it is skipped
too, and this report says so. One comment on the joining PR, titled "Overnight PR list", is
edited each time a PR opens or a step finishes.

## Decisions used (owner defaults, marked ASSUMED in each PR)

- D1: revise D12. Archive puzzle labs that copy a simulator; build and incident labs are the main practice. OS and Networking keep simulators.
- D2: learner code runs in the browser first.
- D3: scripted LLM replies only. No live calls, no keys, no spending.
- D4: keep today's step cap and time limit.
- D5: Infra is its own track.
- D7: the fast-track list is generated as a draft for the owner.
- D9: keep D8 (real names only with a public postmortem).

## PRs so far

| # | PR | Base | Status |
| :-: | :--- | :--- | :--- |
| 1 | [#17](https://github.com/Suhas4321/ApexCaliber/pull/17) `integrate/backend-local-leads` | `local-main` | ready |
| 2 | [#18](https://github.com/Suhas4321/ApexCaliber/pull/18) `fix/backend-local-seven-rules` | `integrate/backend-local-leads` | ready |
| 3a | [#19](https://github.com/Suhas4321/ApexCaliber/pull/19) `spike/phase1-tracer-test-joined` | `fix/backend-local-seven-rules` | ready |
| 3b | [#20](https://github.com/Suhas4321/ApexCaliber/pull/20) `feat/phase2-fast-track-levels-joined` | `spike/phase1-tracer-test-joined` | ready |
| 4 | [#21](https://github.com/Suhas4321/ApexCaliber/pull/21) `feat/phase3-trace-engine-v2` | `feat/phase2-fast-track-levels-joined` | ready |
| 5 | [#22](https://github.com/Suhas4321/ApexCaliber/pull/22) `feat/phase4-browser-runner` | `feat/phase3-trace-engine-v2` | ready |
| 6 | [#23](https://github.com/Suhas4321/ApexCaliber/pull/23) `feat/phase5-lesson-v3-1` | `feat/phase4-browser-runner` | ready |
| 7a | [#24](https://github.com/Suhas4321/ApexCaliber/pull/24) `feat/phase6-504-streaming` | `feat/phase5-lesson-v3-1` | ready |
| 7b | [#25](https://github.com/Suhas4321/ApexCaliber/pull/25) `feat/phase6-backend-v3-1-m1` | `feat/phase6-504-streaming` | ready |
| 7c | [#26](https://github.com/Suhas4321/ApexCaliber/pull/26) `feat/phase6-backend-v3-1-m2` | `feat/phase6-backend-v3-1-m1` | ready |
| 7d | [#27](https://github.com/Suhas4321/ApexCaliber/pull/27) `feat/phase6-backend-v3-1-m3` | `feat/phase6-backend-v3-1-m2` | ready |
| 7e | [#28](https://github.com/Suhas4321/ApexCaliber/pull/28) `feat/phase6-backend-v3-1-m4` | `feat/phase6-backend-v3-1-m3` | ready |
| 7f | [#29](https://github.com/Suhas4321/ApexCaliber/pull/29) `feat/phase6-backend-v3-1-m5` | `feat/phase6-backend-v3-1-m4` | ready |
| 7g | [#30](https://github.com/Suhas4321/ApexCaliber/pull/30) `feat/phase6-backend-v3-1-m6` | `feat/phase6-backend-v3-1-m5` | ready |
| 7h | [#31](https://github.com/Suhas4321/ApexCaliber/pull/31) `feat/phase6-backend-v3-1-m7` | `feat/phase6-backend-v3-1-m6` | ready |
| 7i | [#32](https://github.com/Suhas4321/ApexCaliber/pull/32) `feat/phase6-backend-v3-1-m8` | `feat/phase6-backend-v3-1-m7` | ready |
| 7j | [#33](https://github.com/Suhas4321/ApexCaliber/pull/33) `feat/phase6-backend-v3-1-m9` | `feat/phase6-backend-v3-1-m8` | ready |
| 8a | [#34](https://github.com/Suhas4321/ApexCaliber/pull/34) `feat/phase7-genai-incidents-projects` | `feat/phase6-backend-v3-1-m9` | ready |
| 8b | [#35](https://github.com/Suhas4321/ApexCaliber/pull/35) `feat/phase7-genai-projects` | `feat/phase7-genai-incidents-projects` | ready |
| 8c | [#36](https://github.com/Suhas4321/ApexCaliber/pull/36) `feat/phase7-genai-cleanup` | `feat/phase7-genai-projects` | ready |
| 9a-m0 | [#37](https://github.com/Suhas4321/ApexCaliber/pull/37) `feat/phase8-genai-m0` | `main` (moved from `feat/phase7-genai-cleanup` on 17 Dec, which is already in `main`) | ready; conflicts with `main` in 3 files |
| 9a-m1 | [#38](https://github.com/Suhas4321/ApexCaliber/pull/38) `feat/phase8-genai-m1` | `feat/phase8-genai-m0` | ready |
| 9a-m2 | [#40](https://github.com/Suhas4321/ApexCaliber/pull/40) `feat/phase8-genai-m2` | `feat/phase8-genai-m1` | ready |
| 9a-m3 | [#41](https://github.com/Suhas4321/ApexCaliber/pull/41) `feat/phase8-genai-m3` | `feat/phase8-genai-m2` | ready |
| 9a-m4 | [#42](https://github.com/Suhas4321/ApexCaliber/pull/42) `feat/phase8-genai-m4` | `feat/phase8-genai-m3` | ready |
| 9a-m5 | [#43](https://github.com/Suhas4321/ApexCaliber/pull/43) `feat/phase8-genai-m5` | `feat/phase8-genai-m4` | ready |
| 9a-m6 | [#44](https://github.com/Suhas4321/ApexCaliber/pull/44) `feat/phase8-genai-m6` | `feat/phase8-genai-m5` | ready |
| 9a-m7 | [#45](https://github.com/Suhas4321/ApexCaliber/pull/45) `feat/phase8-genai-m7` | `feat/phase8-genai-m6` | ready |
| 9a-m8 | [#46](https://github.com/Suhas4321/ApexCaliber/pull/46) `feat/phase8-genai-m8` | `feat/phase8-genai-m7` | ready |
| 9a-m9 | [#48](https://github.com/Suhas4321/ApexCaliber/pull/48) `feat/phase8-genai-m9` | `feat/phase8-genai-m8` | ready |
| 9b-m0 | [#49](https://github.com/Suhas4321/ApexCaliber/pull/49) `feat/phase8-dbms-m0` | `feat/phase8-genai-m9` | ready |
| 9b-m1 | [#50](https://github.com/Suhas4321/ApexCaliber/pull/50) `feat/phase8-dbms-m1` | `feat/phase8-dbms-m0` | ready |
| 9b-m2 | [#51](https://github.com/Suhas4321/ApexCaliber/pull/51) `feat/phase8-dbms-m2` | `feat/phase8-dbms-m1` | ready |
| 9b-m3 | [#52](https://github.com/Suhas4321/ApexCaliber/pull/52) `feat/phase8-dbms-m3` | `feat/phase8-dbms-m2` | ready |
| 9b-r1 | [#53](https://github.com/Suhas4321/ApexCaliber/pull/53) `feat/phase8-rule1-read-dates` | `feat/phase8-dbms-m3` | ready |
| 9b-m4 | [#54](https://github.com/Suhas4321/ApexCaliber/pull/54) `feat/phase8-dbms-m4` | `feat/phase8-rule1-read-dates` | ready |
| 9b-m5 | [#55](https://github.com/Suhas4321/ApexCaliber/pull/55) `feat/phase8-dbms-m5` | `feat/phase8-dbms-m4` | ready |
| 9b-m6 | [#56](https://github.com/Suhas4321/ApexCaliber/pull/56) `feat/phase8-dbms-m6` | `feat/phase8-dbms-m5` | ready |
| 9b-m7 | [#58](https://github.com/Suhas4321/ApexCaliber/pull/58) `feat/phase8-dbms-m7` | `feat/phase8-dbms-m6` | ready |
| 9b-m8 | [#62](https://github.com/Suhas4321/ApexCaliber/pull/62) `feat/phase8-dbms-m8` | `feat/phase8-dbms-m7` | ready |
| 9b-m9 | [#64](https://github.com/Suhas4321/ApexCaliber/pull/64) `feat/phase8-dbms-m9` | `feat/phase8-dbms-m8` | ready |
| 9b-m10 | [#65](https://github.com/Suhas4321/ApexCaliber/pull/65) `feat/phase8-dbms-m10` | `feat/phase8-dbms-m9` | ready |
| 9b-m11 | [#66](https://github.com/Suhas4321/ApexCaliber/pull/66) `feat/phase8-dbms-m11` | `feat/phase8-dbms-m10` | ready |
| 9b-m12 | [#67](https://github.com/Suhas4321/ApexCaliber/pull/67) `feat/phase8-dbms-m12` | `feat/phase8-dbms-m11` | ready |
| 9b-sql-core | [#68](https://github.com/Suhas4321/ApexCaliber/pull/68) `feat/phase8-dbms-sql-core` | `feat/phase8-dbms-m12` | ready |
| 9b-sql-analytical | [#69](https://github.com/Suhas4321/ApexCaliber/pull/69) `feat/phase8-dbms-sql-analytical` | `feat/phase8-dbms-sql-core` | ready |
| 9c-w13 | [#70](https://github.com/Suhas4321/ApexCaliber/pull/70) `feat/phase8-python-data-w13` | `feat/phase8-dbms-sql-analytical` | ready |
| 9c-w14 | [#71](https://github.com/Suhas4321/ApexCaliber/pull/71) `feat/phase8-python-data-w14` | `feat/phase8-python-data-w13` | ready |
| 9c-w15 | [#72](https://github.com/Suhas4321/ApexCaliber/pull/72) `feat/phase8-python-data-w15` | `feat/phase8-python-data-w14` | ready |
| 9c-w16 | [#74](https://github.com/Suhas4321/ApexCaliber/pull/74) `feat/phase8-python-data-w16` | `feat/phase8-python-data-w15` | ready |
| 9d-guard | [#76](https://github.com/Suhas4321/ApexCaliber/pull/76) `feat/phase8-dsa-story-cards-guard` | `feat/phase8-python-data-w16` | ready |
| 9d-w01-05 | [#77](https://github.com/Suhas4321/ApexCaliber/pull/77) `feat/phase8-dsa-story-cards-w01-05` | `feat/phase8-dsa-story-cards-guard` | ready |
| 9d-w06-10 | DSA story cards worlds 6 to 10 PR (number in the Overnight PR list) `feat/phase8-dsa-story-cards-w06-10` | `feat/phase8-dsa-story-cards-w01-05` | ready |

## Log

- 19:10 UTC: plan written. Step 1 under way.
- 19:30 UTC: flaky lab test fixed. Cause: SIGALRM landing inside asyncio's own callback code was swallowed by `asyncio.Handle._run`, so the scenario hung until the runner's wall clock. Fix in `lab_harness.py` plus `tests/test_lab_harness_alarm.py`; 48 of 48 runs pass under load, about 1 in 4 failed before.
- 19:50 UTC: step 1 PR opened, #17, base `local-main`, ready.
- 20:20 UTC: step 2 done on `fix/backend-local-seven-rules`. 7 annotated examples answered 500 on a 40-digit number (or called an undefined helper); all fixed. 77 source links opened, titles and dates copied from each page, 4 moved links updated. 4 captions now say they ran in a separate install. New `scripts/check_example_bad_inputs.py`: 38 examples, 290 requests, 0 bad. `/code-review`: 9 findings, 9 fixed. All checks pass.
- 20:22 UTC: step 2 PR opened, #18, base `integrate/backend-local-leads`, ready.
- 20:28 UTC: step 3a merged on `spike/phase1-tracer-test-joined`; conflicts were in HANDOFF.md and MASTER_PLAN.md only. `/code-review`: 5 robustness gaps in the spike tracer (repr that raises, pooled threads keep the old tracer, the step cap can be swallowed, a cap hit in a thread reports ok, top-level errors escape) are left in the spike to keep PR 9's scope and fixed in the Phase 3 engine (step 4); 3 doc findings fixed here, 2 nits noted.
- 20:32 UTC: step 3a PR opened, #19, base `fix/backend-local-seven-rules`, ready. Comment on PR 9 links it.
- 21:03 UTC: step 3b merged on `feat/phase2-fast-track-levels-joined`. The merge broke 2 backend tests: the Data Systems views still locked a fast-track lesson that the lesson page opened (`dbms-m4-normal-forms`), and one test expected the old prerequisite shape. Both fixed; the unlock rule now lives in one place (`app/services/gating.py`). `/code-review`: 8 findings, 7 fixed, 1 kept as ASSUMED (a Backend essential still waits for a Networking or DBMS essential; 6 such gates, listed by `scripts/fast_track_report.py`). Accessibility review: segmented buttons and small buttons now 44 px tall under 520 px, small links get the tap class, and the essentials page gains a "See what comes first" link when every remaining essential is locked.
- 21:10 UTC: step 3b PR opened, #20, base `spike/phase1-tracer-test-joined`, ready. Comment on PR 8 links it.
- 21:18 UTC: step 4 built on `feat/phase3-trace-engine-v2`: trace engine v2, real practical traces, trace player lanes and printed output, golden traces for the 5 spike programs (31 tests). `/code-review`: 10 findings, 10 fixed. Left for later and added to THEN: SQL clause-by-clause traces.
- 21:28 UTC: step 4 PR opened, #21, base `feat/phase2-fast-track-levels-joined`, ready. The PR body gives the spike's result for each of the 5 programs: FastAPI's thread pool for plain `def` endpoints does not work in Pyodide, so that trace is made on the server at build time and played in the browser.
- 22:05 UTC: step 5 built on `feat/phase4-browser-runner`: DSA and practical code runs in Pyodide in a Web Worker first (D2), with the server's step cap and time limits (D4); `POST /api/questions/<slug>/browser-run` records the counts. Parity script: 1242 cases, 0 differ, 5 skipped as server-only. `/code-review`: 10 findings, 10 fixed. The hosted site stays paused (owner's call). Pyodide itself never ran here: not installed, and installing is not allowed.
- 22:13 UTC: step 5 PR opened, #22, base `feat/phase3-trace-engine-v2`, ready. Checks: backend pytest 439 passed, 1 skipped; parity 1242 cases, 0 differ. Step 6 (Phase 5 lesson format v3.1) starts now.

- 22:45 UTC: step 6 built on `feat/phase5-lesson-v3-1`: lesson format v3.1 (schema, build-time traces, practice runs browser first, renderer) with golden lessons for Gen AI, DBMS, Backend and DSA (standing in for Python, which has no lesson track). `/code-review`: 8 findings, 8 fixed. Accessibility pass: keyboard-scrollable code card, focus on new hints.
- 22:48 UTC: step 6 PR opened, #23, base `feat/phase4-browser-runner`, ready. Step 7a starts now.
- 23:05 UTC: step 7a built on `feat/phase6-504-streaming`: module `backend-m11`, two v3.1 lessons (the sync call that holds the loop before a stream starts; measure where a stream is held before changing config). `/code-review`: 7 findings, 7 fixed; the main one was that a blocking call inside a stream sends a 200 first, so a real uvicorn run now backs the lesson's timings table. Schema fix: a practice test can't expect `null`. Found work added to THEN as 7x.
- 23:23 UTC: step 7a PR opened, #24, base `feat/phase5-lesson-v3-1`, ready. Checks: backend pytest 480 passed, 1 skipped; journey 194 pass; lint 116. Step 7b (backend M1 to v3.1) starts now.
- 23:43 UTC: step 7b built on `feat/phase6-backend-v3-1-m1`: six M1 lessons in v3.1 (`headers` is tier C and stays v3), each worked program traced at build time and checked by a test. `/code-review`: 10 findings, 10 fixed. Checks: backend pytest 500 passed, 1 skipped; journey 194 pass; lint 116.
- 23:53 UTC: step 7b PR opened, #25, base `feat/phase6-504-streaming`, ready. Full checks re-run after the review fixes: pytest 500 passed, 1 skipped; journey 194 pass; lint 116. Found on the way to 7c: the tracer compiles lesson and learner code with the engine file's `from __future__ import annotations`, so Pydantic models in traced code get string annotations and fail to build; the fix goes in step 7c. Step 7c (backend M2) starts now.
- 00:31 UTC 17 Dec: step 7c PR opened, #26, base `feat/phase6-backend-v3-1-m1`, ready. Runner fix: traced and learner code keep real annotations (`dont_inherit=True`), with `typing` names kept in the practice sandbox. Full checks: pytest 515 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 1 timing flake (also on 7b, added to THEN as 7y). Step 7d (backend M3) starts now.
- 01:00 UTC 17 Dec: step 7d PR opened, #27, base `feat/phase6-backend-v3-1-m2`, ready. Backend M3 in v3.1 (four lessons). Full checks: pytest 526 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7e (backend M4) starts now.
- 01:25 UTC 17 Dec: step 7e PR opened, #28, base `feat/phase6-backend-v3-1-m3`, ready. Backend M4 (asyncio) in v3.1 (three lessons). Full checks: pytest 534 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7f (backend M5) starts now.
- 01:47 UTC 17 Dec: step 7f PR opened, #29, base `feat/phase6-backend-v3-1-m4`, ready. Backend M5 (persistence) in v3.1 (seven lessons). Full checks: pytest 547 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7g (backend M6) starts now.
- 02:10 UTC 17 Dec: step 7g PR opened, #30, base `feat/phase6-backend-v3-1-m5`, ready. Backend M6 (auth and security) in v3.1 (six lessons). Full checks: pytest 559 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7h (backend M7) starts now.
- 02:30 UTC 17 Dec: step 7h PR opened, #31, base `feat/phase6-backend-v3-1-m6`, ready. Backend M7 (caching) in v3.1 (two lessons; `redis-data-model` stays v3). Full checks: pytest 567 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7i (backend M8) starts now.
- 02:55 UTC 17 Dec: step 7i PR opened, #32, base `feat/phase6-backend-v3-1-m7`, ready. Backend M8 (rate limiting) in v3.1 (four lessons). Full checks: pytest 577 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. Step 7j (backend M9) starts now.
- 03:22 UTC 17 Dec: step 7j PR opened, #33, base `feat/phase6-backend-v3-1-m8`, ready. Backend M9 (background work and queues) in v3.1 (four lessons). Full checks: pytest 587 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. `/code-review`: 8 findings, 8 fixed. The backend v3.1 conversion is complete. Step 8 (Phase 7 Gen AI) starts now.
- 03:51 UTC 17 Dec: step 8a PR opened, #34, base `feat/phase6-backend-v3-1-m9`, ready. Gen AI M12 (incidents), a new module with four v3.1 lessons: agent loop with no exit, embedding model mismatch, lost reducer, pgvector filter. Full checks: pytest 600 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. `/code-review`: 10 findings, 10 fixed. Step 8 is split into 8a (incidents), 8b (projects) and 8c (clean-up). Step 8b starts now.
- 04:05 UTC 17 Dec: CI image build fixed on the stack. The browser worker (`python.worker.ts`) bundles four backend runner files with `?raw` imports, but the Docker frontend stage copied only `frontend/`, so Vite failed on PRs #22 to #34. The Dockerfile now copies those four files (commit on `feat/phase4-browser-runner`, merged up through every branch above it). PRs #18 to #20 hit Docker Hub's rate limit (429), an outside service; their failed jobs were re-run once.
- 04:30 UTC 17 Dec: step 8b PR opened, #35, base `feat/phase7-genai-incidents-projects`, ready. Gen AI M13 (projects), a new module with four v3.1 lessons: RAG service, streamed chat with memory, a model in an existing API, ingestion pipeline. Full checks: pytest 612 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ. `/code-review`: 20 findings, 20 fixed. Step 8c starts now.
- 04:55 UTC 17 Dec: step 8c built on `feat/phase7-genai-cleanup`: 3 Gen AI labs linked to lessons; the MCP lab moved to protocol revision 2026-07-28 (checked against modelcontextprotocol.io); unsourced company names removed from 4 lab stories, wording only. `/code-review`: 8 findings, 8 fixed; the main one was that the fallback router retried and failed over on a 400, against its own story and the lesson it now links to. Step 9a starts after the PR opens.
- 05:08 UTC 17 Dec: step 8c PR opened, #36, base `feat/phase7-genai-projects`, ready. Full checks: pytest 612 passed, 1 skipped; journey 194 pass; lint 116; parity 1242 cases, 0 differ.
- 05:30 UTC 17 Dec: step 9a, module 0 built on `feat/phase8-genai-m0`: the 3 tier B lessons of `genai-m0` move to v3.1 (scripted scores, standard library only). Full checks: pytest 622 passed, 1 skipped; journey 194 pass; lint 116. `/code-review`: 9 findings, 9 fixed. PR #37 into `feat/phase7-genai-cleanup`. Module 1 starts now.
- 05:59 UTC 17 Dec: step 9a, module 1 built on `feat/phase8-genai-m1`: tokenization, context window, embeddings and sampling move to v3.1. `/code-review`: 8 findings, 8 fixed. PR #38 into `feat/phase8-genai-m0`. Module 2 starts now.
- 06:10 UTC 17 Dec: step 9a, module 2 built on `feat/phase8-genai-m2`: self-attention, KV cache and transformer block move to v3.1. `/code-review`: 6 findings, 6 fixed. PR #40 into `feat/phase8-genai-m1` (#39 is the owner's merge PR into `main`). Module 3 starts now.
- 06:35 UTC 17 Dec: the owner's PR #39 (`fix/merge-prep` into `main`) carries a reviewer's fixes on top of PR 36: 44 px reveal, segment and checkbox buttons on phones, and an m5 indexes trace fix. Merged into `feat/phase8-genai-m0` and up the Phase 8 stack. That trace was still stale here (SQLite 3.45.1): the list comprehension kept each whole `EXPLAIN QUERY PLAN` row as a local, and the row's third column changes with the SQLite version. Fixed on `feat/phase8-genai-m0` with `fetchone()[3]`; PR #39 still has the old line.
- 06:50 UTC 17 Dec: step 9a, module 3 built on `feat/phase8-genai-m3`: pre-training, SFT and preference tuning move to v3.1. `/code-review`: 6 findings, 6 fixed. Full checks after the merges: pytest 653 passed, 1 skipped; journey 194 pass; lint 116. PR #41 into `feat/phase8-genai-m2`. Module 4 starts now.
- 07:05 UTC 17 Dec: step 9a, module 4 built on `feat/phase8-genai-m4`: model APIs, prompt engineering, structured outputs and an AI service in FastAPI move to v3.1, all with scripted replies. `/code-review`: 8 findings, 8 fixed. Full checks: pytest 664 passed, 1 skipped; journey 194 pass; lint 116. PR #42 into `feat/phase8-genai-m3`. Module 5 starts now.
- 07:20 UTC 17 Dec: step 9a, module 5 built on `feat/phase8-genai-m5`: parsing and chunking, vector search, prompt vs RAG vs fine-tune, RAG end to end and hybrid retrieval move to v3.1. `/code-review`: 8 findings, 8 fixed. Full checks: pytest 676 passed, 1 skipped; journey 194 pass; lint 116; tsc and build pass. PR #43 into `feat/phase8-genai-m4`. Module 6 is built and reviewed; its checks run next.
- 07:43 UTC 17 Dec: step 9a, module 6 built on `feat/phase8-genai-m6`: agent patterns, MCP, memory and state, and workflows vs agents move to v3.1. MCP results checked against the spec's Tools page (revision 2026-07-28). `/code-review`: 10 findings, 10 fixed (the important one: the MCP host now asks before every call). Full checks: pytest 686 passed, 1 skipped; journey 194 pass; lint 116; tsc and build pass. PR #44 into `feat/phase8-genai-m5`.
- 08:01 UTC 17 Dec: step 9a, module 7 built (evals, RAG metrics, hallucination, prompt injection to v3.1). `/code-review`: 5 findings, 5 fixed; the important one was an `@` bypass in the link filter. All checks pass: pytest 697 passed, journey 194/0, lint 116. PR #45, base `feat/phase8-genai-m6`, ready.
- 08:25 UTC 17 Dec: step 9a, module 8 built (LoRA and QLoRA to v3.1). `/code-review`: 6 findings, 6 fixed. All checks pass: pytest 703 passed, journey 194/0, lint 116. PR #46, base `feat/phase8-genai-m7`, ready.
- 08:45 UTC 17 Dec: step 9a, module 9 built (cost and latency to v3.1). `/code-review`: 6 findings, 6 fixed. All checks pass: pytest 711 passed, journey 194/0, lint 116. PR #48, base `feat/phase8-genai-m8`, ready. The Gen AI retrofit is complete.
- 09:02 UTC 17 Dec: step 9b, DBMS module 0 (4 lessons) to v3.1. `/code-review`: 9 findings, 9 fixed. All checks pass: pytest 723 passed, journey 194/0, lint 116. PR opened into `feat/phase8-genai-m9`, ready.
- 09:27 UTC 17 Dec: DBMS module 1 full checks pass after merging module 0 (pytest 738 passed, 1 skipped; journey 194/0; lint 116). PR opens into `feat/phase8-dbms-m0`.
- 09:48 UTC 17 Dec: DBMS module 2 full checks pass after merging module 1 (pytest 750 passed, 1 skipped; journey 194/0; lint 116). PR opens into `feat/phase8-dbms-m1`.
- 10:09 UTC 17 Dec: DBMS module 3 full checks pass after merging module 2 (pytest 761 passed, 1 skipped; journey 194/0; lint 116). PR opens into `feat/phase8-dbms-m2`.
- 10:55 UTC 17 Dec: rule 1 fix built on `feat/phase8-rule1-read-dates` (on `feat/phase8-dbms-m3`): exact titles and read dates on 52 of the 53 Phase 8 lessons (the 53rd already had them), 64 sources added, 22 `as_of`, 19 lines reworded. PR #37 moved to base `main` through the API (no comments lost); it now conflicts with `main` in 3 files from the owner's PRs #39 and #47.
- 11:40 UTC 17 Dec: DBMS module 4 PR #54 opened, base `feat/phase8-rule1-read-dates`, ready. Rule 1 passes done on modules 5 to 10, each reviewed (5 problems found and fixed).

- 12:22 UTC 17 Dec: DBMS module 5 PR #55 and module 6 PR #56 opened, each on the module before, ready (pytest 786 and 800 passed; journey 194/0; lint 116).
- 12:40 UTC 17 Dec: DBMS module 7 PR #58 opened, base `feat/phase8-dbms-m6`, ready (pytest 817 passed). The study timer (Part A) moved to a separate Claude Code session; rows 10a and 10b added.
- 13:30 UTC 17 Dec: the owner's SQLite trace fix on modules 5 and 6 pulled; one more trace (`index-types`, COVERING) fixed on module 5 and merged up through modules 6 to 12 with merges, no force-push.
- 13:52 UTC 17 Dec: DBMS module 8 PR #62 opened, base `feat/phase8-dbms-m7`, ready (pytest 830 passed).
- 14:24 UTC 17 Dec: DBMS module 9 PR #64 opened, base `feat/phase8-dbms-m8`, ready (pytest 839 passed).
- 14:43 UTC 17 Dec: DBMS module 10 PR #65 opened, base `feat/phase8-dbms-m9`, ready (pytest 851 passed). Modules 11 and 12 built and reviewed; the 16 SQL problems built on `feat/phase8-dbms-sql-core` and `feat/phase8-dbms-sql-analytical`.
- 18:37 UTC 17 Dec: Analytical SQL PR #69 opened, base `feat/phase8-dbms-sql-core`, ready (pytest 985 passed). Python and Data worlds 13 to 16 built and code-reviewed.
- 19:05 UTC 17 Dec: Python and Data world 13 PR #70 opened, base `feat/phase8-dbms-sql-analytical`, ready (pytest 1011 passed).
- 19:50 UTC 17 Dec: Python and Data world 14 PR #71 opened, base `feat/phase8-python-data-w13`, ready (pytest 1072 passed).
- 20:18 UTC 17 Dec: Python and Data world 15 PR #72 opened, base `feat/phase8-python-data-w14`, ready (pytest 1098 passed).
- 20:52 UTC 17 Dec: Python and Data world 16 PR #74 opened, base `feat/phase8-python-data-w15`, ready (pytest 1129 passed). The owner asked to stop once OS and Networking is open as PRs: no Infra, plans or book additions this run.
- 22:56 UTC 17 Dec: DSA story cards guard PR #76 (base `feat/phase8-python-data-w16`) and worlds 1 to 5 PR #77 (base `feat/phase8-dsa-story-cards-guard`) are open, ready (pytest 1137 and 1138 passed).

## Questions for the owner (so far)

- Read dates: I opened every page on 17 Dec, but for some pages the fetch tool served a stored copy that is older (YouTube and MCP pages from October, several arXiv PDFs from October and November). I dated them 17 Dec, the day I read them. Would you rather show the copy date? The PR lists each one.
- `pretraining` says LLaMA's table gives Wikipedia "about 2.4" epochs; the table says 2.45. Keep "about 2.4" or write 2.45?
- `case-union` says MySQL has no `FILTER` clause. MySQL's aggregate page does not list it, but no page says so outright. Keep, or drop the MySQL remark?
- Some DBMS claims rest on a test I ran rather than a page (SQLite allows a SELECT alias in WHERE; SQLite returns NULL for 1/0; SQLite's duplicate-key error names the column). Keep them labelled as tested, or cite nothing and keep them?
- Spoken claims in YouTube talks and the resource `minutes` values are not on any text page. Keep them?
- `writes` says `DELETE` with no `WHERE` removes every row "one by one". That is true for PostgreSQL, but SQLite's DELETE page describes a truncate optimisation that empties the table without visiting each row. Reword it?
- The SQLAlchemy docs now show 2.1 as current; the backend lessons cite 2.0. Move them to 2.1 later?
- The oauth2 lesson's older `deeper` text credits RFC 9700 with "revoke the tokens already issued for a code that is redeemed twice". That rule is in RFC 6749 section 4.1.2; I couldn't open RFC 9700 from here to see whether it repeats it. Keep, or cite RFC 6749 (and add it to the sources)?
- Should practice-scenario runs count toward mastery? Today they are not recorded (ASSUMED for Phase 5).
- Gen AI lab stories name WisdomBot, Drizz and FitLabs, and state percentages like "99.95% uptime" with no source. Keep them as your own resume examples, or relabel them as illustrative and drop the numbers? (THEN 8d)
- Turn the browser runner on for the hosted site? Today both `/run` and `/browser-run` answer 503 there. A browser pass can be faked, so on the hosted site it would mark practice done without proving it.
