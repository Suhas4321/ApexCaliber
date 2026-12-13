# WO-B03: Lab UX, API additions and the mastery gate (SPEC ONLY, nothing built)

> **Status: written 12 Dec 2026 by Claude; not released; not started.** Depends on: WO-B01 + WO-B02 merged, **UI-B1 mockups approved by the owner** (reference-first rule: references → owner picks → mockups desktop + phone, light + dark → approve → code). This order describes **behaviour, data and tests**, not looks. Colours, spacing and motion come from the approved mockups and `DESIGN.md`.
> **Who:** Claude builds the UI (owner preference); the backend half (§ 1, § 7, § 8) can go to Antigravity.
> **Split into two branches:** `wo/b03a-lab-api-and-gate` (backend, § 1, 7, 8) first, then `wo/b03b-lab-ui` (frontend, § 2 to 6).
> **Hard UI rules** (HANDOFF § 2): no violet, native `<select>`, modals and drawers use Radix Dialog, `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` pass, browser check at 1440 / 1024 / 768 / 375 px in light + dark, no sideways scroll, console clean.

## Files to create / change

Backend (`wo/b03a-lab-api-and-gate`):

| Path | Change |
| :--- | :--- |
| `backend/app/content_schema.py` | `LabScenario.hidden`, `LabExpect.status_in`, `Review` block, `TypedCheck` is in the lesson schema (below) |
| `backend/app/curriculum_schema.py` | `lifecycle_note`, typed-recall `Check` |
| `backend/app/runner/lab_harness.py` | structured `problems[]`, `heartbeat`, `hidden` handling, `status_in` |
| `backend/app/runner/fastapi_runner.py` | pass `problems` / `heartbeat` through; rule results get `problems` too |
| `backend/app/schemas.py` | `RunOut` result items allow `http`, `problems`, `heartbeat` |
| `backend/app/routers/questions.py` | question detail returns `lab_view` and `lab_context`; solve hook calls the mastery refresh |
| `backend/app/routers/learning.py` | `check_lesson` and `lesson_detail` use the gate; typed check grading |
| `backend/app/services/curriculum.py` | `lab_index`: transfer slug → lessons (built after sync) |
| `backend/app/services/progress_service.py` | `refresh_lab_mastery(session, user_id, question_slug)` |
| `backend/tests/test_lab_mastery.py` | new |
| `backend/tests/test_fastapi_lab.py` | extend |
| `backend/tests/test_lab_labdb.py`, `backend/tests/test_lab_scenarios_e2e.py` | only to make their determinism checks ignore `http[].ms` (real timings are display-only and never equal across runs) |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md`, `docs/curriculum/MASTER_PLAN.md` | status |

Frontend (`wo/b03b-lab-ui`):

| Path | Change |
| :--- | :--- |
| `frontend/src/components/lab/LifecycleStrip.tsx`, `frontend/src/components/lab/lifecycle.ts` | new (§ 2) |
| `frontend/src/components/lab/DocsDrawer.tsx` | new (§ 3) |
| `frontend/src/components/lab/SlotEditor.tsx`, `frontend/src/lib/labSlots.ts` | new (§ 4) |
| `frontend/src/components/lab/HttpResultPanel.tsx` | new (§ 5) |
| `frontend/src/components/lab/PrReviewView.tsx` | new (§ 6) |
| `frontend/src/components/lab/LabWorkspace.tsx` | new: composes the above for `runner_type === "fastapi_lab"` |
| `frontend/src/pages/QuestionPage.tsx` | branch to `LabWorkspace` |
| `frontend/src/pages/LessonPage.tsx`, `frontend/src/components/curriculum/LessonV3Body.tsx` | lifecycle strip, annotated example, docs button, lab cards, typed check |
| `frontend/src/api/learningTypes.ts`, `frontend/src/api/*` | types for the new fields |
| `frontend/src/components/curriculum/curriculum.css` | styles from the approved mockups |
| `frontend/tests/labSlots.test.mjs`, `frontend/tests/lifecycle.test.mjs`, `frontend/tests/prReview.test.mjs`, `frontend/tests/labResult.test.mjs` | new: the repo has no vitest; logic tests are `node --test` files importing the `.ts` modules (Node 22 runs them), see `frontend/tests/isolation.test.mjs` |
| `frontend/src/components/lab/labResult.ts`, `frontend/src/components/lab/prReview.ts` | new: pure logic (problem formatting, mark matching) so it is testable without a DOM |
| `scripts/export_lab_slot_vectors.py` | new: writes the shared test vectors (§ 4) |
| `frontend/src/lib/__fixtures__/lab-slots.json` | new: the vectors file that script writes (committed) |

## Do not touch

`runner/python_runner.py`, `harness.py`, DSA workspace components (`LeetCode*Panel`, `StageArena`…), the real DB, `content/**` lessons (WO-B04).

---

## 0a. Owner-approved design (13 Dec 2026) overrides the looks in § 2 to § 6

Mockups approved: `docs/ui/mockups/lab/lab-D-*.png` with the HTML source next to each (the HTML holds the exact sizes, colours and spacing; map them onto `frontend/src/design/tokens.css` and `DESIGN.md` tokens, never copy hex values that a token already covers). Differences from the text below: **Docs are a tab in the left column** (Task | Docs | Hints) on desktop, not a drawer; on phone the left column becomes tabs Task | Code | Results, Docs and Results open as bottom sheets (Radix Dialog), and the bottom bar holds Docs, Hint, Run. The scaffold is locked with a lock note and folds on phone ("Show scaffold, N lines"); the learner's slot is one outlined box with a "Your code" chip (no side stripes). Failures are full-width rows with an icon and an "Expected / Got" pair. No text under 13 px; contrast 4.5:1 minimum. Phone and light versions of the docs tab, lifecycle strip and PR review view were not drawn: derive them from D's tokens and show screenshots in the report for review before merge.

## 0. How the pieces fit (one lab page)

```
LessonPage (backend lesson)                       QuestionPage (fastapi_lab)
 ├─ LifecycleStrip  (predict → reveal)             ├─ left:  statement, scenario list, bug-class legend (review)
 ├─ annotated_example (read-only, no copy)         ├─ right: SlotEditor (build) | PrReviewView (review)
 ├─ Docs button → DocsDrawer                       ├─ bottom: HttpResultPanel
 ├─ checks (MCQ + typed recall)                    ├─ toolbar: Run, Docs, Hint ladder
 └─ Lab cards: Build it · Debug the PR → mastery   └─ SolutionLadder rungs: docs → hint → skeleton → solution
```

## 1. API additions (backend half)

All additive; old clients keep working.

### 1.1 Question detail for a lab

`GET /api/questions/{slug}` gains, when `runner_type == "fastapi_lab"`:

```json
"lab_view": {
  "kind": "build",
  "domain": "fintech wallet",
  "fixtures": ["fake_redis"],
  "scenarios": [
    {"name": "create returns 201", "hidden": false, "concurrent": 1,
     "steps": [{"request": {"method": "POST", "path": "/wallets", "body": {}, "headers": {}}, "expect": {"status": 201}}]},
    {"name": "second wallet gets id 2", "hidden": true}
  ],
  "rules": ["blocking_call_in_async"],
  "slots": [{"id": "core", "index": 0}],
  "bugs": null
},
"lab_context": {"lesson_id": "backend-m2-response-model", "role": "transfer", "docs_card": { }}
```

- **Hidden scenarios** (new `LabScenario.hidden: bool = False`): only the name and `hidden: true` are sent; steps and expectations never leave the server before the run. After a run, a hidden scenario's **result** is shown (pass / fail and the problem text, which is a plain sentence). Validator: at most **half** of a lab's scenarios may be hidden, and at least one visible scenario must exist.
- `bugs` for a review lab is **never** sent before the lab is solved (it would give the answer away). After `solved`, `bugs` is returned with labels.
- `lab_context` is found with `lab_index` (lesson whose `practice.labs.transfer` or `.review` equals the slug). It carries the lesson's `docs_card` so the drawer works from the challenge page without a second request. If no lesson owns the slug, `lab_context` is `null` and the Docs button is hidden.

### 1.2 Run result: structured problems

`lab_harness.py` adds to each result:

```json
"problems": [
  {"kind": "status", "step": 2, "expected": 201, "actual": 200},
  {"kind": "json_lacks", "step": 1, "field": "password_hash"},
  {"kind": "json_subset", "step": 1, "missing": {"balance": 500}, "body": {"owner": "Asha"}},
  {"kind": "header", "step": 1, "name": "Location", "expected": "/wallets/1", "actual": null},
  {"kind": "header_absent", "step": 1, "name": "X-Debug"},
  {"kind": "status_counts", "expected": {"200": 3, "429": 7}, "actual": {"200": 10}},
  {"kind": "heartbeat", "ticks": 3, "needed": 100},
  {"kind": "redis", "key": "c", "expected": "3", "actual": "10"},
  {"kind": "redis_ttl", "key": "c", "expected": 60, "actual": -1},
  {"kind": "rule", "rule": "blocking_call_in_async", "line": 12, "message": "..."},
  {"kind": "error", "type": "AttributeError", "message": "..."}
],
"heartbeat": {"ticks": 3, "needed": 100}
```

`actual` (the plain string) stays for old consumers. `http[]` entries gain `step` and `ms` (not asserted, display only; label it "not graded").
New `LabExpect.status_in: list[int]` (needed by WO-B05 fault scenarios) is added here: `status` and `status_in` are exclusive.

### 1.3 Review labs: PR base

New optional `review: {base_code: str}` on `QuestionContent` (only with `kind: review`). The UI renders `starter_code` as the PR **diff against `base_code`**; if absent, the whole file is shown as added. Validator: `base_code` must pass `check_source` and **pass every check** (the PR "breaks" a working app); `bugs[].line` refers to lines of `starter_code` (1-based) and each must be a line that differs from `base_code`.

### 1.4 Lesson fields

- **`Practice` for lab lessons:** today `practice.asked` needs 3 to 6 slugs. For a lesson with `labs`, `asked` must be **exactly `[transfer, review]`** (2 items) and `first` = the transfer lab; the 3-to-6 rule stays for lessons without labs. `signals` (3 to 5) and `patterns` (ids from `content/patterns/backend.yaml`) stay required. Validator tests for both shapes.

- `lifecycle_note: str | None` (≤ 25 words): the one sentence shown when the strip reveals the answer.
- **Typed-recall check** (promised in plan 05a § 2): `Check` gains an alternative shape `{prompt, typed: {accept: [regex, ...], show: "exact text to display as the model answer"}, explanation}`; exactly one of `choices` or `typed`. Grading in `check_lesson`: normalise (strip, collapse spaces, case-insensitive), match any `accept` regex with `re.fullmatch`; `accept` ≤ 6 patterns, each ≤ 80 chars; validator compiles them and requires `show` to match its own pattern list. Used for signatures and status codes ("type the header that tells the client when to retry": `Retry-After`). A lesson has at most one typed check (the other stays multiple choice). Typed answers are never logged beyond pass/fail.

## 2. Request-Lifecycle Strip

**Purpose:** show *where* the lesson's mechanism sits in the one shared ASGI pipeline and make the learner commit to a guess first.

- **Data:** `lifecycle.ts` exports `STAGES` in order `server → middleware → routing → dependencies → validation → handler → transaction → serialization` with label, one-line job, and the matching lesson examples (e.g. `middleware`: CORS, request id, rate limit). One definition for all backend lessons; the Python tuple `LIFECYCLE_STAGES` is the source of truth and a test fails if the two lists differ (`scripts/export_lab_slot_vectors.py` also writes `lifecycle.json`).
- **States:**
  1. **Predict** (initial): the strip shows all eight stages, none highlighted; text "Which stage does this live in?" over the lesson's one-line concept (from `lesson.question`). One tap or key (1 to 8, arrows + Enter) selects a stage. Wrong guesses are allowed; the learner can change the guess until they press **Reveal**.
  2. **Revealed:** the true stage is highlighted ("you are here"), the guess is marked right or wrong without punishment text, `lifecycle_note` appears, and the strip becomes a static diagram. State is stored per lesson in `localStorage` (`lifecycle:<lesson id>`) and sent as a `lifecycle_predicted` event (`{lesson_id, guess, correct}`) to the existing `events` endpoint.
  3. **Reduced motion:** no sweep animation; the highlight just appears.
- **Responsive:** horizontal strip at ≥ 768 px; vertical list at < 768 px. No sideways scroll.
- **Accessibility:** `role="radiogroup"` while predicting, then `role="list"` with the answer exposed through `aria-current="step"`; every stage has a text label (colour is never the only cue).
- **Edge cases:** lesson without `lifecycle` renders nothing; unknown stage id from the API logs a console warning and renders nothing (never crash).
- **Tests:** vitest: predicts, reveal, restores from storage, keyboard 1 to 8, vertical layout class at 375 px.

## 3. Docs Drawer

- **Trigger:** a "Docs" button in the lab toolbar and next to the annotated example. **Closed by default** when a challenge opens (the blank-page rule). Opening is logged as `docs_opened` (`{slug|lesson_id}`), so the ladder analytics know the learner used the docs before the hint.
- **Content** (from `docs_card`): title + `as_of` ("as of 2026-12"), then each entry: signature in a monospace block (selectable, **no copy button**), params table (name, meaning), the `gotcha` as a labelled note, and an "Official docs" link (`target="_blank" rel="noreferrer"`) with the host shown next to it.
- **Behaviour:** Radix Dialog, side = right at ≥ 768 px (width ≈ 420 px), full-width bottom sheet below; focus trap, `Esc` closes, focus returns to the trigger; the editor stays visible beside the drawer on desktop (non-modal overlay so the learner can read docs while typing: use Radix `Dialog` with `modal={false}` on desktop, modal on phones). Scroll is inside the drawer only.
- **Empty / error:** no `docs_card` → button hidden. Missing `as_of` cannot happen (validator).
- **Honesty:** a "check the live page, versions drift" line is always shown under `as_of`.
- **Tests:** opens/closes, default closed, focus return, link attributes, button hidden when no card.

## 4. Scaffold + `# TODO` slot editor

**Model:** the file is `scaffold chunk 0 · slot A · chunk 1 · slot B · … · chunk n`. The learner edits **only slot bodies**. The full file is stitched on every run.

- **Parsing (`labSlots.ts`):** the same regexes as `content_schema.py` (`# TODO-BEGIN id` / `# TODO-END id`, whole line, id `[a-z0-9_]+`). Exports `parseSlots(code) → {chunks: string[], slots: {id, body}[]}`, `stitch(chunks, bodies) → string`. Marker lines belong to the **scaffold**, are shown dimmed as fences, and cannot be edited, so a learner cannot break the markers.
- **Shared vectors:** `scripts/export_lab_slot_vectors.py` writes `frontend/src/lib/__fixtures__/lab-slots.json` from Python (`lab_slots`, `lab_scaffold`, `lab_with_slot` outputs for 12 fixtures including: no slots, 1 slot, 3 slots, CRLF line endings, tabs, slot at end of file, empty body, markers inside a string literal (not matched because markers must be whole-line comments)). The vitest suite loads the same file; **both languages must agree** on every fixture.
- **Rendering:** scaffold chunks = Monaco `CodeEditor` with `readOnly` and a line-number offset so numbers continue across chunks (line numbers are the real file line numbers; error messages and PR bug lines use them). Slot = editable `CodeEditor`, minimum height 15 lines, grows to 30, then scrolls. Monaco has no read-only ranges (spike, 12 Dec), so no single-editor trick.
- **Starter text:** each slot starts as the starter's slot body (a `# TODO:` comment + `pass`); "Reset slot" restores it (confirm dialog; Radix).
- **Drafts:** the existing `Draft` endpoint stores the **stitched file** (target `main`). On load: parse the draft's slots and chunks from the *current* starter; if the draft's scaffold differs from the current scaffold (content changed), keep the learner's slot bodies, replace chunks, and show a one-line notice "The exercise changed; your code was kept."
- **Run:** sends the stitched file as `code`. Ctrl/Cmd+Enter runs (existing binding).
- **Mobile (< 768 px):** each scaffold chunk is a collapsed "Show scaffold (N lines)" section (closed by default except the first slot's neighbours when the slot references names from them: keep it simple, all collapsed); the slot editor is full width; the result panel opens as a bottom sheet after Run.
- **No copy aid:** the worked example is not selectable-copyable on the lesson page (no copy button, `user-select` left default; we do not fight the OS); the challenge never shows a "paste from example" control.
- **Edge cases:** slot body deleted entirely (empty) → runs and fails normally; 30+ line bodies allowed (limit is an authoring rule, not a learner rule); very long single lines scroll inside the editor; tabs vs spaces: Monaco set to 4 spaces to match the scaffold (reuse `CodeEditor` options).
- **Tests:** vectors parity; stitch round-trip; editing a slot never changes a chunk; draft restore with changed scaffold; marker fences are not editable.

## 5. HTTP diff result panel

Replaces `RunResults` for lab questions (keep `RunResults` for all others).

- **Header:** "N of M checks passed" and a Run button state (idle, running with spinner, cancelled). A fatal error (timeout, security error, compile error) shows one banner with the message and line; scenarios are not listed.
- **Per scenario row** (collapsed when passed, expanded on first failure): name, pass/fail icon + text, runtime. Hidden scenarios show their name and result only.
- **Inside a failed scenario**, in this order:
  1. **Timeline** of requests (`http[]`): `step n · METHOD path → status`, expandable to response headers and JSON body (pretty, truncated at 1,500 chars with "truncated" note).
  2. **Problems** (from `problems[]`), one line each with a diff style, not colour alone: `status: expected 201, got 200`; `body is missing {"balance": 500}`; `body must not contain "password_hash"` (the offending key is shown); `header Location: expected "/wallets/1", got none`.
  3. **State diff:** `Redis c: expected "3", found "10"`, `TTL of c: expected 60, found no expiry`.
  4. **Heartbeat readout:** "Other tasks ran **3** times while your handlers ran (need ≥ 100)" with a bar on a log scale and a one-line explanation link to the lesson ("a blocking call inside `async def` stops the event loop").
  5. **Rule failures** (`rule: blocking_call_in_async`): the offending **line number** with a button "Show line" that scrolls the editor (or the PR view) there.
- **Concurrent scenarios:** show the status-count table (`200 × 10`) next to the expected one.
- **Stdout:** collapsed "Printed output" if non-empty.
- **Empty state (before first run):** list of the visible scenarios as the "what must be true" checklist (names + one-line summary), all unchecked.
- **A11y:** result region is `aria-live="polite"`; failures are announced once.
- **Not graded:** `ms` per request is labelled "not graded" (timing is never an assertion).
- **Tests:** renders each `problems.kind`; unknown kind falls back to its plain `actual` string; truncation; heartbeat bar; hidden row.

## 6. PR review diff view (review labs)

- **Layout:** unified diff of `base_code → starter_code` (or all-added), line numbers = real file lines, added lines tinted + prefixed `+` (text cue), removed `−`. Read-only Monaco diff is **not** used (hard to make lines clickable); a simple list of lines rendered by us with syntax highlighting from the existing Monaco colouriser (`monaco.editor.colorize`).
- **Step 1: Mark.** The learner clicks lines (or focuses a line + Space) to flag suspects and picks a class from a fixed list (`Blocks the event loop`, `Security / CORS`, `Data leak`, `Race condition`, `Validation`, `Transaction`, `Other`). Up to 5 marks. **Patch editing and Run are disabled until at least one line is marked**, so the learner has to look before fixing.
- **Step 2: Patch.** A normal `CodeEditor` (whole file, editable) pre-filled with `starter_code`. Run sends it as `code`. Results panel as § 5.
- **After solved:** reveal the planted `bugs` with labels; show "You flagged 2 of 3 before patching" (a flag counts as found if its line is within ±1 of a bug line; class match is shown but not required). Marks are saved with `POST /api/events` (`pr_marks`, `{slug, lines, classes}`) so spaced repetition can resurface the missed class.
- **Pass rule is behavioural only:** passing = all checks pass on the patched code (the marks never decide mastery).
- **Mobile:** diff scrolls inside its box; tap a line number to flag; patch editor opens as a full-screen step ("Patch the code").
- **Edge cases:** learner marks nothing and wants the answer → "Show me where" is only available on the third ladder rung and logs `ladder_rung`; patching can introduce new problems (shown by the panel).
- **Tests:** mark/unmark, run disabled until a mark, ±1 matching, reveal after solved only.

## 7. Mastery gate

**Rule (owner decision, 12 Dec 2026):** a backend lesson with `practice.labs` is **mastered only when all its checks are passed and its transfer lab is solved.** The review lab is strongly shown but does not gate mastery (decision to confirm in § 10).

Where mastery is decided today: `routers/learning.py::check_lesson` sets `progress.mastered = len(passed) == len(checks)`; prerequisites unlock from `LessonProgress.mastered`. The lab solve is recorded in `questions.py` (`progress.solved = True` on a passing run).

Exact change:

1. **`services/progress_service.py`** (new functions):
   ```python
   def lesson_labs(lesson) -> dict | None            # lesson.content["practice"]["labs"] or None
   def transfer_solved(session, user_id, lesson) -> bool   # Progress(user, labs.transfer).solved
   def lab_gate_open(session, user_id, lesson) -> bool     # True if no labs, or app_mode == "hosted", or transfer_solved
   def refresh_lab_mastery(session, user_id, question_slug) -> list[str]
   ```
   `refresh_lab_mastery` looks up the lessons whose `practice.labs.transfer == question_slug` (`services/curriculum.py::lab_index`, a dict built after `sync_learning_paths`, rebuilt on each sync), and for each lesson whose checks are all passed and gate is open sets `mastered = True`, `mastered_at = now` if unset. It **never un-masters**.
2. **`check_lesson`:** `checks_done = len(passed) == len(checks)`; `progress.mastered = checks_done and lab_gate_open(...)`. The response gains `lab_pending: {slug, title} | null` and `checks_done: bool`.
3. **`questions.py`**, right after `progress.solved = True` (≈ line 162, only the first time it flips): `refresh_lab_mastery(session, user_id, slug)`; the run response gains `unlocked_lessons: [lesson ids]` so the UI can celebrate.
4. **`lesson_detail`:** adds `labs: {transfer: {slug, title, solved}, review: {slug, title, solved}} | null` and `mastery: {checks_done, lab_done}`.
5. **Grandfathering:** existing `mastered = True` rows stay mastered (the gate applies when a check is answered or a lab is solved, never retroactively).
6. **Hosted mode:** runs are disabled there, so the gate is **off** (`lab_gate_open` returns True), documented in the function docstring and in the lesson UI ("Labs need the local app").
7. **`fast-track` endpoint** (`/learning-paths/{citadel}/fast-track`) keeps marking everything mastered (an experienced learner can skip); it is the only bypass and is logged as before.
8. **Prerequisite effect:** because next lessons unlock on `mastered`, a learner who skips a lab is blocked from dependent lessons. This is the intended strictness. The lesson page tells them why ("Build the lab to unlock *X*").

**UI wiring (lesson page):** after the last check, a "Build it" card (title, domain, 15 to 30 line slot, est. minutes) with the state not started / attempted / solved; "Debug the PR" card second; the mastered badge shows only when `mastery.checks_done && mastery.lab_done`. If checks are done but the lab is not, the badge reads "Checks done · lab to go".

**Backend tests (`test_lab_mastery.py`):**
- all checks right, lab unsolved → `mastered False`, `lab_pending` set;
- then solving the lab through the run endpoint → `mastered True`, `unlocked_lessons` lists the lesson;
- lab solved first, then checks → mastered on the last check;
- existing mastered row stays mastered after content gains labs;
- hosted mode → gate open;
- a lesson without labs behaves as before (regression);
- two users do not affect each other (`test_student_isolation` pattern);
- `revealed solution` (`studied_solution`) does **not** count as solved.

## 8. Order of work

1. B03a backend (§ 1, § 7) with tests; gate passes.
2. UI-B1 mockups (separate task, Claude) → owner approves.
3. B03b frontend in this order: `labSlots.ts` + vectors → SlotEditor → HttpResultPanel → DocsDrawer → LifecycleStrip → PrReviewView → LessonPage wiring.
4. Browser check on the scratch backend (`backend-scratch` launch config, scratch DB, test user) with the pilot lessons from WO-B04. Never the real DB.

## 9. Acceptance (when released)

```bash
cd backend && $PY -m pytest -q                       # all pass, test_lab_mastery included
cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build && npm test
$PY scripts/export_lab_slot_vectors.py && git diff --exit-code frontend/src/lib/__fixtures__   # vectors in sync
```

Plus the browser checklist of HANDOFF § 9 and a screenshot of each component at 1440 and 375 px.

## 10. Questions for the owner before release

1. Review lab gates mastery too (stricter) or only the transfer lab (as decided)? Default: transfer only.
2. Hidden scenarios: allow (at most half)? Default: yes.
3. Typed-recall check: OK to add this schema shape now? Default: yes.
4. Show learners the hidden-scenario failure sentence after a run (default yes), or only "failed"?
