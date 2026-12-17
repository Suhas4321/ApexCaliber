"""Data-systems views (WO-D02): three paces, six patterns and the DDIA 2E chapter map over the registry.

The registry (content/data_systems/registry.yaml) owns every tag; this module only reads it and joins the
existing per-lesson progress (student_lesson_progress), so a lesson ticked anywhere is ticked in every view.
No table is added and nothing is written. Cached per process like the other content loaders.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Literal

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.data_systems_schema import PatternFile, PatternRow, RegistryFile, RegistryRow
from app.models import Lesson, LessonPrerequisite, LessonProgress
from app.services.gating import _fast_track_ids, _gating_parents

PACE_TITLES = {"fast7": "7-Day Fast-Track", "core30": "30-Day Core", "deep": "Deep-Dive"}
PACE_DAYS = {"fast7": 7, "core30": 30, "deep": None}
# DDIA 2nd edition chapter titles (printed table of contents, Feb 2026). Titles are facts, not quoted text.
CHAPTER_TITLES = {
    1: "Trade-Offs in Data Systems Architecture", 2: "Defining Nonfunctional Requirements",
    3: "Data Models and Query Languages", 4: "Storage and Retrieval", 5: "Encoding and Evolution",
    6: "Replication", 7: "Sharding", 8: "Transactions", 9: "The Trouble with Distributed Systems",
    10: "Consistency and Consensus", 11: "Batch Processing", 12: "Stream Processing",
    13: "A Philosophy of Streaming Systems", 14: "Doing the Right Thing",
}
Mastery = Literal["none", "started", "practised", "spotted", "strong"]


@lru_cache
def load_registry() -> RegistryFile:
    return RegistryFile.model_validate(yaml.safe_load((settings.content_dir / "data_systems/registry.yaml").read_text()))


@lru_cache
def load_patterns() -> PatternFile:
    return PatternFile.model_validate(yaml.safe_load((settings.content_dir / "data_systems/patterns.yaml").read_text()))


def humanise(lesson_id: str) -> str:
    """'backend-m5-lost-update-locking' -> 'Lost update locking' (placeholder title for a lesson not built yet)."""
    slug = lesson_id.split("-", 2)[2] if lesson_id.count("-") >= 2 else lesson_id
    return slug.replace("-", " ").capitalize()


def pattern_mastery(*, started: int, mastered: int, core30_total: int, core30_mastered: int,
                    review_first_try: int = 0) -> Mastery:
    """Pattern level from lessons and review labs (plan 06 § 3.5, owner approved D6).

    started   = any lesson of the pattern has a check passed
    practised = at least one lesson mastered
    spotted   = practised and at least one review lab (broken PR) solved on the first try
    strong    = every core30 lesson of the pattern mastered and at least two review labs solved on the first try
    Review labs do not exist yet (WO-B03/B04), so callers pass 0 and the top reachable level today is `practised`.
    """
    if mastered < 1:
        return "started" if started >= 1 else "none"
    if review_first_try < 1:
        return "practised"
    if core30_total and core30_mastered == core30_total and review_first_try >= 2:
        return "strong"
    return "spotted"


def _ordered(rows: list[RegistryRow], key) -> list[RegistryRow]:
    """Stable order: by key, and inside one key value a prerequisite always comes before its dependants."""
    index = {r.id: n for n, r in enumerate(rows)}
    by_id = {r.id: r for r in rows}
    out: list[RegistryRow] = []
    seen: set[str] = set()

    def visit(r: RegistryRow) -> None:
        if r.id in seen:
            return
        seen.add(r.id)
        for p in r.prerequisites:
            q = by_id.get(p)
            if q is not None and key(q) == key(r):
                visit(q)
        out.append(r)

    for r in sorted(rows, key=lambda x: (key(x), index[x.id])):
        visit(r)
    return out


class Views:
    """One request's view of the registry joined with one user's progress."""

    def __init__(self, session: Session, user_id: str | None):
        self.reg = load_registry()
        self.pat = load_patterns()
        self.rows = self.reg.lessons
        self.by_id = {r.id: r for r in self.rows}
        live_ids = [r.id for r in self.rows if r.status == "live"]
        self.titles = dict(session.execute(select(Lesson.id, Lesson.title).where(Lesson.id.in_(live_ids))).all()) if live_ids else {}
        parents: dict[str, list[str]] = {}
        for lid, pid in session.execute(select(LessonPrerequisite.lesson_id, LessonPrerequisite.prerequisite_id)
                                        .where(LessonPrerequisite.lesson_id.in_(live_ids))).all() if live_ids else []:
            parents.setdefault(lid, []).append(pid)
        self.parents = parents
        self.fast = _fast_track_ids(session)
        self.mastered: set[str] = set()
        self.started: set[str] = set()
        if user_id and live_ids:
            for lp in session.scalars(select(LessonProgress).where(LessonProgress.user_id == user_id)):
                if lp.mastered:
                    self.mastered.add(lp.lesson_id)
                if lp.mastered or (lp.passed_checks or []):
                    self.started.add(lp.lesson_id)

    def state(self, r: RegistryRow) -> str:
        if r.status != "live" or r.id not in self.titles:
            return "planned"
        if r.id in self.mastered:
            return "mastered"
        if r.id in self.started:
            return "started"
        gating = _gating_parents(r.id, self.parents.get(r.id, []), self.fast)  # the lesson endpoint's rule
        return "available" if all(p in self.mastered for p in gating) else "locked"

    def lesson(self, r: RegistryRow, pace: str | None = None) -> dict:
        title = self.titles.get(r.id)
        day = r.day7 if pace == "fast7" else r.day30 if pace == "core30" else None
        return {
            "id": r.id, "title": title or humanise(r.id), "title_is_placeholder": title is None,
            "home_track": r.home_track, "tier": r.tier, "status": r.status, "state": self.state(r),
            "lab_pending": False, "pattern": r.patterns.primary, "also_patterns": r.patterns.also,
            "chapters": r.ddia_2e_chapters, "paces": [p for p in r.tracks], "day": day,
            "drill": r.drill, "prerequisites": r.prerequisites,
        }

    # --- paces ---
    def pace_rows(self, pace: str) -> list[RegistryRow]:
        rows = [r for r in self.rows if pace in r.tracks]
        if pace == "fast7":
            return _ordered(rows, lambda r: r.day7)
        if pace == "core30":
            return _ordered(rows, lambda r: r.day30)
        order = {pid: n for n, pid in enumerate(self.reg.pattern_order)}
        return _ordered(rows, lambda r: order[r.patterns.primary])

    def pace_summary(self, pace: str) -> dict:
        rows = [r for r in self.rows if pace in r.tracks]
        return {"id": pace, "title": PACE_TITLES[pace], "lesson_count": len(rows),
                "available_count": sum(1 for r in rows if self.state(r) != "planned"),
                "mastered_count": sum(1 for r in rows if r.id in self.mastered and self.state(r) == "mastered"),
                "days": PACE_DAYS[pace]}

    def pace(self, pace: str) -> dict:
        rows = self.pace_rows(pace)
        out = {**self.pace_summary(pace), "lessons": [self.lesson(r, pace) for r in rows], "schedule": []}
        if pace in ("fast7", "core30"):
            days = PACE_DAYS[pace]
            review = set(self.reg.review_days30) if pace == "core30" else set()
            attr = "day7" if pace == "fast7" else "day30"
            out["schedule"] = [{"day": d, "review": d in review,
                                "lessons": [r.id for r in rows if getattr(r, attr) == d]} for d in range(1, days + 1)]
        return out

    # --- patterns ---
    def pattern_rows(self, pattern_id: str) -> list[RegistryRow]:
        rows = [r for r in self.rows if r.patterns.primary == pattern_id]
        return _ordered(rows, lambda r: 0)

    def pattern_summary(self, p: PatternRow) -> dict:
        rows = [r for r in self.rows if r.patterns.primary == p.id]
        core = [r for r in rows if "core30" in r.tracks]
        mastered = [r for r in rows if self.state(r) == "mastered"]
        mastery = pattern_mastery(
            started=sum(1 for r in rows if r.id in self.started), mastered=len(mastered),
            core30_total=len(core), core30_mastered=sum(1 for r in core if self.state(r) == "mastered"))
        return {"id": p.id, "name": p.name, "priority": p.priority, "order": p.order, "requires": p.requires,
                "drills": p.drills, "lesson_count": len(rows), "core30_count": len(core),
                "mastered_count": len(mastered), "mastery": mastery}

    def pattern(self, p: PatternRow) -> dict:
        return {**self.pattern_summary(p), "lessons": [self.lesson(r) for r in self.pattern_rows(p.id)]}

    # --- chapters ---
    def chapters(self) -> list[dict]:
        out = []
        for c in range(1, 15):
            ids = [r.id for r in self.rows if c in r.ddia_2e_chapters]
            out.append({"chapter": c, "title": CHAPTER_TITLES[c], "lesson_count": len(ids), "lessons": ids})
        return out
