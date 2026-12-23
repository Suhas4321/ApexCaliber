"""The word list behind the lesson pop-ups: content/glossary.yaml, checked and joined with lesson titles."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_WORDS = 32


class GlossaryWord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    word: str = Field(min_length=2)
    also: list[str] = []
    tracks: list[str] = []
    not_in: list[str] = []
    lesson: str | None = None
    meaning: str

    @field_validator("meaning")
    @classmethod
    def short(cls, value: str) -> str:
        if len(value.split()) > MAX_WORDS:
            raise ValueError(f"meaning has {len(value.split())} words (max {MAX_WORDS})")
        return value


@lru_cache(maxsize=4)
def _parse(path: Path, _mtime: float) -> tuple[GlossaryWord, ...]:
    return tuple(GlossaryWord(**row) for row in yaml.safe_load(path.read_text(encoding="utf-8")) or [])


def read_glossary(content_dir: Path) -> tuple[GlossaryWord, ...]:
    """Every word, or none when the file is missing. An edited file is read again."""
    path = Path(content_dir) / "glossary.yaml"
    return _parse(path, path.stat().st_mtime) if path.exists() else ()
