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
