# Work-order queue (owner releases one at a time)

Owner: Suhas. Architect/reviewer: Claude. Worker: Antigravity (W). Claude also builds the UI (C).
A work order is written in full (like [WO-05](./WO-05-m3-linear.md)) only when it is released, so it reflects the code as it is then.
Every branch is reviewed with [`REVIEW_PROTOCOL.md`](./REVIEW_PROTOCOL.md) (gate script first).
Every lesson's id, first problem, asked list, patterns, prereqs and legacy ids are already fixed in `content/dsa/plan.yaml`. Writing those orders is mostly hooks, analogies and figures.

**Thin slice first** (decision 1): WO-01 → WO-03 and UI-1/UI-2 merge into `main` before any new lesson is visible. Lessons are written in parallel, but stay invisible until WO-14.

**Where we are (11 Dec 2026):** WO-01, WO-02, WO-03, WO-04, WO-05 done and merged. UI-2 part 1 built (sign-off pending). UI-2 part 1b built 11 Dec (owner's notes: connected mode bar, six equal set cards, problems drawer, hour pills, soft lesson screen instead of the hard lock for set/pattern problems). Next: UI-2 part 2; Antigravity does WO-06 (written); owner writes signals for hash map and stack (and the 8 M4 patterns after WO-06).
**How status is kept:** every step gets one line here the same day: *implemented (who, commit)* → *reviewed (verdict)* → *merged (commit)* → *owner signed off*. A new agent should never have to guess.

**Release order:** WO-01 → WO-02 → WO-03 run one after another (each builds on the last). WO-05 (lessons) touches different files, so it can run beside them.

| # | Who | What | Depends on | Status |
| :-: | :-: | :--- | :--- | :--- |
| WO-01 | W | [**Pattern tags in the API**](./WO-01-pattern-tags.md): read-only loader, `pattern` on every problem, `GET /api/patterns/{track}` with primary-only counts | — | **done** (accepted 11 Dec) |
| WO-02 | W | [**Interview sets API**](./WO-02-prep-sets-api.md): sets with progress from `student_progress`, pattern hidden until solved, refresher links, set choice table, "Had an interview yet?" table | WO-01 | **done** (accepted 11 Dec) |
| WO-03 | W | [**Mixed Review, mastery, review list, events**](./WO-03-mixed-review-mastery.md): 5-problem rounds with hidden pattern, 20-min timed mode, guesses table, 4 mastery levels, unrated solves due after 7 days (existing queue), events table | WO-01, WO-02 | **done** (implemented by Antigravity, reviewed and merged 11 Dec) |
| UI-1 | C | **Static HTML mockups** (1440 + 390, light + dark): path picker, roadmap with concept rows, concept lesson page, skip check (4 questions, pass at 3), set view (concepts collapsed, refresher links), Pattern Path, mastery grid, Mixed Review with timer, "Had an interview yet?" prompt | — | **approved 11 Dec 2026** ([mockups](../ui/mockups/prep/index.html)) |
| UI-2 | C | **Three tabs + set view + Pattern Path + mastery grid + Mixed Review + review list**, on the existing 191 problems and 14 lessons | UI-1 picked, WO-03 | **part 1 built 11 Dec** (tabs, path picker, sets, outcome question, Pattern Path), on `main`; **part 1b built 11 Dec** from the owner's notes (mode bar option A, set cards with solved bar + difficulty bar + Start/View problems, Radix problems drawer by pass with patterns hidden, hour pills + budget line). **Decision 11 Dec:** lessons are offered first and never block set/pattern problems (server: `in_any_prep_set` skips the 409; page: "Quick idea first?" with Skip). Built, not yet reviewed by owner. **Part 2 built 11 Dec**: levels from the API (dots + spotted/strong counts), Mixed Review page `/mixed-review/:track` (statement + example + constraints, 4 choices, 20-min timer, results), review list on the Patterns tab, Mixed Review button on the active set. Not yet reviewed by owner |
| WO-04 | C | Schema `practice` block + `scripts/validate_dsa.py` + `plan.yaml` + pattern index (with `starters`) + **set data** `content/prep_sets/dsa.yaml` + `scripts/validate_prep_sets.py` | — | **done** |
| WO-05 | W | **M3 Linear data structures** (6 lessons) | WO-04 | **done** (accepted with fixes 11 Dec; owner signals drafted by Claude 11 Dec, owner review pending) |
| WO-06 | W | [**M4 Patterns on linear data**](./WO-06-m4-linear-patterns.md) (9 lessons). Core pattern → `TODO(owner)`: two-pointers, sliding-window, prefix-sums, list-pointers, monotonic-stack, binary-search, intervals, design | WO-05 merged | **done** (accepted 11 Dec, merged; 1 fix by Claude: intervals figure no longer changes its input). Owner signals pending: 8 |
| WO-07 | W | M5 Recursion (2) + M6 Backtracking (2). Core: backtracking | WO-06 | **done** (accepted 11 Dec, merged, no fixes; gate 8/8 vs its base `6a64ead`). Owner signals pending: backtracking |
| WO-08 | W | M7 Trees and heaps (6). Core: tree-dfs, tree-bfs, heaps | WO-07 | **done** (accepted 11 Dec, merged, no fixes; gate 8/8). Owner signals pending: tree-dfs, tree-bfs, heaps |
| WO-09 | W | M8 Graphs (5). Core: bfs-dfs; topological-sort is Important → TODO(owner) too | WO-08 | **done** (accepted 11 Dec, merged `66aa666`, no fixes). Owner signals pending: bfs-dfs, topological-sort |
| WO-10 | W | M9 Greedy and DP (4). Core: dp-line, dp-grid; greedy is Important → TODO(owner) | WO-09 | **done** (accepted 11 Dec, merged `0ab068c`, no fixes). Owner signals pending: greedy, dp-line, dp-grid |
| WO-11 | W | M10 Extras (2). No Core pattern: worker writes signals | WO-10 | **done** (accepted 11 Dec, merged `3eeb09f`, no fixes) |
| WO-12 | W | M0 Start here (6) + M2 Complexity (2): rework of 7 old lessons into v3 + 1 new | WO-05 | **done** (accepted 11 Dec, merged `f4909de`; 1 fix by Claude: unmeasured C++ 10x–50x claim removed) |
| WO-13 | W | M1 Coding-round basics (3 lessons) + **6 star-pattern problems** (pyramid, inverted pyramid, diamond, Floyd's triangle, number pyramid, hollow square; each returns `list[str]`, one line per row) | WO-12 | **built by Claude 11 Dec (Antigravity out of quota), merged into `feat`**: 6 problems + 3 lessons, validate_dsa 47/0 failed, 132 tests pass. M1 switched on (`track.yaml`, plan `live`). campus-40 set v2 done (P07 passes) |
| WO-14a | W then owner | [**Switch on M3–M7**](./WO-14a-switch-on-m3-m7.md) (25 lessons): `content/dsa/track.yaml`, remove 7 replaced old lessons, skip edges to not-yet-live plan lessons, practice list fix, dry run → **STOP for owner** → restart. Later modules: Claude adds each to track.yaml at merge (dry run + STOP only for M0/M2) | WO-08 merged | **merged into `feat` 11 Dec (`b6c8163`), owner go given**: dry run re-run on the merged code, same result (20 rows, 14 lessons, 208 → 238). DB backed up to `backend/patternforge.before-14a.db`. **Backend restarted 11 Dec, real DB synced: 20 `lesson migration:` lines, 14 old lessons removed, lessons 238 (matches dry run). Browser check of `/tracks/dsa` still to do.** |
| WO-14 | W then C | **Final check only** (owner chose per-module switch 11 Dec 2026; see WO-14a): `validate_dsa.py content/dsa --final` passes and no DSA lesson is left in `learning_paths.yaml` | WO-05…WO-13, all modules `status: done` | queued |
| UI-3 | C | Concept rows on the roadmap, skip check, refresher link, 2-fail nudge, inline lesson offer in sets | WO-14 | queued |

**Core / Important patterns** get `signals: TODO(owner)`; the owner writes those. A module can't be set to `status: done` in `plan.yaml` while any of its lessons has `TODO(owner)` (validator D10).

## Backend track: FastAPI labs (separate from DSA, 12 Dec 2026)

Plan: [05a](../curriculum/05a_FASTAPI_ACTIVE_LOOP_PLAN.md) and [05b roadmap](../curriculum/05b_BACKEND_DDIA_MASTER_ROADMAP.md). **Antigravity queue (13 Dec):** paste [prompts/MASTER-antigravity-queue.md](./prompts/MASTER-antigravity-queue.md); it picks one ready order, stops, asks. Task prompts: `prompts/WO-*-antigravity-prompt.md` (D03, B05 A/B/C, B03a, D04).

Branch for B01/B02: `wo/b01-fastapi-lab` (worktree `../DSA-wob01`, cut from `main`, **not merged**). Owner decisions 12 Dec: local-only runner, M6 to M10 accepted, Infra separate (D6), archive 6 puzzles (D12), mastery needs the transfer lab, pilot of 3 then a review stop. **Implementation is paused by the owner (12 Dec): all remaining orders are written, none released.**

| # | Who | What | Depends on | Status |
| :-: | :-: | :--- | :--- | :--- |
| WO-B01 | C | [Lab schema and validators](./WO-B01-lab-schema-validators.md) | none | **built 12 Dec** (`c2ac65d`); `review_gate.py WO-B01 c2ac65d --base 87c14de`: **7/7 pass** (132 tests); **merged to `main` 13 Dec** (`42ecb4e`) |
| WO-B02 | C | [`fastapi_lab` runner + FakeRedis](./WO-B02-fastapi-lab-runner.md) | B01 | **built 12 Dec** (`137bd1a`); `review_gate.py WO-B02 137bd1a --base c2ac65d`: **7/7 pass** (158 tests); **merged to `main` 13 Dec** (`42ecb4e`) |
| WO-B03 | W/C | [Lab UX, API additions, mastery gate](./WO-B03-lab-ux-and-mastery-gate.md) (3a backend, 3b UI) | B01, B02 merged; UI-B1 mockups approved for 3b | **§ 3a built by Antigravity 13 Dec, reviewed** (gate 7/7, 284 tests; one fix: real `http[].ms` instead of constant 0.0), **§ 3a merged to `main` 13 Dec** (`156d128`, local only); **§ 3b built by Antigravity, reviewed (gate 8/8, 286 backend + 136 frontend tests; G3 failure was my table typo, fixed), merged to `main` 14 Dec** (`943fe4f`, local only) |
| UI-B1 | C | References and mockups of the lab components (docs drawer, slot editor, result panel, PR review, lifecycle strip) | none | **owner approved 13 Dec**: mockup D (guided workbench) for the lab page in dark, light, phone dark, phone light, plus docs tab, lifecycle strip (predict, revealed) and PR review view (dark desktop); files in `docs/ui/mockups/lab/`. Phone and light of the last three are not drawn yet; B03b may derive them from D's tokens and shows them for review before merge |
| WO-B04 | W + C review | [Pilot: 3 lessons x (lesson + 2 labs)](./WO-B04-pilot-three-lessons.md) | B03a, B05a | **written, not released**; owner review stop after it |
| WO-B05 | C | [Fixtures (faults, clock, LabDB) + legacy question archive](./WO-B05-sqlite-fixture-and-legacy-migration.md) (A, B, C) | B02 | **§ A merged to `main` 13 Dec** (`2742556`); **§ B built by Antigravity 13 Dec, reviewed** (gate 7/7, 278 tests; one security fix for `create_engine` bypasses), **§ B merged to `main` 13 Dec** (`69f8d07`, local only); **§ C implemented 14 Dec (dry run on copy), awaiting Claude review** |
| WO-B06 to B15, UI-B2 | | Registry + validator + views, MVCC/replica fixtures, module content, simulators, legacy lesson migration (ladder in 05b § 8) | see 05b | **planned in 05b, orders not written** (write each when released) |
| WO-D01 | C | [Data-systems registry, patterns, validator](./WO-D01-registry-and-validator.md) (rescopes B06 tags) | owner yes D1 to D12 (13 Dec) | **built 13 Dec**; `review_gate.py WO-D01 ebe3e02 --base b57023e`: **7/7 pass** (190 tests); **merged to `main` 13 Dec** (`42ecb4e`, owner yes, with B01 + B02) |
| WO-D02 | W/C | [Views API, progress sync, pattern mastery](./WO-D02-views-api-and-progress-sync.md) | D01 (merged) | **built 13 Dec** on `wo/d02-views-api`; `review_gate.py WO-D02 HEAD --base 42ecb4e`: **7/7 pass** (205 tests); **merged to `main` 13 Dec** (`5a69fec`) |
| WO-D03 | W/C | [`scheduler` + `mvcc` fixtures, oracle test](./WO-D03-scheduler-and-mvcc-fixture.md) (implementing: Antigravity; [prompt](./prompts/WO-D03-antigravity-prompt.md)) | B02 (B05 § B no longer needed: `mvcc` is pure Python) | **built by Antigravity 13 Dec, reviewed**; `review_gate.py WO-D03 wo/d03-scheduler-mvcc --base main`: **7/7 pass** (245 tests); **merged to `main` 13 Dec** (`04afd8d`, local only) |
| WO-D04 | C | [`replica` + `durable_log` fixtures](./WO-D04-replica-durable-log-fixtures.md) | B05 § A, D03 | **built by Antigravity 13 Dec, reviewed**: gate 7/7 (270 tests); **merged to `main` 13 Dec** (local only) |
| WO-D05 | W/C | [Existing DBMS lessons: edges, labels](./WO-D05-dbms-extension-and-edges.md) | D01 (after D06a) | **written, not released** |
| WO-D06 | W/C | [New DBMS modules M10 to M12, 17 lessons](./WO-D06-dbms-m10-m12-new-modules.md) | D01, owner blueprint yes per module | **written, not released** |
| WO-D07 | W/C | [12 drill labs + overlays](./WO-D07-fintech-drill-packs-and-overlays.md) | B03a, B04 go, D03, D04 | **written, not released** |
| WO-D08 | C | [Paces and patterns UI](./WO-D08-paces-and-patterns-ui.md) | D02, mockups approved | **written, not released** |

## Campus 40 (fixed list, all Easy, all hosted)

- **v1** (in `content/prep_sets/dsa.yaml` now), 40 problems:
  - all 20 of world 43: `reverse-a-number palindrome-string nth-fibonacci factorial primes-up-to-n gcd-and-lcm armstrong-number sum-of-digits character-frequency first-unique-character second-largest remove-duplicates-keep-order decimal-to-binary binary-to-decimal compress-string reverse-words matrix-transpose matrix-multiplication right-triangle-pattern leap-year`
  - plus 20 more: `contains-duplicate two-sum valid-anagram majority-element set-mismatch merge-sorted-array move-zeroes valid-palindrome longest-common-prefix find-the-index-of-the-first-occurrence-in-a-string best-time-to-buy-and-sell-stock maximum-average-subarray-i leaders-in-an-array binary-search search-insert-position missing-number plus-one pascals-triangle valid-parentheses bubble-sort`
- **v2** (done 11 Dec, `version: 2`): the 6 star-pattern problems replace `set-mismatch leaders-in-an-array plus-one search-insert-position maximum-average-subarray-i find-the-index-of-the-first-occurrence-in-a-string` (owner chose to swap 6 non-warm-up problems so rule P07, "campus-40 has every world-43 problem", stays true; `matrix-multiplication` and `binary-to-decimal` stay). Still 40.

## Set audit (decision 8)

All 120 Top N entries are slugs we host: 0 point at a LeetCode problem we don't have. 3 are our own free versions of LeetCode Premium problems: `encode-and-decode-strings`, `longest-subarray-with-sum-k` (GfG-style), `alien-dictionary`. The "recommended additions" list (Annex A § 2.8) is **not** in any set and never will be until a problem file exists.
