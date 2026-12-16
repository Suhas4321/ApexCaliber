# Sprint 7: Resume & Interview track

> **Status:** blueprint **drafted 14 Dec 2026, waiting for owner approval** (§ 9). Nothing is built. No lesson text is in this file.
> **Track:** `resume` · **Citadel ID:** `interview_prep` (new; see § 7) · display name **"Resume & Interview"**.
> **What it is:** a personal study track that teaches the *interview layer*: how a principal-level interviewer digs into a resume keyword, how to answer, and the questions that come up in almost every interview. It does **not** re-teach concepts that already have a home lesson (§ 3); it links to them.
> **Teaching method:** the arc and psychology rules of [01_GENAI.md § 2](./01_GENAI.md) and [PEDAGOGY_GUIDE.md](./PEDAGOGY_GUIDE.md). Step 7 of the arc here is **"What they ask next"** (the schema already has this reveal).

## 0. Guardrails

1. **Personal-use track (owner decision, 14 Dec 2026).** The app is not deployed publicly for now. Lessons in this track may use the owner's real work, because they are study material for the owner. **Before any public deploy the whole `content/resume/` folder is removed** (or replaced by a generic version). This blueprint stays generic so it is safe in a public repository.
2. **Git safety.** The GitHub repository is **public**. Because lessons contain personal and employer-related facts, `content/resume/` must stay out of git: add it to `.git/info/exclude` before the first lesson file is created (the same way `private/` is excluded). Consequence: no commit history for these files, so keep a manual backup copy. Never `git add` the folder, never copy `private/interview-prep/` text into `docs/`.
3. **Honesty.** Only facts the owner confirmed (source of truth: `private/interview-prep/01-facts.md`). No invented numbers. Employer-confidential details (exact screen inputs) are described only as "the screen's structure and element metadata". General explanations are labelled "in general".
4. **One home per concept.** If a concept has a home lesson (§ 3), the interview lesson shows the *question ladder* and links with `See also`. The validator's `owns:` rule applies.
5. **Teaching style.** Short sentences, max 3 per paragraph, every term explained before use, unique hook per lesson, documentation-only IPs and domains, predict questions that stand alone. No coding puzzles (this track teaches by question ladders, tables and flows). Tier A (simulator) is used at most twice (§ 6).
6. **The old Resume Grill is retired** (§ 8): its checks reward invented claims.

## 1. Source material (already written, private)

| File | Used for |
| :--- | :--- |
| `private/interview-prep/01-facts.md` | what is true; answers must not exceed it |
| `private/interview-prep/02-about-me.md` | the story, timeline, fix list |
| `private/interview-prep/03-interview-prep.md` | question ladders for the Drizz work, projects, fundamentals, system design, behavioural |
| `private/interview-prep/04-celery-concurrency-papers-common-questions.md` | Celery and RQ, concurrency family, GEPA and LLEGO papers, common HR questions |
| `private/interview-prep/05-introductions-rag-evals-and-skill-drills.md` | introductions, builder-style RAG answers, precision and recall, skill drills |

## 2. Track outline (8 modules, 36 lessons)

Levels as in the other tracks: `starter`, `builder`, `interview`. ★ = fast track (see § 5). Tier B unless marked.

### M0 · How interviews work (4)
| Id (slug) | Title | Tier | ★ | Source |
| :--- | :--- | :--- | :--- | :--- |
| `interview-map` | The rounds, and what each one is testing | C | ★ | 04 Part D.1 |
| `how-interviewers-dig` | Every word on your resume is a door | B | ★ | 03 Part 0, Part 15 |
| `answer-shape` | Problem, what I did, trade-off, result (and STAR) | B | ★ | 03 Part 0 |
| `defend-your-resume` | Say only what you can defend three levels deep | B | ★ | 01 § 3, 03 Part 13 |

