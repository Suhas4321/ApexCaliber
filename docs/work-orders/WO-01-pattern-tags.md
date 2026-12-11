# WO-01: Pattern tags in the API

> Read [`README.md`](./README.md) first. Its branch and commit rules apply. **Its lesson rules don't** (this order is backend code).
> Branch: `wo/01-pattern-tags` from `feat/dsa-concept-first`. Released by the owner on: 11 Dec 2026
>
> **Review 11 Dec 2026 · gate 7/7 · ACCEPT.** Contract matches; one Progress query; breaking primary-only counting turns `test_primary_only_counting` red. Fixes: none.

## Goal

The app reads `content/patterns/dsa.yaml` (20 patterns, the pattern of all 191 problems). It returns each problem's pattern with the problem, and lists patterns with the learner's progress. **Read-only: no database change.**

## Backend rules (apply to WO-01, WO-02, WO-03)

1. **Never add, rename or remove a column on an existing table.** The app has no migration tool: `Base.metadata.create_all` creates new tables but never changes old ones, so a new column would crash every existing database. New data goes in **new tables** only.
2. Content files are the source of truth. Load them at startup or on first use; never write content into the database by hand.
3. Use `optional_student` for reads and `require_student` for writes (from `app/auth.py`), like `app/routers/worlds.py`. A guest gets the same shape with empty progress.
4. Every query on a `student_*` table filters on `user_id`.
5. Run every command in "Acceptance" before reporting. Don't touch `frontend/`.

## Files to create / change (nothing else)

| File | Action |
| :--- | :--- |
| `backend/app/services/patterns.py` | **New**: loader and helpers |
| `backend/app/routers/patterns.py` | **New**: `GET /api/patterns/{track}` |
| `backend/app/main.py` | Add `app.include_router(patterns.router)` after `learning.router` (one import + one line) |
| `backend/app/schemas.py` | Add 2 fields to `QuestionSummary`; add `PatternOut`, `PatternsOut` |
| `backend/app/services/progress_service.py` | Fill the 2 new fields in `question_summary()` |
| `backend/tests/test_patterns.py` | **New** |

## Do not touch

`content/**` (read only), `scripts/**`, `backend/app/models.py`, `backend/app/curriculum_schema.py`, `frontend/**`, every other test file.

## 1. `services/patterns.py`

```python
"""Pattern index for a track: content/patterns/<track>.yaml. Read-only, cached per process."""
from functools import lru_cache
from pydantic import BaseModel, ConfigDict
from typing import Literal
import yaml
from app.config import settings

class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")

class PatternDef(_Strict):
    id: str
    name: str
    priority: Literal["core", "important", "advanced"]
    order: int
    requires: list[str]
    lessons: list[str]
    starters: list[str]

class ProblemTag(_Strict):
    pattern: str            # a pattern id, or "building-blocks"
    also: list[str] = []

class NonPattern(_Strict):
    id: str
    name: str

class PatternIndex(_Strict):
    track: str
    version: int
    last_reviewed: str
    patterns: list[PatternDef]
    non_pattern: NonPattern
    problems: dict[str, ProblemTag]

@lru_cache
def load_index(track: str) -> PatternIndex | None:
    """None when the track has no pattern file (every track except dsa today)."""
    path = settings.content_dir / "patterns" / f"{track}.yaml"
    if not path.exists():
        return None
    return PatternIndex.model_validate(yaml.safe_load(path.read_text()))

def tag(track: str, slug: str) -> ProblemTag | None:
    index = load_index(track)
    return index.problems.get(slug) if index else None
```

Write it exactly like this. `content/patterns/dsa.draft.yaml` is a different file. Never load it.

## 2. Pattern on every problem

In `schemas.py` → `QuestionSummary`, add after `patterns: list[str]`:

```python
    pattern: str | None = None          # canonical pattern id (content/patterns/<track>.yaml); None if the track has none
    also_patterns: list[str] = Field(default_factory=list)
```

