"""Concept lessons and their prerequisite-aware mastery checks."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.curriculum_schema import grade_typed_check
from app.db import get_session
from app.auth import LOCAL_USER_ID, optional_student, require_student
from app.models import ChallengePrerequisite, LearningModule, Lesson, LessonKnown, LessonPrerequisite, LessonProgress, Progress, Question, World, utcnow
from app.services.backup_manager import auto_dump
from app.services.boards import board_for_lesson
from app.services.gating import _fast_track_ids, _gating_chain, _gating_parents, _prerequisite_edges
from app.services.glossary import read_glossary
from app.services.learning_paths import lesson_aliases
from app.services.problem_lessons import lesson_states, topic_lessons
from app.services.progress_service import lab_gate_open, lesson_labs

router = APIRouter(prefix="/api", tags=["learning"])


class CheckAnswer(BaseModel):
    answer: int | str

    @field_validator("answer")
    @classmethod
    def _non_negative_if_int(cls, v: int | str) -> int | str:
        if isinstance(v, bool):
            raise ValueError("answer cannot be a boolean")
        if isinstance(v, int) and v < 0:
            raise ValueError("answer index must be >= 0")
        return v


def _mastered(session: Session, user_id: str | None = LOCAL_USER_ID) -> set[str]:
    if user_id is None:
        return set()
    return set(session.scalars(select(LessonProgress.lesson_id).where(
        LessonProgress.user_id == user_id, LessonProgress.mastered.is_(True))))


def _lesson_meta(content: dict | None) -> dict:
    """Level, fast-track flag and minutes for list views (v3 lessons; older lessons have none)."""
    content = content if isinstance(content, dict) else {}
    return {"level": content.get("level"), "fast_track": content.get("fast_track") is True,
            "minutes": content.get("minutes")}


def _ordered_prerequisites(session: Session, targets: list[str]) -> list[str]:
    """Return the full prerequisite chain with every parent before its child."""
    edges = session.execute(select(LessonPrerequisite.lesson_id, LessonPrerequisite.prerequisite_id)).all()
    lesson_positions = {
        lesson_id: (module_position, lesson_position, lesson_id)
        for lesson_id, module_position, lesson_position in session.execute(
            select(Lesson.id, LearningModule.position, Lesson.position)
            .join(LearningModule, LearningModule.id == Lesson.module_id)
        )
    }
    parents: dict[str, list[str]] = {}
    for lesson_id, parent_id in edges:
        parents.setdefault(lesson_id, []).append(parent_id)
    order: list[str] = []
    seen: set[str] = set()

    def visit(lesson_id: str) -> None:
        if lesson_id in seen:
            return
        seen.add(lesson_id)
        for parent_id in sorted(parents.get(lesson_id, []), key=lesson_positions.__getitem__):
            visit(parent_id)
        order.append(lesson_id)

    for lesson_id in sorted(targets, key=lesson_positions.__getitem__):
        visit(lesson_id)
    return order


def required_lessons(session: Session, slug: str, user_id: str | None = LOCAL_USER_ID) -> list[dict]:
    targets = session.scalars(
        select(ChallengePrerequisite.lesson_id)
        .where(ChallengePrerequisite.question_slug == slug)
        .order_by(ChallengePrerequisite.lesson_id)
    ).all()
    ordered = _ordered_prerequisites(session, list(targets))
    if not ordered:
        return []
    details = session.execute(
        select(Lesson.id, Lesson.title, LessonProgress.mastered)
        .outerjoin(LessonProgress, and_(LessonProgress.lesson_id == Lesson.id,
                                        LessonProgress.user_id == (user_id or "")))
        .where(Lesson.id.in_(ordered))
    ).all()
    by_id = {lesson_id: {"id": lesson_id, "title": title, "mastered": bool(mastered)}
             for lesson_id, title, mastered in details}
    return [by_id[lesson_id] for lesson_id in ordered]


@router.get("/learning-paths/summary")
def learning_summary(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    total_concepts = session.scalar(select(func.count()).select_from(Lesson)) or 0
    concepts_mastered = session.scalar(select(func.count()).select_from(LessonProgress).where(
        LessonProgress.user_id == (user_id or ""), LessonProgress.mastered.is_(True))) or 0
    total_challenges = session.scalar(select(func.count()).select_from(Question).join(World, World.id == Question.world_id)
                                      .where(World.status != "archived")) or 0
    challenges_solved = session.scalar(select(func.count()).select_from(Progress).where(
        Progress.user_id == (user_id or ""), Progress.solved.is_(True))) or 0
    return {"concepts_mastered": concepts_mastered, "total_concepts": total_concepts,
            "challenges_solved": challenges_solved, "total_challenges": total_challenges}


@router.get("/learning-paths/{citadel_id}")
def learning_path(citadel_id: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    modules = session.scalars(select(LearningModule).where(LearningModule.citadel_id == citadel_id).order_by(LearningModule.position)).all()
    if not modules:
        raise HTTPException(404, "No authored learning path for this citadel yet")
    mastered = _mastered(session, user_id)
    fast = _fast_track_ids(session)
    edges = session.execute(select(LessonPrerequisite.lesson_id, LessonPrerequisite.prerequisite_id)).all()
    parents: dict[str, list[str]] = {}
    for lesson_id, parent in edges:
        parents.setdefault(lesson_id, []).append(parent)
    prerequisite_ids = {parent for _, parent in edges}
    prerequisite_titles = dict(session.execute(select(Lesson.id, Lesson.title).where(Lesson.id.in_(prerequisite_ids))).all()) if prerequisite_ids else {}
    output = []
    for module in modules:
        lessons = session.scalars(select(Lesson).where(Lesson.module_id == module.id).order_by(Lesson.position)).all()
        completed = all(lesson.id in mastered for lesson in lessons)
        linked_questions = session.execute(
            select(Question.slug, Question.title)
            .join(ChallengePrerequisite, ChallengePrerequisite.question_slug == Question.slug)
            .join(Lesson, Lesson.id == ChallengePrerequisite.lesson_id)
            .join(World, World.id == Question.world_id)
            .where(Lesson.module_id == module.id, World.status != "archived")
            .order_by(Question.world_id, Question.position)
        ).all()
        practice_challenges = list({slug: {"slug": slug, "title": title}
                                    for slug, title in linked_questions}.values())
        output.append({
            "id": module.id, "title": module.title, "summary": module.summary,
            "position": module.position, "completed": completed,
            "cue_card": module.cue_card if completed else None,
            "practice_challenges": practice_challenges,
            "lessons": [{"id": lesson.id, "title": lesson.title, "summary": lesson.summary,
                         "position": lesson.position, "mastered": lesson.id in mastered,
                         **_lesson_meta(lesson.content),
                         "prerequisites": parents.get(lesson.id, []),
                         "prerequisite_details": [{"id": parent, "title": prerequisite_titles[parent], "mastered": parent in mastered,
                                                   "gating": parent in _gating_parents(lesson.id, parents.get(lesson.id, []), fast)}
                                                  for parent in parents.get(lesson.id, [])],
                         "ready": all(parent in mastered for parent in _gating_parents(lesson.id, parents.get(lesson.id, []), fast))}
                        for lesson in lessons],
        })
    return {"citadel_id": citadel_id, "modules": output}


@router.get("/glossary")
def glossary(session: Session = Depends(get_session)):
    """The words a lesson page may explain in a pop-up. `lesson` is null until the lesson that teaches it is live."""
    entries = read_glossary(settings.content_dir)
    titles = dict(session.execute(select(Lesson.id, Lesson.title).where(Lesson.id.in_({w.lesson for w in entries if w.lesson}))).all())
    return [{"word": w.word, "also": w.also, "tracks": w.tracks, "not_in": w.not_in, "meaning": w.meaning,
             "lesson": {"id": w.lesson, "title": titles[w.lesson]} if w.lesson in titles else None} for w in entries]


@router.get("/lessons/{lesson_id}")
def lesson_detail(lesson_id: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    lesson = session.get(Lesson, lesson_id) or session.get(Lesson, lesson_aliases(session).get(lesson_id, ""))
    if not lesson:
        raise HTTPException(404, "Unknown lesson")
    lesson_id = lesson.id  # an old id resolves to the lesson that replaced it
    parents = session.scalars(select(LessonPrerequisite.prerequisite_id).where(LessonPrerequisite.lesson_id == lesson_id)).all()
    prerequisite_chain = _ordered_prerequisites(session, list(parents))
    prerequisite_titles = dict(session.execute(select(Lesson.id, Lesson.title).where(Lesson.id.in_(prerequisite_chain))).all()) if prerequisite_chain else {}
    mastered = _mastered(session, user_id)
    fast = _fast_track_ids(session)
    gating_chain = _gating_chain(lesson_id, _prerequisite_edges(session), fast)
    progress = session.get(LessonProgress, (user_id, lesson_id)) if user_id else None
    content = dict(lesson.content)
    # The answer stays secret until this learner has passed the check; then it is sent back, so a saved answer
    # shows as answered on the next visit.
    passed = set(progress.passed_checks or []) if progress else set()
    content["checks"] = [
        {"prompt": item["prompt"], **({"typed": True} if "typed" in item else {"choices": item["choices"]}),
         **({"passed": {"answer": None if "typed" in item else item["answer"], "explanation": item["explanation"]}}
            if index in passed else {})}
        for index, item in enumerate(content["checks"])
    ]
    module = session.get(LearningModule, lesson.module_id)
    raw_practice = content.pop("practice", None)
    if isinstance(raw_practice, dict):
        practice_slugs = raw_practice.get("asked") or []
        raw_signals = raw_practice.get("signals")
        practice_signals = list(raw_signals) if isinstance(raw_signals, list) else []
    else:
        practice_slugs = raw_practice or []
        practice_signals = []
    practice_rows = {q.slug: q for q in session.scalars(select(Question).where(Question.slug.in_(practice_slugs)))} if practice_slugs else {}
    practice_questions = [{"slug": s, "title": practice_rows[s].title, "difficulty": practice_rows[s].difficulty}
                          for s in practice_slugs if s in practice_rows]
    labs_cfg = lesson_labs(lesson)
    if labs_cfg:
        t_slug, r_slug = labs_cfg["transfer"], labs_cfg["review"]
        t_q, r_q = session.get(Question, t_slug), session.get(Question, r_slug)
        t_prog = session.get(Progress, (user_id, t_slug)) if user_id else None
        r_prog = session.get(Progress, (user_id, r_slug)) if user_id else None
        labs_out = {
            "transfer": {"slug": t_slug, "title": t_q.title if t_q else t_slug, "solved": bool(t_prog and t_prog.solved)},
            "review": {"slug": r_slug, "title": r_q.title if r_q else r_slug, "solved": bool(r_prog and r_prog.solved)},
        }
    else:
        labs_out = None
    board = board_for_lesson(lesson_id)
    checks_done = len(set(progress.passed_checks or []) if progress else set()) == len(lesson.content.get("checks") or [])
    lab_done = lab_gate_open(session, user_id, lesson)
    return {"id": lesson.id, "module_id": lesson.module_id, "citadel_id": module.citadel_id, "title": lesson.title,
            "summary": lesson.summary, "position": lesson.position, "content": content, **_lesson_meta(lesson.content),
            "prerequisites": list(parents),
            "prerequisite_details": [{"id": parent, "title": prerequisite_titles[parent], "mastered": parent in mastered,
                                      "gating": parent in gating_chain} for parent in prerequisite_chain],
            "ready": all(parent in mastered for parent in _gating_parents(lesson_id, list(parents), fast)),
            "passed_checks": progress.passed_checks if progress else [], "mastered": bool(progress and progress.mastered),
            "board": {"id": board.id, "title": board.title} if board else None,
            "practice_questions": practice_questions, "practice_signals": practice_signals,
            "labs": labs_out, "mastery": {"checks_done": checks_done, "lab_done": lab_done}}


class PracticeRunIn(BaseModel):
    code: str = Field(max_length=20_000)
    visualize: bool = True
    trace_test_index: int | None = Field(default=None, ge=0, le=10)


PRACTICE_MAX_STEPS = 200  # D4: the learner's step cap, as for question runs


@router.post("/lessons/{lesson_id}/practice-run")
def run_lesson_practice(lesson_id: str, body: PracticeRunIn, session: Session = Depends(get_session),
                        user_id: str = Depends(require_student)):
    """Run the learner's code against a v3.1 lesson's practice scenario (the server path of the runner).

    The browser runs it first (Phase 4); this answers when Python can't load there or the code starts a
    thread. Nothing is recorded: the practice scenario is not part of mastery yet (ASSUMED in Phase 5).
    """
    if settings.app_mode == "hosted":
        raise HTTPException(503, "Code execution is unavailable until isolated runners are deployed")
    lesson = session.get(Lesson, lesson_id) or session.get(Lesson, lesson_aliases(session).get(lesson_id, ""))
    if not lesson:
        raise HTTPException(404, "Unknown lesson")
    scenario = (lesson.content or {}).get("practice_scenario")
    if not isinstance(scenario, dict):
        raise HTTPException(404, "This lesson has no practice scenario")
    from app.runner.practical_runner import run_practical  # the subprocess runner, loaded only when used

    tests = [{"args": t["args"], "expected": t.get("expected")} for t in scenario["tests"]]
    if body.trace_test_index is not None and body.trace_test_index >= len(tests):
        raise HTTPException(422, "trace_test_index is past the last test")
    trace_index = (body.trace_test_index if body.trace_test_index is not None else 0) if body.visualize else None
    raw = run_practical(body.code, scenario["function"], tests, trace_test_index=trace_index,
                        auto_first_failure=body.trace_test_index is None, max_steps=PRACTICE_MAX_STEPS)
    results = raw.get("results") or []
    passed_count = sum(1 for r in results if r.get("passed"))
    return {"passed": bool(results) and passed_count == len(tests) and not raw.get("compile_error")
            and not raw.get("fatal_error"),
            "passed_count": passed_count, "total_count": len(tests),
            "compile_error": raw.get("compile_error"), "fatal_error": raw.get("fatal_error"),
            "results": results, "trace": raw.get("trace")}


def practice_lessons(session: Session, slug: str) -> list[dict]:
    """Lessons that list this question under `practice` (the reverse of the soft lesson -> practice link)."""
    out = []
    for lesson in session.scalars(select(Lesson).order_by(Lesson.module_id, Lesson.position)):
        practice = (lesson.content or {}).get("practice")
        slugs = (practice.get("asked") or []) if isinstance(practice, dict) else (practice or [])
        if slug in slugs:
            out.append({"id": lesson.id, "title": lesson.title})
    return out


@router.post("/lessons/{lesson_id}/checks/{check_index}")
def check_lesson(lesson_id: str, check_index: int, body: CheckAnswer, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    lesson = session.get(Lesson, lesson_id) or session.get(Lesson, lesson_aliases(session).get(lesson_id, ""))
    if not lesson:
        raise HTTPException(404, "Unknown lesson")
    lesson_id = lesson.id  # an old id resolves to the lesson that replaced it
    checks = lesson.content["checks"]
    if not 0 <= check_index < len(checks):
        raise HTTPException(404, "Unknown check")
    check = checks[check_index]
    if "typed" in check:
        if not isinstance(body.answer, str):
            raise HTTPException(422, "Typed check requires a text answer")
        correct = grade_typed_check(check["typed"], body.answer)
    else:
        if not isinstance(body.answer, int):
            raise HTTPException(422, "Multiple-choice check requires an integer index")
        if body.answer >= len(check["choices"]):
            raise HTTPException(422, "Answer is outside the choices")
        correct = body.answer == check["answer"]
    progress = session.get(LessonProgress, (user_id, lesson_id)) or LessonProgress(user_id=user_id, lesson_id=lesson_id, passed_checks=[])
    passed = set(progress.passed_checks or [])
    if correct:
        passed.add(check_index)
    progress.passed_checks = sorted(passed)
    checks_done = len(passed) == len(checks)
    gate_open = lab_gate_open(session, user_id, lesson)
    progress.mastered = bool(progress.mastered) or (checks_done and gate_open)
    if progress.mastered and progress.mastered_at is None:
        progress.mastered_at = utcnow()
    session.add(progress)
    session.commit()
    auto_dump(session)
    labs_cfg = lesson_labs(lesson)
    lab_pending = None
    if labs_cfg and not gate_open and not progress.mastered:
        t_slug = labs_cfg["transfer"]
        t_q = session.get(Question, t_slug)
        lab_pending = {"slug": t_slug, "title": t_q.title if t_q else t_slug}
    return {"correct": correct, "explanation": check["explanation"],
            "passed_checks": progress.passed_checks, "mastered": progress.mastered,
            "checks_done": checks_done, "lab_pending": lab_pending}


@router.post("/learning-paths/{citadel_id}/fast-track")
def fast_track_citadel(citadel_id: str, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    """Mark all foundational lessons in a citadel as mastered for experienced learners."""
    modules = session.scalars(select(LearningModule).where(LearningModule.citadel_id == citadel_id)).all()
    if not modules:
        raise HTTPException(404, "No authored learning path for this citadel yet")
    module_ids = [m.id for m in modules]
    lessons = session.scalars(select(Lesson).where(Lesson.module_id.in_(module_ids))).all()
    now = utcnow()
    for lesson in lessons:
        progress = session.get(LessonProgress, (user_id, lesson.id)) or LessonProgress(
            user_id=user_id, lesson_id=lesson.id, passed_checks=[]
        )
        checks_count = len((lesson.content or {}).get("checks", []))
        progress.passed_checks = list(range(checks_count))
        progress.mastered = True
        if progress.mastered_at is None:
            progress.mastered_at = now
        session.add(progress)
    session.commit()
    auto_dump(session)
    return {"citadel_id": citadel_id, "mastered_count": len(lessons), "unlocked": True}


class LessonKnownIn(BaseModel):
    lesson_ids: list[str] = Field(min_length=1, max_length=10)


@router.post("/lesson-known")
def mark_lessons_known(body: LessonKnownIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    """"I know this": hide the lesson card and list prompts for these lessons. Not mastery."""
    ids = list(dict.fromkeys(body.lesson_ids))
    found = set(session.scalars(select(Lesson.id).where(Lesson.id.in_(ids))))
    missing = [i for i in ids if i not in found]
    if missing:
        raise HTTPException(404, f"Unknown lesson: {', '.join(missing)}")
    now = utcnow()
    for lesson_id in ids:
        if session.get(LessonKnown, (user_id, lesson_id)) is None:
            session.add(LessonKnown(user_id=user_id, lesson_id=lesson_id, marked_at=now))
    session.commit()
    auto_dump(session)
    return {"known": ids}


@router.get("/topic-lessons/dsa")
def dsa_topic_lessons(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    """For each DSA world: the main lessons its problems need (at most 4), with the learner's state.
    The practice list shows them as the "<Topic> starts here" divider."""
    rows = session.execute(select(Question.world_id, Question.slug).where(Question.citadel_id == "dsa")).all()
    by_world: dict[int, list[str]] = {}
    for world_id, slug in rows:
        by_world.setdefault(world_id, []).append(slug)
    picked = {world_id: topic_lessons(slugs) for world_id, slugs in by_world.items()}
    states = lesson_states(session, {i for ids in picked.values() for i in ids}, user_id)
    return {"topics": {str(world_id): [states[i] for i in ids if i in states]
                       for world_id, ids in picked.items() if ids}}

