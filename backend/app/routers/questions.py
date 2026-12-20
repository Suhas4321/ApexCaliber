from copy import deepcopy
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content_schema import lab_slots
from app.db import get_session
from app.auth import optional_student, require_student
from app.config import settings
from app.models import Draft, PitchNote, Progress, Question, Submission, World, utcnow
from app.routers.private import is_owner
from app.runner.dispatcher import dispatch_run
from app.runner.python_runner import run_python
from app.schemas import (
    CoachIn,
    CoachOut,
    ConfidenceIn,
    DraftIn,
    PitchIn,
    PitchOut,
    ProgressOut,
    ProgressPatch,
    QuestionDetail,
    BrowserRunIn,
    BrowserRunOut,
    RunIn,
    RunOut,
)
from app.services import ai_coach
from app.services.backup_manager import auto_dump
from app.services.content_loader import is_archived_question
from app.services.curriculum import lab_context_for
from app.services.progress_service import get_or_create_progress, progress_out, question_summary, refresh_lab_mastery
from app.services.spaced_repetition import next_review_interval
from app.routers.learning import practice_lessons, required_lessons
from app.services.prep_sets import in_any_prep_set
from app.services.problem_lessons import problem_lessons, python_basics_started

router = APIRouter(prefix="/api/questions", tags=["questions"])


def _question(session: Session, slug: str, user_id: str | None) -> Question:
    """The question, or 404 if it doesn't exist or sits in an archived world the caller doesn't own."""
    question = session.get(Question, slug)
    if question is None or (session.get(World, question.world_id).status == "archived" and not is_owner(session, user_id)):
        raise HTTPException(404, f"unknown question {slug!r}")
    return question


def _content(question: Question) -> dict:
    if question.content is None:
        raise HTTPException(409, f"{question.title} has no deep content yet")
    return question.content


def _build_lab_view(content: dict, solved: bool) -> dict | None:
    lab = content.get("lab")
    if not lab:
        return None
    kind = content.get("kind", "build")
    scenarios = []
    for sc in lab.get("scenarios", []):
        if sc.get("hidden"):
            scenarios.append({"name": sc["name"], "hidden": True})
        else:
            scenarios.append({**sc, "hidden": False})
    slots = (
        [{"id": sid, "index": idx} for idx, sid in enumerate(lab_slots(content.get("starter_code", "")))]
        if kind == "build"
        else []
    )
    view = {
        "kind": kind,
        "domain": lab["domain"],
        "fixtures": list(lab.get("fixtures") or []),
        "scenarios": scenarios,
        "rules": list(lab.get("rules") or []),
        "slots": slots,
        "bugs": list(content.get("bugs") or []) if (kind == "review" and solved) else None,
    }
    if kind == "review" and content.get("review"):
        view["base_code"] = content["review"]["base_code"]
    return view


def _sanitize_lab_content(content: dict | None, lab_view: dict | None, solved: bool) -> dict | None:
    if content is None or lab_view is None:
        return content
    out = deepcopy(content)
    if out.get("kind", "build") == "review" and not solved:
        out.pop("bugs", None)
    if "lab" in out:
        out["lab"]["scenarios"] = lab_view["scenarios"]
    return out


class _QuestionDetailOut(QuestionDetail):
    archived: dict[str, Any] | None = None


