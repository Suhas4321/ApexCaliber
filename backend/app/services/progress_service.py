from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.config import settings
from app.models import Lesson, LessonProgress, Progress, Question, utcnow
from app.auth import LOCAL_USER_ID
from app.schemas import ProgressOut, QuestionSummary
from app.services import patterns
from app.services.curriculum import lab_index
from app.services.spaced_repetition import rust_level


# Our own questions carry internal numbers from 9000 up; they have no LeetCode page.
INTERNAL_LC_START = 9000


def leetcode_url(question: Question) -> str:
    if not question.lc or question.lc >= INTERNAL_LC_START:
        return ""
    return f"https://leetcode.com/problems/{question.slug}/"


def get_or_create_progress(session: Session, slug: str, user_id: str = LOCAL_USER_ID) -> Progress:
    progress = session.get(Progress, (user_id, slug))
    if progress is None:
        progress = Progress(user_id=user_id, question_slug=slug, drills_passed=[])
        session.add(progress)
    return progress


UNRATED_REVIEW_AFTER = timedelta(days=7)


def is_review_due(progress: Progress | None, now: datetime) -> bool:
    if progress is None:
        return False
    if progress.next_review_at is not None:
        return progress.next_review_at <= now
    return bool(progress.solved and progress.solved_at and progress.solved_at <= now - UNRATED_REVIEW_AFTER)


def progress_out(progress: Progress | None, now: datetime | None = None) -> ProgressOut:
    if progress is None:
        return ProgressOut()
    now = now or utcnow()
    if is_review_due(progress, now):
        status = "review_due"
    elif progress.solved:
        status = "solved"
    elif progress.concept_done or progress.drills_passed or progress.attempts:
        status = "in_progress"
    else:
        status = "new"
    return ProgressOut(
        concept_done=progress.concept_done,
        quiz_passed=progress.quiz_passed,
        drills_passed=sorted(progress.drills_passed or []),
        solved=progress.solved,
        studied_solution=progress.studied_solution,
        solved_at=progress.solved_at,
        attempts=progress.attempts,
        hints_used=progress.hints_used,
        confidence=progress.confidence,
        first_try_pass=getattr(progress, "first_try_pass", None),
        time_spent_seconds=getattr(progress, "time_spent_seconds", None),
        review_count=progress.review_count,
        last_practiced_at=progress.last_practiced_at,
        next_review_at=progress.next_review_at,
        status=status,
        rust=rust_level(progress.last_practiced_at, now) if progress.solved else None,
    )


def question_summary(question: Question, progress: Progress | None, now: datetime) -> QuestionSummary:
    ptag = patterns.tag(question.citadel_id, question.slug)
    return QuestionSummary(
        slug=question.slug,
        lc=question.lc,
        title=question.title,
        difficulty=question.difficulty,
        world_id=question.world_id,
        position=question.position,
        citadel_id=question.citadel_id,
        brick_layer=question.brick_layer,
        runner_type=question.runner_type,
        visualizer=question.visualizer,
        patterns=question.patterns,
        pattern=ptag.pattern if ptag else None,
        also_patterns=list(ptag.also) if ptag else [],
        has_content=question.content is not None,
        leetcode_url=leetcode_url(question),
        progress=progress_out(progress, now),
    )


def lesson_labs(lesson: Lesson) -> dict | None:
    """Return `lesson.content['practice']['labs']` (`{transfer, review}`) or None."""
    practice = (lesson.content or {}).get("practice")
    labs = practice.get("labs") if isinstance(practice, dict) else None
    if isinstance(labs, dict) and labs.get("transfer") and labs.get("review"):
        return labs
    return None


def transfer_solved(session: Session, user_id: str | None, lesson: Lesson) -> bool:
    """True if `user_id` has `solved=True` on this lesson's transfer lab."""
    labs = lesson_labs(lesson)
    if not labs or not user_id:
        return False
    prog = session.get(Progress, (user_id, labs["transfer"]))
    return bool(prog and prog.solved)


def lab_gate_open(session: Session, user_id: str | None, lesson: Lesson) -> bool:
    """True if the lesson has no labs, app_mode is 'hosted' (runs disabled), or transfer lab is solved.

    In hosted mode code execution is disabled, so the lab gate stays open and lesson mastery
    depends only on checks.
    """
    if lesson_labs(lesson) is None:
        return True
    if settings.app_mode == "hosted":
        return True
    return transfer_solved(session, user_id, lesson)


def refresh_lab_mastery(session: Session, user_id: str, question_slug: str) -> list[str]:
    """Master any lessons whose transfer lab is `question_slug` once checks are done and gate is open.

    Never un-masters an existing mastered row. Returns newly mastered lesson ids.
    """
    unlocked: list[str] = []
    now = utcnow()
    for lesson in lab_index(session).get(question_slug, []):
        checks = (lesson.content or {}).get("checks") or []
        lp = session.get(LessonProgress, (user_id, lesson.id))
        if lp is None:
            continue
        if len(set(lp.passed_checks or [])) != len(checks):
            continue
        if not lab_gate_open(session, user_id, lesson):
            continue
        if not lp.mastered:
            lp.mastered = True
            if lp.mastered_at is None:
                lp.mastered_at = now
            session.add(lp)
            unlocked.append(lesson.id)
    return unlocked
