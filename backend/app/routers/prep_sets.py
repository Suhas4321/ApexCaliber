import logging

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import optional_student, require_student
from app.db import get_session
from app.models import InterviewOutcome, Lesson, LessonProgress, PrepChoice, Progress, Question, utcnow
from app.schemas import (
    OutcomeIn,
    PrepChoiceIn,
    PrepChoiceOut,
    PrepSetItemOut,
    PrepSetOut,
    PrepSetsOut,
    RefresherOut,
)
from app.services import patterns
from app.services.backup_manager import auto_dump
from app.services.learning_paths import lesson_aliases
from app.services.prep_sets import load_sets, resolved
from app.services.progress_service import is_review_due

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["prep-sets"])


def _build_prep_sets(track: str, session: Session, user_id: str | None) -> PrepSetsOut:
    pf = load_sets(track)
    if pf is None:
        raise HTTPException(404, "No interview sets for this track")

    resolved_sets = resolved(track)
    all_slugs = {e.slug for entries in resolved_sets.values() for e in entries}

    questions_by_slug = (
        {q.slug: q for q in session.scalars(select(Question).where(Question.slug.in_(all_slugs)))}
        if all_slugs else {}
    )
    progress_by_slug = (
        {
            p.question_slug: p
            for p in session.scalars(
                select(Progress).where(Progress.user_id == user_id, Progress.question_slug.in_(all_slugs))
            )
        }
        if user_id and all_slugs else {}
    )

    aliases = lesson_aliases(session)
    refresher_ids = {
        aliases.get(e.refresher, e.refresher)
        for entries in resolved_sets.values()
        for e in entries
        if e.refresher
    }
    lessons_by_id = (
        {l.id: l for l in session.scalars(select(Lesson).where(Lesson.id.in_(refresher_ids)))}
        if refresher_ids else {}
    )
    lesson_progress_by_id = (
        {
            lp.lesson_id: lp
            for lp in session.scalars(
                select(LessonProgress).where(
                    LessonProgress.user_id == user_id,
                    LessonProgress.lesson_id.in_(refresher_ids),
                )
            )
        }
        if user_id and refresher_ids else {}
    )

    choice_row = session.get(PrepChoice, (user_id, track)) if user_id else None
    hide_hints = choice_row.hide_hints if choice_row is not None else True
    now = utcnow()

    set_outs: list[PrepSetOut] = []
    for s in pf.sets:
        items: list[PrepSetItemOut] = []
        counts = {"Easy": 0, "Medium": 0, "Hard": 0}
        pos = 0
        for entry in resolved_sets[s.id]:
            q = questions_by_slug.get(entry.slug)
            if q is None:
                log.warning("prep set %s/%s references missing question %s", track, s.id, entry.slug)
                continue
            pos += 1
            counts[q.difficulty] = counts.get(q.difficulty, 0) + 1
            prog = progress_by_slug.get(q.slug)
            is_solved = bool(prog and prog.solved)
            due = is_review_due(prog, now)

            if not is_solved and hide_hints:
                pat, also = None, None
            else:
                ptag = patterns.tag(track, q.slug)
                pat = ptag.pattern if ptag else None
                also = list(ptag.also) if ptag else []

            ref_out = None
            if entry.refresher:
                target_id = aliases.get(entry.refresher, entry.refresher)
                lesson = lessons_by_id.get(target_id)
                if lesson is not None:
                    lp = lesson_progress_by_id.get(target_id)
                    ref_out = RefresherOut(id=lesson.id, title=lesson.title, mastered=bool(lp and lp.mastered))

            items.append(
                PrepSetItemOut(
                    position=pos,
                    slug=q.slug,
                    title=q.title,
                    lc=q.lc,
                    difficulty=q.difficulty,
                    pass_=entry.pass_,
                    solved=is_solved,
                    review_due=due,
                    pattern=pat,
                    also_patterns=also,
                    refresher=ref_out,
                )
            )

        solved_count = sum(1 for it in items if it.solved)
        due_count = sum(1 for it in items if it.review_due)
        set_outs.append(
            PrepSetOut(
                id=s.id,
                title=s.title,
                blurb=s.blurb,
                extends=s.extends,
                size=s.size,
                counts=counts,
                solved=solved_count,
                review_due=due_count,
                complete=solved_count == len(items),
                items=items,
            )
        )

    outcome_prompt = None
    if user_id and choice_row is not None:
        chosen = next((st for st in set_outs if st.id == choice_row.set_id), None)
        if chosen is not None and chosen.complete:
            answered = session.get(InterviewOutcome, (user_id, track, choice_row.set_id))
            if answered is None:
                outcome_prompt = choice_row.set_id

    choice_out = (
        PrepChoiceOut(
            set_id=choice_row.set_id,
            interview_window=choice_row.interview_window,
            hours_per_day=choice_row.hours_per_day,
            hide_hints=choice_row.hide_hints,
            started_at=choice_row.started_at,
        )
        if choice_row is not None else None
    )

    return PrepSetsOut(
        track=pf.track,
        version=pf.version,
        last_reviewed=pf.last_reviewed.isoformat(),
        pass_names=pf.pass_names,
        choice=choice_out,
        outcome_prompt=outcome_prompt,
        sets=set_outs,
    )


