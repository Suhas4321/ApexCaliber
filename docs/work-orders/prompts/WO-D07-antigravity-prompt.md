# Antigravity task: WO-D07 part 1: three backend lessons and six labs (drills 7, 11, 12)

> Written 14 Dec 2026 by Claude. The owner is away and cannot answer: **do not stop to ask**. Binding order: `docs/work-orders/WO-D07-fintech-drill-packs-and-overlays.md` § 0 (the re-scope) and its file table. If this prompt and the order disagree, stop and report.

Read first, in this order: `docs/work-orders/LAB_AUTHORING_RULES.md` (**every rule binding, including 9, 9b, 9c**), then `docs/work-orders/WO-D07-fintech-drill-packs-and-overlays.md` § 0, then `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` § 7.2 (drill rows `encoding-compat`, `durable-replay-payout`, `retry-budget-backoff`: mental model, domain A, domain B slot, domain C broken PR, assertion), then `docs/work-orders/WO-D04-replica-durable-log-fixtures.md` § D4-2 and `backend/tests/test_lab_durable.py` (the `durable_log` fixture: `from durable_log import durable`, `crash`/`resume` steps, `activity_calls`, `NonDeterminismError`, rule `nondeterministic_call_in_workflow`), then `docs/knowledge/ddia-2e-digest.md` chapters 5 and 9 (paraphrase only, never copy book text). **Golden examples:** read two lessons and two labs of the same kind from `content/backend/` and `content/questions/47-fastapi-labs/` before each new one (for example `retries-dlq-at-least-once`, `locks-leases-fencing`, `lab-rate-limit-transfers`, `lab-fencing-payout-lease`, `lab-evolution-wallet-statement`).

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wod07 -b wo/d07a-encoding-retry-durable main
cd /home/suhas/Desktop/DSA-wod07
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
```
Always `backend/.venv/bin/python`. Never push, never merge, never touch `backend/patternforge.db`. Never edit the order file, HANDOFF, MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md`.

## Do (one commit per lesson **with its two labs**; message `feat(content): <lesson id> lesson and labs`, blank line, `Work-Order: WO-D07`)
Order: **`backend-m8-timeouts-retries-backoff` first** (the durable lesson lists it as a prerequisite), then `backend-m9-durable-execution`, then `backend-m2-encoding-formats-compat`.
For each: the lesson file (copy the shape of a merged lesson; `prereqs` must equal the registry row's `prerequisites`, and the tier must equal the row's tier B; the registry row already exists with status `new`: flip it to `live` in the same commit), the transfer lab and the review lab (domains A, B, C all different; the plan row gives A and B and the planted defects), and two `curriculum.json` entries in world 47 (next free `lc`).
- `timeouts-retries-backoff`: assertions on **attempt count**, never elapsed time; `labclock`, `faults` (`delay`, `fail_after`), seeded jitter; retry budget; no retry on 4xx. The registry row `needs: [labclock, faults]`.
- `durable-execution`: the payout workflow crashes after the debit; resume must not debit twice; the review lab's PR uses `datetime.now()`/`random` in the workflow body and reordered steps (`NonDeterminismError`). The row `needs: [durable_log]`; it is in `SUPPORTED_FIXTURES`.
- `encoding-formats-compat`: loan application v1/v2, an old client and a new client sending an unknown field, neither may break; the review lab's PR uses `extra="forbid"` on a model clients send back. Do not repeat `lab-evolution-wallet-statement`'s domain or numbers.
Each lesson: official docs fetched before you cite a signature, `as_of: "2026-12"`; numbers only from runs (`python3 -I`); stories labelled illustrative; no exact timings or tick counts in prose.

## Hard rules (the three mistakes reviews keep finding)
1. Task text never names the answer: `statement.clean`, `constraints`, hint 1 and hint 2, **the `# TODO` comment inside the starter slot** (behaviour words only), and **titles** (review-lab titles name the topic, e.g. `Payout PR Review: Durable Workflows`, never the planted bugs). Only hint 3 may show code.
2. No hard-coded counts in tests. Do not edit existing tests; if one breaks because it assumes a count or a state, **stop on that lesson, skip it, list the test name in the report** (Claude fixes it).
3. A lesson that fails its validators twice is **skipped**, one line in the report; carry on with the next. Hard stop only if `main` is broken before you start.

## Before you say done
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/47-fastapi-labs/' | xargs -n1 basename | sed 's/\.yaml$//')
cd backend && .venv/bin/python -m pytest -q ; cd ..
backend/.venv/bin/python scripts/review_gate.py WO-D07 wo/d07a-encoding-retry-durable --base main
git diff --name-only main...HEAD
```
If `main` moved, `git rebase main` before the gate (stop and report on conflicts). The last list must contain only files from the order's table. Set your QUEUE row to `D07 part 1 implemented <date>, awaiting Claude review`.

## Report (short, plain)
Commits, output of each command, docs pages fetched / not fetched, skipped lessons, open choices, every number in prose with its command. Do not merge. Wait for Claude.
