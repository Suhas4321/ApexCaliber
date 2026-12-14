# HANDOFF: read this first (new agent, new session)

> **Written:** 11 Dec 2026 by Claude (Opus, Claude Code desktop) for the next agent, which runs on a different inference provider with **no chat history**. Everything you need is in files; this page tells you which ones, what is done, what is waiting, and how to work.
> **Keep this file alive.** After every finished step, edit § 4 "Now / next" and add one line to § 11 "Update log" (date, what, commit). Also update the status line in `docs/work-orders/QUEUE.md` (DSA) or `docs/curriculum/MASTER_PLAN.md` (other tracks), in the **same commit** as the work.

---

## 0. Your first 10 minutes (do these in order, read nothing else yet)

1. `git status` and `git log --oneline -8` in `/home/suhas/Desktop/DSA` (branch should be `feat/dsa-concept-first`). Only `.claude/launch.json` should show as modified; **never commit it**.
2. Read this file to the end.
3. Read `AGENTS.md` (project contract), then `docs/work-orders/QUEUE.md` (DSA status table), then `docs/work-orders/README.md` and `docs/work-orders/REVIEW_PROTOCOL.md`.
4. Only then open the specific order or file your task needs. Do **not** read all work orders or the whole `content/` tree: it costs tokens and you do not need it.
5. Ask the owner which item in § 4 to do, unless they already said.

---

## 1. Who is who and how the owner wants to work

- **Owner:** Suhas, a job-seeking engineer in Bengaluru (SDE-1 interviews). Builds **ApexCaliber**, an interactive learning studio (DSA, Python, SQL, OS, Networking, Backend, AI, System Design) at `/home/suhas/Desktop/DSA`.
- **Roles:**
  - **Claude (you)** = architect, planner and reviewer. You write work orders (WO) and the ready-to-paste prompt for the worker, review the worker's branch, fix small things yourself, merge, and keep status lines.
  - **Antigravity** (Google, free) = the worker. It implements lessons, backend and content from your work orders. It cannot see your chat; give it a short pasteable prompt that points at the order file.
  - Claude also does **UI work** itself (owner preference), with the reference-first flow below.
- **Reply style ("caveman"):** short, plain words, bullet points, explain any jargon in one line. The owner often dictates by voice. Think critically like a principal engineer; disagree when something is wrong, but say why simply.
- **Don't keep the worker idle:** always have the next 1–2 work orders written before the worker finishes the current one. Give one prompt that covers them.
- **UI changes:** reference links → owner picks → mockup images (desktop + phone, light + dark) → owner approves → build. Never jump from text plan to code. Never remove something the owner said they like.
- **Status rule:** every step (written / implemented / reviewed / merged / owner signed off) gets one dated line in `QUEUE.md` or `MASTER_PLAN.md` the same day, so a new agent never has to guess.

## 2. Hard rules (never break)

