# Infra audit: can a fresher learn from these lessons? (28 Dec 2026)

**What was read:** all 13 lessons in `content/infra/` (Docker, Kubernetes, messaging, CI/CD) and the 4 module summaries.
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to servers, containers and Kubernetes.
**Status:** all 13 lessons are rewritten, and 1 of the 4 module summaries. Branch `content/infra-beginner`. Not merged, not live.

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "a **volume** (storage outside the container)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.

## 2. What was wrong

The lessons were short and in a good order, and each one teaches one idea with the same chai shop app. The words were the problem.

| Problem | Before | Now |
|---|---|---|
| Everyday word in place of the technical one | "Every push starts a robot." | "**CI** (continuous integration) tests the code", in a **pipeline** |
| Same | "two different lines, and one line moved faster" | "two different **partitions**, and one partition was read faster" |
| Same | "Each reader keeps a bookmark" | "Each reader stores its position. In Kafka, this number is called the **offset**" |
| The name was missing | "Docker saves the result of each step." | The same rule, and its name: **build cache** |
| Same | "It finishes its work and leaves." | "It finishes its open requests and exits", which is a **graceful shutdown** |
| The result had no calculation | "The lag grows by 4 in every step." | "2 × 4 = 8 events per step. 12 arrive, so the lag grows by 12 − 8 = 4" |
| Same | "250m # 1/4 of a CPU" | "1,000m is one full CPU. So 250m is 250 ÷ 1,000 = 1/4 of a CPU" |
| The title needs the lesson first | "Queue or log: do the job once, or keep the story?" | "Queue or log: one worker per job, or every team reads everything?" |
| Childish or vague words | "where callers knock", "frozen and not answering" | "the port that other programs call", "blocked" |

Average sentence length: **9.0 words before, 9.6 now**. It is a little longer, because the meanings and calculations are now in the text.

## 3. What was changed

- **Lessons:** summary, question, idea, comparison, example, texts in the pictures, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 11 of 13 titles are new.
- **Module texts** (`track.yaml`): the summary of module 4. The other 3 summaries were already clear, and the titles stay.
- **Practice questions:** this track has no separate practice questions. The practice task inside each lesson was reworded.

**Not changed:** code, starter code, tests, terminal output, interview cards, ids and links. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared all files with the state before the rewrite.

## 4. Facts

- **Wrong references corrected:** the lessons named an Operating Systems lesson "Namespaces and cgroups" and a Backend lesson "Zero-downtime migrations". Their real titles are "What a container really is: namespaces and cgroups" and "Change a table while the app is running".
- I checked the calculations by hand. I did not read the linked sources of the lessons again, and I did not run the Docker, Kubernetes and Kafka commands.

## 5. Checks

| Check | Result |
|---|---|
| `test_lesson_v3_1`, `test_curriculum_v3` | 463 passed, 0 failed |
| `test_os_net_retro`, `test_glossary`, `test_learning_paths` | 207 passed, 0 failed |
| `test_api`, `test_coach_cheatsheet`, `test_private`, `test_archive_questions`, `test_patterns`, `test_prep_sets`, `test_stats`, `test_fast_track` | 53 passed, 0 failed |
| `test_problem_lessons`, `test_boards` | 29 passed, 0 failed |
| `validate_curriculum.py` | 438 lessons in 84 modules, OK |
| `prose_check.py` for all Infra lessons | 0 FAIL |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems, 0 stale |
| Frontend `npm run test:journey` | 301 passed, 0 failed |
| Browser at 375 px, scratch database | 13 lesson pages opened: no sideways scroll, no cut-off text in the pictures, no raw backticks |

## 6. Not reviewed

- **Interview cards** (Step 9), cue cards and practice signals of the lessons. They still use some old words, for example "bookmark" in place of "offset".
- **The two simulators** (rolling update, Kafka partitions). Their texts are in the app and not in the lessons. The Kafka one says "Bookmark", so the lesson explains that this is the offset.
- **Text descriptions of the pictures** (for screen readers). They are still correct, but they use the old wording.
- **The app shows backticks as plain characters** in the notes next to code lines. This is a gap in the app. It affects all tracks and is not fixed here.
