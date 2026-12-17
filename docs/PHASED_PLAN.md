# ApexCaliber: phased plan for the next stage

Copied on 16 Dec 2026 from the Claude Doc "ApexCaliber: phased plan for the next stage"
(https://claude.ai/artifact/J44gPQXTuV9xjqQxd3U46V).
The doc stays the working copy; this file is here so a reviewer can check each pull request
against the plan. The plan text below is unchanged except that the phase-order chart is written
out as a list. "Status on 16 Dec 2026" at the end is new and is the only part not in the doc.

## Summary

I recommend eight phases, starting with a short proof that the tracer can follow async,
streaming, threaded and FastAPI code, because every other ask rests on it. Nothing is built
until you approve a phase, and each phase lands on its own branch with a pull request.

1. **Decide and prove the tracer:** settle the open decisions and run a small spike on the hard cases.
2. **Fast track, levels and roadmap:** mostly UI over data the lessons already have.
3. **Trace engine v2:** one tracer for lesson code and learner code, with a picture of where the code breaks.
4. **Safe place to run learner code:** Python in the learner's browser, so tracing works on the hosted site.
5. **Lesson format v3.1:** a scenario solved and traced, then a different scenario to practise.
6. **Backend track with real FastAPI:** the 29 planned lessons, real FastAPI labs and the streaming incident.
7. **Gen AI incidents and integration projects:** the three LearnTube incidents, three new ones, and four build projects.
8. **Retrofit, then Infra and new tracks:** existing lessons and practicals track by track, DBMS's 16 missing SQL problems, the Infra track, and plans for System Design, Python and Data and capstones.

The biggest change from your brief: the site's code runner is switched off in hosted mode
because it isn't a safe sandbox, so "trace the learner's code everywhere" needs Phase 4 before
real users can use it.

## What the repo already has

Checked against main at commit 9fc328b on 16 Dec 2026. Five findings change the plan:

| Finding | Where | What it means for the plan |
|---|---|---|
| Every v3 lesson already has a `level` (beginner, builder, advanced), a `tier` (A, B, C) and an interview `deck` with 15-second and 45-second answers | content/*/*.lesson.yaml, backend/app/curriculum_schema.py | Levels and the fast track need UI and a small tag, not a re-tagging pass over 255 lessons |
| The code runner "is NOT a security sandbox" and is switched off in hosted mode | backend/app/runner/python_runner.py, docs/PUBLIC_LAUNCH_AND_ACCOUNTS.md | Tracing learner code on the public site needs a safe runner first (Phase 4) |
| SQL practice already moved to PGlite in the browser for the same reason | docs/curriculum/04_DBMS_AND_SQL.md | Running Python in the browser too follows a decision you already made |
| The practical runner fakes its picture: pandas labs get the same 5 rows labelled as 3 steps, everything else gets one summary line | practical_runner.py, the end of `_run_practical_worker` | Practicals need the real tracer, not a better fake |
| Only 15 non-DSA lesson snippets are Python and 17 are SQL; the rest are text, HTTP or JSON | `lang:` fields in content/ | "Trace every lesson" is small for existing lessons; most of the work is adding runnable scenarios |

I also tested the existing tracing approach on async code in this session. With `sys.settrace`
plus `threading.settrace`, a streaming async handler was traced line by line on the main thread,
and a plain `def` endpoint showed up on a separate worker thread. So the trace itself can show
learners why a blocking call in `async def` starves the event loop, which is the root of your
504 incident.

Rule D12, as written in MASTER_PLAN and 05, does not retire all non-DSA practice. It archives
puzzles that re-implement what a lesson or simulator teaches, and keeps realistic build labs as
optional practice. The conflict with your goals is the word "optional" and the plan to keep OS
with no labs. My recommendation is under Decisions.

## Where I push back

- **Don't fake a trace where there's no code.** OS and Networking lessons are about kernels and packets, and their snippets are shell output or HTTP text. For them the existing simulators with a predict step are the trace. I'd give every lesson the scenario-then-practice shape, but line-by-line tracing only where code is the subject.
- **Trace lesson code at build time, not at run time.** A lesson's code never changes, so its trace can be computed once when content is built and shipped as JSON. That works on the hosted site today, costs nothing to run, and can't be abused.
- **Practice and grading should use scripted LLM replies, not live calls.** A live model gives a different answer each run, so the trace changes, tests can't grade it, and someone pays per call. LangChain's `GenericFakeChatModel` already plays back scripted messages, including tool calls and streaming. A "run it live with your own key" button can sit on top for the projects.
- **Don't re-tag levels.** All 255 v3 lessons already carry beginner, builder or advanced. The gap is that the sidebar ignores them. I'd also keep the gate soft: a beginner sees a "start here" path and a gentle warning on advanced lessons, never a lock, because interview candidates often need to jump ahead.
- **Build the fast track from data you already have,** such as tier A lessons, the core interview cards and the DSA prep sets, plus one `fast_track` flag per lesson. Then you review one generated list per track instead of hand-picking from scratch.
- **The nginx practice incident needs a twist.** A developer who measured it found nginx was not the cause: HAProxy on a stock config held tokens and released them in bursts, and turning off `proxy_buffering` changed nothing ([write-up](https://www.digitalocean.com/community/questions/how-to-tell-if-your-reverse-proxy-is-buffering-your-token-stream-and-why-i-had-to-rent-a-droplet-to-find-out)). So the incident should teach "measure where the stream is held before changing config", which is the engineer's habit you want.
- **Stop adding plan layers.** The repo still holds about a dozen superseded plans that MASTER_PLAN says were deleted on 7 Dec. This plan should become one file, docs/curriculum/07_TRACE_AND_PRACTICE.md, with MASTER_PLAN updated, and the old plans moved to an archive folder in the same pull request.

## Phases in priority order

Sizes are S (a few files, one pull request), M (one feature across backend and frontend) and L
(many content files, several pull requests). Each phase ends with your review before the next
starts.

Phase order (the doc shows this as a chart, "Everything after Phase 1 rests on one tracer"):

- Phase 2 runs alongside Phase 1 and touches different files.
- Phase 1 leads to Phase 3, the foundation (one tracer for all code).
- Phase 3 leads to Phase 4 (safe runner in the browser), which is needed before learner code is traced on the hosted site.
- Phase 3 also leads to Phase 5, then Phase 6, then Phase 7, then Phase 8.

Phase 2 can start at once; Phases 5 to 8 wait for the tracer, and Phase 4 gates tracing learner
code on the public site.

### Phase 1: Decide and prove the tracer (S)

- **Why first:** tracing everywhere, the FastAPI labs and the Gen AI incidents all depend on whether one tracer can follow async code, streaming generators, threads and a FastAPI request, both on the server and in the browser.
- **Changes:** a spike script under scripts/spikes/ that traces five sample programs: a streaming FastAPI endpoint, a blocking call inside `async def`, a LangGraph-style loop with a step limit, a pandas pipeline and a two-thread race. It runs once in CPython 3.13 and once in Pyodide, the browser Python.
- **Output:** a one-page result in docs/curriculum/07_TRACE_AND_PRACTICE.md saying what worked, what didn't, and which runner path we take. No product code changes.
- **Open risk it settles:** Pyodide's package list includes FastAPI 0.136.1, Starlette 1.0.0, pydantic and pandas ([Pyodide packages](https://pyodide.org/en/stable/usage/packages-in-pyodide.html)), but I haven't confirmed that FastAPI's thread pool for plain `def` endpoints works there.

### Phase 2: Fast track, levels and roadmap (S to M)

- **Why early:** it helps interview prep right away and uses data that already exists.
- **Changes:** one optional `fast_track: true` field in curriculum_schema.py and lesson_schema.py; a generated fast-track list per track for your review; a sidebar category "Interview essentials" beside the full syllabus, which stays the default; level chips and a soft "start here" path in the sidebar; a roadmap view showing each track's modules with done and remaining counts.
- **Files:** backend/app/curriculum_schema.py, the lesson list API, frontend sidebar and journey components, content/*/track.yaml. About 255 lesson files get one line each only after you approve the list.
- **Note:** this is UI work, so it follows the house rule: reference examples, your pick, mock-ups, your yes, then build.

### Phase 3: Trace engine v2 (L)

- **Goal:** one tracer for lesson code and learner code. When code fails, the player jumps to the line that raised or the first test that differed. When it passes, it still plays the run.
- **Backend changes:** harness.py gains a "program" mode (run a module and its tests, not only one function), lanes for async tasks and threads, an output and HTTP event log, and a stop at the first failure. practical_runner.py drops its fake timeline and calls the same tracer. sql_runner.py's 3 fixed steps become real clause-by-clause steps (FROM and JOIN, WHERE, GROUP BY, SELECT, ORDER BY).
- **Frontend changes:** a generic trace view in VisualizerHost.tsx for any program (variables, call stack, lanes, output), reusing TracePlayer.tsx and the stage/ controls. DSA visualizers stay as they are.
- **Content build:** a script that traces every runnable lesson snippet and stores the JSON next to the lesson, checked in CI so a code edit can't leave a stale trace.
- **Tests:** golden traces for the five spike programs and one practical per world.

### Phase 4: Safe place to run learner code (M to L)

- **Recommended path:** run Python and its tracer in a Web Worker with Pyodide, the way SQL already runs in PGlite. Learner code never touches the server, so there's nothing to break into and no server cost. A step cap and a time limit guard against endless loops.
- **Server path, later and only if needed:** an isolated worker for labs that need real services (Redis, Postgres with pgvector, live LLM calls). Plain containers aren't enough for untrusted code; gVisor or Firecracker microVMs are the usual choices ([comparison](https://fly.io/learn/firecracker-vs-gvisor/)).
- **Note:** client-side results can be tampered with, so a browser pass marks practice done but isn't proof for anything that matters, same as the PGlite rule.

### Phase 5: Lesson format v3.1 (M)

- **Goal:** every lesson teaches with a scenario solved and traced, then a different scenario to practise, with a production story card.
- **Changes:** curriculum_schema.py gains `worked_scenario` (story, code, generated trace) and `practice` (a new scenario, starter code, tests, hints); the validator enforces them by tier; LessonV3Body.tsx renders them; PEDAGOGY_GUIDE.md and GOLDEN_REFERENCE.lesson.yaml are updated.
- **Proof:** one golden lesson per coding track (Gen AI, DBMS, Backend, Python) before any retrofit. Stories follow D8: names removed and labelled illustrative unless a public postmortem is cited.

### Phase 6: Backend track with real FastAPI (L)

- **Changes:** the 29 lessons in 05 sections 1 and 3, built in the v3.1 format; the 7 kept labs rewritten as real FastAPI apps called in-process through httpx, so the trace shows the request moving through middleware, dependencies and the handler; the 4 simulators; the 5 puzzle labs archived with a redirect to their lesson.
- **Incident module:** "blocking call with no streaming leads to 504s" lives here, because it's an API problem first. The trace shows the event loop lane stalling. The practice incident is the stream held by a proxy, taught as "measure first".

### Phase 7: Gen AI incidents and integration projects (L)

- **Incidents, each traced:** a LangGraph agent with unconditional edges that loops on a tool until the step limit stops it; a RAG pipeline where queries and documents use different embedding models; plus your practice set: a lost `add_messages` reducer that drops the assistant's tool call so the next model call fails with a 400, and a pgvector filter returning 1 chunk instead of 5. pgvector filters after the approximate index scan, so a filter can return fewer rows than the LIMIT unless iterative scans are on ([pgvector docs](https://docs.pgedge.com/pgvector/v0-8-0/iterative-index-scans/)).
- **Projects, each building on the Backend track's API lessons:** a RAG service, a chatbot with streaming and memory, adding AI to an existing FastAPI service, and an ingestion pipeline. Scripted model replies by default, your own key optional.
- **Clean-up:** link the 3 unlinked labs, move the MCP lab to the current protocol version, and remove unsourced company names.

### Phase 8: Retrofit, then Infra and new tracks (L, batched)

- **Retrofit order:** Gen AI, DBMS (with the 16 missing SQL problems), Python and Data labs, DSA story cards, then OS and Networking scenario-and-practice using their simulators. About 95 lessons and 75 practicals, one pull request per module so each stays reviewable.
- **Practicals:** most need no code change after Phase 3, because they get tracing for free. Each needs its tests checked so the "first failing line" is meaningful.
- **Infra track:** the 11 lessons and 2 simulators from 05 section 2, if you approve D6. Docker, Kubernetes and Kafka can't run in a browser, so their incidents are event timelines, not line traces.
- **Then:** close the DSA open items (WO-14, UI-3, the drill "why" field) and write plans, not builds, for System Design, Python and Data, and capstone projects.

## Decisions only you can make

| # | Decision | Options | My recommendation |
|---|---|---|---|
| 1 | Rule D12 for non-DSA practice | Approve as written (archive puzzles, build labs optional) · revise · reject | **Revise.** Archive the puzzles that copy a simulator or teach a bad habit, like the hand-rolled HMAC token engine and the dependency-injection resolver. Make build labs and incident labs the main practice in every coding track, traced, not optional. Keep the concurrency labs (worlds 19, 26, 27, 28) under Python, since thread lanes in the trace make race conditions visible. OS and Networking keep simulators instead of coding labs |
| 2 | Where learner code runs on the hosted site | Browser (Pyodide) · isolated server worker · both | **Browser first,** server worker later only for labs that need real Redis, Postgres or live models. Final call after the Phase 1 spike |
| 3 | Live LLM calls in labs and projects | Scripted replies only · learner's own API key · you pay with a per-user cap | **Scripted by default, learner's own key optional.** Paying for learners' calls means a budget, abuse limits and a billing account, which is a business decision |
| 4 | Limits for traced code | Keep today's settings · change them | Keep the existing step cap and time limit for the spike, then set final numbers from what the spike measures |
| 5 | D6: Infra as its own track | Own track · module inside Backend | **Own track,** as 05 proposes, so its progress counts separately |
| 6 | Level names | Keep beginner, builder, advanced · show builder as "core" | Show it as "core" in the UI and keep the stored value, so no lesson files change |
| 7 | Fast-track contents | Approve the generated list · edit it | Review one list per track at the end of Phase 2 |
| 8 | Phase order | Fast track before the tracer · tracer first | **Fast track in parallel with the spike,** since it touches different files and helps interview prep now |
| 9 | Story cards | Real company names with a public postmortem, otherwise illustrative with names removed (D8) | Keep D8. It matches your "names changed where needed" |

One more thing to confirm: the repo's own rules say work goes through work orders for another
coding agent. You asked for the building to happen here, so I'll keep HANDOFF.md and the status
lines updated in each pull request so nothing gets out of step.

## Risks

- **Trace size and speed:** line tracing slows code down, and a FastAPI request passes through many framework lines. The tracer only records the learner's own file, as the DSA harness does today, plus a step cap. Python 3.12's `sys.monitoring` is a lower-overhead option if `sys.settrace` proves too slow ([PEP 669](https://peps.python.org/pep-0669/)).
- **Browser Python gaps:** if FastAPI's thread pool or `time.sleep` behave differently in Pyodide, the event-loop incident could show the wrong picture. The spike tests exactly this, and the fallback is to precompute that one trace on the server at build time.
- **Scripted replies can feel fake:** each project gets a live mode with the learner's own key, and the scripted replies are recorded from real model output, labelled as recorded.
- **Retrofit volume:** about 95 lessons and 75 practicals is a lot to review. One pull request per module, each with a checklist, keeps it reviewable.
- **Client-side passes can be faked:** fine for practice, not for anything like a certificate.

## Sources

- [pgvector iterative index scans (pgEdge docs for pgvector 0.8.0)](https://docs.pgedge.com/pgvector/v0-8-0/iterative-index-scans/)
- [LangChain unit testing with fake chat models](https://docs.langchain.com/oss/python/langchain/test/unit-testing)
- [LangGraph GRAPH_RECURSION_LIMIT error](https://docs.langchain.com/oss/python/langgraph/errors/GRAPH_RECURSION_LIMIT.md)
- [Packages built in Pyodide](https://pyodide.org/en/stable/usage/packages-in-pyodide.html)
- [Four things that surprised me running Python in the browser](https://dev.to/viramchoksi/four-things-that-surprised-me-running-python-in-the-browser-4lci)
- [PEP 669: low-impact monitoring](https://peps.python.org/pep-0669/)
- [Firecracker vs gVisor (Fly.io, which sells Firecracker-based sandboxes)](https://fly.io/learn/firecracker-vs-gvisor/)
- [How to tell if your reverse proxy is buffering your token stream (DigitalOcean community)](https://www.digitalocean.com/community/questions/how-to-tell-if-your-reverse-proxy-is-buffering-your-token-stream-and-why-i-had-to-rent-a-droplet-to-find-out)
- Repo: Suhas4321/ApexCaliber at commit 9fc328b, plus a local test of async tracing with Starlette 1.7.0 on Python 3.13

## Status on 16 Dec 2026 (added in PR 14, not in the doc)

Read from GitHub and this repo on 16 Dec 2026. Use it to check where each PR sits in the plan.

| Phase | Where it stands |
|---|---|
| 1 Tracer spike | PR #9 (`spike/phase1-tracer-test` into main), open, not merged |
| 2 Fast track, levels, roadmap | PR #8 (`feat/phase2-fast-track-levels` into main), open, not merged. It shows builder as "Core" (decision 6) |
| 3 Trace engine v2 | Built on `feat/phase3-trace-engine-v2` (overnight step 4, PR #21), not merged |
| 4 Browser runner | Built on `feat/phase4-browser-runner` (overnight step 5), not merged; the hosted site stays paused |
| 5 Lesson format v3.1 | Built on `feat/phase5-lesson-v3-1` (16 Dec 2026), in review: schema, build-time traces, practice runs, renderer, 4 golden lessons |
| 6 Backend track | Lessons only, in the v3 format: M1–M2 (PR #10, merged into main). M3, M4 and M5 (PRs #11 to #13) were merged into the branch below each one, so main does not have them yet. M6 is PR #14, open. 504 streaming incident module: built on `feat/phase6-504-streaming` (overnight step 7a, module `backend-m11`, 2 v3.1 lessons), not merged. Backend lessons to v3.1: M1 on `feat/phase6-backend-v3-1-m1` (step 7b), M2 on `feat/phase6-backend-v3-1-m2` (step 7c), M3 on `feat/phase6-backend-v3-1-m3` (step 7d), M4 on `feat/phase6-backend-v3-1-m4` (step 7e), M5 on `feat/phase6-backend-v3-1-m5` (step 7f), M6 on `feat/phase6-backend-v3-1-m6` (step 7g), M7 on `feat/phase6-backend-v3-1-m7` (step 7h) M8 on `feat/phase6-backend-v3-1-m8` (step 7i) and M9 on `feat/phase6-backend-v3-1-m9` (step 7j), not merged; M10 is tier C only and M11 is already v3.1, so the backend conversion is complete. Not done: the real FastAPI labs, the D12 lab rewrite and archive |
| 7 Gen AI incidents and projects | Incidents built on `feat/phase7-genai-incidents-projects` (overnight step 8a, module `genai-m12`, 4 v3.1 lessons), not merged. Projects built on `feat/phase7-genai-projects` (step 8b, module `genai-m13`, 4 v3.1 lessons), not merged. Clean-up done on `feat/phase7-genai-cleanup` (step 8c): 3 labs linked, MCP lab on revision 2026-07-28, unsourced company names removed from 4 lab stories, not merged. Phase 8 next |
| 8 Retrofit, Infra, new tracks | Gen AI retrofit under way, one module per PR: m0 on `feat/phase8-genai-m0` m1 on `feat/phase8-genai-m1` m2 on `feat/phase8-genai-m2` m3 on `feat/phase8-genai-m3` m4 on `feat/phase8-genai-m4` m5 on `feat/phase8-genai-m5` m6 on `feat/phase8-genai-m6` m7 on `feat/phase8-genai-m7` m8 on `feat/phase8-genai-m8` and m9 on `feat/phase8-genai-m9` (overnight step 9a), not merged; the Gen AI retrofit is complete. DBMS retrofit under way (step 9b): m0 on `feat/phase8-dbms-m0`, m1 on `feat/phase8-dbms-m1`, m2 on `feat/phase8-dbms-m2`, m3 on `feat/phase8-dbms-m3`, m4 on `feat/phase8-dbms-m4`, m5 on `feat/phase8-dbms-m5`, m6 on `feat/phase8-dbms-m6`, m7 on `feat/phase8-dbms-m7`, m8 on `feat/phase8-dbms-m8`, m9 on `feat/phase8-dbms-m9`, m10 on `feat/phase8-dbms-m10`, m11 on `feat/phase8-dbms-m11`, m12 on `feat/phase8-dbms-m12`, the 8 Core SQL practice problems on `feat/phase8-dbms-sql-core` and the 7 Analytical SQL problems plus the upsert problem on `feat/phase8-dbms-sql-analytical`, not merged; rule 1 fix (read dates on every Phase 8 source) on `feat/phase8-rule1-read-dates`, not merged. Python and Data retrofit under way (step 9c): world 13 (6 Python internals labs) on `feat/phase8-python-data-w13` and world 14 (12 OOP pattern labs) on `feat/phase8-python-data-w14` and world 15 (5 file processing labs) on `feat/phase8-python-data-w15` and world 16 (6 pandas labs) on `feat/phase8-python-data-w16`, not merged. DSA story cards under way (step 9d): guard test (named company needs a cited page) and Illustrative label fix on `feat/phase8-dsa-story-cards-guard`, not merged; worlds 1 to 5 and 43 on `feat/phase8-dsa-story-cards-w01-05` (the JDK binary search story cited, the Datadog/Grafana story made generic, 9 product mentions kept as recorded uses), not merged; worlds 6 to 10 on `feat/phase8-dsa-story-cards-w06-10` (the two Cloudflare comparisons made generic and Illustrative, Redis, Git, RocksDB, Airflow and npm claims reworded, 5 product mentions kept as recorded uses), not merged; worlds 11, 12 and 44 to 46 on `feat/phase8-dsa-story-cards-w11-46` (no names to change; the CPython recursion-limit story kept as a recorded use; `PENDING_WORLDS` removed, so the guard checks every DSA world), not merged; the DSA story cards are complete. OS and Networking retrofit (step 9e) next. Infra waits on D6 (overnight default D5: its own track) |

Where the build differs from the plan, for the reviewer to weigh:

- **Phase 6 came before Phases 3 and 5.** The Backend lessons were built in the current v3 format, at the owner's request to build module by module. They have no `worked_scenario` or `practice` block and no generated trace yet. When Phase 5 lands, they join the Phase 8 retrofit.
- **Decisions 1 to 5, 7 and 9 are still open** as far as this repo shows. Decision 8 was followed (Phase 2 ran beside Phase 1).
