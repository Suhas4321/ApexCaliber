# Databases & SQL track: worker brief (Google Antigravity)

You draft the Databases & SQL simulators and lessons. Claude reviews every commit, checks facts, runs every SQL example, and merges. The owner approves.

The blueprint is [04_DBMS_AND_SQL.md](./04_DBMS_AND_SQL.md) (approved 11 Dec 2026). Do **one task at a time**, then stop and wait for review. Claude writes the `table` and `schema` figures and M0; your tasks start with the M1 simulators.

## 1. Read first, in this order

1. `AGENTS.md` and `.agents/rules/01-design-invariants.md`.
2. `docs/curriculum/PEDAGOGY_GUIDE.md`: lesson schema, tiers, validator.
3. `docs/curriculum/01_GENAI.md` § 2: the 10-step lesson arc and the psychology rules.
4. `docs/curriculum/04_DBMS_AND_SQL.md`: guardrails, § 2 (how lessons teach), your module's rows in § 4, § 6 (simulators), § 9 (facts).
5. Example lessons, for shape only (never copy their words):
   - Tier B: `content/networking/m0-start-here/client-server.lesson.yaml`
   - Tier A: `content/networking/m2-transport/tcp-lifecycle.lesson.yaml`
   - Tier C: `content/os/m0-start-here/kernel-types.lesson.yaml`
   - Module list: `content/networking/track.yaml`
6. Simulators: `.agents/rules/02`–`05`, then copy the pattern of the Networking simulators, which use **HTML hairline grids, not scaled SVG**:
   - logic: `frontend/src/components/curriculum/tcpLifecycle.ts`, `hol.ts`
   - view: `TcpLifecycleSimulator.tsx`, `HolBlockingSimulator.tsx`, and their `.cv-tcp*` / `.cv-hol*` blocks in `curriculum.css`
   - test: `frontend/tests/tcpLifecycle.test.mjs`, `hol.test.mjs`

## 2. Where you work

- Folder: `/home/suhas/Desktop/DSA-dbms-worker` (a git worktree). Branch: `worker/dbms`.
- **Never** open, edit or run commands in `/home/suhas/Desktop/DSA`, `/home/suhas/Desktop/DSA-dbms` or any other `DSA-*` folder.
- Python: `/home/suhas/Desktop/DSA/backend/.venv/bin/python` (shared; use it, don't install into it). Node modules: `frontend/node_modules` links to the main checkout's; don't run `npm install`.
- Lessons go in `content/dbms/<module folder>/<slug>.lesson.yaml`. Folders: `m0-start-here`, `m1-core-sql`, `m2-window-functions`, `m3-writing-data`, `m4-schema-design`, `m5-storage-indexes`, `m6-query-performance`, `m7-transactions`, `m8-scaling`, `m9-interview`.
- If you run the app, use your own database and ports only:
  ```bash
  cd backend && DATABASE_URL=sqlite:////home/suhas/Desktop/DSA-dbms-worker/backend/worker.db /home/suhas/Desktop/DSA/backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8022
  ```
  ```bash
  cd frontend && API_TARGET=http://127.0.0.1:8022 npm run dev -- --host 127.0.0.1 --port 5185 --strictPort
  ```
  Ports 8000, 8010, 8011, 8021, 8031, 5173, 5174, 5184 and 5194 belong to others. Never touch `backend/patternforge.db`.

## 3. Style rules (hard; drafts that break them are rejected)

- **Unique hook per lesson.** No shared opener. Never "In this lesson…", "Databases are everywhere", or a line another lesson uses.
- **Beginner first.** Explain each term in everyday words before using it. No unexplained acronyms.
- **Short.** Sentences under about 20 words; at most 3 sentences per paragraph.
- **Show the rows.** Every SQL idea comes with a tiny table (≤ 6 rows, ≤ 4 columns) and its output. `NULL` is always written `NULL`, never left blank.
- **Library analogy family** (blueprint § 2): table = shelf, row = book, primary key = call number, index = card catalogue, page = shelf section, WAL = logbook, MVCC = dated photocopies. Reuse it; don't invent a new analogy per lesson unless the row says so.
- **Self-contained guesses.** A predict prompt must make sense without the hidden figure. Never "in the table above".
- **Logical order, not engine order.** Say "SQL reads `FROM` first", never "the database executes `FROM` first".

## 4. Content and code rules

- **Run every query.** Every SQL example, predict answer and test expectation must come from actually running it:
  ```bash
  /home/suhas/Desktop/DSA/backend/.venv/bin/python -c "import sqlite3; c=sqlite3.connect(':memory:'); c.executescript(open('/tmp/x.sql').read()); print(c.execute('SELECT ...').fetchall())"
  ```
  Use only SQL that also runs on PostgreSQL (`COALESCE` not `IFNULL`; no SQLite date functions). PostgreSQL-only output (EXPLAIN, lock and serialization errors) is labelled **simulated output**.
- **Facts:** only facts in blueprint § 9, or a primary source (PostgreSQL docs) you link in `resources`. For anything else, add `# VERIFY: <claim> — <where you read it>` on the line above. Claude checks every VERIFY.
- **Links:** only URLs from blueprint § 8, or ones you opened yourself, marked `# VERIFY: link`.
- **Stories:** never name a real company or incident. Label every scenario `illustrative`.
- **Simulators:** logic in a pure `.ts` file (no React, no DOM, no `Math.random()`), view in a `.tsx`, test in `frontend/tests/<name>.test.mjs`. Dark stage (`cv-sim`, `data-zone="night"`), stage tokens only, one green accent, no violet, keyboard-operable, state never shown by colour alone (use strike-through, labels, check marks), nothing looping under reduced motion, no new npm dependency.
- **Registering a simulator** takes exactly three one-line edits, and these are the only edits you may make outside `frontend/src/components/curriculum/`, `frontend/tests/` and `content/dbms/`: the `component` Literal in `backend/app/curriculum_schema.py`, the union in `frontend/src/api/learningTypes.ts`, and one render line plus import in `LessonV3Body.tsx`.
- **Answers:** spread correct choices across positions with `scripts/spread_answers.py`, then re-read every explanation so none says "the second option".
- **Don't** edit `content/learning_paths.yaml`, `content/curriculum.json`, other `backend/` files, the migration, or any `.md` file. If something blocks you, say so in your report.

## 5. Before each commit

```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/check_lessons.py "content/dbms/<folder>/*.lesson.yaml"
```
```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/validate_curriculum.py
```
```bash
/home/suhas/Desktop/DSA/backend/.venv/bin/python scripts/prose_check.py "content/dbms/<folder>/*.lesson.yaml"
```
If you touched `frontend/`, in `frontend/`: `npx tsc -b --noEmit`, `npm run build`, `npm run test:journey`. All must pass. Paste their last lines in your report.

## 6. Commit and report

- One commit per task: `feat(dbms): <task>`. Body: files, and the list of VERIFY lines.
- Never `git push`, `merge`, `rebase`, `reset --hard`, delete branches, or run `rm -rf`, `DROP` or `DELETE` against anything but an in-memory test database. Never sign in anywhere or type credentials.
- Report: files added, checks run (with output), every VERIFY item, and anything in the blueprint you think is wrong. Disagreeing is welcome; silently changing the blueprint is not.
