# WO-D08: Pace picker, pattern pages and chapter map (UI, SPEC ONLY)

> **Status: written 13 Dec 2026; references picked and mockups approved by the owner 15 Dec 2026 (`docs/design-concepts/d08/`); built by Claude 15 Dec 2026.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 4, § 5, § 6. Depends on WO-D02 and on **UI mockups approved by the owner** (reference-first flow: references → owner picks → mockups desktop + phone, light + dark → approval → code).
> **Who:** Claude (owner preference for UI). **Branch:** `wo/d08-paces-ui`.
> **Hard UI rules** (HANDOFF § 2): no violet, native `<select>`, Radix Dialog for modals and drawers, `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` pass, browser check at 1440 / 1024 / 768 / 375 px in light and dark, no sideways scroll, console clean.
> **Never touch** `backend/patternforge.db`; browser checks use the scratch backend and a test user.

## Goal

Three screens that read the WO-D02 API: (1) **Pace picker** (7-Day / 30-Day / Deep-Dive, day list with progress), (2) **Pattern pages** (six patterns, lessons in order, mastery level, starters), (3) **Chapter map** (DDIA 2E chapters 1 to 14 → lessons, coverage gaps visible).

## Files to create / change

| Path | Change |
| :--- | :--- |
| `frontend/src/pages/DataSystemsPage.tsx` | new: page, tab row, data loading |
| `frontend/src/components/dataSystems/PaceDayList.tsx` | new: pace cards, legend, day list |
| `frontend/src/components/dataSystems/PatternView.tsx` | new |
| `frontend/src/components/dataSystems/ChapterMap.tsx` | new |
| `frontend/src/components/dataSystems/LessonChip.tsx` | new: one lesson chip (state shown by shape and text) |
| `frontend/src/components/dataSystems/model.ts` | new: pure view rules (tested in node) |
| `frontend/src/components/dataSystems/dataSystems.css` | new: styles on Route Map tokens |
| `frontend/src/api/dataSystems.ts`, `frontend/src/api/dataSystemsTypes.ts` | new: typed client and types |
| `frontend/src/api/client.ts` | export `request` (one word) |
| `frontend/src/main.tsx` | one route `/data-systems` (the router lives here, not in `App.tsx`) |
| `frontend/src/App.tsx`, `frontend/src/components/AppHeader.tsx` | page title and breadcrumb name |
| `frontend/src/components/StudyNavigation.tsx` | sidebar link "Data Systems" under Tools |
| `frontend/tests/data-systems.test.mjs` | new: node tests of `model.ts` (the project has no React test runner) |
| `docs/work-orders/WO-D08-paces-and-patterns-ui.md` | this order: status and file table |
| `docs/design-concepts/d08/*` | approved mockups: 12 images and `mock.html` |
| `docs/work-orders/QUEUE.md`, `docs/curriculum/MASTER_PLAN.md`, `docs/HANDOFF.md` | status lines |

## Spec

1. **Step 0 (before code):** 4 to 6 reference links for pace pickers and pattern pages are posted to the owner; the owner picks; mockups (desktop, phone, light, dark) are made as images; the owner approves; only then code.
2. **Honest states:** `planned` lessons shown greyed with "coming", never as clickable; the 7-Day screen shows "10 of 24 available now" from the API, not a typed number.
3. **Progress** shown comes only from the API (one source), so a lesson ticked in the DBMS track shows ticked here.
4. **Copy** states the pace estimates as estimates; no claim that a pace "guarantees" anything.
5. **No reuse of the DSA pattern page code by copy-paste:** extract shared parts only if the DSA page's tests stay green.

## Tests

Component tests for each screen's loading, empty, error and data states; browser checklist of HANDOFF § 9 with screenshots at 1440 and 375 px.

## Acceptance

```bash
cd frontend && npx tsc --noEmit -p tsconfig.app.json && npm run build && npm test
```

Plus the browser checklist.

## Questions for the owner

1. Answered 15 Dec 2026: a new top-level page `/data-systems` with three tabs (Paces, Patterns, Book chapters).
