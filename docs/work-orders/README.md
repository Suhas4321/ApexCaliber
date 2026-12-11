# Work orders: rules for every order (read this first, every time)

You are the implementation worker. You start with no memory of earlier conversations. Everything you need is in this file, in your work order, and in the files they name. **If a work order and this file disagree, stop and report it. Do not choose.**

## Where things are

| What | Path | You may edit it? |
| :--- | :--- | :--- |
| The shape every concept lesson copies | `docs/work-orders/GOLDEN_REFERENCE.lesson.yaml` | **No** |
| Lesson plan: id, title, position, prereqs, legacy_ids, first, asked, patterns for all 47 lessons | `content/dsa/plan.yaml` | **No** |
| Pattern index + the pattern of every problem | `content/patterns/dsa.yaml` | **No** |
| The validator | `scripts/validate_dsa.py` | **No** |
| Lesson schema | `backend/app/curriculum_schema.py` | **No** |
| Problems (191 DSA problems) | `content/curriculum.json`, `content/questions/**` | **No** (unless your order says so) |
| Old lessons | `content/learning_paths.yaml` | **No** |
| Your lesson files | `content/dsa/<module folder>/<slug>.lesson.yaml` | Yes: only the files your order lists |

## Hard rules

1. **Never create `content/dsa/track.yaml`.** Its existence makes the app load these lessons and move users' progress. Only work order WO-14 (the switch) creates it, after an approved dry run.
2. Copy `id`, `title`, `position`, `prereqs`, `legacy_ids`, `practice.first`, `practice.asked`, `practice.patterns` **exactly** from `content/dsa/plan.yaml`. The validator compares them character by character.
3. Every lesson follows the golden reference: same fields, same order, same lengths. Read every `# RULE` and `# STYLE` comment in it before writing.
4. Write in your own words. Never copy sentences from the golden reference, another lesson, LeetCode, GeeksforGeeks or any website.
5. Names in examples: common Indian first names (Asha, Ravi, Meera, Arjun, Priya, Kiran). Never a real company, product or person. Money in ₹.
6. Every code line you show must run in Python 3.12 exactly as written. Run each snippet before committing.
7. `practice.signals`: if your order says **Core pattern**, write exactly `signals: TODO(owner)`. Otherwise write 3–5 signals in the golden reference's block style.
8. Delete all `#` comment lines copied from the golden reference.
9. Do not touch anything that isn't in your order's "Files to create / change" list.

## Branch and commits

- Branch: `wo/<order number>-<short-name>` (for example `wo/05-m3-linear`), created from `feat/dsa-concept-first`. Never push to `main` or to `feat/dsa-concept-first`.
- **One commit per lesson.** Message format, exactly:
  ```
  content(dsa-m3): <lesson id>

  Work-Order: WO-05
  Validator: ok | INCOMPLETE (TODO(owner) signals)
  ```
- Last commit of the order: delete any `*.lesson.draft.yaml` your order says to replace, with message `content(dsa-m3): remove replaced drafts`.

## Status lines (everyone)

When a work order is implemented, reviewed, merged or signed off, add one line to its header and its row in [`QUEUE.md`](./QUEUE.md) in the same commit. The worker writes "implemented"; the reviewer writes the verdict and "merged".

## Before you report "done"

Run these from the project root, in order. Paste the full output of each into your report.

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa/<module folder>
```
```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
```bash
git diff --name-only feat/dsa-concept-first...HEAD
```

- The first must end with `0 failed`. `INCOMPLETE` is allowed only for lessons your order marks Core pattern.
- The second must print `OK`.
- The third must list only files from your order.

Then run the same gate the reviewer runs (it also checks your commit messages and file list), and paste its output:

```bash
backend/.venv/bin/python scripts/review_gate.py WO-<nn> <your branch>
```

How your work is judged, and what gets sent back: [`REVIEW_PROTOCOL.md`](./REVIEW_PROTOCOL.md).

If any check fails and you can't fix it within the rules, stop and report the exact output. Do not weaken a check, and do not edit the validator or the plan.