- **No destructive commands** (`DROP`, `DELETE`, `rm -rf`, `git reset --hard`, force-push, branch delete) without the owner saying yes in chat.
- **Never push and never merge into `main`** without the owner. All recent work is local on `feat/dsa-concept-first`.
- **Never edit the real database by hand** (`backend/patternforge.db`). It is changed only by the app's startup sync, and only after a dry run on a copy + owner go. A scratch DB in your temp folder is fine.
- **Lesson text lives in `content/**.yaml` only**, never in `.md` docs. The DB is generated from content by an idempotent seed.
- **Honesty:** never invent numbers, timings, company incidents or testimonials. Every number in a lesson is run with `python3 -I` before it goes into an order. Stories are labelled `illustrative`.
- **UI:** no violet; keep native `<select>`; modals and drawers use Radix Dialog; run `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` in `frontend/` before finishing any UI change.
- **Passwords:** never type the owner's passwords. Test users only on a localhost scratch server.
- Commit trailer for your commits: `Co-Authored-By: <your model> <noreply@anthropic.com>` (or your provider's equivalent). Worker commits carry `Work-Order: WO-xx`.

## 3. Map of the repo (only what you need)

| What | Where |
| :--- | :--- |
| Project contract, stack, design invariants | `AGENTS.md`, `DESIGN.md`, `UX-CONTRACT.md`, `.agents/rules/` |
| Product vocabulary and journey | `PRODUCT.md` |
| **DSA work-order status (main tracker)** | `docs/work-orders/QUEUE.md` |
| Worker rules, house style, review steps | `docs/work-orders/README.md`, `GOLDEN_REFERENCE.lesson.yaml`, `REVIEW_PROTOCOL.md` |
| Each DSA order | `docs/work-orders/WO-*.md` |
| All-tracks status (GenAI, OS, Networks, DBMS, Backend) | `docs/curriculum/MASTER_PLAN.md` |
| Lesson schema, tiers, validator rules | `docs/curriculum/PEDAGOGY_GUIDE.md`, `backend/app/curriculum_schema.py` |
| UI plan and phases | `docs/ui/UI_UX_PLAN.md` |
| DSA lesson plan (every lesson's id, problems, prereqs, legacy ids, module status) | `content/dsa/plan.yaml` |
| DSA live module list (what the app loads) | `content/dsa/track.yaml` (created by WO-14a) |
| DSA lessons | `content/dsa/m0-start-here/` … `content/dsa/m10-extras/` |
| Problems (191 DSA + other tracks) | `content/curriculum.json` (index) + `content/questions/<world>/<slug>.yaml` |
| Pattern tags per problem | `content/patterns/dsa.yaml` |
| Interview sets | `content/prep_sets/dsa.yaml` |
| Old (pre-v3) lessons of all tracks | `content/learning_paths.yaml` |

**Scripts you will use** (run from the repo root; Python is `backend/.venv/bin/python`):

| Script | Checks |
| :--- | :--- |
| `scripts/review_gate.py WO-xx <branch> [--base X]` | The gate: G1 branch contains base · G2 `Work-Order:` trailer · G3 only files listed in the order's "Files to create / change" table · G4 `content/dsa/track.yaml` unchanged unless order is `WO-14*` · G5 validators · G6 backend tests · G7 tsc/build if frontend changed. Default base `feat/dsa-concept-first`. |
| `scripts/validate_dsa.py <paths>` (`--final` at the very end) | DSA lesson rules D01–D26 (word counts, hooks ≤ 40 words with one "?", ≤ 3 sentences per paragraph, banned words, figures run, plan match, D10 `done` modules have no `TODO(owner)`, D26 track.yaml matches plan status). |
| `scripts/validate_curriculum.py` | All v3 lessons of all tracks load. |
| `scripts/validate_prep_sets.py` | Interview sets (P10: refreshers are real lesson ids). |
| `scripts/validate_content.py [slugs]` | Problems: schema, reference + brute-force pass tests. Full run ≈ 3 min (last full run 11 Dec: 282 checked, 0 failed). |
| `scripts/migrate_lesson_aliases.py --db backend/patternforge.db` | **Dry run** of the lesson switch on a temp copy. Never writes the real DB. |
| `scripts/review_order_facts.py <order.md> <lesson folder>` | Claude's helper: hook exact? predicts present? every question with its marked answer, every python figure's output. |
| Backend tests | `cd backend && .venv/bin/python -m pytest -q` (132 pass on the WO-14a branch, 128 on feat). |

**Branches and worktrees:** cleaned up 11 Dec 2026 (owner yes). Only `main`, `feat/dsa-concept-first` (this checkout), `fix/review-followups` (6 commits not in `main`, kept, worktree `/home/suhas/Desktop/DSA-followups`) and two `claude/*` session branches are left, on GitHub only `main`. For a new order, cut a fresh branch and worktree from `main` (e.g. `git worktree add ../DSA-woNN -b wo/NN-name main`). `git worktree list` shows them. Never edit inside a worker's worktree while the worker is writing there.

## 4. Now / next (keep this section current)

### 4.0 Resume & Interview track: all 8 modules built (36 lessons), waiting for owner review (14 Dec)

Built: `content/resume/` with `track.yaml` (citadel `interview_prep`) and all 36 lessons (M0 to M7). The folder is git-excluded (public repo; personal-use). Gate: `validate_curriculum.py` OK (291 lessons), `prose_check.py` ok (2 length warnings), 132 backend tests pass, `tsc` clean, dry run on a DB copy shows no progress rows moved. The two planned simulators (`PrecisionRecallDrill`, `GepaLoopStepper`) were **not built**: `precision-recall` and `gepa-paper` are Tier B (blueprint § 6 allows this).

Tracked edits: citadel `interview_prep` in `content/curriculum.json` and the frontend maps. Nothing committed yet.

**Waiting for the owner:** read the track in the app and say what to fix. Later, with a separate yes: retire the W38 Resume Grill; build the two simulators. Keep a manual backup of `content/resume/`. Before any public deploy: delete `content/resume/` and the `interview_prep` citadel entry, then `grep -rn "from your work" content/`.

### 4.1 WO-14a merged (11 Dec); backend restarted, DB synced

Done: merged into `feat` (`b6c8163`), DB copied to `backend/patternforge.before-14a.db` (md5 `77ebabfe…` same as real DB), dry run re-run: 20 rows / 14 lessons, matches. Backend restarted by Claude (owner OK): 20 migration lines, 14 lessons removed, 238 lessons, matches. Real DB is now changed; rollback copy is `backend/patternforge.before-14a.db`. **Left:** open `/tracks/dsa` and one lesson in the browser, then mark WO-14a fully done. Old instructions below kept for reference.

WO-14a switches the reviewed DSA modules on for learners. **Status:** reviewed by Claude, dry run clean, waiting for the owner to say go.

- Branch `wo/14a-switch-m3-m7` (worktree `/home/suhas/Desktop/DSA-wo14a`), tip `472f747`. Gate: 6/6 pass, 132 tests.
- What it does: `content/dsa/track.yaml` lists M0, M2–M10 (positions 1, 3–11; slot 2 kept for M1); `plan.yaml` marks them `status: live`; deletes the whole old `dsa-foundations` module (14 old lessons) from `learning_paths.yaml`; `contains-duplicate` lock → `dsa-m3-hash-map-set`; 160 set refreshers → v3 ids (Claude did this, `472f747`); backend: practice problems now show on v3 lessons (`practice.asked`), `practice_signals` hides `TODO(owner)`, prereqs to planned-but-not-live lessons are skipped.
- Dry run (11 Dec, on a copy): 20 progress rows moved, all mastered (3 learners), 14 old lessons + 1 module removed, lessons 208 → 238, modules 43 → 52. Real DB md5 before and after: `77ebabfe7b2c183aff19a2ebe84e536f` (unchanged).

**When the owner says go** (do exactly this, report each step):
1. `git merge --no-ff wo/14a-switch-m3-m7` into `feat/dsa-concept-first` (message: `merge: WO-14a switch on M0, M2–M10 (reviewed, dry run clean)`).
2. Back up the real DB: `cp backend/patternforge.db backend/patternforge.before-14a.db` (a copy, not a move).
3. Re-run the dry run on `feat` and confirm it still says 20 rows / 14 lessons (the DB may have changed since).
4. The owner restarts the backend (or you do, if they ask) and you read the `lesson migration:` log lines; they must match the dry run.
5. Open `/tracks/dsa` in the browser: M0, M2 … M10 appear, no old "Start here" module; open one lesson and check practice problems are listed.
6. Update QUEUE (WO-14a → done, merged `<commit>`) and § 11 below.

### 4.2 WO-13 done (Claude built it, 11 Dec; Antigravity out of quota)

Branch `wo/13-m1-basics` (5 commits) merged into `feat`; M1 switched on (`track.yaml` pos 2, plan `status: live`), tests updated for 47 lessons / 288 problems. `validate_dsa` 47 checked, 0 failed; backend 132 pass. Lessons were written and checked by the same agent (no second review); owner may want a read of the 3 M1 lessons. The real DB gets the 3 new lessons at the next backend restart (no legacy ids, so no progress moves).

### 4.3 Campus-40 set v2: done (11 Dec)

Owner chose option A: the 6 star problems replace 6 non-warm-up problems (`set-mismatch leaders-in-an-array plus-one search-insert-position maximum-average-subarray-i find-the-index-of-the-first-occurrence-in-a-string`); `version: 2`; refreshers `dsa-m1-pattern-printing`. `validate_prep_sets.py` passes again.

### 4.4 Owner tasks (remind them; don't do them yourself)

- **Review the 19 signals** (Claude drafted all 19 on 11 Dec; edit any you disagree with, in each lesson's `practice.signals`). `validate_dsa.py content/dsa --final` now passes. When you are happy, set the modules to `status: done` in `plan.yaml` (and keep `track.yaml` in step, rule D26).
- **Sign off UI-2** (not yet reviewed by the owner): mode bar (connected strip, design A), six interview-set cards with "View problems" drawer, soft "Quick idea first?" screen, Patterns tab levels, Mixed Review page `/mixed-review/dsa` with 20-min timer, "Due for review" box. Commits `b7a354f`, `4b2467a`.
- **Decide when to merge `feat/dsa-concept-first` into `main` and push.** Nothing from 11 Dec is pushed.
- **Next Antigravity order: tell it "D03 merged, go to the next one"**; it picks WO-B05 part A from the master prompt (`docs/work-orders/prompts/MASTER-antigravity-queue.md`). Claude reviews each report and asks you before each merge.

### 4.5 Later DSA work (plan, then order)

- **UI-3** (Claude builds, reference-first flow): concept rows on the roadmap, a skip check (4 questions, pass at 3), refresher link, "2 fails → offer the lesson" nudge, inline lesson offer in sets, and **show `practice_signals` and `practice_questions` on the lesson page** (the API returns them since WO-14a; the frontend does not show them yet).
- Retire merged worktrees/branches `wo/01`…`wo/12` (owner OK first).

## 5. DSA concept-first: what is done (11 Dec 2026)

| Piece | State |
| :--- | :--- |
| WO-01 pattern tags API, WO-02 interview sets API, WO-03 Mixed Review + mastery + review list API, WO-04 schema/validators/plan | done and merged into `feat`. `main` has WO-01, WO-02, WO-04, WO-05 and UI-2 part 1 (merge `ffca20b`); WO-03 and everything after are only on `feat` |
| WO-05 M3 linear (6) · WO-06 M4 patterns (9) · WO-07 M5+M6 (4) · WO-08 M7 trees/heaps (6) · WO-09 M8 graphs (5) · WO-10 M9 greedy/DP (4) · WO-11 M10 extras (2) · WO-12 M0+M2 (8) | all reviewed and merged into `feat` (44 lessons, 0 failed, 19 waiting for owner signals) |
| UI-2 part 1 + 1b + 2 | built by Claude, on `feat`, owner sign-off pending |
| WO-14a switch | reviewed, waiting for owner go (§ 4.1) |
| WO-13 M1 | written, not started |
| WO-14 final, UI-3 | queued |

**Owner decisions to respect** (all 11 Dec 2026):
- Lessons are **offered, never required**, for interview-set problems (server skips the 409 for prep-set problems; page shows a skippable "Quick idea first?" screen with `?via=prep`).
- **Per-module switch:** each module goes live once reviewed. `status: live` = switched on, owner signals may be pending; `status: done` = live and no `TODO(owner)` (validator D10).
- Mode bar design A (connected strip). Interview-set cards show one coverage line ("Covers 12 of 12 core patterns · you've started N. See them in Patterns"), not chips.

## 6. How to review a worker's branch (the routine that worked)

1. Read the worker's report, but trust only what you re-run.
2. Gate: `backend/.venv/bin/python scripts/review_gate.py WO-xx <branch> --base <base>`. The base is what the order says (stacked orders: WO-08 base `wo/07…`, etc.). **G1 fails falsely** when you committed to `feat` after the worker cut its branch; check `git log feat..branch` and rerun with `--base <the commit it was cut from>`.
3. Facts: `python3 scripts/review_order_facts.py docs/work-orders/WO-xx.md <worktree>/content/dsa/<module>`. Check every marked answer by hand (run it in `python3 -I` if unsure), that hooks are EXACT, answer positions vary, figures print what the lesson claims.
4. Grep for unmeasured claims: `grep -n -i "second\|faster\|measured\|ms\b" <files>`. Remove any number nobody ran.
5. Read one lesson's prose in full for house style (short sentences, terms explained, illustrative story).
6. Small fixes: commit them yourself **on the worker's branch** with the `Work-Order:` trailer. Bigger ones: send back with a precise note.
7. Merge with `git merge --no-ff <branch>`, then on `feat` run `validate_dsa.py content/dsa`, `validate_curriculum.py`, `validate_prep_sets.py`, and the backend tests.
8. Status line in QUEUE (accepted / merged commit / fixes) + § 11 here.

**Mistakes the worker made before (watch for them):** old order versions (tell it to pull first); `simply`/em-dash (D19); hooks over 3 sentences (D01: check your own orders with a script before sending); figures that state results in comments but do not print; code that mutates its input by aliasing (`out = [intervals[0]]`); unverified speed claims.

**Mistakes Claude made before (don't repeat):** an order said `status: done` for live modules (clashed with D10); a hook with 4 sentences; forgot that removing old lessons breaks set refreshers (P10). Before sending any order: run every number, check hooks with a script, run `review_gate.allowed_files('WO-xx')` to confirm the gate parses its file table, and think through which validators the change will touch.

## 7. How to write a DSA lesson work order (pattern of WO-06 … WO-13)

- Plan rows in `content/dsa/plan.yaml` already fix id, title, position, prereqs, legacy ids, first problem, asked list (≤ 6, Easy → Medium → Hard), patterns. The order adds: exact hook (≤ 40 words, exactly one "?", ≤ 3 sentences, unique first 6 words), the one idea, idea figure, fixed analogy + `breaks`, example figure (must print), visual bars with run numbers, 2 predicts (some exact), 2 checks (trap + task fit), when-not-to-use, illustrative story, deck card, deeper, 2 docs resources, signals (or `TODO(owner)` for Core/Important patterns).
- Every number: run it with `python3 -I` and state "run by Claude on <date>" in the order.
- Files table under `## Files to create / change` with backticked paths (the gate parses it). "Do not touch" section. Acceptance commands with exact expected output. "Report back" list.

## 8. Other tracks (from `docs/curriculum/MASTER_PLAN.md`)

| Track | State | Next |
| :--- | :--- | :--- |
| GenAI | M0–M11, 54 lessons, verified 10 Dec, merged to `main` | owner review; dry run of retiring old `ai-*` lessons |
| OS & Linux | done 10 Dec, 54 lessons, 4 simulators | — |
| Networking | done, 45 lessons, merged to `main` 11 Dec | — |
| DBMS & SQL | in progress on `curriculum/sprint-4-dbms` (worktrees `DSA-dbms`, `DSA-dbms-worker` on `worker/dbms`): M0 (4) + M1 (7) reviewed + M2 to M7 (34 lessons) built by Claude 11 Dec (self-reviewed) + M8, M9 (9 lessons) built by Antigravity, reviewed and fixed by Claude 11 Dec = **55 of 55 lessons**; all 5 simulators built (QueryPipelineStepper, JoinMatchSimulator, WindowFunctionStepper, BPlusTreeSimulator, IsolationTimeline) | **Migration APPLIED to the real DB on 11 Dec (backup `backend/patternforge.before-dbms-genai.db`), both simulators browser-checked; DBMS and GenAI now live in the app. Owner reads M2 to M9 lessons. `feat` merged into `main` and pushed 11 Dec (owner yes, `origin/main` = `258c841` + this note). Next: owner picks stale branches to delete (list first, delete only with yes), then interview prep** (blueprint rows in `docs/curriculum/04_DBMS_AND_SQL.md` § 4). M2 to M7 live on `worker/dbms` and `curriculum/sprint-4-dbms` (not on `feat`/`main`) |
| Backend / FastAPI + Infra split | blueprint `05_FASTAPI_AND_INFRA.md` + active-loop plan `05a_FASTAPI_ACTIVE_LOOP_PLAN.md`, **approved 12 Dec**; spike done; **WO-B01 + WO-B02 built 12 Dec on `wo/b01-fastapi-lab`** (not merged, not reviewed by a second agent). **Owner paused implementation 12 Dec:** `WO-B03` to `B05` and the roadmap `05b` are written, nothing released | owner reviews `05b`, `WO-B03..B05`; **DDIA 2E plan** [`06`](./curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) **approved 13 Dec (D1 to D12, all defaults)**; `WO-D01` merged to `main` (with B01 + B02, local only, not pushed); `WO-D02` (views API) built on `wo/d02-views-api`; `WO-D03..D08` written, not started, then merges B01/B02; release order in `05b` § 8 and `06` § 9 (D01 + D02 first, B03a, UI-B1 mockups, B05a, B04 pilot) |
| System Design content, Python & Data | still old syllabus, no blueprint | write blueprints when the owner asks |

## 9. Local dev and browser checks

- `.claude/launch.json` (owner's file, uncommitted) has a `backend-scratch` config: serves `frontend/dist` on port 8011 with a scratch DB. Use it for UI checks; never point it at the real DB.
- The test user on the scratch DB was created in-page with a random password; make a new one if needed (never type the owner's password).
- After UI edits: `cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build`, then check 1440 / 1024 / 768 / 375 px, light + dark, no sideways scroll, console clean.

## 10. Token-saving tips for the next agent

- Use `grep -n` and `sed -n 'a,bp'` instead of reading whole files; `content/learning_paths.yaml` is ~4,000 lines and `content/prep_sets/dsa.yaml` ~1,100.
- The gate runs the whole backend suite (~1 min each). Run it once per branch, not per commit.
- `validate_content.py` with no args takes ~3 minutes; pass slugs.
- Don't re-review merged orders; QUEUE says what is accepted.

## 11. Update log (newest last; one line per step)

- 11 Dec 2026 · Claude · WO-06…WO-12 reviewed and merged into `feat` (2 small fixes by Claude). WO-13 and WO-14a written. WO-14a reviewed, refresher fix `472f747`, dry run clean (20 rows). Waiting for owner go. Handoff written.
- 11 Dec 2026 · Claude · Owner said go: WO-14a merged into `feat` (`b6c8163`), DB backup made, dry run re-run clean. Real DB still unsynced until backend restart.
- 11 Dec 2026 · Claude · Backend restarted (owner OK). Real DB synced, log matches dry run (20 rows, 14 lessons, 238 total). Browser check pending.
- 11 Dec 2026 · Claude · WO-13 built by Claude (6 problems, 3 lessons) and merged into `feat`; M1 switched on; tests bumped to 47 lessons / 288 problems; 132 pass. Campus-40 v2 vs P07 open (owner decision).
- 11 Dec 2026 · Claude · Campus-40 v2 done (owner chose A), P07 passes.
- 11 Dec 2026 · Claude · Drafted the 19 TODO(owner) signals (4 each) at owner request; `validate_dsa --final` passes (47 checked, 0 incomplete). Owner review pending.
- 11 Dec 2026 · Claude · DBMS M2 (6 window-function lessons) built by Claude because Antigravity is out of quota; every SQL run in SQLite; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `64b3649`). `recursive-cte` is Tier B (no simulator). Owner read pending.
- 11 Dec 2026 · Claude · DBMS M3 (5 lessons: writes, constraints, data-types, sql-injection, sublanguages) built by Claude, every SQL run; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `18c0dfd`). 22 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · DBMS M4 (6 lessons: anomalies, normal-forms, denormalization, modeling, views, triggers-procedures) built by Claude, every SQL run, PostgreSQL docs facts checked by fetching them; on `worker/dbms` + `curriculum/sprint-4-dbms` (tip `1d385fe`). 28 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · BPlusTreeSimulator (pure logic `bplustree.ts`, view, 9 tests checked against an independent Python oracle, 3 registrations) and DBMS M5 (6 lessons: pages-heap, btree, composite-covering, index-types, index-costs, clustered) built by Claude; SQL run in SQLite, PostgreSQL/MySQL doc facts fetched. tsc, build, journey tests (116) and lesson validators pass; simulator render smoke-tested server-side only (DBMS lessons are not in the DB until the migration, so no browser check). On `worker/dbms` + `curriculum/sprint-4-dbms` (tip `81724f0`). 34 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · IsolationTimeline (mini MVCC engine, 6 tests incl. the 5 x 4 outcome matrix vs PostgreSQL/Hermitage), DBMS M6 (5 lessons) and M7 (7 lessons) built by Claude; SQL run in SQLite, PostgreSQL/PgBouncer docs facts fetched. tsc, build, journey tests (122) and validators pass; server-side render smoke test only (DBMS not in the DB until the migration). On `worker/dbms` + `curriculum/sprint-4-dbms`. 46 of 55 done. Owner read pending.
- 11 Dec 2026 · Claude · Reviewed Antigravity's DBMS M8 (6) and M9 (3). Validators pass (208 lessons). All M9 SQL re-run in SQLite (outputs match), 13 practice slugs exist, PostgreSQL/Redis/Citus docs fetched (`WAIT FOR LSN`, partitioning, PITR, isolation table, eviction policies confirmed; `REPACK` is new in PG 19, wording fixed). Fixed: replication table `off` row, sharding alt text, `ELSE 0`, isolation alt text, resolved 2 `# VERIFY` notes (1 left: CAP/Jepsen). Merged into `worker/dbms` and `curriculum/sprint-4-dbms` (tip `672df59`). DBMS 55 of 55 written. Owner read of M2 to M9 pending. Next: migration dry run (owner OK needed).
- 11 Dec 2026 · Claude · Migration dry run, found and fixed a gap: no DBMS or GenAI lesson had `legacy_ids`, so the 9 old `db-*` and 12 old `ai-*` lessons would have stayed next to the new ones, and 6 practice problems still required old ids. On branch `integration/dsa-dbms-for-main` (= `feat` + `curriculum/sprint-4-dbms` merged, 2 fix commits; the two branches conflict in `content/learning_paths.yaml` only, resolved there): added `legacy_ids`, removed the 6 old modules, remapped prerequisites. `validate_curriculum` OK (255 lessons). Dry run on a copy of the real DB: lessons 241 -> 271, modules 53 -> 56, 21 old lessons removed, 2 unmastered progress rows dropped (`db-table`, `ai-model`, both mastered 0). Real DB untouched. **Waits for owner yes:** back up the real DB, apply (backend restart), browser-check both simulators, full build/tests, merge into `main`, push.
- 11 Dec 2026 · Claude · **DBMS + GenAI migration APPLIED** (owner yes). Real DB backed up to `backend/patternforge.before-dbms-genai.db` (integrity ok, 241 lessons, 23 progress rows) first. `integration/dsa-dbms-for-main` merged into `feat` locally (nothing pushed, `main` untouched). Backend on 8010 restarted: 21 old lessons and 6 old modules removed, 2 unmastered progress rows dropped; real DB now 271 lessons, 56 modules (55 DBMS, 54 GenAI, 0 old `db-*`/`ai-*`), integrity ok. Browser check on a scratch copy + scratch test user (not the real DB): BPlusTreeSimulator (split on 4th key, lookup 2 pages, range scan 3 pages) and IsolationTimeline (write skew happens at Read Committed/Repeatable Read, PostgreSQL serialization error at Serializable) work at 1440 px and 390 px, no horizontal scroll, no console errors, native `<select>`. tsc, build, 122 journey tests, 132 backend tests, validate_curriculum (255), validate_dsa --final (47, 0 incomplete), validate_prep_sets pass. 7 old backend tests that assumed the retired `db-*`/`ai-*` modules were updated to the migrated state (no behaviour change). Rollback: stop backend, restore the backup file over `backend/patternforge.db`.
- 11 Dec 2026 · Claude · Merged `feat/dsa-concept-first` into `main` (no conflicts, trees identical) and pushed to `origin/main` (owner yes). Old branches NOT touched. Next: list stale branches for the owner; he decides.
- 11 Dec 2026 · Claude · Branch cleanup (owner: delete what is not needed). Removed 19 clean worktrees and 30 local branches that were fully merged into `main` (wo/01 to wo/14a, worker/*, review/*, curriculum/sprint-1..4, ui/*, old feat/* and fix/*), plus `fix/dbms-legacy-ids` (duplicate of a fix already on `main`). Deleted 20 merged branches on GitHub; only `origin/main` is left there. Kept: `fix/review-followups` (unmerged work), `claude/*` session branches. Future DBMS or other worker orders start from a fresh branch off `main`; the `worker/dbms` name is gone.
- 12 Dec 2026 · Claude · Backend plan `05a` written and approved by owner (local-only `fastapi_lab`, M6 to M10 accepted, D6, D12, mastery needs transfer lab). Spike in scratch dir: ASGI scenario works; starvation heartbeat 3 vs ~15,000; FakeRedis race 10 vs 3 pass, deterministic; Monaco locked ranges not available, fallback = editable TODO block only. No repo code changed. Next: WO-B01/B02, UI-B1.
- 12 Dec 2026 · Claude · Branch `wo/b01-fastapi-lab` (worktree `../DSA-wob01`, cut from `main`, docs commit cherry-picked). WO-B01: `Lab` models + slot helpers in `content_schema.py`, backend-loop fields in `curriculum_schema.py` (`lifecycle`, `annotated_example` ≤ 45 lines, `docs_card` with official-docs host list, `practice.labs`), lab checks in `validate_content.py` and `validate_curriculum.py`. WO-B02: `runner/fastapi_runner.py` (import allow-list, 2 AST rules) + `lab_harness.py` (ASGITransport, FakeRedis with virtual clock, stub `requests`/`redis`), dispatcher branch. 26 new tests, backend 158 pass, validators pass, an end-to-end build lab and review lab passed `validate_content` (scratch only, no content added). Not done yet: mastery gate, sqlite fixture, UI, pilot lessons, WO files, QUEUE line.
- 12 Dec 2026 · Claude · Owner paused implementation. Wrote and committed on `wo/b01-fastapi-lab`: `WO-B01`, `WO-B02` (as built), `WO-B03` (lab UI + API + mastery gate spec), `WO-B04` (3-lesson pilot spec), `WO-B05` (harness faults/clock, LabDB, legacy archive plan), roadmap `docs/curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md` (40 lessons, DDIA failure drills, registry schema, 7-day and 30-day views, 6 pattern views, WO ladder B06 to B15). Status lines added to `QUEUE.md` (new backend section) and `MASTER_PLAN.md`. Finding: the 6 files in `content/questions/20-backend-fastapi/` are **not** the 6 archive targets (3 of the 6 archive targets live in folders 31 and 32); `WO-B05` § C follows the blueprint list. No code or content changed in this step.
- 12 Dec 2026 · Claude · Ran the gate on the built work: WO-B01 (`c2ac65d`, base `87c14de`) 7/7 pass, WO-B02 (`137bd1a`, base `c2ac65d`) 7/7 pass, backend 158 tests. Gate command needs `backend/.venv` in the worktree (symlink to the main checkout's venv, untracked). Branch is review-ready; merge only with the owner's yes.
- 13 Dec 2026 · Claude · PLAN ONLY (owner: no code). Read DDIA 2nd edition (673 pages, local copy `books/ddia-2e.pdf`, git-ignored via `books/*.pdf`). Wrote `docs/knowledge/ddia-2e-digest.md` (own words, 14 chapters, edition map 1E→2E, reuse table), `docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md` (one registry of 85 lessons = 37 live DBMS + 28 planned backend + 20 new; paces 24 / 47 / 85; six pattern views; 12 fintech-flavoured drills; deterministic scheduler + MVCC + replica fixture plan; 12 owner decisions) and `WO-D01..WO-D08` (not started). Found: 05b used 1E chapter numbers (fix in WO-D01); `IsolationTimeline` already has lost update and write skew; `validate_prep_sets` P02 needs problem slugs so paces get their own validator. No app code, no lesson YAML. Waiting for the owner's yes on D1 to D12.
- 13 Dec 2026 · Claude · Owner approved D1 to D12 of plan 06. Built **WO-D01** on `wo/d01-registry` (stacked on `wo/b01-fastapi-lab`): `content/data_systems/registry.yaml` (85 rows: 37 live DBMS + 28 planned backend + 20 new; fast7 24 · core30 47 · deep 85), `patterns.yaml` (6 views), `backend/app/data_systems_schema.py`, `scripts/validate_data_systems.py` (DS00..DS16), 32 tests. The validator caught 4 real mistakes in my draft plan (theory-map is Tier B; `connection-pooling` is a prerequisite of `m7-acid` so it moved to the storage view; `wal-recovery` needs `acid` so it moved to the transactions view; `mvcc` before `isolation-levels` in the 7-day plan); plan 06 corrected (pattern counts 29/14/12/7/10/13, tiers 5A/67B/13C). 05b relabelled to 2E chapters and marked superseded for tags and pattern names. No lesson file, no API, no UI, no DB touched.
- 13 Dec 2026 · Claude · Gate for WO-D01: `review_gate.py WO-D01 ebe3e02 --base b57023e` 7/7 pass, 190 backend tests. Branch `wo/d01-registry` (tip after this log commit), unmerged, unpushed. Next: WO-D02 (views API + progress sync), owner decides whether to merge B01/B02/D01 first.
- 13 Dec 2026 · Claude · **Merged to `main`** (owner yes, local only, **not pushed**): `wo/d01-registry` (= WO-B01 + WO-B02 + WO-D01 + docs) as merge commit `42ecb4e` (no conflicts). On `main`: backend 190 tests pass, `validate_curriculum` 255 lessons OK, `validate_prep_sets` 1/0, `validate_data_systems` 85 rows OK, `validate_dsa` 47 lessons OK; `backend/patternforge.db` in that worktree untouched (md5 unchanged). Cleanup (owner yes): removed worktree `../DSA-wob01`, deleted merged branches `wo/b01-fastapi-lab` and `wo/d01-registry`. The DDIA PDF copy moved to `books/ddia-2e.pdf` of the new worktree (git-ignored). `feat/dsa-concept-first` in `/home/suhas/Desktop/DSA` does not have these commits yet.
- 13 Dec 2026 · Claude · Built **WO-D02** on `wo/d02-views-api` (cut from `main` at `42ecb4e`): `services/data_systems.py`, `routers/data_systems.py`, response models in `schemas.py`, 5 read-only endpoints under `/api/data-systems`, pattern mastery per plan § 3.5 (review labs absent, so top level today is `practised`), 15 new tests. No UI, no lesson file, no write path.
- 13 Dec 2026 · Claude · Gate for WO-D02: `review_gate.py WO-D02 HEAD --base 42ecb4e` 7/7 pass, 205 backend tests (first run failed G3 only: service file name in the order's table, fixed). One test-isolation bug found and fixed on the way (the sync test no longer touches the shared test student). Branch `wo/d02-views-api`, unmerged, unpushed. Next: WO-D03 (scheduler + MVCC fixtures) or UI mockups for WO-D08; owner decides.
- 13 Dec 2026 · Claude · **Merged `wo/d02-views-api` into `main`** (owner yes, local only, **not pushed**) as `5a69fec`, no conflicts; the merged tree is the gated tip `26b94ab` (gate 7/7, 205 tests). Re-checked on `main`: 47 data-systems tests pass, `validate_data_systems` 85 rows OK, `validate_curriculum` 255 OK; `patternforge.db` md5 unchanged. Branch `wo/d02-views-api` kept (not deleted, no owner yes for that). Next: WO-D03 or UI mockups for D08.
- 13 Dec 2026 · Claude · Source book note (updated on owner request): the DDIA 2E PDF lives in the repo root as `/home/suhas/Desktop/DSA/ddia-2e.pdf` (restored; an earlier note said it was deleted) and as `books/ddia-2e.pdf` in the worktree; same md5 `9f9b32db…`. Git ignores both (`/*.pdf`, `books/*.pdf`). `feat/dsa-concept-first` does not have this `.gitignore` rule until `main` is merged into it, so there `git status` shows the root PDF as untracked: do not `git add` it. How to use the book: `docs/knowledge/ddia-2e-digest.md`.
- 13 Dec 2026 · Claude · WO-D03 (scheduler + MVCC fixtures) handed to Antigravity per owner rule: design decisions D3-1 to D3-7 added to the order (step = fixture call, `mvcc` API, scenario fields, explore = replay all schedules with cap 252, invariant language, oracle-test shape, standard-library-only files), worker prompt written in `docs/work-orders/prompts/`, QUEUE row updated. Dropped the B05 § B dependency (pure-Python model). Nothing built, nothing pushed.
- 13 Dec 2026 · Claude · Antigravity queue written: master prompt `docs/work-orders/prompts/MASTER-antigravity-queue.md` (pick one ready order, stop, ask) and task prompts for B05 A, B05 B, B05 C (stops at dry run), B03a, D04 (D03 already existed). Not in queue on purpose: B03b, D08 (mockups), D06 (outlines), D05 (after D06a), D07, B04, B06+. Correction: D05 is not ready now (its order says run after D06a). Nothing built or pushed.
- 13 Dec 2026 · Claude · **WO-D03 reviewed and merged into `main`** (owner yes, local only, not pushed) as `04afd8d`: gate 7/7 (245 tests, re-run by Claude), matrix oracle 20/20, explore counts 6/20/70/252, timing recorded in the order's Result (5-step explore 1.83 s of 3 s). 66 lab tests pass after the merge. Next in the Antigravity queue: WO-B05 part A.
- 13 Dec 2026 · Claude · Owner asked to use the DDIA notes in the Antigravity prompts: master prompt gets a "Background reading" section (digest, plan 06, local PDF rules), and the D03, D04, B05 A/B, B03a prompts each point to the digest with the chapter that explains their why. PDF stays git-ignored, no text copied.
- 13 Dec 2026 · Claude · **WO-B05 part A reviewed and merged into `main`** (owner yes, local only, not pushed) as `2742556`: FakeRedis expire flags, `set get/keepttl`, `getdel`, `redis.exceptions`, faults (`drop`, `fail_after`), `labclock`, `status_in`, `headers_match`. Gate 7/7, 250 tests (re-run by Claude); 71 lab tests pass after merge. Worker did not edit the order header (file not in its table). Next in queue: WO-B05 part B (LabDB).
- 13 Dec 2026 · Claude · **WO-D04 reviewed and merged into `main`** (owner yes, local only, not pushed): `replica` and `durable_log` fixtures, `replicate`/`crash` steps, rule `nondeterministic_call_in_workflow`. Gate 7/7, 270 tests. Order was first stopped by the worker (file table lacked `fastapi_runner.py`, no API design); Claude added design D4-1..D4-6 and told workers never to edit the order file. Antigravity also has unreviewed `wo/b05b-labdb` and `wo/b03a-lab-api-and-gate`, cut before D04: review one at a time, rebase each onto `main` first (B05 B, then B03a).
- 13 Dec 2026 · Claude · UI-B1 first round: 3 dark-mode mockups of the lab page (A workbench, B tabbed, C three-column) in `docs/ui/mockups/lab/` (HTML + PNG, desktop only). Owner has not picked yet. Light mode and phone come after a pick. No code.
- 13 Dec 2026 · Claude · UI-B1 round 2: mockup D "guided workbench" (dark, desktop) added after owner shared the Rye docs reference and asked for Impeccable: left Task/Docs/Hints tabs (serif heading, 3 steps, checklist), right editor with locked scaffold and a "Your code" slot box, result tabs below. Fixes from the detector (contrast, 13px text floor, no side stripes, drawn SVG icons). Waiting for owner pick/feedback. No code.
- 13 Dec 2026 · Claude · Owner picked mockup D (guided workbench) for the lab page. Added desktop light, phone dark and phone light in `docs/ui/mockups/lab/`. Waiting for owner approval of the lab page before the other UI-B1 pieces (open docs drawer, lifecycle strip, PR review view). No code.
- 13 Dec 2026 · Claude · Owner approved mockup D for the lab page. Added D-style mockups (dark, desktop) for the open docs tab, lifecycle strip (predict and revealed) and PR review view in `docs/ui/mockups/lab/`. Waiting for owner approval of these three before B03b can start. No code.
- 13 Dec 2026 · Claude · **UI-B1 approved by owner**: lab page mockup D (4 variants) and the docs tab, lifecycle strip, PR review view. B03b (lab UI build) is now unblocked once B03a is merged; its prompt is not written yet. Missing mockups (phone and light for docs, lifecycle, PR review) are derived from D's tokens in B03b and shown for review before merge.
- 13 Dec 2026 · Claude · **WO-B05 part B reviewed and merged into `main`** (owner yes, local only, not pushed) as `69f8d07`: `labdb` stub (in-memory SQLite + SQLAlchemy, read-committed tx facade, query stats), `schema_sql/seed_sql`, `db_expect`, `max_queries`, `query_plan`, statement guard, validate_content checks. Claude found 4 ways around the `create_engine` ban (aliased import, attribute, getattr string, sqlite3.connect); worker fixed all four with tests. Gate 7/7, 278 tests; 99 lab tests pass after merge. Next: B03a rebase and review; B03b prompt; B05 C.
- 13 Dec 2026 · Claude · **WO-B03 part a reviewed and merged into `main`** (owner yes, local only, not pushed) as `156d128`: structured `problems[]` and heartbeat, hidden scenarios, review `base_code`, typed-recall checks, `lab_view`/`lab_context` with redaction, mastery gate (`refresh_lab_mastery`, `lab_pending`, `unlocked_lessons`). Claude found `http[].ms` hard-coded to 0.0 (fake timings); worker restored real ms and made the 3 determinism tests ignore it. Gate 7/7, 284 tests; 62 targeted tests pass after merge. Next: B03b prompt (UI from approved mockup D), B05 part C.
- 13 Dec 2026 · Claude · WO-B03b (lab UI) prompt written: `docs/work-orders/prompts/WO-B03B-antigravity-prompt.md`, queue row 6 in the master prompt (B05 C is now 7). WO-B03 order updated: § 0a records the approved design (Docs as a tab, phone sheets), frontend tests are `node --test` files (repo has no vitest), two pure-logic helper files added to the table. Test lab content must be a scratch copy outside the repo (no pilot lesson exists yet). Nothing built.
- 13 Dec 2026 · Claude · B03b worker stopped on two real gaps; fixed on `main`: `frontend/src/lib/__fixtures__/lab-slots.json` added to the WO-B03 file table, and `events.py` now accepts `docs_opened`, `lifecycle_predicted`, `pr_marks`, `ladder_rung` (flat props; lists as comma-joined strings; test in `test_events_lab.py`). Prompt updated (events section, no minutes on the Build-it card). Worker should rebase and continue.
- 14 Dec 2026 · Claude · **WO-B03 part b (lab UI) reviewed and merged into `main`** (owner yes, local only) as `943fe4f`: SlotEditor, HttpResultPanel, docs tab, LifecycleStrip, PrReviewView, LabWorkspace, lesson wiring. Worker's browser QA: 24/24 viewport/theme combos no sideways scroll, no console errors. Claude fixed the order table (`lifecycle.ts` full path) and rebased the branch. Not yet seen: phone/light variants of docs tab, lifecycle strip, PR review (derived from tokens, never mocked), a fully solved lab, bug reveal after solved PR review. Next: B05 part C, then B04 pilot (needs owner go).
- 14 Dec 2026 · Claude · lab UI polish merged into `main` (owner yes, local only): serif task title as in mockup D, long PR diff lines wrap on phone. Not changed on purpose: Monaco stays dark in light mode (AGENTS.md invariant 2); mockup's "How to work" steps need a new lab content field (not built, would be its own order).
- 14 Dec 2026 · Claude · **WO-B05 part C reviewed and merged into `main`** (owner yes, local only) as `5e15b0b`: `archived` marker + redirect on 6 legacy backend questions, lists/worlds/stats skip them (solved credit kept), `scripts/migrate_archive_questions.py` (dry run on a copy: 6 archived, 0 progress rows lost). Gate 7/7, 292 tests. Real DB md5 unchanged (`bbba5360…`). **Real DB is not synced to this content; that needs the owner's yes and a fresh backup.** WO-B05 is now fully merged. Frontend banner for archived questions skipped (API data exists).
- 14 Dec 2026 · Claude · **WO-B04 (pilot) planned**: order updated (§ 0b: registry patterns, registry flip planned->live with DS02/DS03, backend track.yaml + world 35 created by pilot A, lc numbers from 9827, no backend patterns/plan file) and three Antigravity prompts written (A response_model, B def vs async def, C Redis limiter; queue rows 8-10, strictly in order). Antigravity drafts; Claude reviews every scenario, number and docs signature. Nothing built yet.
- 14 Dec 2026 · Claude · B04 pilot A worker stopped on 3 real conflicts; all decided and written into WO-B04 § 0b: (1) `track.yaml` lists only modules that have a lesson (A: m2, B adds m4, C adds m8); (2) planned prerequisites are rejected by `validate_curriculum.py`, so each pilot uses empty prereqs in lesson and registry row (edge restored when that lesson goes live); (3) world 35 is `vector-dbs-rag`, new world is **47 `fastapi-labs`**, folder `content/questions/47-fastapi-labs/`.
- 14 Dec 2026 · Claude · owner asked to build pilots A, B, C together: one branch `wo/b04-pilots`, one prompt `WO-B04-ALL-antigravity-prompt.md` (the three single prompts stay as reference). Reason: all three edit the same files (track.yaml, registry, curriculum.json, test_backend_pilot.py), so separate branches would conflict. One gate, one review.
- 14 Dec 2026 · Claude · **Owner folder `/home/suhas/Desktop/DSA` is now on `main`** (owner: "let's be in main"). `feat/dsa-concept-first` was already inside `main` (only 2 docs notes differ; branch kept, not deleted). The folder had uncommitted Resume & Interview WIP (interview_prep citadel, Home/Track page edits, `07_RESUME_AND_INTERVIEW.md`): saved as-is on branch `feat/resume-interview-wip` (`6b6c2d3`, not reviewed, not merged; touches HANDOFF/MASTER_PLAN so expect conflicts). Real DB backed up first to `backend/patternforge.before-main-switch.db` (md5 `c2d23c23…`, same as the live file). Dry run of the startup sync on a copy: 6 questions archived, 0 progress rows lost, all other row counts equal; the 12 `resume-*` prerequisite edges only vanished in the worktree because `content/resume/` is git-ignored (present in the owner folder). **App servers are stopped; the first start on `main` applies the archive sync to the real DB: needs the owner's yes.** Claude's own worktree now uses branch `claude/work`; merges to `main` are fast-forwarded into the owner folder.
- 14 Dec 2026 · Claude · B04 pilot A worker stopped on 3 old tests with hard-coded counts (37 live lessons, 288 questions, stories for every question) and on `SUPPORTED_FIXTURES` (DS12) for pilot C. Fixed by Claude on `main`: counts relaxed or derived from the API, labs skipped in the stories check, all merged fixtures listed as supported. Both added to the WO-B04 file table. Worker rebases `wo/b04-pilots` and continues with pilots B and C.
- 14 Dec 2026 · Claude · **WO-B04 pilots A, B, C reviewed and merged into `main`** (owner yes, local only) as `bc26277`: lessons `backend-m2-response-model`, `backend-m4-def-vs-async-def`, `backend-m8-redis-rate-limiter`, six labs in world `47 fastapi-labs` (lc 9827 to 9832), `content/backend/track.yaml` (m2, m4, m8). Gate 7/7, 303 tests. Claude's review fixes: heartbeat tick counts rounded (they change every run: 10k to 17k seen), and the task text, constraints and hints of all 6 labs no longer give the code or the planted bugs away. Also fixed on `main` earlier for the pilots: hard-coded counts in 4 tests, `SUPPORTED_FIXTURES`. Worker's docs fetches: all official pages fetched except `starlette.io` (TLS error; `starlette.dev` used). Claude spot-checked Redis EXPIRE NX (7.0.0) and asyncio signatures, and viewed the lesson + 2 labs in a scratch app. NOT yet done: owner reads 3 lessons + 6 labs (§ 6 timings: minutes per lesson/lab are unmeasured); Claude has not read every line of the 2,400 content lines. The app's next start syncs 3 lessons + 6 questions into the real DB (no progress rows touched). Next: owner review, then B06+ planning.
- 14 Dec 2026 · Claude · **WO-B06 planned in one go** (owner: do not plan ten small orders): one order `WO-B06-backend-content-batches.md` for all 37 remaining backend lessons (64 labs, 5 reference cards), six batches A to F, six Antigravity prompts, and `LAB_AUTHORING_RULES.md` (16 rules, each from a mistake found in the B04 review: spoiler task text, exact timings, planned prereqs, tier A shipped as B, etc.). Specs come from the 05b § 3 table, so no per-lesson orders. Simulators are a later order. Batch A also adds a data-driven test over all world-47 labs. Master queue rows 9 to 14. Nothing built yet.
- 14 Dec 2026 · Claude · **WO-B06 batch A merged** (`d8d534f`): M1 http-semantics, status-codes, cors-preflight (shipped as B), asgi-lifecycle; M2 dto-separation, validators, schema-evolution; 14 labs (world 47, lc 9833..9846); `test_backend_labs.py` covers all world-47 labs; response-model -> dto-separation edge restored. Review: gate 7/7 (324 tests), all task texts read; hint 1 of 7 review labs listed the planted bugs, rewritten. Not yet opened in the app. Owner folder had been switched to `feat/resume-interview-wip`; owner said switch back, done. Next: batch B (`WO-B06B-antigravity-prompt.md`).
- 14 Dec 2026 · Claude · Resume & Interview track: blueprint `docs/curriculum/07_RESUME_AND_INTERVIEW.md` drafted (8 modules, 36 lessons, personal-use, `content/resume/` to be git-excluded). Nothing built. Waiting for owner approval of § 9 (Q1 to Q5). Private source notes are in `private/interview-prep/` (files 01 to 05, not in git).
- 14 Dec 2026 · Claude · Resume & Interview blueprint approved. Built M0 and M1 (8 lessons) in git-excluded `content/resume/`, registered citadel `interview_prep`. Validators, 132 tests and `tsc` pass; dry run clean. Not committed. Waiting for owner review of M0 and M1.
- 14 Dec 2026 · Claude · Resume & Interview: built M2 to M7 (28 lessons, all 36 now) in git-excluded `content/resume/`. Simulators skipped (two Tier A lessons demoted to B). Validators, 132 tests, `tsc` pass; dry run clean. Not committed. Waiting for owner review.
- 14 Dec 2026 · Claude · Resume & Interview: track was missing from Home and the sidebar (fixed 8-item `STUDIO_TRACK_DEFINITIONS`). Added the 9th entry in `frontend/src/lib/citadels.ts`. `tsc` passes; card shows on Home.
- 14 Dec 2026 · Claude · Resume & Interview: added original card illustration `frontend/src/assets/illustrations/tracks/interview_prep.svg` (not Storyset; uses `--ds-ill-*` tokens). Rebuilt `frontend/dist`. Shows on Home.
- 14 Dec 2026 · Claude · **WO-B06 batches B+C merged** (`10d0cfb`, one Antigravity run): M3 (4 lessons), M4 rest (3, one reference card), M5 first part (6, one reference card); 22 labs (lc 9847..9868). Review: gate 7/7 (346 tests); I rebased onto main (Resume track had been merged meanwhile), made 2 registry tests independent of specific planned lessons, and reworded hint 2 of 5 build labs that showed code. Not opened in the app. Next: batch D (`WO-B06D-antigravity-prompt.md`), then E, F.
