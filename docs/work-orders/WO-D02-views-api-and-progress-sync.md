# WO-D02: Views API, progress sync, pattern mastery (SPEC ONLY)

> **Status: BUILT 13 Dec 2026 by Claude on `wo/d02-views-api` (cut from `main` after the B01+B02+D01 merge, owner yes). Unmerged.** Result notes at the end. Plan: [06](../curriculum/06_DBMS_AND_DDIA_2E_PLAN.md) § 3.5, § 4, § 5. Depends on WO-D01 merged. Backend only.
> **Who:** Antigravity drafts, Claude reviews (routine API work). **Branch:** `wo/d02-views-api`.
> **Never touch** `backend/patternforge.db`; no new table (the real DB has no migration mechanism); tests use a scratch DB.

## Goal

Read-only endpoints that list the three paces, the six patterns and the chapter map, each lesson carrying its **existing** progress state. One tick anywhere shows everywhere.

## Files to create / change

| Path | Change |
| :--- | :--- |
| `backend/app/services/data_systems.py` | new: load registry (cached like other content loaders), build views, join `student_lesson_progress`, pattern mastery |
| `backend/app/routers/data_systems.py` | new: endpoints below |
| `backend/app/schemas.py` | response models (or a new `data_systems_models.py` if `schemas.py` is large) |
| `backend/app/main.py` | include the router |
| `backend/tests/test_data_systems_api.py` | new |
| `backend/tests/test_data_systems_progress_sync.py` | new |
| `docs/work-orders/WO-D02-views-api-and-progress-sync.md` | status line and result notes |
| `docs/work-orders/QUEUE.md`, `docs/HANDOFF.md` | status lines |

## Spec

1. `GET /api/data-systems/paces` → `[{id: fast7|core30|deep, title, lesson_count, mastered_count, days}]`.
2. `GET /api/data-systems/paces/{id}` → ordered lessons: `{id, title, tier, status, day, pattern, chapters, state: locked|available|started|mastered|planned, lab_pending}`. `planned` rows have `state: planned` and no link.
3. `GET /api/data-systems/patterns` and `/patterns/{id}` → pattern rows with their lessons in prerequisite order, starters, **mastery level** (plan § 3.5, thresholds as approved in D6).
4. `GET /api/data-systems/chapters` → 2E chapter → lessons (the plan § 6 table, derived).
5. **State** comes from `student_lesson_progress` and the existing unlock logic in `routers/learning.py` (do not duplicate; call the same helpers). `lab_pending` reuses WO-B03 § 7 when it exists; until then it is `false`.
6. **Hosted mode:** read-only endpoints work; no gate.
7. **Users:** all queries filter by the current user id (`LOCAL_USER_ID` locally), tested with two users.
8. **No writes.** Marking a lesson mastered stays in the existing check endpoint.

## Tests

- counts equal `validate_data_systems.py` output (24, 47, 85);
- progress sync: mastering `dbms-m7-acid` through the existing check endpoint makes it `mastered` in `fast7`, `core30`, `deep` and in its pattern view, in one request each;
- planned rows are listed but not clickable (`state: planned`);
- two users do not affect each other (existing `test_student_isolation` pattern);
- unknown pace → 404.

## Acceptance

```bash
cd backend && $PY -m pytest -q
$PY scripts/validate_data_systems.py
```

## Questions for the owner

1. Should planned (not yet built) lessons appear in the pace views greyed out, or be hidden until live? Default: shown greyed (honest about what is coming).

## Result notes (13 Dec 2026)

- Endpoints as specified: `/api/data-systems/paces`, `/paces/{id}`, `/patterns`, `/patterns/{id}`, `/chapters`. All read-only; no table, no migration, no write.
- **Titles:** the registry has no titles. Live lessons use the lesson's title from the database; planned and new lessons get a placeholder made from the id (`title_is_placeholder: true`), so the UI can grey them out and must not show them as real titles.
- **State:** `planned` (not built, or not in the database), `mastered`, `started` (a check passed), `available` (all database prerequisites mastered), `locked`. Locked/available reuse the existing `LessonPrerequisite` rows, the same rule the lesson endpoint's `ready` flag uses (a test compares them for all 37 live lessons).
- **Pattern mastery** follows the owner-approved § 3.5 thresholds. Review labs do not exist yet, so `lab_pending` is always false and the highest level reachable today is `practised`; `spotted` and `strong` become reachable when WO-B03/B04 land (the function already takes the review count).
- **Order:** fast7 and core30 are ordered by day, deep by pattern order; inside one day or pattern a prerequisite always comes first.
- Not done here (not in scope): UI (WO-D08), any lesson or registry edit, any call to a write endpoint.
- The service file is `services/data_systems.py` (same naming as `services/prep_sets.py` and `services/patterns.py`); the order first said `data_systems_service.py`. The file table was corrected after the gate's G3 check flagged it.