In `progress_service.question_summary()`, set both from `patterns.tag(question.citadel_id, question.slug)` (`None` / `[]` when the tag is missing). Keep the old `patterns` field exactly as it is: the frontend still shows it as "technique".

The patterns are **not** hidden here. Hiding happens in the set and Mixed Review endpoints (WO-02, WO-03) and in the UI.

## 3. `GET /api/patterns/{track}`

`routers/patterns.py`, `router = APIRouter(prefix="/api", tags=["patterns"])`. Reads use `optional_student`.

- 404 `{"detail": "No patterns for this track"}` when `load_index(track)` is `None`.
- Response (`PatternsOut`), patterns sorted by `order`:

```json
{
  "track": "dsa",
  "version": 1,
  "last_reviewed": "2026-12-11",
  "non_pattern": {"id": "building-blocks", "name": "Building blocks", "total": 35, "solved": 0},
  "patterns": [
    {
      "id": "hash-map", "name": "Hash map and set lookup", "priority": "core", "order": 1,
      "requires": [], "lessons": ["dsa-m3-hash-map-set"], "starters": ["contains-duplicate", "two-sum", "valid-anagram"],
      "problems": ["contains-duplicate", "..."],
      "also_in": ["..."],
      "total": 0, "solved": 0, "starters_solved": 0
    }
  ]
}
```

Field rules:
- `problems`: slugs whose **primary** `pattern` is this id **and** that are live questions in the DB (`Question` row exists, its world is not `archived`). Order: Easy, Medium, Hard, then `Question.lc` ascending.
- `also_in`: slugs that list this id in `also` (live only, same order). Shown as "also practised here". **Never counted.**
- `total` = `len(problems)`. `solved` = how many of `problems` have `Progress.solved == True` for this user (0 for a guest). `starters_solved` = the same, for `starters`.
- `non_pattern.total/solved`: the same counts for problems tagged `building-blocks`. Today that is 35; compute it, never hard-code it.
- **Primary-only counting** (owner decision 6): a solve counts for its primary pattern only.
- One query for the user's solved slugs (`select(Progress.question_slug).where(Progress.user_id == uid, Progress.solved.is_(True))`), then count in Python. No query per pattern.

## 4. Tests: `backend/tests/test_patterns.py`

Use the `client` fixture from `conftest.py`. Write exactly these 6 tests:

1. `test_every_live_dsa_problem_has_a_tag`: for every `Question` with `citadel_id == "dsa"` whose world isn't archived, `tag("dsa", slug)` is not `None`, and its `pattern` is a pattern id or `"building-blocks"`.
2. `test_every_tag_points_at_a_real_problem`: every slug in `load_index("dsa").problems` is a `Question` in the DB.
3. `test_question_summary_has_pattern`: `GET /api/worlds?citadel_id=dsa`; the summary for `two-sum` has `pattern == "hash-map"`. Any non-DSA question has `pattern is None` and `also_patterns == []`.
4. `test_patterns_endpoint_shape`: `GET /api/patterns/dsa` returns 200 with 20 patterns sorted by `order`. The sum of every `total` plus `non_pattern.total` equals the number of live DSA questions, so each problem is counted exactly once.
5. `test_primary_only_counting`: mark one problem solved for the test user, choosing one with a non-empty `also`, via `SessionLocal` and `get_or_create_progress(...).solved = True`. Its primary pattern's `solved` rises by 1; none of its `also` patterns' `solved` changes. Reset it to `False` at the end.
6. `test_unknown_track_404`: `GET /api/patterns/os` → 404.

## Acceptance (paste the full output of each)

```bash
cd backend && .venv/bin/python -m pytest -q
```
All tests pass (99 before this order, plus the 6 new ones).

```bash
cd backend && .venv/bin/python -m pytest -q tests/test_patterns.py -v
```

```bash
git diff --name-only feat/dsa-concept-first...HEAD
```
Must list only the 6 files above.

## Commits

One commit, message:
```
feat(api): pattern tags on problems and GET /api/patterns/{track}

Work-Order: WO-01
Tests: <N> passed
```
