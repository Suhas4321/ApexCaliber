# WO-D08: Pace picker, pattern pages and chapter map (UI, SPEC ONLY)

> **Status: written 13 Dec 2026 by Claude; not released; not started.** Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 4, § 5, § 6. Depends on WO-D02 and on **UI mockups approved by the owner** (reference-first flow: references → owner picks → mockups desktop + phone, light + dark → approval → code).
> **Who:** Claude (owner preference for UI). **Branch:** `wo/d08-paces-ui`.
> **Hard UI rules** (HANDOFF § 2): no violet, native `<select>`, Radix Dialog for modals and drawers, `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` pass, browser check at 1440 / 1024 / 768 / 375 px in light and dark, no sideways scroll, console clean.
> **Never touch** `backend/patternforge.db`; browser checks use the scratch backend and a test user.

## Goal

Three screens that read the WO-D02 API: (1) **Pace picker** (7-Day / 30-Day / Deep-Dive, day list with progress), (2) **Pattern pages** (six patterns, lessons in order, mastery level, starters), (3) **Chapter map** (DDIA 2E chapters 1 to 14 → lessons, coverage gaps visible).

## Files to create / change

| Path | Change |
| :--- | :--- |
| `frontend/src/pages/DataSystemsPage.tsx` | new: pace picker + tabs |
| `frontend/src/components/dataSystems/PaceDayList.tsx` | new |
| `frontend/src/components/dataSystems/PatternView.tsx` | new |
| `frontend/src/components/dataSystems/ChapterMap.tsx` | new |
| `frontend/src/api/dataSystems.ts` | new: typed client |
| `frontend/src/App.tsx` | one route (confirm the route file at the reference step) |
| `frontend/src/components/dataSystems/*.test.tsx` | new tests |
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

1. Should the pace picker be a new top-level page or a tab inside the existing track page? Decided at the reference step.