### M1 · Introduce yourself (4)
| Id | Title | Tier | ★ | Source |
| :--- | :--- | :--- | :--- | :--- |
| `intro-shape` | The five boxes: who, proof, proof, projects, next | B | ★ | 05 Part 1.1 to 1.3 |
| `intro-versions` | 30-second, 75-second and project-led versions | B | ★ | 05 Part 1.4 to 1.7 |
| `what-kind-of-developer` | "What kind of developer are you?" | C | ★ | 05 Part 1.8 |
| `walk-me-through-resume` | Walk me through your resume, and adapt to the company | C |  | 05 Part 1.9, 1.10 |

### M2 · Databases from your resume (5)
| Id | Title | Tier | ★ | Home lesson to link | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `indexes-ladder` | "Tell me about indexes": four levels deep | B | ★ | `dbms-m5-*` (B-tree, types) | 05 Part 4.1 |
| `schema-critique` | Defend your own schema: UUIDs, enums, JSONB, soft delete, denormalising | B |  | `dbms-m4-*` | 03 Part 3.3 |
| `migration-dual-write` | Moving databases safely: dual-write, backfill, cutover | B | ★ | `dbms-m8-*` | 03 Part 3.4 |
| `orm-and-migrations` | Repository layer, N+1, pooling, Alembic | C |  | `backend-m5-session-per-request` | 03 Part 3.5, 3.6 |
| `dynamodb-vs-postgres` | Why DynamoDB did not fit, and when it does | C |  | `dbms-m8-*` | 03 Part 3.2 |

### M3 · Concurrency and queues (5)
| Id | Title | Tier | ★ | Home lesson to link | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `concurrency-family` | Concurrency, parallelism, synchronization, async: one family | B | ★ | `os-m3-*` | 04 Part B.1 |
| `threads-processes-asyncio` | Pick the tool: threads, processes or asyncio (and the GIL) | B | ★ | `os-m5-*` (event loop) | 04 Part B.3, B.8, B.9 |
| `locks-and-deadlock` | Locks, semaphores, queues, and how deadlock happens | B |  | `os-m3-*` | 04 Part B.5, B.6 |
| `celery-inside` | How Celery really delivers a task | B | ★ | (Infra, later) | 04 Part A |
| `retries-and-rate-limits` | Backoff with jitter, token bucket, idempotency | B |  | `backend-*` | 03 Part 9, 04 Part A.3 |

### M4 · AI systems, the builder's answers (6)
| Id | Title | Tier | ★ | Home lesson to link | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `rag-production-answers` | "Build RAG in production": reader answer vs builder answer | B | ★ | `genai-m5-*` | 05 Part 2 |
| `rag-wrong-answers` | Confident but wrong: retrieval failure or generation failure? | B | ★ | `genai-m5-*`, `genai-m7-*` | 05 Part 2.2 |
| `precision-recall` | Precision and recall, with the arithmetic | **A** | ★ | `genai-m7-*` (evals) | 05 Part 3 |
| `retrieval-metrics` | Recall@k, MRR and nDCG on one worked query | B |  | `genai-m7-*` | 05 Part 3.3 to 3.5 |
| `judge-and-cache` | LLM-as-judge, caching, and the precision of a cache hit | B |  | `genai-m7-*`, `genai-m9-*` | 03 Part 4, 05 Part 3.8 |
| `cost-latency-10x` | Traffic grew 10 times: profile first | C |  | `genai-m9-*` | 05 Part 2.3 |

### M5 · Papers you should be able to explain (4)
| Id | Title | Tier | ★ | Source |
| :--- | :--- | :--- | :--- | :--- |
| `gepa-paper` | GEPA in two minutes: reflection plus Pareto selection | **A** | ★ | 04 Part C.1 |
| `llego-paper` | LLEGO: letting an LLM do crossover and mutation | B |  | 04 Part C.2 |
| `evolutionary-llm-search` | EvoPrompt, Promptbreeder, FunSearch, AlphaEvolve | C |  | 04 Part C.3 |
| `explain-a-paper` | How to explain any paper in two minutes | C | ★ | 04 Part C.1.5 |

