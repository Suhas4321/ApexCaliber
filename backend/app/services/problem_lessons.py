"""Which lessons each DSA problem needs: content/dsa/problem_lessons.yaml (checked by
scripts/validate_problem_lessons.py). Read-only, cached per process. The last id of a problem's list
is its main lesson. Drives the question page's "Before you start" card and the list dividers."""
from collections import Counter
from functools import lru_cache
from typing import Iterable

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Lesson, LessonKnown, LessonProgress

PYTHON_BASICS_PREFIX = "dsa-m0-"
WORLD_LESSON_LIMIT = 4


@lru_cache(maxsize=1)
def _tags() -> dict[str, tuple[str, ...]]:
    path = settings.content_dir / "dsa" / "problem_lessons.yaml"
    if not path.exists():
        return {}
    data = yaml.safe_load(path.read_text()) or {}
    return {slug: tuple(ids) for slug, ids in (data.get("problems") or {}).items()}


@lru_cache(maxsize=1)
def _plan_order() -> dict[str, int]:
    path = settings.content_dir / "dsa" / "plan.yaml"
    if not path.exists():
        return {}
    plan = yaml.safe_load(path.read_text()) or {}
    ids = [lesson["id"] for module in plan.get("modules", []) for lesson in module.get("lessons", [])]
    return {lesson_id: i for i, lesson_id in enumerate(ids)}


def tags_for(slug: str) -> list[str]:
    return list(_tags().get(slug, ()))


def topic_lessons(slugs: Iterable[str]) -> list[str]:
    """The lessons a topic starts from, in course order (at most 4): a base lesson that at least half of
    its problems begin with, then main lessons of at least 2 problems (or the single most common one)."""
    tagged = [tags for slug in slugs if (tags := _tags().get(slug))]
    firsts = Counter(tags[0] for tags in tagged if len(tags) > 1)
    base = [lesson_id for lesson_id, n in firsts.most_common(1) if 2 * n >= len(tagged)]
    common = Counter(tags[-1] for tags in tagged).most_common()
    mains = [lesson_id for lesson_id, n in common if n >= 2] or [lesson_id for lesson_id, _ in common[:1]]
    top = list(dict.fromkeys(base + mains))[:WORLD_LESSON_LIMIT]
    order = _plan_order()
    return sorted(top, key=lambda lesson_id: order.get(lesson_id, len(order)))


def lesson_states(session: Session, lesson_ids: Iterable[str], user_id: str | None) -> dict[str, dict]:
    """{id: {id, title, mastered, known}} for lessons that exist in the database."""
    ids = set(lesson_ids)
    if not ids:
        return {}
    titles = dict(session.execute(select(Lesson.id, Lesson.title).where(Lesson.id.in_(ids))).all())
    mastered: set[str] = set()
    known: set[str] = set()
    if user_id:
        mastered = set(session.scalars(select(LessonProgress.lesson_id).where(
            LessonProgress.user_id == user_id, LessonProgress.lesson_id.in_(ids), LessonProgress.mastered.is_(True))))
        known = set(session.scalars(select(LessonKnown.lesson_id).where(
            LessonKnown.user_id == user_id, LessonKnown.lesson_id.in_(ids))))
    return {lesson_id: {"id": lesson_id, "title": title, "mastered": lesson_id in mastered, "known": lesson_id in known}
            for lesson_id, title in titles.items()}


def problem_lessons(session: Session, slug: str, user_id: str | None) -> list[dict]:
    """The lessons tagged on one problem, in file order (main lesson last), with the learner's state."""
    ids = tags_for(slug)
    states = lesson_states(session, ids, user_id)
    return [states[i] for i in ids if i in states]


def python_basics_started(session: Session, user_id: str | None) -> bool:
    """True once any Python-basics lesson (module m0) is mastered or marked known."""
    if not user_id:
        return False
    like = f"{PYTHON_BASICS_PREFIX}%"
    hit = session.scalar(select(LessonProgress.lesson_id).where(
        LessonProgress.user_id == user_id, LessonProgress.mastered.is_(True), LessonProgress.lesson_id.like(like)).limit(1))
    if hit:
        return True
    return session.scalar(select(LessonKnown.lesson_id).where(
        LessonKnown.user_id == user_id, LessonKnown.lesson_id.like(like)).limit(1)) is not None
