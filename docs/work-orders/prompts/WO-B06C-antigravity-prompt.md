# Antigravity task: WO-B06 batch C: Module 5 first part (persistence, indexes, transactions)

> Written 14 Dec 2026 by Claude. Paste this **or** let the master prompt pick it. The order [WO-B06](../WO-B06-backend-content-batches.md) is binding. **Read in this order: [LAB_AUTHORING_RULES.md](../LAB_AUTHORING_RULES.md) (every rule there is binding; each comes from a mistake found in review), WO-B06 (whole), then the lesson rows of your batch in `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` § 3 (the spec for each lesson: tier, stage, domain A worked example, domain B transfer lab, planted defects of the broken PR, DDIA topic).** If this prompt and the order disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` ch. 4 (storage and indexes) and ch. 8 (transactions, lost update) and **paraphrase**; never copy book text; mark anything uncertain for Claude to check against the book PDF at the repo root. Context only; never copy book text.

You are the implementation worker for **WO-B06 batch C**. You start with no memory. This order is **content**: 6 lessons and 10 labs. Claude reviews every scenario, number, signature and every line of task text for spoilers. Touch only the files in the order's table.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob06c -b wo/b06c-persistence-1 main
cd /home/suhas/Desktop/DSA-wob06c
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always use `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, `HANDOFF.md` or `MASTER_PLAN.md`; edit only your row in `docs/work-orders/QUEUE.md`.

## Needs
Batch B merged to `main` (check `docs/work-orders/QUEUE.md`); the files of earlier batches are on `main`.

## Your lessons
| id | folder | tier |
| :--- | :--- | :--- |
| `backend-m5-session-per-request` | `content/backend/m5-persistence/` | B |
| `backend-m5-indexes-btree-lsm` | `content/backend/m5-persistence/` | B |
| `backend-m5-n-plus-one` | `content/backend/m5-persistence/` | B |
| `backend-m5-transactions-acid` | `content/backend/m5-persistence/` | B |
| `backend-m5-lost-update-locking` | `content/backend/m5-persistence/` | B |
| `backend-m5-migrations-expand-contract` | `content/backend/m5-persistence/` | C (reference card, no labs) |

Each B-tier (and A shipped as B) lesson has **two labs**: a transfer **build** lab (domain B of the 05b table) and a **review** lab (the broken PR). Tier C lessons have **no labs**. Lab file names: `lab-<topic>-<domain word>.yaml` (build) and `lab-<topic>-pr-<domain word>.yaml` (review), like the pilots. Fixtures for this batch: LabDB (SQLite) and, for `lost-update-locking`, the scheduler + MVCC model.

**Fixtures to read first:** `docs/work-orders/WO-B05-sqlite-fixture-and-legacy-migration.md` § B (LabDB: `labdb`, `schema_sql`, `seed_sql`, `db_expect`, `max_queries`, `query_plan`), `backend/tests/test_lab_labdb.py`, and for the lost-update lab `docs/work-orders/WO-D03-scheduler-and-mvcc-fixture.md` + `backend/tests/test_lab_sched.py`, `test_lab_scenarios_e2e.py` (`from mvcc import db`, `schedule: explore`, invariants). The credit-limit read-modify-write scenario and its `for_update` fix are described in WO-D03 § Result.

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
backend/.venv/bin/python scripts/review_gate.py WO-B06 wo/b06c-persistence-1 --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your row in `QUEUE.md` to `batch C implemented <date>, awaiting Claude review`.

## Report (short, plain)
1. One line per commit with hash. 2. Pasted output of every command above. 3. Docs pages **fetched** and **not fetched**. 4. Every place the order was open and what you chose. 5. Lessons skipped and why. 6. Every number in prose and the command that produced it. Do not merge. Wait for Claude.