### M6 · HR and behavioural questions (5)
| Id | Title | Tier | ★ | Source |
| :--- | :--- | :--- | :--- | :--- |
| `why-this-role` | Why this role, why this company, why hire you | B | ★ | 04 Part D.2 |
| `leaving-and-gaps` | Why you left, and the gap | C | ★ | 03 Part 1.4, 1.5 |
| `salary-notice-offers` | Salary, notice period, other offers, relocation | C |  | 04 Part D.2 |
| `behavioural-stories` | Eleven stories, one shape | B | ★ | 04 Part D.3 |
| `do-you-use-ai` | "Do you use AI to code?" and other 2026 questions | C |  | 04 Part D.4 |

### M7 · Defend the skills on your list (3)
| Id | Title | Tier | ★ | Source |
| :--- | :--- | :--- | :--- | :--- |
| `docker-cicd-basics` | Docker and CI/CD: two basic questions each | C |  | 05 Part 4.4 |
| `ai-tools-basics` | LangChain, LiteLLM, vector databases, OCR | C |  | 05 Part 4.5 |
| `languages-and-frameworks` | Java, C++, Django, Flask, Redis, REST, pytest | C |  | 05 Part 4.6, 4.7 |

Totals: 36 lessons, 20 fast track (★), 2 Tier A, 21 Tier B, 13 Tier C. Tier A is within the limit of 4 per track.

## 3. Concept ownership (no re-teaching)

| Concept | Home | This track does |
| :--- | :--- | :--- |
| B-tree and index types | DBMS M5 | question ladder and interview traps only |
| Isolation levels, MVCC, ACID | DBMS M7 | `See also` |
| Event loop mechanism, deadlock mechanism, processes vs threads | OS M3 to M5 | the interview family of terms and when-to-use table |
| RAG pipeline, chunking, hybrid search, reranking | GenAI M5 | builder-versus-reader answers and the debugging order |
| Evals, precision and recall, LLM-as-judge, RAG metrics | GenAI M7 | the arithmetic as a Tier A drill, plus mapping to the owner's own work |
| Celery, RQ, task queues | Infrastructure & Messaging (Sprint 5, not yet written) | **owns** the Celery delivery lesson until Infra lands, then moves to `See also` |
| GEPA, LLEGO, evolutionary prompt search | none (GEPA practice chapter W37 was retired) | **owns** M5 |
| Self-introduction, STAR, HR questions | none (GenAI M11 has only two Tier C cards) | **owns** M1 and M6 |

GenAI M11 ("Getting hired") overlaps with M0, M1 and M6. When this track is approved, M11's two lessons get `See also` links here and stay as they are.

## 4. Lesson shape

Each lesson uses the existing v3 schema (`backend/app/curriculum_schema.py`) with no new fields:
- `question` (the hook): a realistic interviewer question, never a shared opener.
- `idea`, `analogy`, `example` as in other tracks.
- **`interview` block** (the heart of this track): `weak` (the reader answer), `strong` (the builder answer), `next` (the "What they ask next" cross-questions with answers), one per level.
- `check`: predict-the-answer questions that stand alone.
- `resources`: at most 2; primary sources first (the GEPA paper, the LLEGO paper, the PostgreSQL docs, the Celery docs).
- `legacy_ids`: none.
- Personal facts appear in `example` as the owner's own story, marked in the lesson text as "from your work" so they are easy to strip before a public deploy. A grep for the marker is the removal check (§ 10).

## 5. Fast track

20 lessons, marked ★ in § 2: all of M0, the first three of M1, indexes and migration (M2), concurrency, threads-processes-asyncio and Celery (M3), the three RAG and precision lessons (M4), GEPA and explain-a-paper (M5), and three of M6. They cover the questions asked in nearly every interview. Read in order, about three hours.

## 6. Simulators (Tier A)

1. **`PrecisionRecallDrill`** for `precision-recall`: a ranked list of eight results with a hidden "relevant" set; the learner moves the cut-off k and watches precision, recall, F1 and the confusion counts change. Pure logic file plus test (arithmetic checked against the worked example in `05` Part 3.3, which is also unit-tested). One accent colour, state never by colour alone.
2. **`GepaLoopStepper`** for `gepa-paper`: five fixed steps (select, reflect, mutate, minibatch gate, add to pool) with a Pareto-front table over four candidates and six examples. All numbers are labelled illustrative; the dominance logic is real and tested.
Both register through the three one-line edits described in `04_DBMS_WORKER_BRIEF.md` § 4. If scope has to shrink, build neither and demote both lessons to Tier B.

