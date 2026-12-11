from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import optional_student
from app.db import get_session
from app.models import Progress, Question, World
from app.schemas import NonPatternOut, PatternOut, PatternsOut
from app.services.patterns import load_index

router = APIRouter(prefix="/api", tags=["patterns"])

_DIFFICULTY_ORDER = {"Easy": 0, "Medium": 1, "Hard": 2}


@router.get("/patterns/{track}", response_model=PatternsOut)
def list_patterns(
    track: str,
    session: Session = Depends(get_session),
    user_id: str | None = Depends(optional_student),
) -> PatternsOut:
    """Return all patterns for a track with live problem lists and user solve counts."""
    index = load_index(track)
    if index is None:
        raise HTTPException(404, "No patterns for this track")

    live_questions = session.scalars(
        select(Question)
        .join(World, World.id == Question.world_id)
        .where(Question.citadel_id == track, World.status != "archived")
    ).all()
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
    if user_id:
        solved_slugs = set(
            session.scalars(
                select(Progress.question_slug).where(
                    Progress.user_id == user_id,
                    Progress.solved.is_(True),
                )
            )
        )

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
            )
        )

    return PatternsOut(
        track=index.track,
        version=index.version,
        last_reviewed=index.last_reviewed,
        non_pattern=non_pattern_out,
        patterns=pattern_outs,
    )
