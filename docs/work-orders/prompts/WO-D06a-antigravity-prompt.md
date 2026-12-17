# Antigravity task: WO-D06a: DBMS module M10 "Replication, sharding and consistency in depth" (6 lessons, 8 questions)

> Written 15 Dec 2026 by Claude. Owner approved the outline. Binding order: `docs/work-orders/WO-D06a-m10-outline.md` (§ 1 table, "Owner decisions", file table). If this prompt and the order disagree, stop and report. Do not stop to ask about anything else; decide, and list the choice in the report.

Read first, in this order:
1. `docs/work-orders/WO-D06a-m10-outline.md` (all of it) and `docs/work-orders/WO-D06-dbms-m10-m12-new-modules.md` (Spec 1 to 5).
2. `docs/curriculum/04_DBMS_WORKER_BRIEF.md` § 3 (style rules, hard) and `docs/curriculum/PEDAGOGY_GUIDE.md` (schema, tiers, hooks, banned words).
3. `docs/knowledge/ddia-2e-digest.md` chapters 6 and 7 (paraphrase only; **never copy book text**). The learner reads the book from their own copy; say so in the lesson's resources, by title and edition only.
4. Golden shape: `content/dbms/m8-scaling/replication.lesson.yaml` and `sharding.lesson.yaml` (shape only, never copy words; your lessons start where these stop). For questions: two `python_practical` files in `content/questions/17-dbms-storage/` and `docs/work-orders/LAB_AUTHORING_RULES.md` (rules 9, 9b, 9c apply to question text, titles, hints and starter comments).
5. Registry rows `dbms-m10-*` in `content/data_systems/registry.yaml` (id, prerequisites, tier, `see_also`, `drill`). `prereqs` in each lesson must equal the row's `prerequisites`.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod06a -b wo/d06a-m10-replication-sharding main
cd /home/suhas/Desktop/DSA-wod06a
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md`. If `main` has a commit newer than your branch point when you finish, `git rebase main`.

## Do
One commit per lesson **with its questions**; message `feat(content): <lesson id> lesson and questions`, blank line, `Work-Order: WO-D06a`. Order = the table order in the outline (1 to 6). The first commit also adds the module `dbms-m10` to `content/dbms/track.yaml` (copy the shape of `dbms-m8`) and world 48 `dbms-distributed` (citadel `sql_dbms`, folder `content/questions/48-dbms-distributed/`) to `content/curriculum.json`; next free `lc` numbers (check the file; do not guess).
- Each lesson: `home_track: dbms`, folder `content/dbms/m10-replication-sharding/`, the one idea, analogy with `breaks`, a coded figure (`flow` or `table`), a short illustrative story (label it `illustrative`), when-not-to-use, `engineer_note` that says how real systems differ, 1 to 2 checks (a trap and a task-fit), deck card, ≤ 2 resources. `as_of: "2026-12"`. Fetch each official docs page before you cite it and list the URL in the report (PostgreSQL docs for streaming replication and failover, Redis/Cassandra/Dynamo-style docs for quorums where you cite them).
- **Lesson 1 is Tier B** (no simulator, no `ReplicaLagSimulator`). Flip its registry row to tier B in the same commit.
- Lesson 6 is **Tier C**: no practice, no questions.
- Questions (8): `python_practical`, ids and slugs chosen by you, unique. Each has a reference solution and **hidden tests that reject the obvious wrong answers**: lesson 5 must use **sha256, never Python `hash()`** (it changes per run); lesson 1 must reject "always read the first follower". Only deterministic data: fixed key sets, fixed logs. Every number you print in a lesson is run with `python3 -I` and the command is in your report.
- Registry: flip each of the 6 rows `status: new` to `live` in the same commit as its lesson file.
- `see_also` to drill labs: `grep -rn "stale-replica-kyc\|lease-fencing-payout\|shard-key-hot-spot" content/questions` first. If no lab exists, point `see_also` only at an existing backend lesson id from the registry, never at a missing id.

## Also required (found in the D06b review)
- Every non-lab question needs **3 field `stories`** and a `complexity_story` (`trigger` must be a substring of one of its `constraints`), or `test_vertical_slice_stories_and_complexity_metadata` fails. Copy the shape from `content/questions/49-dbms-storage-models/*.yaml` (merged). Stories are illustrative, with no invented numbers.
- Never commit `backend/.venv` (use `git add` with explicit paths). Run the backend suite once and alone (about 15 min).
- `content/dbms/track.yaml`: `dbms-m10` goes at position 11 (before `dbms-m11`); world 48.

## Hard rules (the three mistakes reviews keep finding)
1. Task text never names the answer: question statement, constraints, hint 1 and 2, the `# TODO` comment in starter code (behaviour words only) and titles (topic names, never the trick, e.g. `Choosing a Replica`, not `Read From Leader After Write`). Only hint 3 may show code.
2. No hard-coded counts in tests. Do not edit existing tests; if one breaks because it assumes a lesson or question count, **stop on that lesson, skip it, list the test name in the report** (Claude fixes it).
3. A lesson that fails its validators twice is **skipped**, one line in the report; carry on with the next. Hard stop only if `main` is broken before you start.
4. No unmeasured claims (no "x times faster", no invented incident or company numbers); simplified models say so in `engineer_note`. Banned: em dash and `simply` (D19-style rules in the brief).

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/48-dbms-distributed/' | xargs -n1 basename | sed 's/\.yaml$//')
cd backend && .venv/bin/python -m pytest -q ; cd ..
backend/.venv/bin/python scripts/review_gate.py WO-D06a wo/d06a-m10-replication-sharding --base main
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your QUEUE row to `D06a implemented <date>, awaiting Claude review`.

## Report (short, plain)
Commits; output of each command; docs pages fetched / not fetched (URL each); skipped lessons; open choices; every number in prose with its command. Do not merge. Wait for Claude.
