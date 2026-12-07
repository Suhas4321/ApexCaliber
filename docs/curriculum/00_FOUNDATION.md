# Sprint 0 — Platform Foundation & Vertical Slice

> **Status:** blueprint drafted (7 Dec 2026). **STOP: needs owner approval** of [MASTER_PLAN § 6](./MASTER_PLAN.md#6-open-questions-for-approval-before-sprint-0) before any code.
> **Branch:** `curriculum/sprint-0-foundation` (create after confirming `git status` is clean).
> **No bulk content.** This sprint builds the pipeline once and proves it with **one** Tier A lesson: *Race Conditions & Critical Sections*.

---

## 1. Goal

When this sprint ends, an author can write a single YAML lesson file, run `npm run validate:curriculum`, run the seed (`--dry-run` first), and see the lesson render at `/lesson/os-m3-race-conditions`: diagram, simulator with Predict-Before-Reveal, and interview deck. The old URL `/lesson/os-race` redirects there, and existing progress on it is carried over.

## 2. Deliverables (build order)

| # | Deliverable | Location (proposed) | Notes |
| :--- | :--- | :--- | :--- |
| 1 | Zod content schema + JSON Schema export | `content/schema/lesson.ts`, `content/schema/lesson.schema.json` | Tier A/B/C discriminated union on `tier` (PEDAGOGY_GUIDE § 3) |
| 2 | Track registry | `content/tracks.yaml` | Track order, citadel mapping, display names (keep citadel IDs, decision D4) |
| 3 | Alias map | `content/aliases.yaml` | `lessons`, `questions`, `worlds` sections; old → new |
| 4 | `validate-curriculum.ts` | `scripts/validate-curriculum.ts`, `npm run validate:curriculum` (root or `frontend/`) | All rules in PEDAGOGY_GUIDE § 8. Mermaid parsed headless under jsdom (**spike first**, see Risks) |
| 5 | Seed v3 + archive helper | `backend/app/services/curriculum_seed.py`, CLI `backend/.venv/bin/python -m app.services.curriculum_seed [--dry-run]` | Reads `content/<track>/**` + legacy `learning_paths.yaml`. Applies aliases. Archives rather than deletes. Backup first. Prints a diff |
| 6 | DB changes | Additive only: `worlds.archived_at`, `questions.archived_at`, `lessons.archived_at`, `lessons.tier`, `lessons.track`, table `content_aliases(kind, old_id, new_id)` | No column drops. SQLite and Postgres both via SQLAlchemy. Add an Alembic-style migration script or extend the startup `create_all` path; decide in the sprint |
| 7 | API filters + counters | `routers/worlds.py`, `routers/learning.py`, `routers/stats.py` | Exclude archived rows; expose `/api/tracks` with derived `active_total`; 301-style redirect info for aliased IDs |
| 8 | Lesson renderer | `frontend/src/components/curriculum/LessonRenderer.tsx` + `TierA.tsx` / `TierB.tsx` / `TierC.tsx` | Reuses the `LessonPage.tsx` shell. Understand → Explore → Check maps to Scenario/Analogy/Mechanics → Diagram/Simulator → Deck/Check |
| 9 | `MermaidDiagram` | `frontend/src/components/curriculum/MermaidDiagram.tsx` | Lazy, pinned, strict, `theme: 'base'`, tokens from CSS vars, unique IDs, horizontal scroll container |
| 10 | `DbmlSchema` | `frontend/src/components/curriculum/DbmlSchema.tsx` | Renders the pre-parsed JSON with React Flow custom nodes. Used by DBMS later; built and tested here with one fixture |
| 11 | `FlowDiagram` | `frontend/src/components/curriculum/FlowDiagram.tsx` + `PacketEdge.tsx` | `<animateMotion>` packet edge; reduced-motion fallback to stepped mode |
| 12 | `FlashcardDeck` | `frontend/src/components/curriculum/FlashcardDeck.tsx` | Card shows question → reveal Weak / 15 s / 45 s; keyboard ← → and Space; no grading in v3 |
| 13 | `PredictReveal` | `frontend/src/components/curriculum/PredictReveal.tsx` | Learner commits a choice; the reveal is locked until they do; the simulator jumps to the reveal state |
| 14 | `InterleavingSimulator` | `frontend/src/components/curriculum/simulators/InterleavingSimulator.tsx` | The slice's simulator (§ 4). Generalizes the existing `visual.kind: race` step model |
| 15 | Derived counters in UI | Replace hardcoded `207`, `193`, `57`, "42 worlds…", "115 …" (MASTER_PLAN § 3.5) | Read from `/api/tracks` and `/api/stats` |
| 16 | Redirects | Router: `/lesson/:id` and `/q/:slug` resolve aliases and archived items | Client redirect from API alias info |
| 17 | Proposed `.agents` rules/skills | Files listed in PEDAGOGY_GUIDE § 9 | Created **only after** the owner approves the proposals |
| 18 | Tests | `backend/tests/test_curriculum_seed.py` (double-run hash, alias rewrite, archive keeps progress, dry-run writes nothing); `frontend/tests/curriculum-*.test.mjs` | |

## 3. Packages (pin exact versions at install; record them here)

| Package | Why | Version (record at install) |
| :--- | :--- | :--- |
| `mermaid` | Sequence/flow/state diagrams | 11.x — pin exact (e.g. `11.15.0` if current) |
| `@xyflow/react` | Flow and schema canvases | 12.x — pin exact |
| `@dbml/core` | DBML → JSON at validate/build time (dev dependency) | 6.x — pin exact; check parser API name |
| `zod` | Content schema | pin exact |
| `jsdom` (dev) | Headless Mermaid parse in the validator | pin exact |
| `@electric-sql/pglite` | **Not in Sprint 0**; installed in Sprint 4 | — |

## 4. Vertical slice: *Race Conditions & Critical Sections* (Tier A)

**ID:** `os-m3-race-conditions` · **Track:** os · **Module:** `m3-sync-deadlocks-ipc` · **owns:** `race-condition`, `critical-section` · **prereqs:** `os-m2-process-vs-thread` (built from legacy `os-thread`; until Sprint 2A, the slice may point at the legacy ID through the alias map) · **legacy_ids:** `os-race`.

The content lives in `content/os/m3-sync-deadlocks-ipc/race-conditions.lesson.yaml`. This section describes **intent only**:

1. **Illustrative Scenario** (labelled, no company names): two checkout requests both read "1 item left" and both sell it. 3–4 sentences.
2. **Analogy:** two people editing the same paper ledger from photocopies. Each copies the balance, adds their amount, and writes it back. **Where this analogy breaks:** real threads can be pre-empted between *any* two machine steps, not just at "natural" pauses. A single `count += 1` is several steps. And on one CPU core, the interleaving is still possible; parallel hardware is not required.
3. **Mechanics:** read–modify–write; shared mutable state; interleaving; critical section; what "atomic" means; why `sleep()` "fixes" are illusions. Mention that the CPython GIL does **not** make `+=` atomic, and link `See also` → OS M5 (GIL & free-threading) without requiring it.
4. **Mermaid sequence diagram:** Thread A / Shared count / Thread B, showing both reads before either write.
5. **InterleavingSimulator:** two threads × 3 micro-steps (read, add, write), user-ordered steps, a shared variable panel, and a lock toggle.
   - **Predict 1:** "Both threads read 0. Final count?" → 1.
   - **Predict 2:** "With the lock on, can B read before A writes?" → no; B blocks.
   - Reduced motion: no tweening; state changes are instant and announced.
6. **Interview deck (5 cards):** Core (what is a race condition) · Why (why does `count += 1` race) · Why (does one core prevent races?) · Trade-off (mutex vs atomic vs DB conditional update) · Scale (why a process-local lock fails across two servers → `See also` DBMS isolation / distributed locks).
7. **Check:** 1 multiple-choice transfer question in a new setting (two cashiers, one seat).

**Migration of this slice**

| old_id | title | action | reason |
| :--- | :--- | :--- | :--- |
| `os-race` (lesson) | Why can two increments become one? | migrate → `os-m3-race-conditions` | Same concept, upgraded to Tier A. Its `checks`, `visual.kind: race` tracks, and `osrace-*` stories feed the new file (stories become the single illustrative scenario) |
| `deterministic-interleaving-counter` (question, W26) | Deterministic Interleaving Counter | keep (until Sprint 2A) | Archived in Sprint 2A per directive. Its `requires: [os-race]` is rewritten to the new ID via the alias map |
| `mutex-protected-counter` (question, W26) | Mutex-Protected Atomic Counter | keep (until Sprint 2A) | Decided in 02_OS_AND_LINUX |

## 5. Definition of Done (Sprint 0)

- `npx tsc --noEmit`, `npm run build`, `npm run lint` (oxlint) pass in `frontend/`.
- `validate-curriculum.ts` passes on the slice and **fails** on a fixture set with one deliberate violation per rule (a negative test for each of the 10 rules).
- `./run.sh test` passes, including the new seed tests. Two seed runs give identical table hashes.
- `--dry-run` output reviewed by the owner before the first real apply.
- Browser verification (§ 8) passed, with screenshots attached to the sprint summary.
- MASTER_PLAN updated (status, installed versions, any new decisions).

## 6. Archive & migration helper: behavior

1. Load content → build the target state (worlds, questions, lessons, edges, aliases, archived set).
2. Diff against the DB → plan the inserts, updates, archive flags, and alias rewrites (`student_lesson_progress.lesson_id`, `challenge_prerequisites.lesson_id`, `student_*.question_slug`).
3. `--dry-run`: print the plan as a table and exit 0.
4. Apply: `backup_manager.dump()` → one transaction → archive flags → alias rewrites (merge on PK conflict, keeping the most advanced progress: `mastered` OR, union of `passed_checks`) → upserts → edge rebuild → commit.
5. Never `DELETE` a row that has progress. Ghost rows found without progress are reported and archived, not deleted, unless the owner approves a purge.

## 7. Schema & RLS parity (SQLite ↔ Supabase)

- Keep all DDL in SQLAlchemy models so the same migration runs on SQLite (local) and Postgres (hosted).
- Write `deploy/supabase/rls.sql`, **proposed, not applied**: enable RLS on every `student_*` table, with policy `user_id = auth.uid()::text` for select/insert/update; content tables read-only for `anon` and `authenticated`. The FastAPI connection must use a non-superuser role for RLS to matter; until then, API-level ownership remains the control (as `docs/PUBLIC_LAUNCH_AND_ACCOUNTS.md` states).
- Add a parity test: create the schema on SQLite and on a disposable Postgres (or PGlite in Node) and compare table and column sets.

## 8. Browser verification (local dev server only)

For the slice lesson, at 1440 px and 390 px: renders with no page-level horizontal scroll; the Mermaid diagram uses tokens (no white background, readable notes and edge labels); the Predict flow works end to end; reduced motion emulated; console clean (including Strict Mode double-mount); `/lesson/os-race` redirects; the OS track counter matches active lessons.

## 9. Sources & fact-check list

| Claim | Source to check | Status |
| :--- | :--- | :--- |
| `x += 1` is not atomic in CPython, even with the GIL | Python docs (threading, "thread safety"), CPython FAQ "What kinds of global value mutation are thread-safe?" | to verify while authoring |
| Races can occur on a single core through pre-emption | OSTEP ch. 26 "Concurrency: An Introduction" | to verify |
| Critical-section requirements (mutual exclusion, progress, bounded waiting) | Silberschatz ch. 6 | to verify |
| Mermaid `securityLevel: 'strict'` behavior; `theme: 'base'` is the only customizable theme | mermaid.js.org (configuration, theming) | to verify at install |
| React Flow requires explicit parent height and the stylesheet | reactflow.dev "Getting started" | to verify at install |
| Mermaid parse works headless for sequence/flowchart/state under jsdom | spike in Sprint 0 | **risk** |

**As of Dec 2026:** Mermaid 11.x, React Flow 12.x, and @dbml/core 6.x were the current major lines when this was written. Pin exact versions on install and record them here.

## 10. Risks

- **Headless Mermaid parse** may need DOM APIs beyond jsdom for some diagram types. Mitigation: restrict v3 to sequence, flowchart, and state diagrams; spike on day 1; fall back to `@mermaid-js/mermaid-cli` (Puppeteer) in CI only if needed.
- **Bundle size:** Mermaid and React Flow must be lazy chunks. Check `vite build` chunk report; the lesson route must not pull them unless a lesson needs them.
- **Two schema systems** (Zod + existing Pydantic for questions): limit Zod to concept lessons in v3; questions keep Pydantic until a later sprint.
