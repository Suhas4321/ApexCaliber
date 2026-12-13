"""Schema for content/data_systems/registry.yaml and patterns.yaml (plan docs/curriculum/06_DBMS_AND_DDIA_2E_PLAN.md).

The registry is the single source for pace (fast7 / core30 / deep), pattern, DDIA 2E chapter and prerequisite tags
of the DBMS and backend lessons. Lesson files never carry these tags. Checked by scripts/validate_data_systems.py.
"""
from __future__ import annotations

import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

HomeTrack = Literal["dbms", "backend"]
Pace = Literal["fast7", "core30", "deep"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PatternRef(Strict):
    primary: str
    also: list[str] = []


class RegistryRow(Strict):
    id: str = Field(pattern=r"^(dbms|backend)-m\d+-[a-z0-9-]+$")
    home_track: HomeTrack
    status: Literal["planned", "live", "new"]
    tier: Literal["A", "B", "C"]
    tracks: list[Pace] = Field(min_length=1)
    day7: int | None = Field(default=None, ge=1, le=7)
    day30: int | None = Field(default=None, ge=1, le=30)
    patterns: PatternRef
    ddia_2e_chapters: list[int] = []
    prerequisites: list[str] = []
    see_also: list[str] = []
    drill: str | None = None
    needs: list[str] = []


class Excluded(Strict):
    id: str
    reason: str = Field(min_length=5)


class RegistryFile(Strict):
    version: int = Field(ge=1)
    last_reviewed: dt.date
    pattern_order: list[str] = Field(min_length=1)
    review_days30: list[int] = []
    drills: list[str] = []
    excluded: list[Excluded] = []
    lessons: list[RegistryRow] = Field(min_length=1)


class PatternRow(Strict):
    id: str = Field(pattern=r"^[a-z0-9-]+$")
    name: str = Field(max_length=60)
    priority: Literal["core", "important"]
    order: int = Field(ge=1)
    requires: list[str] = []
    drills: list[str] = []


class PatternFile(Strict):
    version: int = Field(ge=1)
    patterns: list[PatternRow] = Field(min_length=1)
