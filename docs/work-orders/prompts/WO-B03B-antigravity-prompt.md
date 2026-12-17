# Antigravity task: WO-B03 part b, the lab UI (frontend)

> Written 13 Dec 2026 by Claude. Paste this **or** let the master prompt pick it. The order file ([WO-B03](../WO-B03-lab-ux-and-mastery-gate.md), **§ 0a and § 2 to § 6 and § 8 step 3**) is binding; the approved mockups are the visual truth. If they disagree, stop and report.

> **Background:** read `docs/knowledge/ddia-2e-digest.md` only if a screen mentions replication or transactions; this order is UI. The book PDF is never needed here.

You are the implementation worker for **WO-B03 part b**. You start with no memory. Claude reviews every commit with the browser and the gate. The backend half (part a) is merged: the API you need already exists.

## Setup
```bash
cd /home/suhas/Desktop/DSA
git worktree add /home/suhas/Desktop/DSA-wob03b -b wo/b03b-lab-ui main
cd /home/suhas/Desktop/DSA-wob03b
ln -s /home/suhas/Desktop/DSA/backend/.venv backend/.venv
ln -s /home/suhas/Desktop/DSA/frontend/node_modules frontend/node_modules
```
Never push, never merge, never touch `backend/patternforge.db`. Never commit `.claude/launch.json`. Stay on `wo/b03b-lab-ui`.

## Read first, in this order
1. `docs/work-orders/README.md`, `REVIEW_PROTOCOL.md`, `UX-CONTRACT.md`, `DESIGN.md`, `docs/HANDOFF.md` § 2 (hard UI rules) and § 9 (browser checklist).
2. WO-B03: **§ 0a, § 0, § 2 to § 6, § 8**. Skip § 1 and § 7 (backend, done).
3. **The mockups (look at every PNG, open every HTML for exact values):**
   - `docs/ui/mockups/lab/lab-D-guided-workbench-dark.png` / `-light.png` (lab page, desktop)
   - `lab-D-phone-dark.png` / `lab-D-phone-light.png` (lab page, phone)
   - `lab-D-docs-open-dark.png` (docs tab), `lab-D-lifecycle-predict-dark.png`, `lab-D-lifecycle-revealed-dark.png`, `lab-D-pr-review-dark.png`
4. Code you extend or imitate: `frontend/src/pages/QuestionPage.tsx`, `frontend/src/components/CodeEditor.tsx`, `RunResults.tsx`, `frontend/src/pages/LessonPage.tsx`, `components/curriculum/LessonV3Body.tsx`, `frontend/src/api/types.ts`, `learningTypes.ts`, `frontend/src/design/tokens.css`, `frontend/tests/isolation.test.mjs` (how logic tests are written here).
5. The API shapes you consume: `backend/app/routers/questions.py` (`lab_view`, `lab_context`, run result `problems[]`, `heartbeat`, `http[]`, `unlocked_lessons`) and `backend/app/routers/learning.py` (`lab_pending`, `checks_done`, `labs`, `mastery`, typed checks), plus `backend/tests/test_lab_mastery.py` for real example payloads.

## Events (decided by Claude 13 Dec)
`POST /api/events` now accepts `docs_opened`, `lifecycle_predicted`, `pr_marks` and `ladder_rung` (backend done on `main`, commit after `1b60056`; rebase first). Props are flat: `pr_marks` sends `lines` and `classes` as **comma-joined strings** (short ids, not labels, each value at most 120 chars); `lifecycle_predicted` sends `lesson_id`, `guess`, `correct`; `ladder_rung` sends `slug` and a numeric `rung`. Post events fire-and-forget: a failed post must never show an error to the learner or in the console.

**Build it card:** title, domain and state only. The lab has no `est_minutes` field, so show no minutes.

## Rules specific to this order
- **No violet. Native `<select>`. Radix Dialog / Tabs for sheets and tabs. Icons from `lucide-react` (one stroke weight), never ✓ ✕ characters.**
- No side-stripe borders (a coloured bar down one side of a box), no gradient text, no eyebrow labels above headings, no nested cards, no text under 13 px, contrast at least 4.5:1, no `opacity` fading to dim text (use a real muted colour).
- Mono font only for code and data. Fonts are the ones in DESIGN.md (Inter, Schibsted Grotesk, Source Serif 4 for lesson headings, JetBrains Mono).
- Copy rules: controls name their action; errors name the problem and the recovery; money in ₹, no real companies, fintech stories are labelled `illustrative`.
- **Docs closed by default** on every challenge open; opening logs `docs_opened` to the events endpoint.
- Request timings are shown but labelled "not graded".
- Reduced motion: no sweep or slide; instant states. One authored motion at most (sheet open), `--ds-ease-out`.
- Do not touch backend files, `content/**`, DSA workspace components (`LeetCode*Panel`, `StageArena`), or anything not in the order's file table. If you need a backend change, stop and report.

