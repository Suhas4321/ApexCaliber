import random

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import optional_student, require_student
from app.db import get_session
from app.models import PatternGuess, Progress, Question, World, utcnow
from app.schemas import (
    GuessIn,
    GuessOut,
    MixedReviewItemOut,
    MixedReviewOut,
    NonPatternOut,
    PatternChoiceOut,
    PatternOut,
    PatternsOut,
    SpottingOut,
)
from app.services.backup_manager import auto_dump
from app.services.patterns import ProblemTag, load_index, mastery, tag
from app.services.prep_sets import load_sets, resolved
from app.services.progress_service import is_review_due

router = APIRouter(prefix="/api", tags=["patterns"])

_DIFFICULTY_ORDER = {"Easy": 0, "Medium": 1, "Hard": 2}


@router.get("/patterns/{track}", response_model=PatternsOut)
def list_patterns(
    track: str,
    session: Session = Depends(get_session),
    user_id: str | None = Depends(optional_student),
) -> PatternsOut:
    """Return all patterns for a track with live problem lists, solve counts, and mastery."""
    index = load_index(track)
    if index is None:
        raise HTTPException(404, "No patterns for this track")

    live_questions = list(
        session.scalars(
            select(Question)
            .join(World, World.id == Question.world_id)
            .where(Question.citadel_id == track, World.status != "archived")
        ).all()
    )
    live_questions.sort(key=lambda q: (_DIFFICULTY_ORDER.get(q.difficulty, 99), q.lc))

    primary_map: dict[str, list[str]] = {}
    also_map: dict[str, list[str]] = {}
    for q in live_questions:
        ptag = index.problems.get(q.slug)
        if ptag is None:
            continue
        primary_map.setdefault(ptag.pattern, []).append(q.slug)
        for also_id in ptag.also:
            also_map.setdefault(also_id, []).append(q.slug)

    solved_slugs: set[str] = set()
    guesses_by_pattern: dict[str, list[PatternGuess]] = {}
    if user_id:
        solved_slugs = set(
            session.scalars(
                select(Progress.question_slug).where(
                    Progress.user_id == user_id,
                    Progress.solved.is_(True),
                )
            )
        )
        for guess in session.scalars(
            select(PatternGuess)
            .where(PatternGuess.user_id == user_id)
            .order_by(PatternGuess.at.desc(), PatternGuess.id.desc())
        ):
            guesses_by_pattern.setdefault(guess.pattern, []).append(guess)

    non_pattern_slugs = primary_map.get(index.non_pattern.id, [])
    non_pattern_out = NonPatternOut(
        id=index.non_pattern.id,
        name=index.non_pattern.name,
        total=len(non_pattern_slugs),
        solved=sum(1 for slug in non_pattern_slugs if slug in solved_slugs),
    )

    pattern_outs = []
    for p in sorted(index.patterns, key=lambda item: item.order):
        problems = primary_map.get(p.id, [])
        also_in = also_map.get(p.id, [])
        p_guesses = guesses_by_pattern.get(p.id, [])
        last3 = p_guesses[:3]
        pattern_outs.append(
            PatternOut(
                id=p.id,
                name=p.name,
                priority=p.priority,
                order=p.order,
                requires=p.requires,
                lessons=p.lessons,
                starters=p.starters,
                problems=problems,
                also_in=also_in,
                total=len(problems),
                solved=sum(1 for slug in problems if slug in solved_slugs),
                starters_solved=sum(1 for slug in p.starters if slug in solved_slugs),
                level=mastery(p, solved_slugs, p_guesses, problems=problems),
                spotting=SpottingOut(
                    last3_correct=sum(1 for g in last3 if g.correct),
                    last3_total=len(last3),
                ),
            )
        )

    return PatternsOut(
        track=index.track,
        version=index.version,
        last_reviewed=index.last_reviewed,
        non_pattern=non_pattern_out,
        patterns=pattern_outs,
    )


