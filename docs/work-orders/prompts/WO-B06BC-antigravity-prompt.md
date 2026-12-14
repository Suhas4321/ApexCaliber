# Antigravity task: WO-B06 batches B and C in ONE run (one branch, no stops in between)

> Written 14 Dec 2026 by Claude. The owner is away and cannot answer. **Finish both batches in this one run.** Read first, in this order: [LAB_AUTHORING_RULES.md](../LAB_AUTHORING_RULES.md) (all rules binding), [WO-B06](../WO-B06-backend-content-batches.md), then the two batch prompts [WO-B06B](./WO-B06B-antigravity-prompt.md) and [WO-B06C](./WO-B06C-antigravity-prompt.md) (they hold the lesson lists, fixtures to read and the one-off tasks). Specs per lesson: `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` § 3.

## Differences from the two batch prompts (these win)
- **One worktree, one branch:** `git worktree add /home/suhas/Desktop/DSA-wob06bc -b wo/b06bc-di-asyncio-persistence main`, `ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv`. Ignore the per-batch worktree names. Do batch B's lessons first, then batch C's, on this branch.
- Batch B is **not** merged to `main`; ignore "Needs". Batch A is merged: the world-47 `lc` numbers continue after 9846 (check `content/curriculum.json`, do not guess).
- Commit messages and trailers: `Work-Order: WO-B06` (gate: `review_gate.py WO-B06 wo/b06bc-di-asyncio-persistence --base main`).
- **Do not stop to ask or to say "shall I continue".** If a validator rejects something outside your files, or a lesson fails twice, **skip that lesson**, write one line under "Skipped" in your report, and carry on with the next one. Hard stop only if `main` itself is broken (the existing tests fail before you change anything).
- Never merge, never push, never touch `backend/patternforge.db`, never edit the order, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md` (set it to `batches B+C implemented <date>, awaiting Claude review`).
- Review labs: hint 1 and the `constraints` list must not name the planted bugs; hint 1 is a nudge only. Only hint 3 may show code. (Batch A broke this and Claude had to fix it.)

## Before you say done (one report for both batches)
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/47-fastapi-labs/' | xargs -n1 basename | sed 's/\.yaml$//')
cd backend && .venv/bin/python -m pytest -q ; cd ..
backend/.venv/bin/python scripts/review_gate.py WO-B06 wo/b06bc-di-asyncio-persistence --base main
git diff --name-only main...HEAD
```
Report (short, plain): commits, the output of each command, docs pages fetched / not fetched, skipped lessons and why, open choices, every number in prose with its command. Then stop and wait for Claude.
