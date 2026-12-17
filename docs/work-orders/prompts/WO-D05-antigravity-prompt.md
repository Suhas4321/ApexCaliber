# Antigravity task: WO-D05: DBMS lessons, `see_also` edges and `deeper` sentences (7 existing lessons, links only)

> Written 15 Dec 2026 by Claude. Binding order: `docs/work-orders/WO-D05-dbms-extension-and-edges.md` (file table and Spec 1 to 4). If this prompt and the order disagree, stop and report. Do not stop to ask about anything else; decide, and list the choice in the report. This is a **small edit order**: no new lessons, no questions, no layout change.

Read first:
1. The order above (all of it).
2. `docs/curriculum/PEDAGOGY_GUIDE.md` (`see_also`, `deeper` fields) and `backend/app/curriculum_schema.py` (`Deeper`: `summary` ≤ 140 chars, `minutes` 1 to 30, `text` prose with ≤ 3 sentences per paragraph).
3. Shape of an existing `deeper` and `see_also`: `content/dbms/m10-replication-sharding/multi-leader-conflicts-crdt.lesson.yaml` (`deeper:` block) and `content/dbms/m10-replication-sharding/replication-lag-guarantees.lesson.yaml` (`see_also:` line).

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod05 -b wo/d05-dbms-edges main
cd /home/suhas/Desktop/DSA-wod05
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always `backend/.venv/bin/python`. Never commit `backend/.venv` (explicit-path `git add`). Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md`.

## Do (one commit for all seven lessons, `Work-Order: WO-D05` trailer)
Edit only these lessons, add only the fields below, keep every other line as it is (same `tier`, `minutes`, steps, checks):

| Lesson | Add |
| :--- | :--- |
| `content/dbms/m7-transactions/isolation-levels.lesson.yaml` | `see_also: [backend-m5-lost-update-locking, backend-m5-write-skew-isolation]`; `deeper` (2 minutes max): engines differ on how they handle lost updates under the same level name |
| `content/dbms/m7-transactions/locking.lesson.yaml` | the same `see_also` |
| `content/dbms/m8-scaling/replication.lesson.yaml` | `see_also: [backend-m5-replication-read-your-writes, dbms-m10-replication-lag-guarantees]` |
| `content/dbms/m8-scaling/sharding.lesson.yaml` | `see_also: [dbms-m10-shard-keys-hot-spots]` |
| `content/dbms/m4-schema-design/views.lesson.yaml` | `see_also: [dbms-m11-event-sourcing-cqrs-ledger]`; `deeper`: event sourcing and CQRS in one or two sentences |
| `content/dbms/m6-query-performance/n-plus-one.lesson.yaml` | `see_also: [backend-m5-n-plus-one]` |
| `content/dbms/m5-storage-indexes/btree.lesson.yaml` | `see_also: [dbms-m11-lsm-trees-sstables]`; `deeper`: the LSM tree as the other family of write-friendly index, one or two sentences |

If a lesson already has `see_also`, extend the list, never replace it. If it already has `deeper`, do **not** overwrite it: skip the `deeper` and say so in the report.

## Hard rules
1. Engine claims: the isolation-levels `deeper` names what a specific engine does, so fetch that engine's official docs page first (PostgreSQL "Transaction Isolation" for Repeatable Read and lost updates; MySQL InnoDB "Transaction Isolation Levels" if you name MySQL). Only state what the page says. Put the URL in the report. Do not name an engine you did not fetch. Set or keep `as_of: "2026-12"`.
2. No unmeasured claims (no "x times faster", no numbers you did not run). No em dash, no `simply`. Short plain words, ≤ 3 sentences per paragraph.
3. The `deeper` text must not give anything a check depends on (the validator says "no check may depend on it").
4. Every `see_also` id must already exist. If `validate_curriculum.py` says one is missing, drop that id and report it.
5. Do not touch the other tracks' lessons (Networking, OS, Python, GenAI). In the report, list any lesson there that you think should link to a DBMS lesson (names only, no edits).

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/check_lessons.py "content/dbms/*/*.lesson.yaml" | tail -3
cd backend && .venv/bin/python -m pytest -q ; cd ..   # ONCE and alone, about 15 min
backend/.venv/bin/python scripts/review_gate.py WO-D05 wo/d05-dbms-edges --base main
git diff --name-only main...HEAD
```
The last list must be only the 7 lessons and `docs/work-orders/QUEUE.md`. Set your QUEUE row to `D05 implemented <date>, awaiting Claude review`.

## Report (short, plain)
Commit; output of each command; docs pages fetched (URL each); any `deeper` skipped; any dropped id; Networking/OS/Python/GenAI link suggestions. Do not merge. Wait for Claude.