## Do, in this order (one commit per step; message `feat(lab-ui): <what>` + blank line + `Work-Order: WO-B03`)
1. **`labSlots.ts` + tests.** Port the slot rules (`parseSlots`, `stitch`) exactly like `content_schema.py`. **Create** `scripts/export_lab_slot_vectors.py` (it does not exist yet; it is in the order's table): it calls the Python `lab_slots`, `lab_scaffold` and `lab_with_slot` from `backend/app/content_schema.py` on 12 fixtures and writes `frontend/src/lib/__fixtures__/lab-slots.json`. Then make `frontend/tests/labSlots.test.mjs` load them (12 cases incl. CRLF, tabs, empty body, markers inside a string).
2. **`SlotEditor`:** locked scaffold chunks (read-only Monaco, real line numbers continue across chunks), editable slot with the "Your code" chip and outline, Reset slot (Radix confirm), draft save of the stitched file, "exercise changed, your code was kept" notice, Ctrl/Cmd+Enter runs. Phone: scaffold chunks fold.
3. **`labResult.ts` + `HttpResultPanel`:** tabs Checks (with count), Requests, Redis, Output; every `problems[].kind` from § 1.2 rendered as a plain sentence; unknown kind falls back to the plain `actual` string; request timeline with truncation at 1,500 chars; heartbeat readout; hidden scenario rows show name and result only; empty state lists the visible scenarios. `frontend/tests/labResult.test.mjs` covers each kind.
4. **Docs tab:** from `lab_context.docs_card` (signature block, params table, gotcha note, "as of", official link with host shown, "versions drift" line). Hidden when there is no card. Phone: bottom sheet.
5. **`LifecycleStrip` + `lifecycle.ts`:** predict then reveal, keyboard 1 to 8 and arrows, state in `localStorage` (`lifecycle:<lesson id>`), `lifecycle_predicted` event, vertical list under 768 px, reduced motion. `frontend/tests/lifecycle.test.mjs` includes the check that the TS stage list equals the Python `LIFECYCLE_STAGES` (read the Python file as text in the test; if the tuple is not there yet, stop and report).
6. **`PrReviewView` + `prReview.ts`:** diff of `review.base_code` vs `starter_code`, flag lines with a class from the fixed list (native select), up to 5 marks, Run disabled until one mark, patch editor, reveal bugs only after solved, ±1 line matching, `pr_marks` event. `frontend/tests/prReview.test.mjs`.
7. **`LabWorkspace` + wiring:** `QuestionPage` branches on `runner_type === "fastapi_lab"`; `LessonPage`/`LessonV3Body` show the lifecycle strip, annotated example (no copy button), docs button, "Build it" and "Debug the PR" cards, typed-recall check, and the mastery badge rules from § 7 (UI wiring paragraph). Types in `api/learningTypes.ts`. Styles in `curriculum.css` (or a new CSS file only if the order's table lists it).
8. **Status:** set only your row in `docs/work-orders/QUEUE.md` to `implemented <date>, awaiting Claude review`. Do not edit the order file, `HANDOFF.md` or `MASTER_PLAN.md`.

## Testing with a real lab (there is no pilot lesson yet)
Make a **scratch copy** of the content and add one build lab, one review lab and one lesson that points to them, based on the inline fixtures in `backend/tests/test_lab_mastery.py`. Keep it **outside the repo** (scratchpad folder). Run the backend with `CONTENT_DIR=<scratch content> DATABASE_URL=sqlite:////<scratch>/b03b.db` on port 8031 and the frontend with `API_TARGET=http://127.0.0.1:8031 npm run dev -- --host 127.0.0.1 --port 5194 --strictPort`. Create a test user on that scratch server (never the owner's password). Never point anything at `backend/patternforge.db`. Do not commit the scratch content.

## Before you say done
```bash
cd frontend && npx tsc --noEmit -p tsconfig.app.json
```
```bash
cd frontend && npm run build
```
```bash
cd frontend && npm run lint && node --test tests/*.test.mjs
```
```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
backend/.venv/bin/python scripts/review_gate.py WO-B03 wo/b03b-lab-ui --base main
```
```bash
git diff --name-only main...HEAD
```
The last list must contain only files from the order's table. Browser checklist (HANDOFF § 9): the lab page, lesson page, docs tab, lifecycle strip (both states) and PR review at **1440, 1024, 768 and 375 px, light and dark**; no sideways scroll; console clean; keyboard reachable; one screenshot of each at 1440 and 375 px saved **outside the repo** and listed in your report.

## Report format (short, plain)
1. One line per commit with hash. 2. Pasted output of every command above. 3. The screenshot list and where they are saved. 4. Anything not finished, any mockup detail you could not match, and every place you chose a value the mockups did not show (phone and light of docs, lifecycle and PR review were never drawn: say what you derived). 5. Every number you quote came from a command you ran.
