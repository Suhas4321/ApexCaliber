# GenAI audit: can a fresher learn from these lessons and questions? (28 Dec 2026)

**What was read:** all 63 lessons in `content/genai/` (modules 0 to 13) and the 11 GenAI practice questions, on `main` at `8587aa17`.
**Reader:** a fresher of at least 18 who knows school maths and normal English, but is new to coding and AI.
**Status:** all 63 lessons, all 14 module summaries and all 11 questions are rewritten. Branch `content/genai-beginner`. **Live on the study site since 28 Dec 2026, not pushed to GitHub.**

## 1. The writing standard (owner, 28 Dec 2026)

1. Technical words stay. A new one gets its meaning in brackets: "**vector** (a list of numbers)".
2. Show what happens: name the operation, show the calculation, then name the result.
3. No childish tone and no vague words. Easy means clear steps in the right order.
4. One term for one thing in all lessons: token, probability, vector, context, chunk, retrieve, validate, latency.

## 2. What was wrong

The amount and the facts were good. The writing was the problem, in the same way as in DSA.

| Problem | Example | Now |
|---|---|---|
| Several new words in one sentence, none explained | "At every step, the model gives each token in its vocabulary a score, called a **logit**. A function called **softmax** turns those scores into chances" (Sampling) | First "the model calculates a probability for each possible next token", then where the probabilities come from |
| Vague or childish words | "guesses the next small piece of it", "how adventurous the pick is" | "predicts the next **token**", "low: the most probable token is selected more often" |
| The lesson starts with the solution, not with the problem | Vector search started with the definition of exact search and HNSW layers | First: 10 million vectors are too many to compare. Then the index that solves it |
| Titles only an expert understands | "Tool calling: the agent loop as a bounded state machine" | "Tool calling: how an agent uses your functions" |
| A result without the calculation | "8-bit: About 8 GB" (table in Quantization) | "8 billion × 1 byte = 8 GB" |
| Question tasks missed cases that the code checks | The validator can return `invalid_json` and `not_object`, but the task did not name them | All cases are in the task |

## 3. What was changed

- **Lessons:** title, summary, question, idea, comparison, example, guess questions, real-life story, worked scenario, line notes, practice task, hints, checks and "deeper" text. 58 of 63 titles are new.
- **Questions:** task, example explanations with the calculation, simple way, main idea, three hints (the third shows one step per line) and the explanation of the solution.
- **Module texts** (`track.yaml`): all 14 summaries.

**Not changed:** code, tests, solutions, ids, links, prerequisites and sources. The number, order and correct answer of every check are the same, so saved progress still fits. A script compared every file with `8587aa17`.

## 4. Checks

| Check | Result |
|---|---|
| Lesson tests (`test_lesson_v3_1.py`, `test_curriculum_v3.py`, `test_glossary.py`, `test_problem_lessons.py`) | 475 passed |
| Question and API tests (`test_private.py`, `test_archive_questions.py`, `test_patterns.py`, `test_prep_sets.py`, `test_api.py`, `test_learning_paths.py`) | 51 passed |
| `validate_curriculum.py` | OK, 438 lessons |
| `build_lesson_traces.py --check` | 325 lessons, 0 problems |
| `validate_content.py` for worlds 21, 35, 36, 37 | 11 checked, 0 failed |
| `prose_check.py` for GenAI | 0 of 63 fail |
| Browser, scratch database, phone width | 2 lesson pages, 2 question pages and the track page looked at |

The full backend and frontend suites were not run. The app code was not changed.

Known: on the MCP question, the raw input and output of the example are wider than a phone screen. That data was there before and was not changed.

## 5. Not reviewed

- **Interview cards** (Step 9) of the lessons: the texts are short on purpose and still use interview language.
- **Module interview cards** in `track.yaml`: only four lines were changed.
- **Questions:** titles, the short lines about cost and real use, stories, quizzes, interview scripts, twists and drills. Some of these are still hard for a fresher. Example: "Why should an LLM gateway fail over to a secondary provider only after exhausting primary retries?"
- `gepa-genetic-prompt-optimizer` and `gepa-genetic-crossover-elitism` are in the archived world 38 and not shown on the site, so they were left as they are.
- Nobody except Claude has read the new texts. The real test is a fresher who reads them.
