# Operating Systems audit: can a fresher learn from these lessons? (28 Dec 2026)

**What was read:** all 54 lessons in `content/os/` (modules 0 to 9).
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding, servers and Linux.
**Status:** all 54 lessons and the 10 module titles and summaries are rewritten. Branch `content/os-beginner`. Not merged, not live.

**Practice questions:** no Operating Systems question is visible to a learner. The 11 old ones have been archived since 10 Dec. The three labs in "Python Concurrency Labs" (world 28) are visible and belong to the Python track. They were missed in the Python round, so they are rewritten here.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "the **CPU cache** (very fast memory in the CPU)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.

## 2. What was wrong

The facts were good. But many lessons were written for somebody who already works with servers.

| Problem | Before | Now |
|---|---|---|
| Expert words without a meaning | "whether a box is short of CPU, memory, disk or network" | "if CPU, memory or the disk is the problem" |
| Several new words in one sentence | "run queue length (`r`), swapping (`si`/`so`) and where CPU time goes (`us`, `sy`, `id`, `wa`)" | One bullet per command. The letters are explained under the terminal picture, where the learner sees them |
| Picture language in place of the reason | "The hidden cost is the cold caches afterwards." | "The **CPU cache** (very fast memory in the CPU) still contains the data of the old thread. So the new thread is slow at first." |
| A list hidden in a paragraph | The four conditions of a deadlock in two paragraphs | One bullet per condition |
| The result had no calculation | "FCFS waits 0, 4, 6 (average 3.33)" | "FCFS: 0, 4 and 6, average 10 / 3 = 3.33" |
| Title that needs the lesson first | "Atomics and compare-and-swap: updates without a lock" | "Compare-and-swap: change a value without a lock" |

Average sentence in the main texts: **12.0 words before, 10.7 now**. Sentences with more than 25 words: 18 before, 5 now.

## 3. What was changed

- **Lessons:** summary, question, idea, comparison, example, texts in the pictures, explanations under the terminal pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 53 of 54 titles are new.
- **Module texts** (`track.yaml`): 10 titles and 10 summaries.
- **Three Python labs:** `asyncio-event-loop-semaphore`, `python-gil-contention`, `thread-vs-process-pool-advisor`. Task, limits, examples, hints, simple way, main idea and solution text.
- **One test:** `test_glossary.py` contains the title of the mutex lesson, so it has the new title.

**Not changed:** code of the scenarios, tasks and solutions, starter code, tests of the questions, ids, links and interactive simulators. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all files with the state before the rewrite.

## 4. Facts

- **Priority inversion:** the short example said "more than 11 units". Low now needs exactly 3 units, so the example can show the whole calculation: High waits 12 units without inheritance and 2 units with it.
- I checked the calculations and every line note against the code next to it. I did not read the linked sources of the lessons again.

## 5. Checks

| Check | Result |
|---|---|
| `test_lesson_v3_1`, `test_curriculum_v3` | 463 passed, 0 failed |
| `test_os_net_retro`, `test_glossary`, `test_learning_paths` | 207 passed, 0 failed |
| `test_api`, `test_coach_cheatsheet`, `test_private`, `test_archive_questions`, `test_patterns`, `test_prep_sets`, `test_stats`, `test_fast_track` | 53 passed, 0 failed |
| `test_problem_lessons` | 7 passed, 0 failed |
| `validate_content.py --world 28` | 3 checked, 0 failed |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all OS lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Browser at 375 px, scratch database | 54 lesson pages and 3 lab pages opened: no sideways scroll, no cut-off text in the pictures. One video title showed raw backticks; they are removed |

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons.
- **Titles, stories, "real world" texts, quizzes, twists, drills and pitch scripts** of the three labs.
- **The 11 archived questions.** Learners can't see them.
- **Text descriptions of the pictures** (for screen readers). They are still correct, but they use the old, harder wording.
