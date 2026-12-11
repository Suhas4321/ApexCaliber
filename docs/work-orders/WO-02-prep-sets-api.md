# WO-02: Interview sets API (Top 30 … 120, Campus 40)

> Read [`README.md`](./README.md) and the "Backend rules" in [`WO-01`](./WO-01-pattern-tags.md#backend-rules-apply-to-wo-01-wo-02-wo-03). They apply here.
> Branch: `wo/02-prep-sets` from `feat/dsa-concept-first` **after WO-01 is merged into it**. Released by the owner on: 11 Dec 2026
>
> **Revised 11 Dec 2026** after the worker's questions: `progress_service.py` added to the file list (for `is_review_due`), and restore now keeps rows of tables without `question_slug` (+ test 10).
>
> **Review 11 Dec 2026 · gate 7/7 · ACCEPT.** Contract matches; 3 queries for the whole GET; pattern hidden on all unsolved items; all 160 refresher links resolve. Breaking hiding or restore turns tests 4 and 10 red. Fixes: none.

## Goal

The app serves the six interview sets from `content/prep_sets/dsa.yaml`, with the learner's progress taken from `student_progress.solved`, so solves already made count at once. It saves which set the learner picked. Once a set is complete, the app asks once: "Had an interview yet?"

The set file and its schema already exist and pass their checker. **Don't edit them.**

## Files to create / change (nothing else)

| File | Action |
| :--- | :--- |
| `backend/app/models.py` | Add 2 new tables (exact code below). Change nothing else in the file |
| `backend/app/services/prep_sets.py` | **New** |
| `backend/app/routers/prep_sets.py` | **New** |
| `backend/app/main.py` | `include_router(prep_sets.router)` after `patterns.router` |
| `backend/app/schemas.py` | Add the request/response models below |
| `backend/app/services/progress_service.py` | Add `is_review_due()` (exact code in § 2) |
| `backend/app/services/backup_manager.py` | Add the 2 tables to `USER_TABLES` and the import; keep their rows on restore (§ 1) |
| `backend/tests/test_prep_sets.py` | **New** |

## Do not touch

`content/**`, `scripts/**`, `backend/app/prep_schema.py`, `backend/app/curriculum_schema.py`, existing tables, `frontend/**`.

## 1. Two new tables (copy exactly into `models.py`, after `SystemDesignCompletion`)

```python
class PrepChoice(Base):
    """The interview set a learner is working on, per track. Switching sets changes set_id only."""
    __tablename__ = "student_prep_choice"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    track: Mapped[str] = mapped_column(String(32), primary_key=True)
    set_id: Mapped[str] = mapped_column(String(32))
    interview_window: Mapped[str] = mapped_column(String(8), default="none")   # 1w | 2w | 1m | 3m | none
    hours_per_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hide_hints: Mapped[bool] = mapped_column(Boolean, default=True)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class InterviewOutcome(Base):
    """One answer per completed set to "Had an interview yet? How did it go?" (owner change 8)."""
    __tablename__ = "student_interview_outcome"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    track: Mapped[str] = mapped_column(String(32), primary_key=True)
    set_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    had_interview: Mapped[str] = mapped_column(String(8))        # yes | not_yet | skip
    result: Mapped[str | None] = mapped_column(String(16), nullable=True)  # offer | next_round | rejected | waiting
    note: Mapped[str] = mapped_column(String(280), default="")
    answered_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
```

In `backup_manager.py`:
- Add `"prep_choice": PrepChoice, "interview_outcome": InterviewOutcome` to `USER_TABLES`.
- In `import_user_data`, restore drops every row whose `question_slug` is unknown, and these two tables have no `question_slug`, so they would always be dropped. Change the row filter to exactly:
  ```python
        if name == "lesson_progress":
            rows = [r for r in _with_new_lesson_ids(session, tables.get(name, [])) if r.get("lesson_id") in known_lessons]
        elif "question_slug" in model.__table__.columns:
            rows = [r for r in tables.get(name, []) if r.get("question_slug") in known_slugs]
        else:
            rows = list(tables.get(name, []))
  ```

## 2. `services/prep_sets.py`

- `load_sets(track) -> PrepFile | None`: `lru_cache`, reads `settings.content_dir / "prep_sets" / f"{track}.yaml"` with `PrepFile.model_validate` from `app.prep_schema`. Missing file → `None`. An invalid file **raises** (the content checker gates it; a broken file must fail loudly in tests).
- `resolved(track) -> dict[set_id, list[Entry]]`: each set's full ordered list, everything it `extends` first. Use `resolve()` from `app.prep_schema` for the order, and keep each `Entry` (its `pass_` and `refresher`).
- `is_review_due(progress, now) -> bool`: **put it in `services/progress_service.py`, not here**, because WO-03 reuses it. For WO-02 it is exactly:
  ```python
  def is_review_due(progress: Progress | None, now: datetime) -> bool:
      return bool(progress and progress.next_review_at is not None and progress.next_review_at <= now)
  ```
  (WO-03 extends it. Don't add more now.)

## 3. Endpoints (`routers/prep_sets.py`, prefix `/api`)

### `GET /api/prep-sets/{track}` (optional_student)
404 `{"detail": "No interview sets for this track"}` when `load_sets` is `None`.

```json
{
  "track": "dsa", "version": 1, "last_reviewed": "2026-12-11",
  "pass_names": {"A": "Warm-up", "B": "Core patterns", "C": "Stretch"},
  "choice": {"set_id": "top-30", "interview_window": "1w", "hours_per_day": 2, "hide_hints": true, "started_at": "…"},
  "outcome_prompt": null,
  "sets": [
    {
      "id": "top-30", "title": "Top 30", "blurb": "…", "extends": null, "size": 30,
      "counts": {"Easy": 13, "Medium": 17, "Hard": 0},
      "solved": 4, "review_due": 1, "complete": false,
      "items": [
        {"position": 1, "slug": "contains-duplicate", "title": "Contains Duplicate", "lc": 217, "difficulty": "Easy",
         "pass": "A", "solved": true, "review_due": false,
         "pattern": "hash-map", "also_patterns": [],
         "refresher": {"id": "dsa-hash-and-scale", "title": "…", "mastered": false}}
      ]
    }
  ]
}
```

Rules:
- `choice`: `null` for a guest or a learner who hasn't picked.
- `items`: the resolved list in order, `position` from 1. Title, lc and difficulty come from the `Question` row. **Skip an item whose `Question` row doesn't exist**, and log a warning. Never 500.
- **Pattern hiding** (owner decision 6): `pattern` and `also_patterns` are `null` when the item is **not solved** and `hide_hints` is true. `hide_hints` is `choice.hide_hints`, or `true` for guests and learners with no choice. When solved, or when `hide_hints` is false, fill them from `patterns.tag()` (WO-01).
- `refresher`: the entry's `refresher` lesson id, **followed through `lesson_aliases(session)`** (`app/services/learning_paths.py`): if the old id has a v3 replacement, use the replacement. Look up `Lesson.title` and the learner's `LessonProgress.mastered`. If no `Lesson` row exists, return `null`. Never block on it: this is a link, not a gate (owner change 2: concepts don't gate sets).
- `solved` / `review_due` per item: from the learner's `Progress` row (`review_due` = `is_review_due(progress, now)`).
- Set `solved` = solved items, `review_due` = due items, `complete` = `solved == number of items`.
- `outcome_prompt`: the `id` of the **chosen** set when that set is `complete` **and** there is no `InterviewOutcome` row for (user, track, set_id). Otherwise `null`. Always `null` for guests.
- Queries: one for the learner's `Progress` rows on all slugs in the file, one for `Question` rows, one for lessons. **No query per item.**

### `PUT /api/prep-sets/{track}/choice` (require_student)
Body `PrepChoiceIn`:
```python
class PrepChoiceIn(BaseModel):
    set_id: str
    interview_window: Literal["1w", "2w", "1m", "3m", "none"] = "none"
    hours_per_day: int | None = Field(default=None, ge=1, le=12)
    hide_hints: bool = True
```
- 404 for an unknown track; 422 `{"detail": "Unknown set"}` for an unknown `set_id`.
- Upsert the row. `started_at` is set only when the row is created. **Never touch `student_progress`.**
- Returns the same body as `GET /api/prep-sets/{track}`.

### `POST /api/prep-sets/{track}/outcome` (require_student)
Body:
```python
class OutcomeIn(BaseModel):
    set_id: str
    had_interview: Literal["yes", "not_yet", "skip"]
    result: Literal["offer", "next_round", "rejected", "waiting"] | None = None
    note: str = Field(default="", max_length=280)
```
- 422 if `result` is set while `had_interview != "yes"`.
- 409 `{"detail": "Set not complete"}` if that set isn't complete for this learner.
- Upsert (answering again replaces the answer). Returns `204`.
- This answer is the owner's only outcome signal. It is private to the learner and the owner, so **never** log `note`.

## 4. Tests: `backend/tests/test_prep_sets.py`

Use the `client` fixture. A helper `_solve(slug, value=True)` sets `Progress.solved` through `SessionLocal` and `get_or_create_progress(session, slug, LOCAL_USER_ID)`. Every test that solves something un-solves it at the end.

1. `test_shape_and_sizes`: GET returns 6 sets, with sizes 30/50/75/100/120/40 equal to `len(items)`, and Top 30's `counts` is `{"Easy": 13, "Medium": 17, "Hard": 0}`.
2. `test_nested`: every Top 30 slug is in Top 50, …, Top 120, in the same order at the front.
3. `test_existing_solve_counts_everywhere`: solve `two-sum`. Each of the 5 Top N sets has `solved` +1, and Campus 40 (which contains it) also has +1.
4. `test_pattern_hidden_until_solved`: with no choice, an unsolved item has `pattern is None`. After solving it, `pattern == "hash-map"` (use `two-sum`). After `PUT choice` with `hide_hints: false`, unsolved items show their pattern.
5. `test_switch_set_keeps_progress`: PUT `top-30`, then `top-75`. `started_at` is unchanged, and no `Progress` row changed (compare `updated_at` of a solved row before and after).
6. `test_unknown_set_422` and `test_unknown_track_404`.
7. `test_outcome_flow`: solve every Top 30 item, then PUT choice `top-30`. GET → `outcome_prompt == "top-30"`. POST outcome `{"set_id": "top-30", "had_interview": "not_yet"}` → 204. GET → `outcome_prompt is None`. Un-solve all 30.
8. `test_outcome_rejects_bad_input`: `result` with `not_yet` → 422; an incomplete set → 409.
9. `test_refresher_link`: the item `contains-duplicate` has `refresher.id == "dsa-hash-and-scale"` (no v3 replacement exists yet).
10. `test_backup_keeps_choice_and_outcome`: with a choice and an outcome saved, `export_user_data` then `import_user_data` (as in `tests/test_api.py::test_backup_restore_roundtrip`) restores both rows unchanged.

## Acceptance (paste full output)

```bash
backend/.venv/bin/python scripts/validate_prep_sets.py
```
```bash
cd backend && .venv/bin/python -m pytest -q
```
All pass.
```bash
git diff --name-only feat/dsa-concept-first...HEAD
```
Only the 8 files above.

## Commits

One commit:
```
feat(api): interview sets, set choice and outcome question

Work-Order: WO-02
Tests: <N> passed
```
