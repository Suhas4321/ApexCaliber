# Antigravity task: WO-B06 batch F: Module 9 (background jobs, queues) and Module 10 (testing, observability, serving)

> Written 14 Dec 2026 by Claude. Paste this **or** let the master prompt pick it. The order [WO-B06](../WO-B06-backend-content-batches.md) is binding. **Read in this order: [LAB_AUTHORING_RULES.md](../LAB_AUTHORING_RULES.md) (every rule there is binding; each comes from a mistake found in review), WO-B06 (whole), then the lesson rows of your batch in `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` § 3 (the spec for each lesson: tier, stage, domain A worked example, domain B transfer lab, planted defects of the broken PR, DDIA topic).** If this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` ch. 11 and 12 (streams, delivery guarantees, outbox) and ch. 13 if relevant; paraphrase; mark anything uncertain for Claude. Context only; never copy book text.

You are the implementation worker for **WO-B06 batch F**. You start with no memory. This order is **content**: 5 lessons and 6 labs. Claude reviews every scenario, number, signature and every line of task text for spoilers. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob06f -b wo/b06f-queues-serving main
cd /home/suhas/Desktop/DSA-wob06f
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, `HANDOFF.md` or `MASTER_PLAN.md`; edit only your row in `docs/work-orders/QUEUE.md`.

## Needs
Batch E merged to `main` (check `docs/work-orders/QUEUE.md`); the files of earlier batches are on `main`.

## Your lessons
| id | folder | tier |
| :--- | :--- | :--- |
| `backend-m9-background-tasks-202` | `content/backend/m9-background-queues/` | B |
| `backend-m9-retries-dlq-at-least-once` | `content/backend/m9-background-queues/` | B |
| `backend-m9-transactional-outbox` | `content/backend/m9-background-queues/` | B |
| `backend-m10-testing-and-overrides` | `content/backend/m10-testing-serving/` | C (reference card, no labs) |
| `backend-m10-observability-and-serving` | `content/backend/m10-testing-serving/` | C (reference card, no labs) |

Each B-tier (and A shipped as B) lesson has **two labs**: a transfer **build** lab (domain B of the 05b table) and a **review** lab (the broken PR). Tier C lessons have **no labs**. Lab file names: `lab-<topic>-<domain word>.yaml` (build) and `lab-<topic>-pr-<domain word>.yaml` (review), like the pilots. Fixtures for this batch: `redis.asyncio`, LabDB, faults, `durable_log` (optional).

**Fixtures to read first:** `docs/work-orders/WO-D04-replica-durable-log-fixtures.md` § D4-2 (`from durable_log import durable`, `crash` step, `activity_calls`, `NonDeterminismError`, the static rule `nondeterministic_call_in_workflow`) if a lab needs a crash and resume; otherwise `redis.asyncio`, LabDB and faults. The outbox lab needs one LabDB transaction that writes the row and the outbox row together. **After this batch every backend lesson in `content/data_systems/registry.yaml` is live: report the counts (`validate_data_systems.py`).**

## Do, per lesson, in this order (one commit per lesson **with its two labs**; message `feat(content): <lesson id> lesson and labs` then a blank line then `Work-Order: WO-B06`)
1. The lesson file, the module entry in `content/backend/track.yaml` (if it is the module's first), the registry flip (`planned` -> `live`, rule 6 for tier A).
2. The build lab and the review lab + their entries in `content/curriculum.json` (world 47, next free `lc`).
3. Run, and fix before you commit: `validate_curriculum.py | tail -1`, `validate_data_systems.py`, `validate_content.py <the two slugs>`.

After the last lesson: the "also (once)" items above, then the full checks below.

## Hard rules
- Follow **every** rule in LAB_AUTHORING_RULES.md. The three most common mistakes: (1) the task text names the answer or lists the planted bugs; (2) an exact timing or tick count in prose; (3) a `prereqs` entry for a lesson that is not live.
- UI, runner, schema and `content_schema.py` are not yours. If a field you need does not exist, or a validator rejects something outside your files, **stop and report the exact message**; do not edit the file.
- If a lesson cannot pass its validators after two honest attempts, **skip it**, say so in the report, commit the rest. Do not weaken a check to make it pass.
- Plain words, define a term the first time, no real companies, no invented statistics.

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
```
```bash
backend/.venv/bin/python scripts/validate_data_systems.py
```
```bash
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/47-fastapi-labs/' | xargs -n1 basename | sed 's/\.yaml$//')
```
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B06 wo/b06f-queues-serving --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your row in `QUEUE.md` to `batch F implemented <date>, awaiting Claude review`.

## Report (short, plain)
1. One line per commit with hash. 2. Pasted output of every command above. 3. Docs pages **fetched** and **not fetched**. 4. Every place the order was open and what you chose. 5. Lessons skipped and why. 6. Every number in prose and the command that produced it. Do not merge. Wait for Claude.
