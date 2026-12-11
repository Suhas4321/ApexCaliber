"""Pattern index for a track: content/patterns/<track>.yaml. Read-only, cached per process."""
from functools import lru_cache
import math
from typing import Literal, Sequence
from pydantic import BaseModel, ConfigDict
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


def mastery(
    pattern: PatternDef,
    solved_slugs: set[str],
    guesses_for_pattern: Sequence[object],
    *,
    problems: list[str] | None = None,
) -> Literal["none", "started", "practised", "spotted", "strong"]:
    """Compute mastery level for a pattern: none -> started -> practised -> spotted -> strong."""
    primary_problems = problems if problems is not None else getattr(pattern, "problems", [])
    solved_count = sum(1 for slug in primary_problems if slug in solved_slugs)
    if solved_count < 1:
        return "none"
    level: Literal["none", "started", "practised", "spotted", "strong"] = "started"
    if pattern.starters and all(slug in solved_slugs for slug in pattern.starters):
        level = "practised"
    else:
        return level

    last3 = list(guesses_for_pattern)[:3]
    if len(last3) >= 3:
        correct_count = sum(1 for g in last3 if (g.correct if hasattr(g, "correct") else bool(g)))
        if correct_count >= 2:
            level = "spotted"
        else:
            return level
    else:
        return level

    total = len(primary_problems)
    if total > 0 and solved_count >= math.ceil(0.6 * total):
        level = "strong"
    return level
