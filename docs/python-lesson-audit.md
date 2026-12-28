# Python audit: can a fresher learn from these lessons and questions? (28 Dec 2026)

**What was read:** all 30 lessons in `content/python/` (modules 1 to 5) and all 29 practice questions in the worlds 13 to 16. 28 of these questions are linked to a Python lesson.
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding.
**Status:** all 30 lessons, the 5 module summaries and the 29 questions are rewritten. Branch `content/python-beginner`. Not merged, not live.
**Correction:** three more visible Python labs (world 28, "Python Concurrency Labs") were missed in this round. They are rewritten on `content/os-beginner`, see [os-lesson-audit.md](./os-lesson-audit.md).

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "**immutable** (it can't be changed)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.

## 2. What was wrong

The lessons and the questions had opposite problems. The lessons used short but vague words. The questions used long expert sentences.

| Where | Problem | Before | Now |
|---|---|---|---|
| Lesson | Vague word in place of the technical one | "It is the quickest way to remove doubles." | "So it removes **duplicates** (values that appear more than once)." |
| Lesson | The technical word was missing | "a word can't be changed" | "A string is **immutable** (it can't be changed)" |
| Lesson | Unclear picture language | "One maker function fixed it." | "A function such as `make_button`, called once per reminder, solved the problem." |
| Module | Vague title | "Files and messy data" | "Files and data with errors" |
| Question | Several new words in one sentence | "A generator function freezes its local stack frame at the `yield` expression and yields control back to the caller." | "`yield` returns one value and pauses the function until the next one is needed." |
| Question | The example gave no reason | "Factory creates and reuses OpenAI and Anthropic client instances." | "Two providers, so the factory creates two clients, one for each." |
| Question | The result had no calculation | "Calculates 2 requests, 95th percentile 243.5ms, and mean 185.0ms." | "The P95 is 95 percent of the way from 120 to 250: 120 + 0.95 * 130 = 243.5." |

Average sentence length: in the questions (simple way, main idea, hints, solution) **12.7 words before, 11.4 now**. In the lessons it went **up, from 9.6 to 10.5**, because the meanings in brackets and the calculations need space.

## 3. What was changed

- **Lessons:** summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 24 of 30 titles are new.
- **Module texts** (`track.yaml`): 5 titles and 5 summaries.
- **Questions:** the problem behind the question, task and rules, explanation of every example, simple way, main idea, 3 hints and the solution text. In two questions, the wording of the limits changed too. In 14 questions, the search words are now shorter words that appear in the task.

**Not changed:** code of solutions, starter code, tests, ids, links and quizzes. Three code pictures in lessons have new comments, but the code in them is the same. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all files with the state before the rewrite.

## 4. Facts

- **Numbers without a source, removed from the texts:** "take 45 seconds when SQL takes 5ms" and "under 2 milliseconds" (filter rows), "cuts token costs by 67%" (XML), "often 100ms+ per handshake" (factory).
- **Wrong name corrected:** the task `retry-backoff-injected-sleep` asked for a "retry decorator", but the solution and the tests need a simple loop. The task now describes the loop.
- **Still there:** other texts of these questions that I did not review (stories, "real world", pitch scripts) may contain more numbers without a source.

I checked the calculations in the texts against the code. I did not read the linked sources of the lessons again.

## 5. Checks

| Check | Result |
|---|---|
| Backend tests for lessons and tracks (`test_lesson_v3_1`, `test_curriculum_v3`, `test_os_net_retro`, `test_glossary`, `test_learning_paths`, `test_stats`, `test_fast_track`) | 682 passed, 0 failed (463 + 207 + 12) |
| Backend tests for the questions (`test_python_data_w13_labs` to `w16_labs`, `test_private`, `test_archive_questions`, `test_patterns`, `test_prep_sets`, `test_coach_cheatsheet`, `test_api`) | 185 passed (144 + 41). Two tests of `test_coach_cheatsheet` need `test_api` before them; alone, they fail with the old text too |
| Whole backend test suite on GitHub, first run | 1453 passed, 1 failed: two rewritten limits (`generators-memory-streaming`, `safe-nested-json-resolver`) no longer contained the words that another field quotes. The quoted words are back, and a script found no other case in all 400 questions |
| `validate_content.py`, worlds 13 to 16 | 29 checked, 0 failed |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all Python lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Browser at 375 px, scratch database | 30 lesson pages and 29 question pages opened: no sideways scroll; no cut-off text in the lesson pictures |

The browser check found one mistake of mine: a script had put extra quotation marks around bullets in 25 questions. They are removed. I searched all lessons and questions of all tracks for the same mistake and found no other.

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons.
- **Titles, stories, "real world" texts, quizzes, twists, drills and pitch scripts** of the questions. They still use the old, harder wording.
