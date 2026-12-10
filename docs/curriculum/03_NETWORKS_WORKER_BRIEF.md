# Networking track: worker brief (Google Antigravity)

You draft the Networking lessons. Claude reviews every commit, checks facts and links, and merges. The owner approves.

**Start only when** [03_NETWORKS.md](./03_NETWORKS.md) says "approved" in its status line. Draft **one module per task**. Claude writes M0; your first task is **M1**. After M1, stop and wait for review.

## 1. Read first, in this order

1. `AGENTS.md` and `.agents/rules/01-design-invariants.md` (Antigravity loads these itself from the workspace root; read them anyway).
2. `docs/curriculum/PEDAGOGY_GUIDE.md`: lesson schema, tiers, validator.
3. `docs/curriculum/01_GENAI.md` § 2: the 10-step lesson arc and the psychology rules.
4. `docs/curriculum/03_NETWORKS.md`: your module's table row by row, § 6 (simulators) and § 8 (facts).
5. Example lessons to copy the shape from, not the words:
   - Tier B: `content/os/m2-threads-scheduling/process-vs-thread.lesson.yaml`
   - Tier B with Command Cards: `content/os/m8-practical-linux/process-tools.lesson.yaml`
   - Tier C: `content/os/m0-start-here/kernel-types.lesson.yaml`
   - Tier A: `content/os/m3-synchronization/race-conditions.lesson.yaml`
   - Module list with cue cards: `content/os/track.yaml`
6. For a simulator (Tier A only), also `.agents/rules/02`–`05`, and copy the pattern of `frontend/src/components/curriculum/rr.ts` (logic), `RoundRobinSimulator.tsx` (view) and `frontend/tests/rr.test.mjs` (test).

## 2. Where you work

- Folder: `/home/suhas/Desktop/DSA-networks` (a git worktree). Branch: `worker/networks`.
- **Never** open, edit or run commands in `/home/suhas/Desktop/DSA`. That is the owner's checkout.
- Python: `/home/suhas/Desktop/DSA/backend/.venv/bin/python` (shared, read-only use). Node modules: `frontend/node_modules` is a link to the main checkout's; don't run `npm install`.
- New files go in `content/networking/track.yaml` and `content/networking/<module folder>/<slug>.lesson.yaml`. Folder names: `m0-start-here`, `m1-addresses`, `m2-transport`, `m3-dns`, `m4-http`, `m5-tls-journey`, `m6-traffic-cloud`, `m7-debug-hired`. Track header: `track: networking`, `citadel_id: computer_networking`.
- If you run the app: your own database and ports only.
  ```bash
  cd backend && DATABASE_URL=sqlite:////home/suhas/Desktop/DSA-networks/backend/worker.db /home/suhas/Desktop/DSA/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8021
  ```
  ```bash
  cd frontend && API_TARGET=http://127.0.0.1:8021 npm run dev -- --host 127.0.0.1 --port 5184 --strictPort
  ```
  Ports 8000, 8010, 8011, 5173 and 5174 belong to others. Never touch `backend/patternforge.db`.

## 3. Style rules (hard; drafts that break them are rejected)

Added after the M1 review, where every lesson opened the same way and leaned on unexplained jargon.

- **Unique hook per lesson.** Never open with "In the request journey (...)" or any line another lesson uses.
- **Beginner first.** Explain each new term in everyday words before using it. No unexplained acronyms.
- **Short.** Sentences under about 20 words; at most 3 sentences per paragraph; no em-dash chains.
- **Safe examples.** Only documentation IPs (`192.0.2.x`, `198.51.100.x`, `203.0.113.x`) and `example.com/.net/.org`. Exact numbers only.
- **Self-contained guesses.** The figure is hidden until the learner answers, so a predict prompt must make sense without it. Never "in the output above".
- **Real mechanisms.** Story causes are real, specific mechanisms; no invented terms.
- **Copy M0's tone** (`content/networking/m0-start-here/`), not the M1 first draft.

## 4. Content rules

- **Facts:** use only facts in 03_NETWORKS.md § 8, or a primary source (RFC, man page, official docs) you link in the lesson's `resources`. For anything else, put a YAML comment on the line above: `# VERIFY: <claim> — <where you read it>`. Claude checks every VERIFY before merge. Don't write facts from memory without one.
- **Links:** only URLs from § 7, or ones you opened yourself. Mark new ones `# VERIFY: link`.
- **Stories:** never name a real company or incident. Label every scenario `illustrative`.
- **Numbers:** numeric checks show the working step by step. Recompute every number twice.
- **Command Cards:** output is always labelled simulated. Keep it realistic but short.
- **Style:** plain words a first-year student understands. Paragraphs of at most 3 sentences. No emojis. No "most asked" (say "commonly asked"). Each lesson keeps its blueprint row: same ID, level, tier, analogy, backend angle, visual.
- **Guardrails** at the top of 03_NETWORKS.md (HTTP/2 vs HTTP/3, 0-RTT replay, one sentence on post-quantum) are hard rules.
- **Answers:** spread correct choices across positions. Run `scripts/spread_answers.py` on the module, then re-read every explanation so none says "the second option".
- **Don't** edit `content/learning_paths.yaml`, `content/curriculum.json`, `backend/`, the migration (§ 9) or any `.md` file. Those are Claude's. If something there blocks you, say so in your report.

## 5. Before each commit

```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/check_lessons.py "content/networking/<folder>/*.lesson.yaml"
```
```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/validate_curriculum.py
```
```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/prose_check.py "content/networking/<folder>/*.lesson.yaml"
```
Every lesson must print `ok` (average 16 words per sentence or less; M0 averages about 14). Split every sentence it warns about unless it is a list after a colon.

If you touched `frontend/`: `npx tsc --noEmit`, `npm run build` and `npm run test:journey` in `frontend/`. All must pass. Paste their last lines in your report.

## 6. Commit and report

- One commit per module: `feat(net): M<n> "<module title>"`. Body: lesson IDs, and the list of VERIFY lines.
- Never `git push`, `merge`, `rebase`, `reset --hard`, delete branches, or run `rm -rf`, `DROP` or `DELETE`. Never sign in anywhere or type credentials.
- Report back with: files added, checks run (with output), every VERIFY item, and anything in the blueprint you think is wrong. Disagreeing with the blueprint is welcome; silently changing it is not.