## 7. Registration (what changes outside `content/resume/`)

1. `content/resume/track.yaml` (modules, positions, cue cards). The loader globs `content/*/track.yaml`, so no loader change is needed.
2. `frontend/src/lib/citadels.ts`: add `interview_prep` (icon, accents) next to `ai_resume`. `components/CitadelIcon.tsx` gets one icon. Decision Q2 (§ 9) is whether to reuse `ai_resume` instead.
3. Track order in [MASTER_PLAN § 4](./MASTER_PLAN.md): the new track goes **last**, after System Design.
4. Prereqs only point to tracks earlier in the order (the cross-track rule), so `See also` links go from this track backward, never the other way.
5. Backend tests that hard-code lesson counts (`test_learning_paths.py` and others) need the new totals. Because the folder is excluded from git, those counts will differ from a fresh clone: the tests must read counts from the content folders, or the exclusion must be lifted for CI. (Open point, Q3.)

## 8. Retiring the old Resume Grill

- Today: W38 (`resume-bullet-architecture-grill`, spec `docs/rfc/W38_RESUME_GRILL.md`), plus `frontend/src/lib/resumeDefenseData.ts`, and `PRODUCT.md` § "What is private".
- Problem: its evaluator passes only answers with invented metrics (91%, 25x, `pgbouncer`, `asyncio.Semaphore(25)`, single-flight lock). Those claims are not true of the owner's work and were removed from the resume.
- Plan (needs owner yes, separate step): archive W38 with `status: archived` (no rows deleted, same as the OS worlds), mark the RFC "superseded by 07", and update `PRODUCT.md` to say the private tool is now this track. No code change until then.

## 9. Open decisions for the owner

| # | Question | Recommendation |
| :--- | :--- | :--- |
| Q1 | Approve the module list in § 2 (36 lessons, 20 fast track)? | Yes. Start with M0 and M1, then the rest of the fast track (20), then the others. |
| Q2 | New citadel id `interview_prep`, or reuse `ai_resume`? | New id: GenAI already uses `ai_resume`. |
| Q3 | Keep `content/resume/` out of git (safe, no history) or in git on a branch that is never pushed? | Out of git, with a weekly copy to a backup folder. |
| Q4 | Retire W38 Resume Grill as in § 8? | Yes, after M0 and M1 exist. |
| Q5 | Who builds the lessons? | Claude writes M0 and M1 first (small, sets the style), then hands briefs to Antigravity for the rest when it has quota. Claude reviews each module. |

## 10. Build plan and gates

Follows the approval loop: **blueprint (this file) → STOP (owner approval) → dry run of the track registration on a copy of the real database → STOP → build module by module, one commit per module (or one local backup per module while excluded from git) → verify → update this file and `MASTER_PLAN` → STOP.**

1. Add `content/resume/` to `.git/info/exclude`. Create `track.yaml` with M0 and M1 only.
2. Write M0 (4 lessons) and M1 (4 lessons) from private files `03` and `05`. Run `scripts/validate_curriculum.py`, `scripts/prose_check.py`, the backend tests.
3. Dry run on a copy of `backend/patternforge.db` (never the real one): the track appears, no other lessons change.
4. Owner reads M0 and M1. Then M2 to M7, in that order.
5. Before any public deploy: delete `content/resume/`, run `grep -rn "from your work" content/` to confirm nothing personal is left, and apply decision Q4 if not already done.

## 11. Status

| Date | Step |
| :--- | :--- |
| 14 Dec 2026 | Blueprint drafted by Claude. Waiting for owner approval of § 9. |
| 14 Dec 2026 | Owner approved Q1 to Q5. All 36 lessons built (M0 to M7). Simulators not built: `precision-recall` and `gepa-paper` are Tier B. Waiting for owner review. |
