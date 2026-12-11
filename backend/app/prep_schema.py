"""Schema for content/prep_sets/<track>.yaml (interview sets). Checked by scripts/validate_prep_sets.py."""
from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Entry(Strict):
    slug: str
    pass_: Literal["A", "B", "C"] = Field(alias="pass")
    score: int | None = Field(default=None, ge=0, le=7)
    sources: list[str] = []
    single_source: bool = False
    refresher: str | None = None  # lesson id shown as the "refresher" link; old ids follow legacy_ids to their v3 lesson


class PrepSet(Strict):
    id: str = Field(pattern=r"^[a-z0-9-]+$")
    title: str = Field(max_length=40)
    kind: Literal["general", "company"] = "general"
    blurb: str = Field(max_length=160)
    extends: str | None = None
    size: int = Field(ge=5, le=200)
    adds: list[Entry] = Field(min_length=1)


class Source(Strict):
    code: str
    name: str


class Pending(Strict):
    lc: int | None
    title: str
    stand_in: str | None = None


class PrepFile(Strict):
    track: str
    version: int = Field(ge=1)
    last_reviewed: dt.date
    review_every_days: int = Field(ge=30, le=365)
    sources: list[Source]
    pass_names: dict[Literal["A", "B", "C"], str]
    sets: list[PrepSet] = Field(min_length=1)
    pending_additions: list[Pending] = []


def resolve(sets: dict[str, PrepSet], sid: str) -> list[str]:
    """Full ordered slug list of a set: everything it extends first, then its own adds."""
    s = sets[sid]
    return (resolve(sets, s.extends) if s.extends else []) + [e.slug for e in s.adds]
