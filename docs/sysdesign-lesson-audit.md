# System Design audit: can a fresher learn from these lessons? (28 Dec 2026)

**What was read:** all 55 lessons in `content/sysdesign/` (modules 0 to 7), the 8 module summaries and the drawing question "Search box ideas".
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding, servers and system design.
**Status:** all 55 lessons, 8 module summaries and the drawing question are rewritten. Branch `content/sysdesign-beginner`. Not merged, not live.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "a **ledger** (a list where rows are only added and never changed)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.

## 2. What was wrong

These lessons were already short and in a good order. The problem was the opposite of the DBMS track: the real technical word was often **missing**, and an everyday word stood in its place. A learner then doesn't recognize the word in an interview.

| Problem | Before | Now |
|---|---|---|
| Everyday word in place of the technical one | "database copies", "the main database" | **replica** and **primary**, with their meaning |
| Same | "The box is stopped from outside." | "The server stops the **sandbox** (a closed environment) from outside." |
| Same | "Make the film in several sizes and cut it into pieces." | "Convert the film into several qualities and divide each one into **segments** (pieces of about 6 seconds)." |
| The name of the method was missing | "Each save says which version it started from." | The same rule, and its name: **optimistic locking** |
| The result had no calculation | "Asha put 4 letters in front, so 3 becomes 7." | "Asha inserted 4 characters (three letters and a space), so 3 + 4 = 7." |
| Same | "about 3,300 a second" | "100,000 ÷ 30 = 3,300 per second" |
| The title needs the lesson first | "Keep the promise of the parent class" | "Liskov substitution: a child class must work like its parent" |
| Vague words | "Someone was faster", "a moment", "the way", "the price of your design" | "Another driver was faster", "10 seconds", "the distance", "the disadvantage" |

Average sentence length: **9.1 words before, 9.6 now**. It is a little longer, because the meanings and calculations are now in the text.

## 3. What was changed

- **Lessons:** summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 47 of 55 titles are new.
- **Module texts** (`track.yaml`): 8 summaries. The titles stay.
- **Drawing question** (`boards/search-box-ideas.board.yaml`): question, answers of the interviewer, picture and checklist, together with its lesson. Its title and the spoken answer stay.
- **Practice questions:** this track has no separate practice questions that a learner can see. The practice task inside each lesson was reworded.

**Not changed:** code, starter code, tests, interview cards, ids and links. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all files with the state before the rewrite.

## 4. Facts

- **Made more exact:** in "News feed, part 2", the table said that a post by a star needs "nothing" when posting. It needs 1 write, because the post is stored once.
- **Names added:** fan-out on read, cursor pagination, priority queue, reconciliation, webhook, heartbeat, jitter, optimistic locking, adaptive bitrate streaming, snapshot and graceful degradation. Each one is explained where it appears.
- I checked the calculations by hand. I did not read the linked sources of the lessons again.

## 5. Checks

| Check | Result |
|---|---|
| `test_lesson_v3_1`, `test_curriculum_v3` | 463 passed, 0 failed (on the final text) |
| `test_os_net_retro`, `test_glossary`, `test_learning_paths` | 207 passed, 0 failed (started before the last small wording fixes) |
| `test_api`, `test_coach_cheatsheet`, `test_private`, `test_archive_questions`, `test_patterns`, `test_prep_sets`, `test_stats`, `test_fast_track` | 53 passed, 0 failed |
| `test_boards` | 22 passed, 0 failed |
| `test_problem_lessons` | 7 passed when run alone. In one group after `test_stats`, 1 failed: `test_stats.py` saves the text `drill_1` where the app only saves numbers. This is a problem of the test order and not of the lessons. GitHub runs the two files in the other order |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all System Design lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Browser at 375 px, scratch database | 55 lesson pages opened: no sideways scroll, no cut-off text in the pictures |

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons. They still use the old words, for example "signed link" in place of "presigned URL".
- **Text descriptions of the pictures** (for screen readers). They are still correct, but they use the old wording.
- **The app shows backticks as plain characters** in the notes next to code lines, for example `books`. This is a gap in the app and not in the texts. It affects all tracks and is not fixed here.
