# WO-03: Mixed Review, pattern mastery, review list, events

> Read [`README.md`](./README.md) and the "Backend rules" in [`WO-01`](./WO-01-pattern-tags.md#backend-rules-apply-to-wo-01-wo-02-wo-03).
> Branch: `wo/03-mixed-review` from `feat/dsa-concept-first` **after WO-01 and WO-02 are merged into it**. Released by the owner on: 11 Dec 2026
>
> **Review 11 Dec 2026 · gate 6/7 (G1 failed only because Claude's UI-2 commit landed on the base after the branch was cut) · ACCEPT.** Implemented by Antigravity (`9eab68f`, `f2eed12`), merged `aba7d58`. 2 queries for a Mixed Review round; items carry only slug/title/lc/difficulty/choices; timed = Easy/Medium, 1200 s. Breaking the 7-day rule or the spotted rule turns tests red. Fixes: none.

## Goal

1. **Mixed Review:** 5 problems from patterns the learner has started. The pattern is hidden. The learner guesses it ("Which pattern is this?"), then solves it. There is an optional 20-minute timed mode, Easy and Medium only.
2. **Mastery level** per pattern on `GET /api/patterns/{track}`: none → started → practised → spotted → strong.
3. **Review list:** a problem solved 7+ days ago that was never rated now comes back as "Due for review", using the existing review queue. No new review table.
4. **Events:** one first-party table and one endpoint, with an allow-list of names. No third-party tracker.

## Files to create / change (nothing else)

| File | Action |
| :--- | :--- |
| `backend/app/models.py` | Add 2 new tables (exact code below) |
| `backend/app/services/progress_service.py` | Extend `is_review_due`; use it in `progress_out` |
| `backend/app/routers/worlds.py` | `/api/review`: include the unrated solves (§ 3) |
| `backend/app/services/patterns.py` | Add `mastery()` |
| `backend/app/routers/patterns.py` | Add `level`, `spotting` to each pattern, plus the 2 Mixed Review routes |
| `backend/app/routers/events.py` | **New** |
| `backend/app/main.py` | `include_router(events.router)` |
| `backend/app/schemas.py` | New request/response models |
| `backend/app/services/backup_manager.py` | Add `PatternGuess` to `USER_TABLES` (**not** `LearningEvent`) |
| `backend/tests/test_mixed_review.py` | **New** |
| `backend/tests/test_review_due.py` | **New** |

## Do not touch

`content/**`, `scripts/**`, `backend/app/services/spaced_repetition.py` (the 3/7/21-day intervals stay), the `confidence` endpoint, `frontend/**`.

## 1. Two new tables (`models.py`, after `InterviewOutcome`)

```python
class PatternGuess(Base):
    """One "Which pattern is this?" answer in Mixed Review."""
    __tablename__ = "student_pattern_guess"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    question_slug: Mapped[str] = mapped_column(ForeignKey("questions.slug"))
    pattern: Mapped[str] = mapped_column(String(32))      # the right answer (primary pattern) at guess time
    guessed: Mapped[str] = mapped_column(String(32))      # a pattern id, or "not-sure"
    correct: Mapped[bool] = mapped_column(Boolean)
    timed: Mapped[bool] = mapped_column(Boolean, default=False)
    elapsed_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class LearningEvent(Base):
    """First-party product events. Names come from EVENT_NAMES only."""
    __tablename__ = "learning_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(String(64), index=True)
    name: Mapped[str] = mapped_column(String(48), index=True)
    props: Mapped[dict] = mapped_column(JSON, default=dict)
    at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
```

## 2. Review list (owner change 6)

The existing queue: `/api/questions/{slug}/confidence` sets `next_review_at` (confidence 1 → 3 days, 2 → 7, 3 → 21 …). **The gap:** a problem solved but never rated has `next_review_at = None` and never comes back.

In `progress_service.py`:
```python
UNRATED_REVIEW_AFTER = timedelta(days=7)

def is_review_due(progress: Progress | None, now: datetime) -> bool:
    if progress is None:
        return False
    if progress.next_review_at is not None:
        return progress.next_review_at <= now
    return bool(progress.solved and progress.solved_at and progress.solved_at <= now - UNRATED_REVIEW_AFTER)
```
- `progress_out`: replace its first condition with `if is_review_due(progress, now): status = "review_due"`.
- `/api/review` in `worlds.py`: also select rows where `next_review_at IS NULL AND solved AND solved_at <= now - 7 days`. Each one is a `due` item with `next_review_at = solved_at + 7 days`, so `overdue_days` is computed the same way. Sort `due` by `next_review_at`. Don't add these rows to `upcoming`.
- Rating confidence on a due item works unchanged: it sets `next_review_at`, so the item leaves the list.

## 3. Mastery (on `GET /api/patterns/{track}`)

Add to every pattern in the response:
```json
"level": "practised",
"spotting": {"last3_correct": 1, "last3_total": 2}
```

`patterns.mastery(pattern, solved_slugs, guesses_for_pattern) -> str`, checked in this order:
- `started`: ≥ 1 of `problems` (primary) solved.
- `practised`: started **and** every slug in `starters` solved.
- `spotted`: practised **and** at least 2 of the learner's **last 3** guesses with `PatternGuess.pattern == this id` are correct (`not-sure` counts as wrong). Fewer than 3 guesses means not spotted.
- `strong`: spotted **and** `solved >= ceil(0.6 * total)`.
- Return the highest level reached, or `"none"`.

`spotting` = the counts over those last 3 guesses (both 0 when there are none). Load guesses with one query (`user_id`, ordered by `at desc`), then group in Python.

## 4. Mixed Review

### `GET /api/mixed-review/{track}?set=<set_id>&timed=<bool>&seed=<int>` (optional_student)

Build it exactly like this (`random.Random(seed)`; when `seed` is missing, use `random.Random()`):

1. `started` = pattern ids (not `building-blocks`) with ≥ 1 solved primary problem for this learner.
2. If `len(started) < 2`: return `200 {"ready": false, "reason": "Solve problems from at least 2 patterns first.", "items": [], "time_limit_seconds": null}`.
3. `pool` = live problems whose primary pattern is in `started`. When `set` is given, keep only that set's resolved slugs (422 `Unknown set` if invalid). When `timed`, keep only Easy and Medium.
4. Shuffle `started` with the RNG. Go round-robin: item *i* takes pattern `started[i % len(started)]`. From that pattern's problems in `pool` that aren't picked yet, choose with the RNG from the first non-empty group: (a) review due (`is_review_due`), (b) unsolved, (c) solved. If the pattern has none left, skip to the next pattern. Stop at 5 items, or when the pool is empty.
5. If fewer than 3 items: `ready: false`, with reason `"Not enough problems for a mixed round yet."`.
6. **Choices** per item, exactly 4 pattern ids: the correct one; then the item's `also` patterns; then other `started` patterns; then Core patterns in `order`. Skip duplicates and `building-blocks`, take the first 3 distractors, then shuffle all 4 with the RNG.
7. Response:

```json
{
  "ready": true, "reason": null, "timed": false, "time_limit_seconds": null,
  "items": [
    {"slug": "daily-temperatures", "title": "Daily Temperatures", "lc": 739, "difficulty": "Medium",
     "choices": [{"id": "stack", "name": "Stack"}, {"id": "two-pointers", "name": "Two pointers"}, {"id": "heap-top-k", "name": "…"}, {"id": "sliding-window", "name": "…"}]}
  ]
}
```
When `timed` is true, `time_limit_seconds` is **1200** (20 minutes for the round). The timer runs in the browser; the server only records `elapsed_seconds`.

**The response must never contain** the pattern, `also`, the world id or name, or anything else that gives the answer away.

### `POST /api/mixed-review/{track}/guess` (require_student)

```python
class GuessIn(BaseModel):
    slug: str
    guessed: str                 # a pattern id or "not-sure"
    timed: bool = False
    elapsed_seconds: int | None = Field(default=None, ge=0, le=7200)
```
- 404 for an unknown slug or a slug without a tag. 422 if `guessed` is neither a pattern id nor `"not-sure"`.
- Store a `PatternGuess` row (`pattern` = the slug's primary pattern now).
- Response: `{"correct": bool, "pattern": {"id", "name"}, "also_patterns": [...], "lessons": [...the pattern's lesson ids...]}`.

## 5. Events: `POST /api/events` (optional_student)

```python
EVENT_NAMES = {
    "path_picker_answered", "prep_set_viewed", "prep_set_picked", "prep_set_completed", "prep_level_up",
    "refresher_opened", "pattern_page_viewed", "pattern_level_reached",
    "mixed_review_started", "mixed_review_finished", "pattern_hints_toggled", "skip_check_taken",
}
class EventIn(BaseModel):
    name: str
    props: dict[str, str | int | float | bool | None] = Field(default_factory=dict)
```
- 422 if `name` is not in `EVENT_NAMES`, if `props` has more than 12 keys, or if any string value is longer than 120 characters.
- Guest (no user): return `204` and store nothing. Student: store a row, return `204`.
- `LearningEvent` is **not** in the backup and is never returned by any endpoint in this order.

## 6. Tests

`tests/test_review_due.py`:
1. `test_unrated_solve_due_after_7_days`: a solved row, `next_review_at=None`, `solved_at = now - 8 days` → `progress_out(...).status == "review_due"` and it appears in `/api/review` `due`.
2. `test_unrated_solve_not_due_at_6_days`: the same with 6 days → not due, and not in `due`.
3. `test_rated_item_uses_its_own_date`: `next_review_at` in the future and `solved_at` 30 days ago → not due.

`tests/test_mixed_review.py` (always pass `seed=7`; clean up rows you create):
1. `test_not_ready_with_one_pattern`: only hash-map problems solved → `ready is False`.
2. `test_round_shape`: solve one problem in each of 3 patterns → 5 items, no two adjacent items share a pattern (look it up in the test via `patterns.tag`), each item has 4 distinct choices including its right answer, and each item's keys are exactly `{"slug", "title", "lc", "difficulty", "choices"}` (nothing that gives the answer away).
3. `test_timed_mode`: `timed=true` → `time_limit_seconds == 1200` and no Hard item.
4. `test_set_filter`: `set=top-30` → every slug is in Top 30.
5. `test_same_seed_same_round`: two calls with `seed=7` give identical items.
6. `test_guess_records_and_mastery`: solve all 3 hash-map starters, then 3 correct guesses on hash-map problems. `GET /api/patterns/dsa` hash-map `level == "spotted"` (or `"strong"` if 60% is solved). `spotting.last3_correct == 3`.
7. `test_not_sure_counts_wrong`: guess `not-sure` → `correct is False`.
8. `test_events_allow_list`: an unknown name → 422; a known name → 204, and one row is stored.

## Acceptance (paste full output)

```bash
cd backend && .venv/bin/python -m pytest -q
```
```bash
git diff --name-only feat/dsa-concept-first...HEAD
```
Only the 11 files above.

## Commits

Two commits, in this order:
```
feat(api): unrated solves return to the review list after 7 days

Work-Order: WO-03
```
```
feat(api): mixed review, pattern guesses, mastery levels and events

Work-Order: WO-03
Tests: <N> passed
```
