# WO-14a: Switch on the reviewed modules (M3–M7), one module at a time from now on

> Read [`README.md`](./README.md) first (hard rules, branch, commits, checks, status lines).
> Branch: `wo/14a-switch-m3-m7` from `feat/dsa-concept-first` (after `99ca80a`, which has M3–M7 merged). Written by Claude 11 Dec 2026. Released by the owner on: ____
>
> **Status:** written, not started.
>
> **Why:** the owner chose (11 Dec 2026) to show each module to learners as soon as Claude has reviewed it, instead of waiting for all 11 modules (old plan: WO-14 at the end). This order does the first switch (M3, M4, M5, M6, M7 = 25 lessons) and builds the rules so that later modules are a small, safe change.

## Scope change (11 Dec 2026, second update): read this first, it overrides the rest

WO-09, WO-10, WO-11 and WO-12 were reviewed and merged into `feat/dsa-concept-first` at `f4909de`. So this order now switches on **every reviewed module: M0, M2, M3, M4, M5, M6, M7, M8, M9, M10 (44 lessons)**. Only M1 waits (WO-13). One dry run and one owner stop instead of two.

1. **Bring the branch up to date:** `git merge feat/dsa-concept-first` into `wo/14a-switch-m3-m7` (keep the branch name). Keep your commits `4d99992` and `0588ade`; amend their content with new commits as below.
2. **`content/dsa/track.yaml`:** list `dsa-m0`, `dsa-m2` … `dsa-m10`. Position = module number + 1 (M0 = 1, M2 = 3, … M10 = 11); position 2 stays free for M1. A summary and cue card for each new module, same rules as row 1 below.
3. **`content/dsa/plan.yaml`:** `status: live` for the same 10 modules. `dsa-m1` stays `draft`.
4. **`content/learning_paths.yaml`:** all 14 old lessons are now replaced (Claude checked: every one is in some `legacy_ids`), so **delete the whole `dsa-foundations` module**. Fix 3 below is no longer needed; drop it. Fix 4 (`contains-duplicate` → `dsa-m3-hash-map-set`) stays.
5. **Fix 1 (skip a prerequisite whose module is planned but not live)** is no longer needed by any lesson: no lesson needs an M1 lesson. Keep the code you wrote, but test it with a temporary content folder (a 2-module `plan.yaml` with one module in `track.yaml`), not with real lessons.
6. **Tests** (`test_dsa_switch.py`) now check: 44 DSA v3 lessons in 10 modules and no `dsa-foundations`; a learner who mastered `dsa-big-o` has `dsa-m2-big-o` mastered after sync; `dsa-hash-and-scale` → `dsa-m3-hash-map-set` as before; old id `dsa-why-production` resolves to `dsa-m0-why-dsa`; the practice and signals checks as before.
7. **Acceptance numbers:** `validate_prep_sets.py` must print `1 checked · 0 failed`. `validate_dsa.py content/dsa` must end `44 checked · 0 failed · 19 incomplete (TODO(owner) signals)`. Dry run: Claude's read-only count is **20 progress rows on the 14 old lessons, all mastered**; each must show `-> <new id> (mastered)`, then `removed 14 old lessons and 1 emptied modules`.
8. **Gate command:** `review_gate.py WO-14a wo/14a-switch-m3-m7` (base `feat/dsa-concept-first`, the default).
9. **After the restart**, `/tracks/dsa` shows M0, M2 … M10 and no old "Start here" module.
10. **Interview-set refreshers (found by Claude 11 Dec 2026):** `content/prep_sets/dsa.yaml` has 160 `refresher:` lines that name old lesson ids (`py-dsa-recursion` 34, `py-dsa-collections` 25, `dsa-arrays-ram` 22, `py-dsa-loops` 20, `dsa-hash-and-scale` 19, `py-dsa-classes` 14, `py-dsa-numbers` 12, `dsa-strings-immutability` 8, `py-dsa-sorting` 6). Once `dsa-foundations` is gone, `validate_prep_sets.py` rule P10 fails. Replace each with its v3 lesson through the `legacy_ids` mapping (write a one-off script; do not commit it), and update the file's header comment to say refreshers are v3 lesson ids. Change nothing else in that file. `content/prep_sets/dsa.yaml` is now an allowed file for this order.
11. **Later:** only M1 is left. It has no `legacy_ids`, so Claude adds it to `track.yaml` when WO-13 is accepted. The final WO-14 check follows.

