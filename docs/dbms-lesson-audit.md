# DBMS and SQL audit: can a fresher learn from these lessons and questions? (28 Dec 2026)

**What was read:** all 75 lessons in `content/dbms/` (modules 0 to 12) and all 56 practice questions that a learner can see.
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding, databases and servers.
**Status:** all 75 lessons, 13 module summaries and 56 questions are rewritten. Branch `content/dbms-beginner`. Not merged, not live.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "a **declarative** language (you describe the result and not the steps)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.

## 2. What was wrong

The facts were mostly good. The SQL lessons of the first modules were already short. The later modules and most questions were written for somebody who already works with databases.

| Where | Problem | Before | Now |
|---|---|---|---|
| Lesson | A list hidden in a paragraph | The order of a query in one paragraph | One bullet per part: "`WHERE`: keep only the rows that pass the condition." |
| Lesson | Several new words in one sentence | "Followers replay the WAL a moment later, creating three user-visible bugs." | "A replica repeats the log of the primary a little later. This leads to three typical problems." |
| Lesson | The title needs the lesson first | "Pagination: why OFFSET slows down and keyset does not" | "Load a long list page by page" |
| Question | Expert sentence in place of a task | "Implement a leaderless quorum reader" | "Simulate a read in a database without a main server." The words quorum and read repair come with their meaning |
| Question | The example gave no reason | "Per-node max avoids double counting and converges to 7." | "us: the larger one of 3 and 2 is 3. eu: the larger one of 1 and 4 is 4. The total is 3 + 4 = 7." |
| Question | The result had no calculation | "B-Tree does 3 root-to-leaf hops + 2 matching keys (20, 30) = 5 hops." | "Go down the tree: 3 steps. Read 20 and 30: 2 steps. Total: 5 steps." |

Average sentence length: in the questions (problem, simple way, main idea, hints, solution) **14.4 words before, 10.6 now**. In the lessons **9.9 before, 8.9 now**.

## 3. What was changed

- **Lessons:** summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 71 of 75 titles are new.
- **Module texts** (`track.yaml`): 13 summaries and 10 titles.
- **Questions:** the problem behind the question, task and rules, explanation of every example, simple way, main idea, 3 hints and the solution text. In 10 questions, the wording of the limits changed too.

**Not changed:** code of solutions, starter code, tables and data, tests, inputs and outputs of the examples, search words, quizzes, ids and links. The number, order and correct answer of every check in the lessons are the same, so saved progress still fits. A script compared all files with the state before the rewrite.

## 4. Facts

- **Display mistake that was already there, fixed:** in the replication lesson, a table showed `False` and `True` in place of `off` and `on`.
- **Notes about how the text was made, removed:** "Run in SQLite on 11 Dec 2026" and "Not run here" in several captions.
- **Added:** `uuidv7()` exists in PostgreSQL 18; PostgreSQL 18 can use some indexes without the first column (skip scan); in `sql-decompose-3nf-lossless-join`, a note that a shop must store the price at the time of the order.
- **Said openly:** the lock task (`redis-cache-stampede-mutex`) runs one request after the other. So `lock_waits` is always 0 and `stampede_prevented` is always `False` there. The solution text now says this. The task itself is the same.
- I ran the solutions of 12 SQL questions against their example tables and compared the numbers in the texts. I checked the other calculations by hand. I did not read the linked sources of the lessons again.

## 5. Checks

| Check | Result |
|---|---|
| `test_lesson_v3_1`, `test_curriculum_v3` | 463 passed, 0 failed |
| `test_os_net_retro`, `test_glossary`, `test_learning_paths` | 207 passed, 0 failed |
| SQL, data system and runner tests, `test_problem_lessons` | 227 passed, 0 failed, 1 skipped (it only applies when a planned item is not live yet) |
| `test_api`, `test_coach_cheatsheet`, `test_private`, `test_archive_questions`, `test_patterns`, `test_prep_sets`, `test_stats`, `test_fast_track` | 53 passed, 0 failed |
| `validate_content.py`, all questions | 400 checked, 0 failed |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all DBMS lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Browser at 375 px, scratch database | 75 lesson pages and 56 question pages opened: no sideways scroll, no cut-off text in the pictures. Raw backticks in one picture and in some example explanations are removed |

The list of visible questions was compared with the changed files. This found three questions that I had missed at first (`btree-vs-hash-indexes`, `composite-index-left-prefix`, `database-normalization`). They are done too. The same comparison for Backend, Networking, Python and Operating Systems found no other missed question.

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons.
- **Titles, stories, "real world" texts, quizzes, twists, drills and pitch scripts** of the questions. They still use the old, harder wording, and may contain numbers without a source.
- **Text descriptions of the pictures** (for screen readers). They are still correct, but they use the old wording.
