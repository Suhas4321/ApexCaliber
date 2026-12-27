"""The suggested order, in one place: which prerequisites come before a lesson.

Owner decision (27 Dec 2026): no lesson is ever locked, in any track. A learner can open and finish lessons
in any order. "ready" only says that what comes before is done; the app uses it to pick the next lesson.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Lesson, LessonPrerequisite


def _fast_track_ids(session: Session) -> set[str]:
    """Lessons marked `fast_track: true` (the "Interview essentials" path). Reads only the flag, not each
    lesson's whole content."""
    flag = Lesson.content["fast_track"].as_boolean()
    return set(session.scalars(select(Lesson.id).where(flag.is_(True))))


def _gating_parents(lesson_id: str, parents: list[str], fast: set[str]) -> list[str]:
    """The prerequisites suggested before a lesson. For a fast-track lesson only prerequisites that are also
    on the fast track count, in any track (a Backend essential can follow a DBMS or Networking essential),
    so the essentials path never points at a lesson that is off the fast track. Every other lesson
    counts all of its prerequisites."""
    return [p for p in parents if p in fast] if lesson_id in fast else list(parents)


def _gating_chain(lesson_id: str, parents: dict[str, list[str]], fast: set[str]) -> set[str]:
    """Every lesson suggested, directly or further up, before `lesson_id`: its gating parents, their
    gating parents, and so on. Prerequisites outside this set only add context."""
    out: set[str] = set()
    todo = list(_gating_parents(lesson_id, parents.get(lesson_id, []), fast))
    while todo:
        parent = todo.pop()
        if parent not in out:
            out.add(parent)
            todo.extend(_gating_parents(parent, parents.get(parent, []), fast))
    return out


def _prerequisite_edges(session: Session) -> dict[str, list[str]]:
    parents: dict[str, list[str]] = {}
    for lesson_id, parent in session.execute(select(LessonPrerequisite.lesson_id, LessonPrerequisite.prerequisite_id)).all():
        parents.setdefault(lesson_id, []).append(parent)
    return parents
