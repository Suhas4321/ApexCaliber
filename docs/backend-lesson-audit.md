# Backend audit: can a fresher learn from these lessons and questions? (28 Dec 2026)

**What was read:** all 54 lessons in `content/backend/` (modules 1 to 11) and the 88 practice questions they use (12 larger questions, 76 FastAPI labs).
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding, servers and databases.
**Status:** all 54 lessons, 11 module summaries and 88 questions are rewritten. Branch `content/backend-beginner`. Not merged, not live.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "**idempotent** (doing it twice has the same result as doing it once)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.
4. One term for one thing in all lessons: client, server, request, answer, status code, route, session, transaction, lock, worker.

## 2. What was wrong

| Problem | Example | Now |
|---|---|---|
| Long sentences with several new words | "Collapse concurrent misses with SET NX single-flight locks and spread expirations with TTL jitter." (Cache stampede) | "When the copy of a popular entry expires, many requests ask the database at once. Learn how one request does the work for all" |
| Titles only an expert understands | "Durable execution: deterministic replay without double side effects" | "Durable execution: continue after a crash at the right step" |
| The solution comes before the problem | "Fixing ORM N+1 queries with selectinload and joinedload" | "The N+1 problem: one query per row" |
| Lab tasks in the language of a code review | "adds user lookup and search endpoints with an index to a multi-tenant SaaS API (illustrative)" | The task first says what an index and a query plan are |
| Short explanations without the steps | "Lazy refill recovers 1 token per 2 seconds instead of resetting all 3 at a window boundary." (rate limit lab) | "2 seconds × 0.5 = 1 new token, so one request is allowed, and the next one gets 429" |

Average sentence length in the main texts (idea, example, comparison): **19.3 words before, 11.5 now**.

## 3. What was changed

- **Lessons:** title, summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, docs card notes, practice task, hints, checks and "deeper" text. All 54 titles are new.
- **Questions:** task, rules, example explanations, simple way, main idea, three hints and the explanation of the solution. In the review labs, the task and the first two hints don't name the errors.
- **Module texts** (`track.yaml`): all 11 summaries.

**Not changed:** code, tests, solutions, ids, links, prerequisites and sources. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all 143 files with the state before the rewrite.

## 4. Mistakes in the facts

- **Corrected:** the lesson on thread limits said that `asyncio.to_thread` shares the 40 threads of FastAPI. It doesn't: it uses Python's own pool with `min(32, cpu + 4)` threads.
- **Corrected:** the example of the sliding window question named a wrong window. A bar in the index lesson said 4,000, but 4,096 is right.
- **Still wrong:** the interview card of the same thread lesson (`threadpool-limits`, card `s15`) still says "bounded by AnyIO's 40-thread pool". Interview cards were not part of this rewrite.

## 5. Checks

| Check | Result |
|---|---|
| Backend test suite on this computer (all files except `test_os_net_retro.py`, which tests other tracks and was only run in part) | 1,082 passed, 0 failed (322 + 246 + 514) |
| `validate_content.py`, world 47 (the 76 labs) | 76 checked, 0 failed |
| `validate_content.py`, worlds 20, 31, 32 and 33 (the larger questions) | 0 failed |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all Backend lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Script that compares 143 files with the state before | only text fields changed; no code, tests, answers, ids or links |
| Browser at 375 px, scratch database | 54 lesson pages without sideways scroll or cut-off text; track page and 2 labs looked at |

`validate_content.py` for all worlds at once was not finished here, because my time limit stopped it. No failure was shown up to that point. GitHub runs it completely after the push.

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons.
- **Questions:** titles, the short lines about cost and real use, stories, quizzes, interview scripts, twists and drills. Many of these are still hard for a fresher.
- **Names of the errors in the review labs** (shown after the answer), for example "Non-atomic r.get check without upfront SET NX in_progress permits parallel double-charge".
- `resume-bullet-architecture-grill` and the archived world 38 were left as they are.
- Nobody except Claude has read the new texts. The real test is a fresher who reads them.
