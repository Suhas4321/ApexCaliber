---
name: apex-checkpoint-executor
description: Enforces ApexCaliber's strict step-by-step checkpoint execution workflow—git branch hygiene, scoped edits, TypeScript/lint/test/build gates, local server verification on port 8010, and updating the Living Status & Checkpoint Tracker in docs/APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md. Activate whenever implementing any numbered ApexCaliber checkpoint (e.g., Checkpoint 3.5, 4, 5, 6, 7).
---

# ApexCaliber Checkpoint Executor

Execute one small, isolated checkpoint at a time without breaking existing flows or drifting into unapproved scope.

## Mandatory Execution Order

### 1. Pre-Flight & Git Hygiene
1. Read `docs/APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md` (`Living Status & Checkpoint Tracker`) and `AGENTS.md` to confirm the exact scope and guardrails of the active checkpoint.
2. Run `git status -s` and `git branch -vv`.
3. If the prior checkpoint has uncommitted changes that belong to it, commit them cleanly with a descriptive commit message before creating a new checkpoint branch (`feat/checkpoint-<id>-<slug>`). Never mix two checkpoints into one uncommitted diff.

### 2. Strictly Scoped Implementation
1. Modify **only** the files authorized for the active checkpoint. Never touch unrelated routes, backend schemas, or future checkpoints early.
2. Respect `.agents/rules/01-design-invariants.md` through `05-frontend-qa-gate.md` (no `#8b5cf6`/`text-orchid`, no `transition-all`, no `animate-pulse` on reading UI, explicit `:focus-visible` outlines, `>= 44px` mobile hit targets, dark & light theme parity).

### 3. Verification Gates (Every Checkpoint)
Run inside `frontend/` (and `backend/` if Python files were touched):
1. `git diff --name-only` — confirm zero out-of-scope files were modified.
2. Static scan on changed files for banned tokens (`#8b5cf6`, `text-orchid`, `bg-brand`, `text-brand`, `transition-all`, `animate-pulse`, `focus:outline-none`).
3. `npx tsc --noEmit` — must pass with **0** errors.
4. `npx oxlint <touched-ts-tsx-files>` — must pass with **0** warnings and **0** errors.
5. `npm run test:journey` — all tests must pass.
6. `npm run build` — clean Vite production bundle.
7. If backend files changed: run `./run.sh test` (pytest + `scripts/validate_content.py`).
8. Verify the running local server (`http://127.0.0.1:8010`) serves the target routes and newly built `/assets/*` bundles with `200 OK` (start/restart Uvicorn daemon only if needed).

### 4. Mandatory Living Blueprint Update
Before reporting completion:
- Update `## Living Status & Checkpoint Tracker` in `docs/APEXCALIBER_UNIFIED_LEARNING_BLUEPRINT.md` so it reflects:
  - Newly completed checkpoint status, branch name, and commit hash (if committed).
  - Current active / next upcoming checkpoint.
  - Any newly uncovered edge cases or curriculum updates.