@router.get("/prep-sets/{track}", response_model=PrepSetsOut)
def get_prep_sets(
    track: str,
    session: Session = Depends(get_session),
    user_id: str | None = Depends(optional_student),
) -> PrepSetsOut:
    return _build_prep_sets(track, session, user_id)


@router.put("/prep-sets/{track}/choice", response_model=PrepSetsOut)
def put_prep_choice(
    track: str,
    body: PrepChoiceIn,
    session: Session = Depends(get_session),
    user_id: str = Depends(require_student),
) -> PrepSetsOut:
    pf = load_sets(track)
    if pf is None:
        raise HTTPException(404, "No interview sets for this track")
    if body.set_id not in {s.id for s in pf.sets}:
        raise HTTPException(422, "Unknown set")

    row = session.get(PrepChoice, (user_id, track))
    if row is None:
        row = PrepChoice(
            user_id=user_id,
            track=track,
            set_id=body.set_id,
            interview_window=body.interview_window,
            hours_per_day=body.hours_per_day,
            hide_hints=body.hide_hints,
        )
        session.add(row)
    else:
        row.set_id = body.set_id
        row.interview_window = body.interview_window
        row.hours_per_day = body.hours_per_day
        row.hide_hints = body.hide_hints
    session.commit()
    auto_dump(session)
    return _build_prep_sets(track, session, user_id)


@router.post("/prep-sets/{track}/outcome", status_code=204)
def post_prep_outcome(
    track: str,
    body: OutcomeIn,
    session: Session = Depends(get_session),
    user_id: str = Depends(require_student),
) -> Response:
    pf = load_sets(track)
    if pf is None:
        raise HTTPException(404, "No interview sets for this track")
    if body.set_id not in {s.id for s in pf.sets}:
        raise HTTPException(422, "Unknown set")
    if body.result is not None and body.had_interview != "yes":
        raise HTTPException(422, "result is only valid when had_interview is 'yes'")

    set_slugs = [e.slug for e in resolved(track)[body.set_id]]
    existing_slugs = set(session.scalars(select(Question.slug).where(Question.slug.in_(set_slugs)))) if set_slugs else set()
    solved_slugs = (
        set(
            session.scalars(
                select(Progress.question_slug).where(
                    Progress.user_id == user_id,
                    Progress.question_slug.in_(existing_slugs),
                    Progress.solved.is_(True),
                )
            )
        )
        if existing_slugs else set()
    )
    if len(solved_slugs) < len(existing_slugs):
        raise HTTPException(409, "Set not complete")

    row = session.get(InterviewOutcome, (user_id, track, body.set_id))
    if row is None:
        row = InterviewOutcome(
            user_id=user_id,
            track=track,
            set_id=body.set_id,
            had_interview=body.had_interview,
            result=body.result,
            note=body.note,
        )
        session.add(row)
    else:
        row.had_interview = body.had_interview
        row.result = body.result
        row.note = body.note
        row.answered_at = utcnow()
    session.commit()
    auto_dump(session)
    return Response(status_code=204)