@router.get("/{slug}", response_model=_QuestionDetailOut)
def get_question(slug: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    question = _question(session, slug, user_id)
    world = session.get(World, question.world_id)
    now = utcnow()
    visible = select(Question).join(World, World.id == Question.world_id)
    if not is_owner(session, user_id):
        visible = visible.where(World.status != "archived")
    visible_rows = session.scalars(visible.order_by(Question.world_id, Question.position)).all()
    ordered = [q.slug for q in visible_rows if not is_archived_question(q)]
    archived_info = deepcopy(question.content.get("archived")) if isinstance(question.content, dict) and question.content.get("archived") else None
    if archived_info is not None:
        prev_slug = None
        next_slug = None
    else:
        idx = ordered.index(slug)
        prev_slug = ordered[idx - 1] if idx > 0 else None
        next_slug = ordered[idx + 1] if idx + 1 < len(ordered) else None
    pitch = session.get(PitchNote, (user_id, slug)) if user_id else None
    drafts = {d.target: d.code for d in session.scalars(select(Draft).where(Draft.user_id == (user_id or ""), Draft.question_slug == slug))}
    progress = session.get(Progress, (user_id, slug)) if user_id else None
    summary = question_summary(question, progress, now)
    is_lab = (question.runner_type or (question.content or {}).get("runner_type")) == "fastapi_lab" and (question.content or {}).get("lab") is not None
    solved = bool(progress and progress.solved)
    lab_view = _build_lab_view(question.content, solved) if is_lab and question.content else None
    lab_context = lab_context_for(session, slug) if is_lab else None
    content_out = _sanitize_lab_content(question.content, lab_view, solved)
    if isinstance(content_out, dict) and content_out.get("hidden_seeds"):
        content_out = {k: v for k, v in content_out.items() if k != "hidden_seeds"}  # graded on the server only
    world_total = sum(1 for q in world.questions if not is_archived_question(q))
    return _QuestionDetailOut(
        **summary.model_dump(),
        world_name=world.name,
        world_total=world_total,
        content=content_out,
        pitch=PitchOut.model_validate(pitch, from_attributes=True) if pitch else PitchOut(),
        drafts=drafts,
        prev_slug=prev_slug,
        next_slug=next_slug,
        required_lessons=required_lessons(session, slug, user_id),
        python_lessons=practice_lessons(session, slug),
        lesson_tags=problem_lessons(session, slug, user_id) if question.citadel_id == "dsa" else [],
        python_basics_started=python_basics_started(session, user_id) if question.citadel_id == "dsa" else True,
        lab_view=lab_view,
        lab_context=lab_context,
        archived=archived_info,
    )


def _target_spec(content: dict, target: str) -> tuple[dict, list[dict], str, int]:
    """Returns (function spec, tests, reference solution, default trace index) for a target."""
    if target == "main":
        return content["function"], content["tests"], content["solution"]["code"], content["visualize_test"]
    i = int(target.split(":")[1])
    drills = content.get("drills", [])
    if i >= len(drills):
        raise HTTPException(404, f"drill {i} does not exist")
    d = drills[i]
    return d["function"], d["tests"], d["solution"], 0


def _require_lessons(session: Session, question: Question, slug: str, user_id: str) -> None:
    required = required_lessons(session, slug, user_id)
    old_progress = session.get(Progress, (user_id, slug))
    if question.citadel_id == "dsa":
        return  # Owner decision (18 Dec 2026): DSA lessons are offered on the question page, never required.
    if required and not all(item["mastered"] for item in required) and not (old_progress and old_progress.solved) \
            and not in_any_prep_set(question.citadel_id, slug):
        # Owner decision (11 Dec 2026): lessons are offered, never required, for interview-set problems.
        raise HTTPException(409, "Complete the linked concept lessons before this challenge")


def _record_run(session: Session, slug: str, user_id: str, target: str, code: str, language: str,
                passed: bool, passed_count: int, total_count: int, custom: bool):
    """Save the draft and, for a run on the tests (not on custom input), the submission and the
    progress. Shared by server runs and browser runs. Returns (progress, unlocked lesson ids)."""
    _save_draft(session, slug, target, code, user_id)
    progress = get_or_create_progress(session, slug, user_id)
    unlocked_lessons: list[str] = []
    if not custom:
        session.add(Submission(
            user_id=user_id, question_slug=slug, target=target, language=language, code=code,
            passed=passed, passed_count=passed_count, total_count=total_count,
        ))
        if target == "main":
            if getattr(progress, "first_try_pass", None) is None and not progress.solved:
                progress.first_try_pass = passed and (progress.attempts or 0) == 0
            progress.attempts = (progress.attempts or 0) + 1
            if passed:
                now = utcnow()
                first_solve = not progress.solved
                if first_solve:
                    progress.solved_at = now
                progress.solved = True
                progress.last_practiced_at = now
                if first_solve:
                    session.flush()
                    unlocked_lessons = refresh_lab_mastery(session, user_id, slug)
        elif passed:
            i = int(target.split(":")[1])
            progress.drills_passed = sorted(set(progress.drills_passed or []) | {i})
    session.commit()
    auto_dump(session)
    return progress, unlocked_lessons


BROWSER_RUNNERS = frozenset({"python_trace", "python_practical"})
BROWSER_LANGUAGE = "py-browser"  # marks a browser run in Submission.language, no schema change


@router.post("/{slug}/browser-run", response_model=BrowserRunOut)
def record_browser_run(slug: str, body: BrowserRunIn, session: Session = Depends(get_session),
                       user_id: str = Depends(require_student)):
    """Record a run the browser runner (Pyodide, Phase 4) did. Paused on the hosted site
    because no learner code runs on the server. The counts are the browser's: a pass here marks
    the practice done but proves nothing that matters, same as any client-side check."""
    if settings.app_mode == "hosted":
        # Paused with the server runner until the owner turns the browser runner on there:
        # otherwise anyone could post a pass for a question they never ran.
        raise HTTPException(503, "Code execution is unavailable until isolated runners are deployed")
    question = _question(session, slug, user_id)
    _require_lessons(session, question, slug, user_id)
    content = _content(question)
    runner_type = question.runner_type or content.get("runner_type", "python_trace")
    if runner_type not in BROWSER_RUNNERS:
        raise HTTPException(400, f"{runner_type} questions run on the server")
    _, tests, _, _ = _target_spec(content, body.target)
    stopped_early = body.compile_error or (body.fatal_error and body.total_count == 0)
    if not body.custom and not stopped_early and body.total_count != len(tests):
        raise HTTPException(422, f"expected {len(tests)} test results, got {body.total_count}")
    if body.passed_count > body.total_count:
        raise HTTPException(422, "passed_count is larger than total_count")
    passed = not body.compile_error and body.total_count > 0 and body.passed_count == body.total_count
    progress, unlocked = _record_run(session, slug, user_id, body.target, body.code, BROWSER_LANGUAGE,
                                     passed, body.passed_count, body.total_count, custom=body.custom)
    return BrowserRunOut(progress=progress_out(progress), unlocked_lessons=unlocked)


def _save_draft(session: Session, slug: str, target: str, code: str, user_id: str) -> None:
    draft = session.get(Draft, (user_id, slug, target)) or Draft(user_id=user_id, question_slug=slug, target=target)
    draft.code = code
    session.add(draft)


@router.post("/{slug}/run", response_model=RunOut)
def run_code(slug: str, body: RunIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    if settings.app_mode == "hosted":
        raise HTTPException(503, "Code execution is unavailable until isolated runners are deployed")
    question = _question(session, slug, user_id)
    _require_lessons(session, question, slug, user_id)
    content = _content(question)
    spec, tests, reference, default_trace = _target_spec(content, body.target)
    runner_type = question.runner_type or content.get("runner_type", "python_trace")

    if body.custom_args is not None:
        # Custom input: get the expected output by running the reference solution first.
        ref = dispatch_run(
            runner_type=runner_type,
            code=reference,
            content=content,
            spec=spec,
            tests=[{"args": body.custom_args, "expected": None}],
            reference_code=reference,
            visualize=False,
        )
        first = ref["results"][0] if ref["results"] else None
        if ref.get("compile_error") or first is None or first["error"]:
            err = (first or {}).get("error") or ref.get("compile_error") or {}
            raise HTTPException(400, f"invalid custom input: {err.get('message', 'reference solution failed')}")
        tests = [{"args": body.custom_args, "expected": first["actual"]}]
        trace_index = 0
    else:
        trace_index = body.trace_test_index if body.trace_test_index is not None else default_trace

    # Hidden datasets grade the main problem only: not a drill, not a custom input.
    run_content = content if (body.target == "main" and body.custom_args is None) \
        else {k: v for k, v in content.items() if k != "hidden_seeds"}
    result = dispatch_run(
        runner_type=runner_type,
        code=body.code,
        content=run_content,
        spec=spec,
        tests=tests,
        reference_code=reference,
        trace_test_index=trace_index,
        visualize=body.visualize,
        max_steps=200,
        auto_first_failure=(body.trace_test_index is None and body.custom_args is None),
        scale=({**content["scale"], "reference": reference}
               if content.get("scale") and body.target == "main" and body.custom_args is None else None),
    )
    results = result["results"]
    if runner_type == "fastapi_lab" and content.get("lab"):
        hidden_indices = {i for i, sc in enumerate(content["lab"].get("scenarios", [])) if sc.get("hidden")}
        for r in results:
            if r.get("index") in hidden_indices:
                r["http"] = []
    passed_count = sum(r["passed"] for r in results)
    passed = result["compile_error"] is None and passed_count == len(results) and bool(results)

    progress, unlocked_lessons = _record_run(session, slug, user_id, body.target, body.code, body.language,
                                             passed, passed_count, len(results), custom=body.custom_args is not None)

    return RunOut(
        target=body.target, passed=passed, passed_count=passed_count, total_count=len(results),
        compile_error=result["compile_error"], fatal_error=result.get("fatal_error"),
        results=results, trace=result["trace"], progress=progress_out(progress),
        custom=body.custom_args is not None,
        scale=result.get("scale"),
        unlocked_lessons=unlocked_lessons,
    )


@router.put("/{slug}/draft", status_code=204)
def save_draft(slug: str, body: DraftIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    _question(session, slug, user_id)
    _save_draft(session, slug, body.target, body.code, user_id)
    session.commit()


@router.patch("/{slug}/progress", response_model=ProgressOut)
def patch_progress(slug: str, body: ProgressPatch, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    _question(session, slug, user_id)
    progress = get_or_create_progress(session, slug, user_id)
    for field, value in body.model_dump(exclude_none=True).items():
        if field == "hints_used":
            value = max(progress.hints_used or 0, value)
        setattr(progress, field, value)
    session.commit()
    auto_dump(session)
    return progress_out(progress)


@router.post("/{slug}/confidence", response_model=ProgressOut)
def rate_confidence(slug: str, body: ConfidenceIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    _question(session, slug, user_id)
    progress = get_or_create_progress(session, slug, user_id)
    if not (progress.solved or progress.studied_solution):
        raise HTTPException(409, "solve the question (or study the solution) before rating it")
    is_review = progress.confidence is not None
    if is_review:
        progress.review_count = (progress.review_count or 0) + 1
    now = utcnow()
    progress.confidence = body.confidence
    progress.last_practiced_at = now
    progress.next_review_at = now + next_review_interval(body.confidence, progress.review_count or 0)
    session.commit()
    auto_dump(session)
    return progress_out(progress)


@router.put("/{slug}/pitch", response_model=PitchOut)
def save_pitch(slug: str, body: PitchIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    _question(session, slug, user_id)
    pitch = session.get(PitchNote, (user_id, slug)) or PitchNote(user_id=user_id, question_slug=slug)
    for field, value in body.model_dump().items():
        setattr(pitch, field, value)
    session.add(pitch)
    session.commit()
    auto_dump(session)
    return PitchOut.model_validate(pitch, from_attributes=True)


def _latest_main_code(session: Session, slug: str, user_id: str) -> str:
    """The learner's most recent passing solution, else their latest draft."""
    passing = session.scalars(
        select(Submission)
        .where(Submission.user_id == user_id, Submission.question_slug == slug, Submission.target == "main", Submission.passed)
        .order_by(Submission.created_at.desc())
    ).first()
    if passing:
        return passing.code
    draft = session.get(Draft, (user_id, slug, "main"))
    return draft.code if draft else ""


def _first_failure(question: Question, content: dict, code: str) -> str:
    """One-paragraph summary of how the learner's code currently does on the tests."""
    if not code.strip():
        return "The learner hasn't written any code yet."
    runner_type = question.runner_type or content.get("runner_type", "python_trace")
    result = dispatch_run(
        runner_type=runner_type,
        code=code,
        content=content,
        spec=content["function"],
        tests=content["tests"],
        reference_code=content["solution"]["code"],
        visualize=False,
    )
    if result.get("compile_error"):
        e = result["compile_error"]
        return f"It doesn't compile: {e['type']} on line {e.get('line')}: {e['message']}"
    if result.get("fatal_error"):
        return f"It crashed: {result['fatal_error']['message']}"
    for r in result["results"]:
        if not r["passed"]:
            args = content["tests"][r["index"]]["args"]
            if r["error"]:
                return (f"Test {r['index'] + 1} with input {args} raised {r['error']['type']} "
                        f"on line {r['error'].get('line')}: {r['error']['message']}")
            return f"Test {r['index'] + 1} with input {args}: expected {r['expected']}, got {r['actual']}."
    return f"All {len(result['results'])} tests pass. The learner wants to understand or improve it."


_DEMO_TRACE_CACHE: dict[str, dict] = {}


@router.get("/{slug}/demo-trace")
def get_demo_trace(slug: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    """Returns a cached execution trace of the reference solution on the default visualize_test."""
    if settings.app_mode == "hosted":
        raise HTTPException(503, "Execution traces are unavailable until isolated runners are deployed")
    question = _question(session, slug, user_id)
    if slug in _DEMO_TRACE_CACHE:
        return _DEMO_TRACE_CACHE[slug]
    content = _content(question)
    runner_type = question.runner_type or content.get("runner_type", "python_trace")
    spec = content["function"]
    tests = content["tests"]
    trace_index = content.get("visualize_test", 0)
    result = dispatch_run(
        runner_type=runner_type,
        code=content["solution"]["code"],
        content=content,
        spec=spec,
        tests=tests,
        reference_code=content["solution"]["code"],
        trace_test_index=trace_index,
        visualize=True,
    )
    payload = {
        "slug": slug,
        "test_index": trace_index,
        "trace": result.get("trace"),
    }
    if result.get("trace"):
        _DEMO_TRACE_CACHE[slug] = payload
    return payload


@router.post("/{slug}/ask-coach", response_model=CoachOut)
def ask_coach(slug: str, body: CoachIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    if settings.app_mode == "hosted":
        raise HTTPException(503, "AI coach is unavailable until usage limits are deployed")
    question = _question(session, slug, user_id)
    content = _content(question)
    out = CoachOut(enabled=ai_coach.provider() is not None,
                   fallback_hints=content["hints"], fallback_script=content["pitch_script"])
    if not out.enabled:
        return out
    try:
        if body.mode == "hint":
            prompt = ai_coach.hint_prompt(content, question.title, body.code, _first_failure(question, content, body.code))
            out.reply = ai_coach.ask(ai_coach.HINT_SYSTEM, prompt)
        else:
            pitch = (body.pitch or PitchIn()).model_dump()
            code = _latest_main_code(session, slug, user_id) or body.code
            out.reply = ai_coach.ask(ai_coach.PITCH_SYSTEM, ai_coach.pitch_prompt(content, question.title, code, pitch))
    except ai_coach.CoachError as exc:
        out.error = str(exc)
    return out
