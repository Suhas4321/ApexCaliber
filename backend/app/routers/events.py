from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.auth import optional_student
from app.db import get_session
from app.models import LearningEvent
from app.schemas import EventIn

router = APIRouter(prefix="/api", tags=["events"])

EVENT_NAMES = {
    "path_picker_answered",
    "prep_set_viewed",
    "prep_set_picked",
    "prep_set_completed",
    "prep_level_up",
    "refresher_opened",
    "pattern_page_viewed",
    "pattern_level_reached",
    "mixed_review_started",
    "mixed_review_finished",
    "pattern_hints_toggled",
    "skip_check_taken",
    # WO-B03b lab UI (props are flat: lists are comma-joined strings, each value at most 120 chars)
    "docs_opened",
    "lifecycle_predicted",
    "pr_marks",
    "ladder_rung",
}


@router.post("/events", status_code=204)
def record_event(
    body: EventIn,
    session: Session = Depends(get_session),
    user_id: str | None = Depends(optional_student),
) -> Response:
    if body.name not in EVENT_NAMES:
        raise HTTPException(422, "Unknown event name")
    if len(body.props) > 12:
        raise HTTPException(422, "Too many event properties")
    for val in body.props.values():
        if isinstance(val, str) and len(val) > 120:
            raise HTTPException(422, "Event property value too long")

    if user_id is not None:
        session.add(LearningEvent(user_id=user_id, name=body.name, props=dict(body.props)))
        session.commit()
    return Response(status_code=204)
