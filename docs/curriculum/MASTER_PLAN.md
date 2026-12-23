# ApexCaliber Curriculum Overhaul — Master Plan

> **What this is:** the single status page for the curriculum and pedagogy overhaul (Directive v3, saved in [`DIRECTIVE_V3.md`](./DIRECTIVE_V3.md)). Every sprint should be startable from a fresh session by reading this file, [`PEDAGOGY_GUIDE.md`](./PEDAGOGY_GUIDE.md), and the sprint's own blueprint.
> **Last updated:** 16 Dec 2026. Status rule: every implement / review / merge / sign-off gets one dated line in the table below (or in the sprint blueprint's Status line) the same day.
> **Rule:** lesson content lives in typed content files under `content/<track>/…`. These `.md` files describe intent, decisions, and status. They never hold lesson text that the app renders.

---

## 1. Sprint checklist

Status values: `not started` · `blueprint drafted` (waiting for approval) · `approved` · `dry-run reviewed` · `in progress` · `verified` · `done`.

| Sprint | Blueprint | Scope | Status | Branch (planned) | Gate waiting on |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 0 · Platform foundation & vertical slice | [00_FOUNDATION.md](./00_FOUNDATION.md) | Renderer, schema, `MermaidDiagram`, `DbmlSchema`, `FlowDiagram`, flashcard deck, `validate-curriculum.ts`, archive helper, **Race Conditions** Tier A slice | blueprint drafted | `curriculum/sprint-0-foundation` | Owner approval of schema, ID scheme, and Tier rules (§ 6 questions) |
| 1 · GenAI Systems | [01_GENAI.md](./01_GENAI.md) | M0–M5; archive W37/W38; strip `Drop N:` prefixes | **in progress**: M0–M11 verified 10 Dec 2026 (all 54 lessons); owner approved the teaching style | `curriculum/sprint-1-genai` | owner review; migration dry-run of the old `ai-*` lessons |
| 2 · OS & Linux M0–M9 | [02_OS_AND_LINUX.md](./02_OS_AND_LINUX.md) | Blueprint v2: 54 lessons beginner → advanced, 21-lesson fast track, GenAI teaching arc; Interleaving, Deadlock and PageFault simulators (Tier A) plus Round Robin; archive the OS puzzles | **done 10 Dec 2026**: all 54 lessons (M0–M9), 4 simulators, Command Cards; old questions migrated (11 archived, 3 moved to `python_data`); the 10 old concept lessons replaced by alias, progress kept | `curriculum/sprint-2-os` (pushed) | owner review of the branch |
| 3 · Computer Networking | [03_NETWORKS.md](./03_NETWORKS.md) | M0–M7, 45 lessons, 4 simulators; replaces DNS/TCP state-machine puzzles | **done**: verified 11 Dec 2026 and merged into `main` | `curriculum/sprint-3-networks` | Owner review, then merge to `main` |
| 4 · Databases & SQL | [04_DBMS_AND_SQL.md](./04_DBMS_AND_SQL.md) | Blueprint v2: M0–M9, 55 lessons (25 fast track), 5 simulators, new `table`/`schema` figures; practice on the SQLite runner, PGlite later; archive W17/W22 | **in progress** (11 Dec 2026): M0 (4) + M1 (7) written and reviewed, M2 to M7 (34 lessons) built by Claude 11 Dec (self-reviewed) + M8, M9 (9 lessons) built by Antigravity and reviewed/fixed by Claude 11 Dec = **55 of 55 lessons written**; all 5 simulators built (3 reviewed, BPlusTree and IsolationTimeline by Claude). On `curriculum/sprint-4-dbms` (tip `672df59`), only M0 on `main`. **Migration applied to the real DB 11 Dec 2026 and both simulators browser-checked; live in the app. Next: owner reads M2 to M9, then merge to `main`** | `curriculum/sprint-4-dbms` | — |
| 5 · FastAPI, HTTP & Auth + Infra split | [05_FASTAPI_AND_INFRA.md](./05_FASTAPI_AND_INFRA.md) | Backend rebuild; Docker/K8s/Kafka/CI move to Infrastructure & Messaging | **approved 12 Dec 2026** (D6, D12, active-loop plan [05a](./05a_FASTAPI_ACTIVE_LOOP_PLAN.md)); spike done; WO-B01 schema + WO-B02 runner built on `wo/b01-fastapi-lab` (12 Dec, unmerged); **implementation paused 12 Dec, all remaining orders written** ([05b roadmap](./05b_BACKEND_DDIA_MASTER_ROADMAP.md), WO-B03 to B05); next on release: UI-B1 mockups; **DDIA 2E plan [06](./06_DBMS_AND_DDIA_2E_PLAN.md) + `WO-D01..D08` written 13 Dec (plan only, owner decisions D1 to D12 pending)** | `curriculum/sprint-5-backend` | Approval |
| 5 · FastAPI, HTTP & Auth + Infra split | [05_FASTAPI_AND_INFRA.md](./05_FASTAPI_AND_INFRA.md) | Backend rebuild; Docker/K8s/Kafka/CI move to Infrastructure & Messaging | **in progress** (16 Dec 2026): M1 + M2 (9 of 28 backend lessons) built, prereq ids fixed; PR from `feat/backend-m1-m2-lessons`. M3 (4 lessons) + CorsPreflightSimulator on stacked `feat/backend-m3-browser-security`. PR 11 reviewed, browser-checked and fixed 16 Dec. M4 (4 lessons) + TokenRotationSimulator on stacked `feat/backend-m4-auth`; PR 12 reviewed and browser-checked 16 Dec, fixes pushed. M5 (8 lessons) + EventLoopStarvationSimulator on stacked `feat/backend-m5-internals` (25 of 28 lessons, 3 of 4 simulators). Merged to main 16 Dec (PR #10 and #15); PR 13 reviewed against the 7 rules and browser-checked at 390 px 16 Dec, fixes pushed. M6, RateLimiterSimulator, Infra split and lab migration not started | `feat/backend-m1-m2-lessons`, `feat/backend-m3-browser-security`, `feat/backend-m4-auth`, `feat/backend-m5-internals` | PR reviews, browser check |
| 5 · Backend tracks joined | [BACKEND_TRACK_COMPARE.md](../BACKEND_TRACK_COMPARE.md) | Local track (10 modules, labs) leads; GitHub's M1–M5 lessons and 3 simulators folded in | **joined 16 Dec 2026** on `integrate/backend-local-leads`, PR into `local-main`, not merged; GitHub ids kept as `legacy_ids`; Duet's M6 stopped. Overnight build of the remaining phases tracked in [`OVERNIGHT_REPORT.md`](../OVERNIGHT_REPORT.md); 7-rule pass on the 43 local lessons on `fix/backend-local-seven-rules` | `integrate/backend-local-leads` | PR review, 390 px check |

| 6 · DSA Arena upgrade | [06_DSA_UPGRADE.md](./06_DSA_UPGRADE.md) | Solution Ladder Drawer; 10-problem pilot, then a human review stop | Solution Ladder **done 9 Dec 2026** (D5 deferred). **Concept-first DSA (11 Dec 2026):** tracked in [`docs/work-orders/QUEUE.md`](../work-orders/QUEUE.md): backend WO-01/02/03 done; lessons M3 done (6 of ~47), M4–M10 + M0–M2 to write (WO-06…WO-13), then the WO-14 switch; UI-2 part 1 built | `curriculum/sprint-6-dsa` | Approval |
| 7 · Resume & Interview (personal) | [07_RESUME_AND_INTERVIEW.md](./07_RESUME_AND_INTERVIEW.md) | 8 modules, 36 lessons, 20 fast track: how interviewers dig, introductions, keyword ladders (databases, concurrency, AI systems), papers, HR questions. Personal-use track; `content/resume/` stays out of git and is removed before any public deploy; retires the old Resume Grill | **in progress 14 Dec 2026: approved; all 36 lessons built (M0 to M7), waiting for owner review; simulators skipped (2 lessons demoted to Tier B)** | `curriculum/sprint-7-resume` | Owner approval of § 9 |
| Infra track, easy lessons | [INFRA_EASY_LESSONS.md](./INFRA_EASY_LESSONS.md) | 13 small lessons (Docker, Kubernetes, Kafka, CI/CD), 2 simulators, one YouTube video each | **all 13 lessons and 2 simulators written 22 Dec 2026**; **live on the study site 22 Dec 2026**; merged into `main` 22 Dec 2026 (PR #114) | `feat/infra-track-live` | — |
| Python & Data, easy lessons | [PYTHON_EASY_LESSONS.md](./PYTHON_EASY_LESSONS.md) | 30 small lessons (basics, functions, classes, design patterns, files, pandas) replace the 10 old ones; one YouTube video each | **all 30 written and the live switch tested on a copy 22 Dec 2026**; **live on the study site 22 Dec 2026**; merged into `main` 22 Dec 2026 (PR #115) | `feat/python-easy-lessons` | — |
| System Design, easy lessons | [SYSTEM_DESIGN_EASY_LESSONS.md](./SYSTEM_DESIGN_EASY_LESSONS.md) | 55 small lessons (how the round works, building blocks, class design, 12 big systems in two parts) replace the 29 topics that were kept in code; three of the old animations were rebuilt inside their lessons, the rest is gone | **All 55 lessons written by 23 Dec 2026** (M0 to M7), with the `system` picture and the new track page (the growing shop); **live on the study site**. Old pages removed and live 23 Dec | PR #117, #119, #120, #121, #122 merged | — |
| System Design canvas | [DESIGN_CANVAS_PLAN.md](./DESIGN_CANVAS_PLAN.md) | "Draw it yourself": a real Excalidraw board for 11 of our questions, then our answer beside it and 8 points to check yourself; no AI | **question 1 (search box ideas) built 23 Dec 2026, merged and live 24 Dec** (PR #132); next the owner tries one real round, then questions 2 to 11 | `docs/design-canvas` | — |
| Study timer (A1 to A6) | Claude Doc "book vs syllabus, and a study timer" § 5 and § 7 | Active study time per track, dashboard on /progress, 25-minute streak rule; corner clock for the learner | **done 17 Dec 2026**: A1 to A6 merged (#59, #60); header chip replaced by a bottom-right corner clock (stopwatch + any-minute timer), merged | `main` | — |
| Book additions B1 to B9 (DDIA) | Claude Doc "book vs syllabus, and a study timer" § 3 and § 4 | 9 additions from DDIA 2E, one PR each | **done 21 Dec 2026**: all 9 merged (#104 to #112): Serializable (sim), percentiles (sim), news feed HLD, unique IDs + ID HLD, LSM vs B-tree, star schemas, property testing, PII card, tenancy + event-time windows. Left for later: load shedding / circuit breakers in the retries lesson, InnoDB column in the isolation table, Kafka windows, safe re-run batch lab | `main` | — |

> **Next stage, Phase 1 tracer test (16 Dec 2026): done**, waiting for owner review on branch `spike/phase1-tracer-test` (PR 9), and joined onto the backend line as `spike/phase1-tracer-test-joined` (overnight step 3a). One tracer traced five whole programs (streaming FastAPI, blocking call in async, agent loop, pandas, two threads) in CPython 3.13 and, except threads, in Pyodide. Result and what it changes: [`07_TRACE_AND_PRACTICE.md`](./07_TRACE_AND_PRACTICE.md). Phase 2 is in its own PR #8; phases 3 to 8 are being built overnight as stacked PRs (see [`OVERNIGHT_REPORT.md`](../OVERNIGHT_REPORT.md)). **Phase 3 (trace engine v2): built** on `feat/phase3-trace-engine-v2`, in review; see 07 § 6. **Phase 4 (browser runner): built** on `feat/phase4-browser-runner`, in review; see 07 § 7. **Phase 5 (lesson format v3.1): built** on `feat/phase5-lesson-v3-1`, in review; four golden lessons; see PEDAGOGY_GUIDE § 3.1. **Phase 6, 504 streaming incident module: built** on `feat/phase6-504-streaming`, in review; new module `backend-m11`, two v3.1 lessons. **Phase 6, backend lessons to v3.1:** M1 to M9 built (`feat/phase6-backend-v3-1-m1` to `-m9`), in review; M10 is tier C only and M11 was already v3.1, so every backend module with tier A or B lessons is done. **Phase 7, Gen AI incidents: built** on `feat/phase7-genai-incidents-projects`, in review; new module `genai-m12`, four v3.1 lessons with scripted model replies. **Phase 7, Gen AI projects: built** on `feat/phase7-genai-projects`, in review; new module `genai-m13`, four v3.1 project lessons with scripted model replies. **Phase 7 clean-up: done** on `feat/phase7-genai-cleanup`, in review: 3 Gen AI labs linked to lessons, the MCP lab moved to protocol revision 2026-07-28, unsourced company names removed from 4 lab stories. **Phase 8, Gen AI retrofit: built**, one module per PR; m0 to m9 on `feat/phase8-genai-m0` to `-m9`, in review. **Phase 8, DBMS retrofit: under way**; m0 to m10 on `feat/phase8-dbms-m0` to `-m12`, in review; the 8 Core SQL practice problems on `feat/phase8-dbms-sql-core`, in review; the 7 Analytical SQL problems and the upsert problem on `feat/phase8-dbms-sql-analytical`, in review. **Phase 8, Python and Data retrofit: under way**; world 13 (6 Python internals labs) on `feat/phase8-python-data-w13` and world 14 (12 OOP pattern labs) on `feat/phase8-python-data-w14` and world 15 (5 file processing labs) on `feat/phase8-python-data-w15` and world 16 (6 pandas labs) on `feat/phase8-python-data-w16`, in review. **DSA story cards** (step 9d, D8/D9): guard test `backend/tests/test_dsa_story_cards.py` and the Illustrative label fix on `feat/phase8-dsa-story-cards-guard`, in review; worlds 1 to 5 and 43 on `feat/phase8-dsa-story-cards-w01-05`, in review (1 story cited, 1 company story made generic, 9 product mentions kept as recorded uses); worlds 6 to 10 on `feat/phase8-dsa-story-cards-w06-10`, in review (the 2 Cloudflare comparisons made generic and Illustrative, 5 product mentions kept as recorded uses); worlds 11, 12 and 44 to 46 on `feat/phase8-dsa-story-cards-w11-46`, in review (no story text changed, 1 product mention kept as a recorded use); the guard has no pending worlds left and checks all 16 DSA worlds. **Phase 8 rule 1 fix** (exact titles and read dates on every source of the 53 Phase 8 lessons): `feat/phase8-rule1-read-dates`, in review. **Phase 8, OS retrofit (m0 to m9) and Networking retrofit (m0 to m7): done**, merged to `main` on its own from `feat/os-net-retrofit` (18 Dec 2026); the stacked PRs 80 to 97 are superseded. **Phase 8 stack (Gen AI, DBMS, SQL problems with the hidden-data grader, Python and Data, DSA story cards): merged to `main` from `merge/phase8-stack` (20 Dec 2026); the stacked PRs 37 to 79 are superseded.**

> **Fast track and level tags (16 Dec 2026):** Phase 2 of the next-stage plan is **in progress** on `feat/phase2-fast-track-levels` (PR 8 open, owner review), and joined onto the backend line as `feat/phase2-fast-track-levels-joined` (overnight step 3b). Level chips, an Interview essentials filter and page, and a soft start-here note use the existing `level` and `fast_track` fields. DSA has no `fast_track` marks on purpose (owner, 16 Dec): its interview sets are its fast track. On the joined line, Backend has 26 essentials; 6 of them wait for a Networking or DBMS essential (cross-track gates, listed by `scripts/fast_track_report.py`).

> **Tracks still on the old syllabus (11 Dec 2026):** Backend & APIs is now the joined local track (10 modules, see the row above), with the D6 Infra split still to do; System Design content (plan written 22 Dec 2026, see its row above). Python & Data has new lessons since 22 Dec 2026.

> **GenAI pilot (9 Dec 2026):** M0 "Start here" (5 lessons) and M1 "How an LLM reads and writes" (4 lessons, incl. the Tier A `SamplingSimulator`) are in `content/genai/`, one YAML file per lesson, checked by `backend/app/curriculum_schema.py` (run `scripts/validate_curriculum.py`). New lesson fields: `resources` (≤ 2), `deck.followup`, `engineer_note`, `deeper`. Pictures are coded figures only (in-house `FlowDiagram` with dashes / dot / draw, vector plot, token strip, bars); Storyset was skipped because its licence page could not be checked. Browser-checked at 1440 px and 390 px with reduced motion on a scratch database. The old GenAI modules stay, moved to positions 11–13, until the approval-gated migration. Commits: `fadc5ac`, `e4f76b0`, `8998fe7`, `157fa49`. Not pushed.
>
> **GenAI M2 (9 Dec 2026):** the owner approved the teaching style. M2 "Inside the transformer" adds self-attention (Tier A, `AttentionSimulator`, the 5th Tier A agreed in 01_GENAI § 11), positional encoding (C), the transformer block (B) and the KV cache (B). Numbers checked against the papers' own text. Browser-checked at 1440 px and 390 px on the scratch database. Commit `c9b2f3d`. Not pushed.

> **GenAI M3 (9 Dec 2026):** "How a model is made" adds pre-training (B), SFT (B), preference tuning, RLHF vs DPO (B), and the whole pipeline with open vs closed weights and model cards (C). Facts come from the LLaMA, LIMA, InstructGPT, DPO and Model Cards papers. The browser check led to three fixes: lesson code no longer uses font ligatures (so `<|user|>` shows as typed), token rows say "1 token", and flow node text is capped at 18/19 characters to fit the box. Browser-checked at 1440 px and 390 px on the scratch database. Commit `fdd1ff9`. Not pushed.

> **GenAI M4 (9 Dec 2026):** "Working with models" adds LLM APIs (B), prompting systematically (B), structured outputs (B), picking and routing models (C), an LLM behind FastAPI (B) and async calls (C), all `as_of: 2026-12`. Facts checked against the Claude API docs (errors, rate limits, streaming, structured outputs), OpenAI's Structured Outputs post, FrugalGPT, and the FastAPI, HTTPX and Python docs; the AWS backoff blog could not be read, so it is not cited. Adds a `code` figure kind (at most 16 lines × 64 characters, real selectable text). Browser-checked at 1440 px and 390 px on the scratch database. Commit `6e00f62`. Not pushed.

> **GenAI M5 (10 Dec 2026):** "Giving models knowledge (RAG)" adds prompt vs RAG vs fine-tune (B), parsing and chunking (B), vector search with HNSW and pgvector (B), RAG end to end with citations (B), hybrid search, filters and re-ranking (Tier A, `RetrievalPipelineSimulator`) and when vectors fail (C). RRF k = 60 and BM25's k1/b were checked in the papers' own text; Contextual Retrieval numbers (5.7% → 1.9% top-20 failures) from Anthropic's write-up. Simulator ranks and re-rank scores are labelled illustrative; the fusion maths is real and unit-tested. Code figures now accept SQL. Browser-checked at 1440 px and 390 px on the scratch database. Commit `1905edf`. Not pushed.

> **GenAI M6 (10 Dec 2026):** "Agents" adds workflow or agent (B), the tool-calling loop as a bounded state machine (Tier A, `AgentLoopFlow`), ReAct / planner-executor / multi-agent (B), MCP (B) and memory, state and durable execution (B). MCP content follows the 2026-07-28 spec revision (stateless; stdio and Streamable HTTP; HTTP+SSE deprecated). Multi-agent numbers (+90.2% on an internal eval; ~4× and ~15× chat tokens) are Anthropic's own. AgentLoopFlow's tools and replies are labelled illustrative; the loop logic is unit-tested. Branching flow figures read badly in the one-row/one-column layout, so M5 and M6 decision figures are now straight chains (`09784f6`); new flows should avoid fan-out. Browser-checked at 1440 px and 390 px on the scratch database. Commit `5ae0397`. Not pushed.

> **GenAI M7 (10 Dec 2026):** "Evals, reliability and safety" adds evals and error analysis (B), precision/recall/leakage (C), RAG metrics (B), LLM-as-judge (C), hallucination and grounding (B), prompt injection and the OWASP Top 10 (Tier A, `TrustBoundarySimulator`) and observability (C). Blueprint Q4 resolved: OWASP's site now shows a released 2026 list (prompt injection still LLM01; the page gives no date); mitigation names come from the LLM01:2025 page. OpenTelemetry GenAI conventions moved to their own repo and are still "Development". The error-analysis tally and simulator cases are labelled illustrative. Browser-checked at 1440 px and 390 px on the scratch database. Commit `4e6fff8`. Not pushed.

> **Practice clean-up (10 Dec 2026):** at the owner's request the GEPA prompt-optimization chapter (W37) is retired from public practice. Its two GEPA problems moved to the private archived W38, so no rows are deleted. W37 is renamed "LLM Evals & Judges" and keeps the judge-harness problem. The "Genetic Opt" preset left `SystemBlueprintVisualizer`, and three Python/pandas problem stories no longer mention GEPA. Commit `52bf726`.

> **GenAI M8 (10 Dec 2026):** "Customising models" adds LoRA and QLoRA (B), distillation (C) and synthetic data with model collapse (C). Facts come from the LoRA, QLoRA, PEFT, Hinton 2015, DistilBERT, Self-Instruct, phi-1 and "Curse of Recursion" sources (Nature's copy needs a login, so the arXiv preprint is cited). The ticket-summary story is labelled illustrative. Browser-checked at 1440 px and 390 px on the scratch database. Commit `0a1fe0c`. Not pushed.

> **GenAI M9 (10 Dec 2026):** "Production and scale" adds cost and latency levers (B: prompt and semantic caching, batch APIs, routing, streaming) plus quantization, speculative decoding, serving (continuous batching, PagedAttention), mixture of experts and safe rollouts (all C). Blueprint gaps filled with checked sources: serving uses the Orca and vLLM papers; quantization uses the Hugging Face docs, LLM.int8() and GPTQ. Caching prices come from the current Anthropic and OpenAI docs, so the cost lesson carries `as_of: 2026-12`. The semantic-cache story is labelled illustrative. Browser-checked at 1440 px and 390 px on the scratch database. Commit `63ca818`. Not pushed.

> **GenAI M10 (10 Dec 2026):** "Beyond text" adds multimodal models and diffusion models (both C, awareness). The blueprint's missing multimodal source is filled with ViT, CLIP, LLaVA, Whisper and the Anthropic vision and PDF docs; the multimodal lesson carries `as_of: 2026-12` because it quotes provider token costs. Gates green; checked at 1440 px on the scratch database (390 px in the M2–M11 sweep). Commit `fa468a6`. Not pushed.

> **GenAI M11 (10 Dec 2026):** "Getting hired" adds portfolio projects and an interview revision map (both C). The 6% entry-level figure is cited as one job board's analysis (InterviewStack, May 2026), not a market-wide fact. Exponent's interview page now redirects to another site, so the round types come from DataCamp's guide. The sample interview answer is marked as an example. Commit `25fd211`. Not pushed.

> **Old OS lessons replaced (10 Dec 2026):** each v3 lesson lists the old lesson it replaces under `legacy_ids` (for example `os-m1-program-vs-process` replaces `os-process`). On every startup, `sync_learning_paths` moves progress from an old lesson to its replacement (mastered stays mastered; partial checks are dropped because the questions differ), then removes the old lesson rows and any module left empty (`retire_aliased_lessons`). Old lesson URLs open the replacement, and old backups restore onto it. The 3 old OS modules left `learning_paths.yaml`, and links into them (`db-isolation`, `db-pages` and 10 practice locks) point at the new lessons. `scripts/migrate_lesson_aliases.py` previews this by running the real sync on a copy of a database. Applied to the local database the same day after a full SQLite backup (kept outside the repo): one row moved (`local`, `os-process` mastered), 10 lessons and 3 modules removed. GenAI's old `ai-*` lessons can use the same mechanism.

> **OS questions migrated (10 Dec 2026):** the convention is the one W38 already uses: a world with `status: archived` is hidden from everyone but the owner, and no rows are deleted. W19, W26, W27, W29, W30 and W42 are archived, so 11 questions leave practice. W28 moved to `python_data` as "Python Concurrency Labs" and took `asyncio-event-loop-semaphore` from W29, so the 3 Python labs stay live (their YAML `citadel_id` is now `python_data`). Module practice lists now skip archived worlds (`routers/learning.py`), and `test_learning_paths.py` was updated to match. Before the change, the real database had no progress, submissions, drafts or notes on any of the 14 questions. The OS track now has lessons only.

> **GenAI sweep (10 Dec 2026):** all 54 lessons checked in order on a fresh throwaway database, at 1440 px and 390 px. Every check was answered through the page and every lesson finished, so the unlock order works end to end. No element overflows, no flow label is too wide, and with the site's reduced-motion CSS forced on, nothing keeps animating. JavaScript motion (FlowDiagram) reads the reduced-motion setting and stops its loops; the simulators have no animation code. The five simulators were checked by eye at 390 px. Nothing needed fixing. Limit: the browser tool cannot switch the OS reduced-motion setting itself, so the CSS rules were forced on instead.

> **Status update (9 Dec 2026):** UI-0 to UI-4 are signed off and the System Design screen is done (its own docs-style page, UI_UX_PLAN decision #27). DSA (Sprint 6) is done except D5. Everything is in PR #1 (`feat/content-ui-redesign`), waiting for review. **Next:** answer the open questions in § 6, then run the content sprints one topic at a time: GenAI (Sprint 1) → OS (2A/2B) → Networking (3) → DBMS & SQL (4) → FastAPI & Infra (5) → System Design content (blueprint still to write). Sprint 0's renderer pieces get built inside the first sprint that needs them. The landing page (UI-6) comes after all of these.

> **Sequencing update (8 Dec 2026):** the owner decided to fix the UI foundation first. UI phases UI-0 → UI-4 in [`docs/ui/UI_UX_PLAN.md`](../ui/UI_UX_PLAN.md) run **before** content sprints; curriculum Sprint 0's renderer components are built inside UI-4. Product truth (audience, vocabulary, journey, ranks) is in [`/PRODUCT.md`](../../PRODUCT.md). After UI-4, content goes **one topic at a time** with deep research per topic. The first topic is the **Python-for-DSA ramp** (06_DSA_UPGRADE § 0).

Every sprint follows the approval loop in DIRECTIVE § 5: **blueprint → STOP → migration `--dry-run` → STOP → apply + build module by module (one commit per module) → verify (Definition of Done) → update this file → STOP.**

---

## 2. Concept Ownership Matrix

Each concept has **one home lesson**. Every other track links to it with `See also` and never re-teaches it. The validator should fail if two lessons declare `owns:` for the same concept key.

| Concept key | Home (owner) | Other tracks may only… |
| :--- | :--- | :--- |
| `http-versions` (HTTP/1.1 vs 2 vs 3/QUIC, head-of-line blocking) | **Networking M4** | FastAPI covers REST semantics, status codes, headers, and idempotency only, plus `See also` |
| `sse-websockets-long-polling` | **Networking M4** | GenAI M1 streaming (Tier C) → `See also` |
| `redis-caching-patterns` (cache-aside, write-through, eviction, stampede) | **DBMS M6** | FastAPI rate-limit storage → `See also` |
| `load-balancer-reverse-proxy-cdn` (mechanics) | **Networking M5** | System Design owns scale trade-offs; both cross-link |
| `sharding-read-replicas` (fundamentals) | **DBMS M6** | System Design owns distributed trade-offs; both cross-link |
| `sql-injection` | **DBMS M2** | FastAPI OWASP section → `See also` |
| `event-loop-mechanism` (asyncio, `epoll` readiness) | **OS M5** (mechanism) and **OS M4** (`select`/`poll`/`epoll`) | FastAPI owns the practical pitfall (`def` vs `async def`) |
| `cli-os-tools` (`ps/top/htop/kill/lsof/grep/journalctl/df/du/free/cron`) | **OS M6** | — |
| `cli-net-tools` (`curl/dig/ss/ssh/tcpdump/ping/traceroute`) | **Networking M2/M4** | OS M3 Sockets is a Tier C one-liner that links forward |
| `containers-orchestration-messaging-ci` (Docker, Kubernetes, Kafka, CI/CD) | **Infrastructure & Messaging** (new track, see § 5 D6) | FastAPI and System Design link only |
| `namespaces-cgroups` | **OS M6** (1 card) | Infra Docker lesson builds on it (`prereq`, earlier sprint) |
| `vector-stores-pgvector` | **GenAI M3** (concept) | DBMS → `See also` |
| `rate-limit-algorithms` (token bucket, sliding window) | **FastAPI** | Python OOP drill `rate-limiter-strategy-sliding-window` → `See also` |
| `idempotency-keys` | **FastAPI** | System Design payments → `See also` |
| `tls-handshake` | **Networking M5** | FastAPI auth → `See also` |
| `gil-free-threading` | **OS M5** | Python track → `See also` |

---

## 3. Turn 1 findings (repository reality, 7 Dec 2026)

These answer DIRECTIVE § 9 and come from reading the code, `content/`, and a **read-only copy** of the local SQLite database (`backend/patternforge.db` + WAL).

### 3.1 How things are modeled today

| Concept | Content source | Backend (FastAPI / SQLAlchemy) | Frontend |
| :--- | :--- | :--- | :--- |
| **Citadel** | `content/curriculum.json → citadels[]` (id, numeral, name, tagline, `tiers` = world-ID layout, `edges` = world→world map arrows) | **No table.** `citadel_id` is a plain string on `worlds`, `questions`, `learning_modules` | `frontend/src/lib/citadels.ts` imports `lib/curriculum.json` (a symlink to `content/curriculum.json`). Accents come from `PEAK_ACCENTS_*` and the `--accent-*` CSS variables |
| **World** | `curriculum.json → worlds[]` (int `id`, `slug`, `citadel_id`, `status`, `questions[]`) | `worlds` table (`id` int PK, `slug`, `citadel_id`, `status` = `live`/`coming_soon`) | Routes `/world/:id` and `/citadel/:id`. `WorldPage.tsx`, `CitadelSwitcher.tsx`, and the map read `tiers`/`edges` |
| **Problem (challenge)** | Index entry in `curriculum.json`, plus deep content in `content/questions/<NN-world>/<slug>.yaml` (`QuestionContent`, `backend/app/content_schema.py`) | `questions` table (`slug` PK, `world_id` FK, `citadel_id`, `runner_type`, `visualizer`, `content` JSON) | `/q/:slug` → `QuestionPage.tsx` |
| **Concept lesson** | `content/learning_paths.yaml → modules[].lessons[]` (`LessonBody`: situation, explanation, terms, worked example, second example (+ prompt), misconception, optional `visual`, ≥ 2 checks, sources, `stories[]`) | `learning_modules`, `lessons` (`content` JSON), `lesson_prerequisites` (lesson→lesson), `challenge_prerequisites` (question→lesson) | `/learn/:citadel` (`LearningPathPage.tsx`), `/lesson/:id` (`LessonPage.tsx`) |
| **User progress** | — | `student_progress`, `student_pitch_notes`, `student_drafts`, `student_submissions` (keyed `user_id` + `question_slug` FK), `student_lesson_progress` (`user_id` + `lesson_id` FK; `passed_checks`, `mastered`), `student_system_design_completion` (`user_id` + `assignment_id` string, **no FK**). Legacy pre-account tables `progress`, `pitch_notes`, `drafts`, `submissions` are still present | Some workspace state and UI preferences live only in `localStorage` |
| **System Design topics** | **In code, not content:** `frontend/src/lib/systemDesignData.ts` (124 KB) and `systemDesignAssignments.ts` (58 KB) | Only completion rows | `/system-design` |

**RLS:** none exists. The repo has no Supabase migrations or policies. `docs/PUBLIC_LAUNCH_AND_ACCOUNTS.md` states that ownership is enforced in the API from the verified JWT, and recommends RLS with a restricted role as defense in depth. Hosted mode has **not been deployed**, so there is no live Supabase schema to compare against. "Verify RLS parity" (DIRECTIVE § 3.4) therefore starts by **writing** the policies. See [00_FOUNDATION.md § 7](./00_FOUNDATION.md).

### 3.2 Current inventory (real counts)

`content/curriculum.json` and the local DB agree: **7 citadels · 42 worlds · 207 questions · 16 modules · 57 lessons · 33 challenge→lesson mappings**. System Design has 27 topics (in TypeScript). There are no ghost rows: every DB world and question is still in `curriculum.json`.

| Citadel id (keep) | Display name today | Worlds (id · slug · questions) | Qs | Lesson modules (lessons) |
| :--- | :--- | :--- | :---: | :--- |
| `dsa` | DSA Apex Mastery | W01 arrays-hashing 11 · W02 two-pointers 8 · W03 sliding-window 8 · W04 stack 8 · W05 binary-search 10 · W06 linked-lists 9 · W07 trees 12 · W08 heaps 7 · W09 backtracking 8 · W10 graphs 12 · W11 greedy-intervals 9 · W12 dynamic-programming 14 | 116 | `dsa-foundations` (5) |
| `python_data` | Practical Python, OOP & Pandas | W13 python-internals 6 · W14 oop-patterns 12 · W15 file-processing 5 · W16 practical-pandas 6 | 29 | `python-foundations` (2), `python-oop-pillars` (4), `python-design-patterns` (4) |
| `sql_dbms` | Database Systems & In-Memory Caching | W17 dbms-storage 1 · W18 sql-arena 3 · W22 indexing 3 · W23 normalization-views 3 · W24 analytical-sql 5 · W25 transactions-acid 3 · W39 redis-caching 2 | 20 | `db-foundations` (4), `db-queries-and-storage` (2), `db-data-correctness-and-storage` (3) |
| `os_concurrency` | OS, Concurrency, GIL & Async | W19 os-concurrency 3 · W26 concurrency-race-conditions 3 · W27 locks-deadlocks 3 · W28 gil-thread-pools 2 · W29 asyncio-event-loop 1 · W30 production-concurrency-boss 1 · W42 virtual-memory-paging 1 | 14 | `os-foundations` (4), `os-systems` (3), `os-coordination-and-io` (3) |
| `backend_apis` | FastAPI, HTTP Lifecycle & Auth | W20 backend-fastapi 3 · W31 auth-security 3 · W32 fastapi-pydantic 3 · W33 async-jobs-polling 2 · W34 redis-rate-limiter-boss 1 | 12 | `backend-web-basics` (2), `backend-devops-mental-models` (4) |
| `ai_resume` | GenAI Systems & Resume Defense | W21 ai-resume-defense 2 · W35 vector-dbs-rag 3 · W36 agents-langgraph 5 · W37 gepa-prompt-optimization 3 · W38 resume-defense-boss 1 | 14 | `ai-foundations` (5), `ai-internals-and-adaptation` (3), `ai-production-rag-and-evals` (4) |
| `computer_networking` | Computer Networking & Protocols | W40 dns-resolution 1 · W41 tcp-handshake 1 | 2 | `network-foundations` (5) |

Per-item Migration Tables live in each sprint blueprint.

**Learner data that archiving could touch** (local DB, 7 Dec 2026):
- `student_progress`: 3 rows, **all DSA** (`contains-duplicate`, `two-sum`, `valid-anagram`). Submissions: 50, drafts: 7, pitch notes: 2, **all DSA**. The legacy tables likewise hold no non-DSA rows.
- `student_lesson_progress`: 14 rows across 4 users, on `os-process`, `db-table`, `ai-model`, and the five `dsa-*` foundation lessons.
- **Conclusion:** no non-DSA *question* has learner data locally, so archiving those questions loses nothing. The lessons `os-process`, `db-table`, and `ai-model` **do** have progress rows, so they must be **migrated with an `old_id → new_id` map**, never dropped. The hosted database (not deployed) is out of scope until it exists.

### 3.3 Installed packages relevant to this plan (`frontend/package.json`)

- **Present:** `react-markdown` ^10.1, `remark-gfm` ^4.0, `@monaco-editor/react` ^4.7 / `monaco-editor` ^0.57, `motion` ^14.2, `gsap` ^3.15, `@radix-ui/react-dialog`, `react-router-dom` ^7.18, `@supabase/supabase-js`, plus an `overrides.dompurify` pin (3.4.17).
- **Absent:** `mermaid`, `@xyflow/react`, `@dbml/core`, `@electric-sql/pglite`, and any SQL, diagram, or schema-validation library (no `zod`).
- **Backend:** `pydantic` v2, `pyyaml`, `pandas`. The server SQL runner (`backend/app/runner/sql_runner.py`) uses an in-memory `sqlite3`, which is separate from the app DB but **server-side**, and it is disabled in hosted mode.
- **Agent rules and skills:** the repo uses **`.agents/`** (plural), not `.agent/`. There are 5 rules in `.agents/rules/` (01 design invariants … 05 frontend QA gate) and 5 skills in `.agents/skills/` (`anti-slop-ui-director`, `apex-checkpoint-executor`, `apex-digestible-ux`, `apex-story-and-curriculum`, vendored `stageshow`). There is no `workflows/` folder. Proposed new rules and skills are listed in [PEDAGOGY_GUIDE.md § 9](./PEDAGOGY_GUIDE.md); none have been created.

### 3.4 Seed and migration scripts: are they idempotent?

| Mechanism | What it does | Idempotent? |
| :--- | :--- | :--- |
| `backend/app/services/content_loader.py → sync_content` (runs on **every startup**) | Upserts worlds and questions from `curriculum.json` plus per-question YAML. YAML is found by `NN-world/slug.yaml` with a glob fallback; several files sit in a folder that doesn't match their world, e.g. `18-sql-arena/sql-second-highest-salary.yaml` belongs to W24 | **Upserts: yes. Removals: no.** A world or question deleted from `curriculum.json` stays in the DB as a ghost row with status `live`. There is no archive concept |
| `backend/app/services/learning_paths.py → sync_learning_paths` | Validates the DAG (unknown refs, cycles, duplicates), upserts modules and lessons, then **deletes and rebuilds** `lesson_prerequisites` and `challenge_prerequisites` | **Edges: yes.** **Lessons and modules: removals leave ghosts.** Progress rows are never touched |
| `backend/app/services/backup_manager.py` | JSON dump and restore of user tables. Auto-restores on start when `progress` is empty | Not a seed. `REVIEW.md` M1/M2 report lossy restore paths; this is unverified since the 6 Nov review |
| `scripts/inject_*.py`, `scripts/data_batch4*.py` | One-off generators that wrote YAML during earlier phases | Historical. **Not** part of the seed path |
| `scripts/validate_content.py` | Runs every reference solution and drill against its tests | Validator, not a seed |

So the "two runs give identical state" rule (DIRECTIVE § 3.5) already holds for upserts. It fails for anything that is removed. Sprint 0 adds an explicit `archived` state and a removal pass (see 00_FOUNDATION § 6).

### 3.5 What breaks if old worlds are archived (removed from `curriculum.json`)

| Layer | Breakage |
| :--- | :--- |
| **FKs** | `questions.world_id → worlds.id`. `student_progress / student_pitch_notes / student_drafts / student_submissions .question_slug → questions.slug`. `challenge_prerequisites.(question_slug, lesson_id)`. `lessons.module_id`, `lesson_prerequisites.*`, `student_lesson_progress.lesson_id → lessons.id`. Deleting a parent row with progress either fails (if FK enforcement is on) or orphans the rows. `db.py` doesn't visibly set `PRAGMA foreign_keys=ON`; **verify** |
| **Ghost rows** | `/api/worlds` (`routers/worlds.py`) lists **every** DB world with no `status` filter. A world removed from JSON keeps appearing |
| **Map layout** | `citadels[].tiers` and `.edges` hold world IDs (e.g. `ai_resume` tiers `[[21],[35,36],[37],[38]]`, edges `35→37, 36→37, 37→38`). Removing W37/W38 without editing these leaves dangling nodes and arrows in `CitadelSwitcher` and the map |
| **Challenge mappings** | `learning_paths.yaml → challenges[]` references slugs (e.g. `llm-judge-eval-harness` in W37). `sync_learning_paths` raises `ValueError` for an unknown slug **only if the DB row is gone**. Ghost rows hide the error |
| **Routes** | `/world/:id`, `/q/:slug`, `/lesson/:id`, `/learn/:citadel`, `/citadel/:id`. Old links and bookmarks 404 unless redirected. Route table: verify in `frontend/src/main.tsx` |
| **Hardcoded counters** (must become derived) | `TopBarHUD.tsx:33` fallback `207`. `lib/userStats.ts:34,51` fallback `193`. `StatsPage.tsx:244` fallback `57` lessons. `StudyNavigation.tsx:37` "42 worlds, 57 lessons, and 27 System Design topics". `lib/citadels.ts:104` "115 trace-backed DSA patterns". `curriculum.json` DSA tagline "12 Worlds · 115 Core Patterns" (actual: 116). `README.md` counts |
| **Backups** | `backup_manager` restore re-inserts rows keyed by slug and lesson ID. Restoring an old backup after archiving needs the alias map, or rows will fail on FKs |
| **Search** | `CommandPalette.tsx` indexes questions and topics from the local data. Archived items must be filtered out |
| **Tests** | `backend/tests/test_learning_paths.py` and `test_api.py` assert specific IDs and counts. Update them in the same commit as the migration |

### 3.6 Recommended integration path: PGlite and DBML (decided in principle, built in Sprints 0 and 4)

**PGlite (Sprint 4 SQL runner)**
1. Add `@electric-sql/pglite` (pin the exact version at install time; 0.4.x was current when this was written). Create `frontend/src/features/sql-arena/pglite.worker.ts` using the `worker({ init })` helper from `@electric-sql/pglite/worker`. The UI talks to it through `PGliteWorker`, so Postgres never runs on the UI thread.
2. Use an **in-memory** instance per exercise (no `idb://` persistence). Each problem gets a fresh database: run the schema and the visible dataset → run the learner's SQL → reset → run the hidden dataset(s). Use the plain dedicated-worker pattern; multi-tab leader election isn't needed for throwaway databases.
3. Vite config: `optimizeDeps.exclude: ['@electric-sql/pglite']` and `worker.format: 'es'`, as in PGlite's bundler notes. Load lazily with `import()` only on SQL routes so the WASM (about 3–4 MB gzipped) stays out of the main bundle.
4. Grade in the worker: compare result sets as multisets after normalizing column order and types (order-insensitive unless the problem declares `ordered: true`). Add a statement timeout and a row cap, and reject multi-statement DDL outside the sandbox schema.
5. Hidden datasets ship to the client, so they are **best-effort anti-hardcoding, not security** (DIRECTIVE § 1.5). Server-side grading is a later upgrade.

**`@dbml/core` → React Flow**
1. Add `@dbml/core` and `@xyflow/react` (12.x). Parse **at build/validate time** with `Parser.parse(dbml, 'dbmlv2')` (verify the parser name for the installed major version, since @dbml/core is now on 6.x). Then emit a small normalized JSON (`tables[]`, `columns[]`, `refs[]`) next to the content file. This keeps the parser (a large ANTLR bundle) out of the browser and lets `validate-curriculum.ts` reject invalid DBML.
2. Render with custom `TableNode` and `RelationEdge` components that are defined **at module scope**. The container gets an explicit height, and the app imports `@xyflow/react/dist/style.css`. Use deterministic layout from stored positions, or a small layered layout computed at build time, so there's no runtime layout dependency.
3. FK edges show cardinality as **labels and markers**, never color alone.

---

## 4. Track order (used by the cross-track `prereqs` rule)

`foundation (0) → genai (1) → os (2) → networking (3) → dbms (4) → backend (5) → infra (5) → dsa (6)`. The tracks `python` and `system_design` are unscheduled (see § 5 D7).

A lesson's `prereqs` may point only to its own track or to a track **earlier** in this list. Existing cross-track edges that already satisfy this: `db-isolation → os-race`, `db-pages → os-files`, `backend-http → net-client-server`.

> **Watch-out:** this is the *authoring* order, not necessarily the best *learner* order. GenAI comes first, so no GenAI lesson can require an OS, networking, or DB concept; those can only be `See also`. If that hurts teaching, change the order in this table before Sprint 1, and the validator will read it from here (`TRACK_ORDER` constant).

---

## 5. Decisions & deviations (owner should confirm)

| # | Topic | Directive says | Repository reality | Proposed resolution |
| :--- | :--- | :--- | :--- | :--- |
| D1 | Theme | "Extract existing obsidian / carbon-glass / emerald / amber tokens" | **Runtime `frontend/src/index.css` (7 Dec) is obsidian `#070908` / `#0F1311` with emerald `#00F59B` and amber `#F59E0B`. But `DESIGN.md`, `AGENTS.md`, `.clinerules`, and `.agents/rules/01` still describe *Cobalt Studio* (`#101522` / `#315EFB`).** | Diagrams use the **runtime tokens** (map in PEDAGOGY_GUIDE § 6). The design docs are flagged for the later UI pass and not rewritten here |
| D2 | Rules folder | `.agent/rules|workflows|skills` | `.agents/` exists; no `workflows/` | Follow `.agents/`. New proposals go there once approved |
| D3 | IDs | `old_id → new_id` map preferred | Lesson IDs are FK targets for progress; 3 non-DSA lessons have progress | New ID scheme `<track>-m<N>-<slug>` + `content/aliases.yaml` (old → new). The seed rewrites progress FKs through the alias map in a transaction, and old URLs redirect |
| D4 | Citadel IDs | — | Used in routes (`/citadel/ai_resume`), the DB, and accents | **Keep IDs** and change display names only (e.g. `ai_resume` → "GenAI Systems") to avoid route and FK churn |
| D5 | Tier caps | Tier A ≤ 4 per track | OS has 5 Tier-A-worthy items (race, producer-consumer, deadlock, round robin, page faults) | Tier B may optionally carry a simulator (Tier B's list is a minimum, not a maximum). Round Robin becomes **Tier B + simulator** |
| D6 | Infra home | "dedicated Infrastructure & Messaging module/track" | 4 DevOps lessons live in `backend_apis → backend-devops-mental-models` | New track/citadel `infra_messaging` so its counters and progress are separate. The 4 lessons migrate (no progress rows exist on them) |
| D7 | Unscheduled tracks | Roadmap has no Python or System Design sprint | `python_data` has 29 questions and 10 lessons. System Design has 27 topics **in TypeScript** (breaks "single source of truth") | Out of scope for v3. Python keeps the existing flow; GIL/free-threading moves to OS M5 (ownership). Recommend a later **Sprint 7: System Design content extraction** to `content/system_design/` |
| D8 | Named incidents | Never fabricate named-company incidents | Many `stories[]` (StoryDeck) and `docs/rfc/W*.md` use named companies (e.g. "Swiggy … cutover failure") with no citation | Every migrated scenario defaults to `label: illustrative` with names removed unless a public postmortem is cited. The validator enforces this |
| D9 | Validator language | `scripts/validate-curriculum.ts` | Existing validator is Python (`scripts/validate_content.py`) | Keep both: TS for curriculum (Mermaid, DBML, tiers, prereqs, flashcards); Python for runnable question solutions. CI runs both |
| D10 | Schema source | "typed content files" | Pydantic schemas in the backend | One **Zod** schema (`content/schema/`) → JSON Schema export → the backend validates the seed against that JSON Schema. No hand-mirrored Pydantic copy, so they can't drift |
| D11 | Turn 1 read-only / branch | "Confirm working tree is clean, create a branch" | This session can't run git on your machine | **Not done.** Before Sprint 0: `git status`, then `git switch -c curriculum/sprint-0-foundation` |
| D12 | Coding questions outside DSA/SQL | Mission: "without … grinding artificial coding puzzles outside DSA/SQL"; OS: "no coding puzzles in this track"; Sprint 5: "rate-limit algorithms before the Redis implementation" | 91 non-DSA questions exist, most are Python labs | **Archive puzzles** that re-implement what a lesson/simulator now teaches. **Keep realistic build labs** as optional practice *after* their concept lesson. OS has no labs at all (directive); the three Python-runtime OS questions move to `python_data` if approved |

---

## 6. Open questions for approval (before Sprint 0)

1. Approve the **content schema** and **ID scheme** in PEDAGOGY_GUIDE § 2–3 (YAML files validated by Zod; IDs `<track>-m<N>-<slug>`)?
2. Approve **D1** (diagram tokens from runtime `index.css`, design-doc cleanup deferred to the UI pass)?
3. Approve **D5** (Tier B may include an optional simulator)?
4. Approve **D6** (new `infra_messaging` citadel) or keep Infra as a module under `backend_apis`?
5. Confirm the **track order** in § 4 (GenAI before OS/Networking/DBMS means GenAI can't require them)?
6. Tier A candidates per track (listed in each blueprint), up to 4 each?
7. Approve **D12** (archive puzzles, keep build labs) for the non-DSA/SQL tracks?

### Later product feature: goal → daily plan

Optional goal (target role, interview style, deadline, hours per day; **no company picker**) produces a week-by-week route over the prerequisite graph plus a daily plan balanced across tracks. Spec in [UI_UX_PLAN § 3.8](../ui/UI_UX_PLAN.md). Built after the GenAI, OS and DSA content sprints so it has enough lessons to plan over.

### Projected counts after all sprints (if every proposal is approved)

| Track | Questions now → after | Concept lessons now → after (planned) |
| :--- | :--- | :--- |
| DSA | 116 → 116 | 5 → 5 (Sprint 6 adds Solution Ladders, not lessons) |
| GenAI (`ai_resume`) | 14 → 11 | 12 → 27 |
| OS & Linux (`os_concurrency`) | 14 → 0 (3 moved to Python, 11 archived: done 10 Dec 2026) | 10 → 54 |
| Networking | 2 → 0 | 5 → 35 |
| DBMS & SQL (`sql_dbms`) | 20 → 15 kept (13 SQL problems on PGlite + 2 caching labs); the arena grows to 22 M2/M3 problems plus the M5/M6 problems once new ones are authored | 9 → 35 |
| Backend (`backend_apis`) | 12 → 6 labs | 6 → 28 (the 4 DevOps lessons move to Infra) |
| Infra (`infra_messaging`, new) | 0 → 0 | 0 → 11 (4 migrated) |
| Python (`python_data`, unscheduled) | 29 → 32 (+3 from OS) | 10 → 10 |

These are planning targets from the blueprints' lesson tables. Real counters are always derived from active rows.

---

## 7. History (condensed from deleted phase docs)

- **Oct 2026:** PatternForge DSA. 12 worlds, then 6 citadels (milestones 1–14, phases A–F).
- **Nov 2026:** concept-lesson graph. Phase 1: 8 lessons (OS/DB pilot). Phase 2: 22 lessons (+Networks, Backend, Python, AI). Phase 3: 28 lessons (semaphore, files, async, normalization, isolation, pages).
- **Nov–Dec 2026:** Unified Learning Blueprint checkpoints 1–9: StoryDeck on all 198→207 questions, `dsa-foundations`, LLD track (57 lessons, 27 System Design topics), AI track. Checkpoint 8 is recorded as "Completed (Ready to Commit)" with no commit hash; **verify in git**.
- **7 Dec 2026:** Directive v3 adopted; this folder created. Product/UI checkpoint history stays in [`../APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md`](../APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md).

## 8. Document map

| Need | Read |
| :--- | :--- |
| What to do next, status, ownership | this file |
| How a lesson is shaped, validated, themed | [PEDAGOGY_GUIDE.md](./PEDAGOGY_GUIDE.md) |
| A sprint's scope, tiers, migration, sources | `00_…06_*.md` in this folder |
| Original brief | [DIRECTIVE_V3.md](./DIRECTIVE_V3.md) |
| Topic study notes (reference, not rendered) | `docs/references/*_NOTES.md` |
| Per-world motion-graphic RFCs (legacy, being re-scoped) | `docs/rfc/W*.md` |
| Product truth (audience, vocabulary, journey, ranks) | [`/PRODUCT.md`](../../PRODUCT.md) |
| UI/UX plan, audit, skills-per-job, UI phases | [`docs/ui/UI_UX_PLAN.md`](../ui/UI_UX_PLAN.md) |
| UI/visual contract (to be rewritten in UI-1/UI-2) | `DESIGN.md`, `UX-CONTRACT.md`, `.agents/rules/` |
| Question YAML format (DSA and runnable problems) | `docs/CONTENT_GUIDE.md` |

### Deleted on 7 Dec 2026 (superseded by this folder)

Removed with `scripts/delete_stale_docs.sh` (`git rm`, so they're recoverable from history). Their useful facts are kept in § 3 (inventory), § 7 (history), or the sprint blueprints.

| File | Why it was stale |
| :--- | :--- |
| `PLAN.md` | Oct 2026 "cosmic void" transformation plan; 193-lesson baseline; superseded twice (Unified Blueprint, then v3) |
| `MASTER_PLAN.md` (repo root) | shadcn/Aceternity component shortlist and the 3-step question plan, already shipped; name clashed with this file |
| `BUILD_TRACKER.md` | Milestones 1–14 and phases A–F (115/154 lessons); condensed into § 7 |
| `DESIGN_AND_CURRICULUM_PLAN.md`, `docs/CITADEL_MASTER_SPEC.md` | 6-citadel expansion spec (stone/ivory/carbon UI), completed long ago |
| `docs/SPEC.md` | Original single-user 115-question DSA spec |
| `APEXCALIBER_FULL_TRANSFORMATION_PLAN.md`, `docs/RFC_MASTER_PEDAGOGICAL_SPEC_ALL_CITADELS.md`, `docs/GPT6_PLAN_REVIEW.md` | Previous all-citadel pedagogy architecture and its review; replaced by PEDAGOGY_GUIDE and the sprint blueprints |
| `APEXCALIBER_ALL_CITADELS_RESEARCH_PROMPT.md`, `APEXCALIBER_MASTER_RESEARCH_AND_CURRICULUM_PROMPT.md` | One-off prompts written for other AI tools (198-question inventory) |
| `docs/RFC_W17_HTTP_LIFECYCLE_SPEC.md` | "World 17 = HTTP" spec; W17 is actually Disk Storage, and HTTP is now planned in 03/05 |
| `docs/BEGINNER_SYLLABUS_REBUILD_REVIEW.md`, `docs/BEGINNER_FIRST_PRODUCT_AND_CURRICULUM_PLAN.md` | Syllabus proposals now formalized in v3 |
| `docs/PHASE1_…`, `docs/PHASE2_…`, `docs/PHASE3_…` | Status reports for 8 / 22 / 28 lessons; condensed into § 7 |
| `AI_ENGINEER_MASTERY_BLUEPRINT.md` | Folded into [01_GENAI.md](./01_GENAI.md) § 6 |
| `docs/rfc/W37_PROMPT_OPTIMIZER.md`, `docs/rfc/W38_RESUME_GRILL.md` | Worlds archived in Sprint 1. The `/resume-grill` page has its own data (`resumeDefenseData.ts`) |

### Left for the UI pass (not touched)

`DESIGN.md`, `UX-CONTRACT.md`, `.clinerules`, `.agents/rules/01–05`, `docs/APEXCALIBER_DESIGN_SYSTEM.md`, `docs/APEXCALIBER_UI_UX_AUDIT.md`, `docs/APEXCALIBER_FRONTEND_CHANGELOG.md`, `docs/DARK_UI_DESIGN_REVIEW.md`, `docs/INTERIOR_REDESIGN_PROPOSAL.md`, `docs/FRONTEND_DESIGN_AUDIT_AND_PLAN.md` (self-declared superseded by the UI/UX audit), `docs/ANTIGRAVITY_MOTION_LEARNING_REDESIGN.md`, `docs/QUESTION_UX_REDESIGN.md`, `docs/VISUALIZER_DESIGN.md`, `docs/design-concepts/README.md`, and `frontend/DESIGN_REFERENCES.md` (describes the obsolete stone/ivory/carbon palette). These describe several visual eras (Cobalt in docs, obsidian/emerald in runtime CSS). Reconcile or delete them when the UI direction is decided. `REVIEW.md` (6 Nov security review) is kept because its runner/CSRF/backup findings may still be open.