## How the switch works today (Claude checked the code on 11 Dec 2026)

- `backend/app/services/curriculum.py::read_curriculum` loads a track's v3 lessons **only** from the modules listed in `content/<track>/track.yaml`. DSA has no `track.yaml` yet, so none of the 25 lessons is served.
- On every startup, `sync_learning_paths` (`backend/app/services/learning_paths.py`) writes lessons to the DB, then `retire_aliased_lessons` moves learner progress from each old lesson named in a v3 `legacy_ids` to its replacement and **deletes the old lesson rows**. This touches the real DB.
- `read_learning_paths` **refuses to start** when:
  - an old lesson in `content/learning_paths.yaml` is also named in some v3 `legacy_ids`;
  - any prerequisite (old or v3) names a lesson that is not loaded.
- `content/os/track.yaml` already does a partial switch: new OS modules take positions 1–10, and the old OS modules stay in `learning_paths.yaml` at positions 11 and up. Follow that example.

## What blocks a plain switch, and the fix for each

| # | Problem | Fix in this order |
| :-: | :--- | :--- |
| 1 | `dsa-m3-arrays` needs `dsa-m2-constraints`, which is not written yet (WO-12). Startup would refuse. | A v3 prerequisite that names a lesson **planned in `content/<track>/plan.yaml` but whose module is not in `track.yaml`** is skipped (no edge), with one `log.info` line naming it. Any other unknown prerequisite still refuses to start. Tracks with no `plan.yaml` behave exactly as before. |
| 2 | 7 old lessons are replaced by M3–M5 (`legacy_ids`): `dsa-arrays-ram`, `dsa-strings-immutability`, `dsa-hash-and-scale`, `py-dsa-collections`, `py-dsa-classes` (by M3), `py-dsa-sorting` (M4), `py-dsa-recursion` (M5). Startup would refuse while they are still in `learning_paths.yaml`. | Remove those 7 lessons from module `dsa-foundations` in `content/learning_paths.yaml`. Keep the other 7 (they are M0/M2 material until WO-12). |
| 3 | Two kept old lessons point at a removed one: `py-dsa-loops` and `dsa-python-references` both need `dsa-arrays-ram`. | Change both to need `dsa-big-o` (the removed lesson's own prerequisite). |
| 4 | Challenge `contains-duplicate` `requires: [dsa-hash-and-scale]`. | Change it to `requires: [dsa-m3-hash-map-set]`. |
| 5 | v3 DSA lessons store `practice` as an object (`signals`, `patterns`, `asked`, `first`). `GET /api/lessons/{id}` (`backend/app/routers/learning.py::lesson_detail`) treats it as a list of slugs, so the lesson shows **no practice problems**. | When `practice` is an object, `practice_questions` comes from `practice["asked"]` in that order (every slug must exist). Keep the list case for the old lessons. Return `practice_signals`: the `signals` list, or `[]` when it is `TODO(owner)`, so that text never reaches a learner. Do not change the frontend in this order. |

## Files to create / change (nothing else)

| # | File | Action |
| :-: | :--- | :--- |
| 1 | `content/dsa/track.yaml` | **New.** Modules `dsa-m3` … `dsa-m7` only. Positions: M3 = 4, M4 = 5, M5 = 6, M6 = 7, M7 = 8 (so M0–M2 can take 1–3 later; old `dsa-foundations` stays at 1 until then). `folder`, `title` exactly as in `plan.yaml`. Write `summary` (one sentence) and a `cue_card` per module in the house style: plain words, at most 3 pillars, 1 trade-off, 1 candidate trap, nothing a lesson in that module does not teach. |
| 2 | `content/dsa/plan.yaml` | `status: live` for `dsa-m3` … `dsa-m7`. Nothing else. (`live` = reviewed and switched on, owner signals may still be `TODO(owner)`; `done` = live **and** no `TODO(owner)` left, which D10 checks. Changed 11 Dec 2026: the first draft said `done`, which clashes with D10.) |
| 3 | `content/learning_paths.yaml` | Fixes 2, 3, 4 above. Nothing else. |
| 4 | `backend/app/services/learning_paths.py` | Fix 1 (with `curriculum.py` if the plan read belongs there). |
| 5 | `backend/app/services/curriculum.py` | Only if fix 1 needs it. |
| 6 | `backend/app/routers/learning.py` | Fix 5. |
| 7 | `scripts/validate_dsa.py` | Replace the "track.yaml must not exist" rule with: every module in `content/dsa/track.yaml` has `status: live` or `status: done` in `plan.yaml`, every module with either status is in `track.yaml`, its folder holds every plan lesson of that module, and no listed module has a lesson whose `legacy_ids` id is still a lesson in `learning_paths.yaml`. Name the new rule D26 in the rule list at the top. |
| 8 | `backend/tests/test_dsa_switch.py` | **New.** Tests listed under Acceptance. |
| 9 | `backend/tests/test_learning_paths.py` | Only tests that name the 7 removed old lessons or the old `contains-duplicate` gate: update them to the new ids, and say why in a one-line comment. |
| 10 | `backend/tests/test_prep_sets.py` | Same rule as row 9. |
| 11 | `content/prep_sets/dsa.yaml` | Scope change item 10 only: refresher ids → v3 ids. |

One commit per row group: (1–3) content, (4–6) backend, (7) validator, (8–10) tests. `Work-Order: WO-14a` trailer on each.

## Do not touch

- Any `*.lesson.yaml`. Lesson text is reviewed and frozen.
- `frontend/`. Showing signals on the lesson page is UI-3.
- The real database `backend/patternforge.db`: **never start the app on it in this order.** The dry run below copies it.

## Acceptance (paste each output into your report)

```bash
backend/.venv/bin/python scripts/validate_dsa.py content/dsa
```
Must end with `25 checked · 0 failed · 14 incomplete (TODO(owner) signals)` and report D26 passing.

```bash
backend/.venv/bin/python scripts/validate_curriculum.py
```
Must print `OK`.

```bash
cd backend && .venv/bin/python -m pytest -q
```
All pass. `test_dsa_switch.py` must cover:
- startup on a fresh test DB loads exactly 25 lessons in modules `dsa-m3`…`dsa-m7`, plus `dsa-foundations` with 7 lessons;
- the skipped prerequisite `dsa-m3-arrays → dsa-m2-constraints` is logged and makes no edge;
- an unknown prerequisite that is **not** in `plan.yaml` still refuses to start;
- a learner who mastered `dsa-hash-and-scale` has `dsa-m3-hash-map-set` mastered after sync, and the old row is gone;
- `GET /api/lessons/dsa-m3-arrays` returns `practice_questions` matching `practice.asked`, and `GET /api/lessons/dsa-m3-stack` returns `practice_signals == []`;
- `GET /api/lessons/dsa-arrays-ram` (old id) resolves to `dsa-m3-arrays`.

```bash
cd /home/suhas/Desktop/DSA && backend/.venv/bin/python scripts/review_gate.py WO-14a wo/14a-switch-m3-m7
```
Must end with `0 failed`.

```bash
backend/.venv/bin/python scripts/migrate_lesson_aliases.py
```
The dry run on a **copy** of the real DB. Paste the whole output. Claude's read-only count on 11 Dec 2026: 10 progress rows on the 7 old lessons, all mastered, across the learners. Every one should show as `-> <new id> (mastered)`.

**STOP after the dry run.** Report back and wait. The owner decides when the app restarts on the real DB.

## After the owner says go (owner or Claude, not the worker)

1. Merge `wo/14a-switch-m3-m7` into `feat/dsa-concept-first`.
2. Copy the real DB first: `cp backend/patternforge.db backend/patternforge.before-14a.db`.
3. Restart the backend once and read the `lesson migration:` log lines; they must match the dry run.
4. Open `/tracks/dsa`: the roadmap shows "Start here: Big-O and the Python you need" (old, 7 lessons left) and then M3–M7.

## The rule for every later module (no new order needed)

When Claude accepts a content order (WO-09 … WO-13):

- **No `legacy_ids` in the module** (M1, M6–M10): Claude adds the module to `content/dsa/track.yaml` (next position), sets `status: live` (`done` once its owner signals are written), writes the cue card, runs validators and tests, merges. No dry run needed: no progress moves.
- **Has `legacy_ids`** (M0, M2 from WO-12): same, plus removing the replaced old lessons from `learning_paths.yaml` and the dry run → **STOP for owner** → restart. When `dsa-foundations` has no lessons left, delete its entry; the sync already deletes the emptied DB module.
- The old WO-14 shrinks to the final check: `validate_dsa.py content/dsa --final` passes and no DSA lesson is left in `learning_paths.yaml`.

## Report back

The 5 command outputs, the dry-run output in full, and `git log --oneline feat/dsa-concept-first..wo/14a-switch-m3-m7`. Nothing else.
