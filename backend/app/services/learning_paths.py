"""Sync authored lessons and a checked prerequisite DAG into normalized tables."""

import logging
from pathlib import Path

import yaml
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.lesson_schema import LearningPaths
from app.services.curriculum import lesson_content, read_curriculum, unswitched_plan_lessons
from app.models import ChallengePrerequisite, LearningModule, Lesson, LessonPrerequisite, LessonProgress, Question

log = logging.getLogger(__name__)


def _resolve_v3_prereqs(
    prereqs: list[str],
    lesson_id: str,
    loaded_lessons: set[str],
    track_unswitched: set[str],
    *,
    log_skips: bool = False,
) -> list[str]:
    """Keep loaded prerequisites; skip ones planned in an unswitched module, reject all others."""
    missing = set(prereqs) - loaded_lessons
    still_missing = missing - track_unswitched
    if still_missing:
        raise ValueError(f"{lesson_id}: unknown prerequisites {sorted(still_missing)}")
    kept: list[str] = []
    for parent in prereqs:
        if parent in track_unswitched and parent not in loaded_lessons:
            if log_skips:
                log.info("skipping prerequisite %s -> %s (module not yet in track.yaml)", lesson_id, parent)
            continue
        kept.append(parent)
    return kept


def read_learning_paths(path: Path) -> LearningPaths:
    """The legacy graph, checked together with the v3 lessons in content/<track>/ (one shared DAG)."""
    data = LearningPaths.model_validate(yaml.safe_load(path.read_text()))
    v3 = read_curriculum(path.parent)
    v3_graph = {lesson.id: lesson.prereqs for item in v3 for lesson in item.lessons}
    lessons = {lesson.id for module in data.modules for lesson in module.lessons}
    clash = lessons & set(v3_graph)
    if clash:
        raise ValueError(f"lesson ids in both learning_paths.yaml and content/<track>/: {sorted(clash)}")
    if {m.id for m in data.modules} & {item.module.id for item in v3}:
        raise ValueError("module id in both learning_paths.yaml and content/<track>/")
    if len(lessons) != sum(len(module.lessons) for module in data.modules):
        raise ValueError("duplicate lesson id in learning paths")
    lessons |= set(v3_graph)
    retired = {old for item in v3 for lesson in item.lessons for old in lesson.legacy_ids}
    if retired & lessons:
        raise ValueError(f"legacy_ids still used as live lesson ids: {sorted(retired & lessons)}")
    module_ids = [module.id for module in data.modules]
    if len(module_ids) != len(set(module_ids)):
        raise ValueError("duplicate module id in learning paths")
    graph = {}
    for module in data.modules:
        for lesson in module.lessons:
            if len(lesson.prerequisites) != len(set(lesson.prerequisites)):
                raise ValueError(f"{lesson.id}: duplicate lesson prerequisite")
            missing = set(lesson.prerequisites) - lessons
            if missing:
                raise ValueError(f"{lesson.id}: unknown prerequisites {sorted(missing)}")
            graph[lesson.id] = lesson.prerequisites
    for lesson_id, parents in v3_graph.items():
        if len(parents) != len(set(parents)):
            raise ValueError(f"{lesson_id}: duplicate lesson prerequisite")
    unswitched = unswitched_plan_lessons(path.parent)
    for item in v3:
        track_skip = unswitched.get(item.lessons[0].track, set())
        for v3_lesson in item.lessons:
            graph[v3_lesson.id] = _resolve_v3_prereqs(
                v3_lesson.prereqs, v3_lesson.id, lessons, track_skip, log_skips=True
            )
    seen: set[str] = set()
    visiting: set[str] = set()

    def visit(node: str) -> None:
        if node in visiting:
            raise ValueError(f"cycle in lesson prerequisites at {node}")
        if node in seen:
            return
        visiting.add(node)
        for parent in graph[node]:
            visit(parent)
        visiting.remove(node)
        seen.add(node)

    for node in graph:
        visit(node)
    mapped_slugs = [mapping.slug for mapping in data.challenges]
    if len(mapped_slugs) != len(set(mapped_slugs)):
        raise ValueError("duplicate challenge mapping in learning paths")
    for mapping in data.challenges:
        if len(mapping.requires) != len(set(mapping.requires)):
            raise ValueError(f"{mapping.slug}: duplicate required lesson")
        missing = set(mapping.requires) - lessons
        if missing:
            raise ValueError(f"{mapping.slug}: unknown lesson prerequisites {sorted(missing)}")
    return data


