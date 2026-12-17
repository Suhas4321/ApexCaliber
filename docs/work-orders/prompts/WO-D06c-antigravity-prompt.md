# Antigravity task: WO-D06c: DBMS module M12 "Faults, consensus, transactions across services, derived data" (6 lessons, 7 questions)

> Written 15 Dec 2026 by Claude. Owner approved the outline. **Start only after D06a is merged into `main`** (lesson 3 needs `dbms-m10-failover-split-brain` live; check `git log main` and the registry first, and stop if it is not live). Binding order: `docs/work-orders/WO-D06c-m12-outline.md` (§ 1 table, "Owner decisions", file table). If this prompt and the order disagree, stop and report. Do not stop to ask about anything else; decide, and list the choice in the report.

Read first, in this order:
1. `docs/work-orders/WO-D06c-m12-outline.md` (all of it) and `docs/work-orders/WO-D06-dbms-m10-m12-new-modules.md` (Spec 1 to 5).
2. `docs/curriculum/04_DBMS_WORKER_BRIEF.md` § 3 (style rules, hard) and `docs/curriculum/PEDAGOGY_GUIDE.md` (schema, tiers, hooks, banned words).
3. `docs/knowledge/ddia-2e-digest.md` chapters 8 to 13 (mainly 8, 9, 10, 12) (paraphrase only; **never copy book text**). The learner reads the book from their own copy; say so in the lesson's resources, by title and edition only.
4. Golden shape: `content/dbms/m7-transactions/acid.lesson.yaml`, `content/dbms/m8-scaling/replication.lesson.yaml` and the merged M11 lessons in `content/dbms/m11-storage-models/` (D06b: a Tier B lesson with questions and field stories, and a Tier C card) (shape only, never copy words; your lessons start where these stop). For questions: `content/questions/49-dbms-storage-models/*.yaml` (D06b, merged: shape of `python_practical` and `sql_sqlite` questions, with field `stories` and `complexity_story`; a test requires 3 stories and a complexity story for every non-lab question, honest and illustrative, no invented numbers) and `docs/work-orders/LAB_AUTHORING_RULES.md` (rules 9, 9b, 9c apply to question text, titles, hints and starter comments).
5. Registry rows `dbms-m12-*` in `content/data_systems/registry.yaml` (id, prerequisites, tier, `see_also`, `drill`). `prereqs` in each lesson must equal the row's `prerequisites`.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod06c -b wo/d06c-m12-faults-derived main
cd /home/suhas/Desktop/DSA-wod06c
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always `backend/.venv/bin/python`. Never commit `backend/.venv` (use `git add` with explicit paths). Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md`. If `main` has a commit newer than your branch point when you finish, `git rebase main`.

## Do
One commit per lesson **with its questions**; message `feat(content): <lesson id> lesson and questions`, blank line, `Work-Order: WO-D06c`. Order = the table order in the outline (1 to 6). The first commit also adds the module `dbms-m12` (position 13, after `dbms-m11`) to `content/dbms/track.yaml` (copy the shape of `dbms-m8`) and world 50 `dbms-distributed-faults` (citadel `sql_dbms`, folder `content/questions/50-dbms-distributed-faults/`) to `content/curriculum.json`; next free `lc` numbers (check the file; do not guess).
- Each lesson: `home_track: dbms`, folder `content/dbms/m12-faults-derived/`, the one idea, analogy with `breaks`, a coded figure (`flow` or `table`), a short illustrative story (label it `illustrative`), when-not-to-use, `engineer_note` that says how real systems differ, 1 to 2 checks (a trap and a task-fit), deck card, ≤ 2 resources. `as_of: "2026-12"`. Fetch each official docs page before you cite it and list the URL in the report (PostgreSQL docs for two-phase commit `PREPARE TRANSACTION`, triggers and logical decoding where you cite them; for sagas, Raft and Lamport clocks cite the original paper or a university-level page you fetched).
- Tiers as in the outline (B, B, C, B, B, C); the registry already matches. No simulator.
- Lessons 3 and 6 are **Tier C**: no practice, no questions.
- Questions (7: L1 1, L2 2, L4 2, L5 1, one more for L4): `python_practical`, ids and slugs chosen by you, unique. Each has a reference solution and **hidden tests that reject the obvious wrong answers**: lesson 2 must reject ordering by wall-clock time; lesson 1 must not treat a timeout as a failure; lesson 4 must report the stuck participants of a coordinator crash correctly. Only deterministic data: fixed key sets, fixed logs. Every number you print in a lesson is run with `python3 -I` and the command is in your report.
- Registry: flip each of the 6 rows `status: new` to `live` in the same commit as its lesson file.
- `see_also` to drill labs: `grep -rn "retry-budget-backoff\|webhook-idempotency\|durable-replay-payout\|outbox-consumer-dedupe" content/questions` first. If no lab exists, point `see_also` only at an existing backend lesson id from the registry, never at a missing id.

## Hard rules (the three mistakes reviews keep finding)
1. Task text never names the answer: question statement, constraints, hint 1 and 2, the `# TODO` comment in starter code (behaviour words only) and titles (topic names, never the trick, e.g. `Choosing a Replica`, not `Read From Leader After Write`). Only hint 3 may show code.
2. No hard-coded counts in tests. Do not edit existing tests; if one breaks because it assumes a lesson or question count, **stop on that lesson, skip it, list the test name in the report** (Claude fixes it).
3. A lesson that fails its validators twice is **skipped**, one line in the report; carry on with the next. Hard stop only if `main` is broken before you start.
4. No unmeasured claims (no "x times faster", no invented incident or company numbers); simplified models say so in `engineer_note`. Banned: em dash and `simply` (D19-style rules in the brief).

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/50-dbms-distributed-faults/' | xargs -n1 basename | sed 's/\.yaml$//')
# Run the backend suite ONCE and alone (about 15 min; overlapping runs flake the labs). The gate runs it again:
cd backend && .venv/bin/python -m pytest -q ; cd ..
backend/.venv/bin/python scripts/review_gate.py WO-D06c wo/d06c-m12-faults-derived --base main
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Set your QUEUE row to `D06c implemented <date>, awaiting Claude review`.

## Report (short, plain)
Commits; output of each command; docs pages fetched / not fetched (URL each); skipped lessons; open choices; every number in prose with its command. Do not merge. Wait for Claude.