@router.get("/mixed-review/{track}", response_model=MixedReviewOut)
def get_mixed_review(
    track: str,
    set_id: str | None = Query(default=None, alias="set"),
    timed: bool = False,
    seed: int | None = None,
    session: Session = Depends(get_session),
    user_id: str | None = Depends(optional_student),
) -> MixedReviewOut:
    """Build a 5-problem Mixed Review round from patterns the learner has started."""
    index = load_index(track)
    if index is None:
        raise HTTPException(404, "No patterns for this track")

    allowed_slugs: set[str] | None = None
    if set_id is not None:
        pf = load_sets(track)
        resolved_sets = resolved(track) if pf else {}
        if set_id not in resolved_sets:
            raise HTTPException(422, "Unknown set")
        allowed_slugs = {e.slug for e in resolved_sets[set_id]}

    rng = random.Random(seed) if seed is not None else random.Random()
    now = utcnow()

    live_questions = list(
        session.scalars(
            select(Question)
            .join(World, World.id == Question.world_id)
            .where(Question.citadel_id == track, World.status != "archived")
        ).all()
    )
    live_questions.sort(key=lambda q: (_DIFFICULTY_ORDER.get(q.difficulty, 99), q.lc, q.slug))

    progress_by_slug: dict[str, Progress] = {}
    if user_id:
        progress_by_slug = {
            p.question_slug: p
            for p in session.scalars(select(Progress).where(Progress.user_id == user_id))
        }

    started_set: set[str] = set()
    for q in live_questions:
        ptag = index.problems.get(q.slug)
        if ptag is None or ptag.pattern == index.non_pattern.id:
            continue
        prog = progress_by_slug.get(q.slug)
        if prog and prog.solved:
            started_set.add(ptag.pattern)

    ordered_patterns = sorted(index.patterns, key=lambda p: p.order)
    patterns_by_id = {p.id: p for p in ordered_patterns}
    started = [p.id for p in ordered_patterns if p.id in started_set]

    if len(started) < 2:
        return MixedReviewOut(
            ready=False,
            reason="Solve problems from at least 2 patterns first.",
            timed=timed,
            time_limit_seconds=None,
            items=[],
        )

    groups: dict[str, tuple[list[tuple[Question, ProblemTag]], list[tuple[Question, ProblemTag]], list[tuple[Question, ProblemTag]]]] = {
        pid: ([], [], []) for pid in started
    }
    for q in live_questions:
        ptag = index.problems.get(q.slug)
        if ptag is None or ptag.pattern not in started_set:
            continue
        if allowed_slugs is not None and q.slug not in allowed_slugs:
            continue
        if timed and q.difficulty not in ("Easy", "Medium"):
            continue
        prog = progress_by_slug.get(q.slug)
        due_list, unsolved_list, solved_list = groups[ptag.pattern]
        if is_review_due(prog, now):
            due_list.append((q, ptag))
        elif prog and prog.solved:
            solved_list.append((q, ptag))
        else:
            unsolved_list.append((q, ptag))

    rng.shuffle(started)
    picked: list[tuple[Question, ProblemTag]] = []
    picked_slugs: set[str] = set()
    idx = 0
    empty_streak = 0
    while len(picked) < 5 and empty_streak < len(started):
        pid = started[idx % len(started)]
        idx += 1
        due_list, unsolved_list, solved_list = groups[pid]
        candidates = (
            [item for item in due_list if item[0].slug not in picked_slugs]
            or [item for item in unsolved_list if item[0].slug not in picked_slugs]
            or [item for item in solved_list if item[0].slug not in picked_slugs]
        )
        if not candidates:
            empty_streak += 1
            continue
        empty_streak = 0
        chosen = rng.choice(candidates)
        picked.append(chosen)
        picked_slugs.add(chosen[0].slug)

    if len(picked) < 3:
        return MixedReviewOut(
            ready=False,
            reason="Not enough problems for a mixed round yet.",
            timed=timed,
            time_limit_seconds=None,
            items=[],
        )

    core_ids = [p.id for p in ordered_patterns if p.priority == "core"]
    items: list[MixedReviewItemOut] = []
    for q, ptag in picked:
        correct_id = ptag.pattern
        distractors: list[str] = []
        for cid in [*ptag.also, *started, *core_ids]:
            if cid == correct_id or cid == index.non_pattern.id or cid in distractors:
                continue
            if cid not in patterns_by_id:
                continue
            distractors.append(cid)
            if len(distractors) == 3:
                break
        choice_ids = [correct_id, *distractors]
        rng.shuffle(choice_ids)
        items.append(
            MixedReviewItemOut(
                slug=q.slug,
                title=q.title,
                lc=q.lc,
                difficulty=q.difficulty,
                choices=[PatternChoiceOut(id=cid, name=patterns_by_id[cid].name) for cid in choice_ids],
            )
        )

    return MixedReviewOut(
        ready=True,
        reason=None,
        timed=timed,
        time_limit_seconds=1200 if timed else None,
        items=items,
    )


@router.post("/mixed-review/{track}/guess", response_model=GuessOut)
def submit_pattern_guess(
    track: str,
    body: GuessIn,
    session: Session = Depends(get_session),
    user_id: str = Depends(require_student),
) -> GuessOut:
    """Record a learner's pattern guess and reveal the answer and lessons."""
    index = load_index(track)
    if index is None:
        raise HTTPException(404, "No patterns for this track")

    question = session.get(Question, body.slug)
    ptag = tag(track, body.slug)
    if question is None or question.citadel_id != track or ptag is None:
        raise HTTPException(404, "Unknown problem")

    patterns_by_id = {p.id: p for p in index.patterns}
    if body.guessed != "not-sure" and body.guessed not in patterns_by_id:
        raise HTTPException(422, "Unknown pattern")

    correct = body.guessed == ptag.pattern
    session.add(
        PatternGuess(
            user_id=user_id,
            question_slug=body.slug,
            pattern=ptag.pattern,
            guessed=body.guessed,
            correct=correct,
            timed=body.timed,
            elapsed_seconds=body.elapsed_seconds,
        )
    )
    session.commit()
    auto_dump(session)

    if ptag.pattern in patterns_by_id:
        pdef = patterns_by_id[ptag.pattern]
        pattern_out = PatternChoiceOut(id=pdef.id, name=pdef.name)
        lessons = list(pdef.lessons)
    else:
        pattern_out = PatternChoiceOut(id=index.non_pattern.id, name=index.non_pattern.name)
        lessons = []

    return GuessOut(
        correct=correct,
        pattern=pattern_out,
        also_patterns=list(ptag.also),
        lessons=lessons,
    )