def sync_learning_paths(session: Session, content_dir: Path) -> None:
    path = content_dir / "learning_paths.yaml"
    if not path.exists():
        return
    data = read_learning_paths(path)
    for definition in data.modules:
        module = session.get(LearningModule, definition.id) or LearningModule(id=definition.id)
        module.citadel_id = definition.citadel_id
        module.title = definition.title
        module.summary = definition.summary
        module.position = definition.position
        module.cue_card = definition.cue_card.model_dump()
        session.add(module)
        for item in definition.lessons:
            lesson = session.get(Lesson, item.id) or Lesson(id=item.id)
            lesson.module_id = module.id
            lesson.title = item.title
            lesson.summary = item.summary
            lesson.position = item.position
            lesson.content = item.content.model_dump()
            session.add(lesson)
    v3 = read_curriculum(content_dir)
    for item in v3:
        module = session.get(LearningModule, item.module.id) or LearningModule(id=item.module.id)
        module.citadel_id = item.citadel_id
        module.title = item.module.title
        module.summary = item.module.summary
        module.position = item.module.position
        module.cue_card = item.module.cue_card.model_dump()
        session.add(module)
        for v3_lesson in item.lessons:
            lesson = session.get(Lesson, v3_lesson.id) or Lesson(id=v3_lesson.id)
            lesson.module_id = module.id
            lesson.title = v3_lesson.title
            lesson.summary = v3_lesson.summary
            lesson.position = v3_lesson.position
            lesson.content = lesson_content(v3_lesson)
            session.add(lesson)
    session.flush()
    # The manifest owns graph edges. Progress rows are never removed or rewritten.
    session.execute(delete(LessonPrerequisite))
    session.execute(delete(ChallengePrerequisite))
    for definition in data.modules:
        for item in definition.lessons:
            for parent in item.prerequisites:
                session.add(LessonPrerequisite(lesson_id=item.id, prerequisite_id=parent))
    loaded_lessons = (
        {item.id for definition in data.modules for item in definition.lessons}
        | {v3_lesson.id for item in v3 for v3_lesson in item.lessons}
    )
    unswitched = unswitched_plan_lessons(content_dir)
    for item in v3:
        track_skip = unswitched.get(item.lessons[0].track, set())
        for v3_lesson in item.lessons:
            for parent in _resolve_v3_prereqs(v3_lesson.prereqs, v3_lesson.id, loaded_lessons, track_skip):
                session.add(LessonPrerequisite(lesson_id=v3_lesson.id, prerequisite_id=parent))
    known_questions = set(session.scalars(select(Question.slug)))
    for definition in data.modules:
        for item in definition.lessons:
            for slug in item.content.practice:
                if slug not in known_questions:
                    raise ValueError(f"unknown practice slug in lesson {item.id}: {slug}")
    for item in v3:
        for v3_lesson in item.lessons:
            if v3_lesson.practice:
                for slug in v3_lesson.practice.asked:
                    if slug not in known_questions:
                        raise ValueError(f"unknown practice slug in lesson {v3_lesson.id}: {slug}")
    for item in data.challenges:
        if item.slug not in known_questions:
            raise ValueError(f"unknown challenge slug in learning paths: {item.slug}")
        for required in item.requires:
            session.add(ChallengePrerequisite(question_slug=item.slug, lesson_id=required))
    session.flush()
    report = retire_aliased_lessons(session)
    session.commit()
    for line in report:
        log.info("lesson migration: %s", line)


def lesson_aliases(session: Session) -> dict[str, str]:
    """Old lesson id -> the v3 lesson that replaces it (its `legacy_ids`)."""
    return {old: lesson_id for lesson_id, content in session.execute(select(Lesson.id, Lesson.content))
            for old in (content or {}).get("legacy_ids", [])}


def carried_progress(mastered: bool, n_checks: int) -> list[int] | None:
    """passed_checks for the new lesson, or None to drop: old partial checks were different questions."""
    return list(range(n_checks)) if mastered else None


def retire_aliased_lessons(session: Session) -> list[str]:
    """Move progress off lessons that a v3 lesson replaces, then remove the old rows.

    Runs on every sync and does nothing once done. Only lessons named in some v3 `legacy_ids`
    are touched, and content can no longer list them (read_learning_paths rejects that).
    """
    aliases = lesson_aliases(session)
    old_lessons = session.scalars(select(Lesson).where(Lesson.id.in_(aliases))).all() if aliases else []
    if not old_lessons:
        return []
    report = []
    for row in session.scalars(select(LessonProgress).where(LessonProgress.lesson_id.in_(aliases))).all():
        new_id = aliases[row.lesson_id]
        passed = carried_progress(row.mastered, len(session.get(Lesson, new_id).content.get("checks", [])))
        target = session.get(LessonProgress, (row.user_id, new_id))
        if passed is not None and not (target and target.mastered):
            target = target or LessonProgress(user_id=row.user_id, lesson_id=new_id)
            target.passed_checks, target.mastered, target.mastered_at = passed, True, row.mastered_at
            session.add(target)
        report.append(f"{row.user_id}: {row.lesson_id} -> {new_id} ({'mastered' if passed is not None else 'partial, dropped'})")
        session.delete(row)
    session.flush()
    modules = {lesson.module_id for lesson in old_lessons}
    for lesson in old_lessons:
        session.delete(lesson)
    session.flush()
    for module_id in modules:
        if not session.scalar(select(Lesson.id).where(Lesson.module_id == module_id).limit(1)):
            session.delete(session.get(LearningModule, module_id))
    report.append(f"removed {len(old_lessons)} old lessons and {len(modules)} emptied modules")
    return report
