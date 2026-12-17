# Antigravity task: WO-B06 batches D, E and F in ONE run (one branch, no stops in between)

> Written 14 Dec 2026 by Claude. The owner is away and cannot answer. **Finish all three batches in this one run.** Read first, in this order: [LAB_AUTHORING_RULES.md](../LAB_AUTHORING_RULES.md) (all rules binding), [WO-B06](../WO-B06-backend-content-batches.md), then the three batch prompts [WO-B06D](./WO-B06D-antigravity-prompt.md), [WO-B06E](./WO-B06E-antigravity-prompt.md), [WO-B06F](./WO-B06F-antigravity-prompt.md) (they hold the lesson lists, fixtures to read and one-off tasks). Per-lesson spec: `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` § 3. Batches A, B and C are merged to `main`; the 35 lessons and 58 labs already there are your golden examples (read two lessons and two labs of the same kind before writing each new one).

## Differences from the three batch prompts (these win)
- **One worktree, one branch:** `git worktree add /home/suhas/Desktop/DSA-wob06def -b wo/b06def-auth-caching-queues main`, `ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv`. Ignore the per-batch worktree names. Order: D, then E, then F, on this branch.
- Ignore each prompt's "Needs" line. World-47 `lc` numbers continue after 9868 (check `content/curriculum.json`, do not guess).
- Commits and trailer: `Work-Order: WO-B06`. Gate: `review_gate.py WO-B06 wo/b06def-auth-caching-queues --base main`. If `main` moved while you worked, run `git rebase main` before the gate; if the rebase conflicts, stop and report.
- **Do not stop to ask or say "shall I continue".** If a validator rejects something outside your files, or a lesson fails twice, **skip that lesson**, one line under "Skipped" in the report, and go on. Hard stop only if `main` is broken before you change anything.
- Never merge, never push, never touch `backend/patternforge.db`, never edit the order, HANDOFF or MASTER_PLAN. Only your row in `docs/work-orders/QUEUE.md` (set `batches D+E+F implemented <date>, awaiting Claude review`).
- Existing tests: if one breaks because it assumes a specific lesson is still `planned` or a hard-coded count, **do not edit it**; list it in the report (Claude fixes those).
- Review labs: hint 1 and the `constraints` list must not name the planted bugs; hint 1 is a nudge only. **Hint 2 gives the idea and where to read, no code.** Only hint 3 may show code. Build-lab statements describe behaviour, never the API that solves it. (Batches A and B+C each broke this once and Claude had to fix hints; do not repeat it.)
- After batch F every backend lesson is live. Report `validate_data_systems.py` counts and list any backend registry row still `planned`.

## Before you say done (one report for all three batches)
```bash
backend/.venv/bin/python scripts/validate_curriculum.py | tail -1
backend/.venv/bin/python scripts/validate_data_systems.py
backend/.venv/bin/python scripts/validate_content.py $(git diff --name-only main...HEAD | grep 'content/questions/47-fastapi-labs/' | xargs -n1 basename | sed 's/\.yaml$//')
cd backend && .venv/bin/python -m pytest -q ; cd ..
backend/.venv/bin/python scripts/review_gate.py WO-B06 wo/b06def-auth-caching-queues --base main
git diff --name-only main...HEAD
```
Report (short, plain): commits, output of each command, docs pages fetched / not fetched, skipped lessons and why, open choices, every number in prose with its command. Then stop and wait for Claude.
