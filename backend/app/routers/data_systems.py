"""Read-only data-systems views (WO-D02): paces, patterns and the DDIA 2E chapter map.

Progress comes from the existing per-lesson progress rows; nothing here writes. Hosted mode: reads work (there is no lab gate to apply).
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import optional_student
from app.db import get_session
from app.schemas import DsChapterOut, DsPaceOut, DsPaceSummaryOut, DsPatternOut, DsPatternSummaryOut
from app.services.data_systems import PACE_TITLES, Views, load_patterns

router = APIRouter(prefix="/api/data-systems", tags=["data-systems"])


def _views(session: Session, user_id: str | None) -> Views:
    return Views(session, user_id)


@router.get("/paces", response_model=list[DsPaceSummaryOut])
def paces(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    v = _views(session, user_id)
    return [v.pace_summary(p) for p in PACE_TITLES]


@router.get("/paces/{pace_id}", response_model=DsPaceOut)
def pace(pace_id: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    if pace_id not in PACE_TITLES:
        raise HTTPException(404, "Unknown pace")
    return _views(session, user_id).pace(pace_id)


@router.get("/patterns", response_model=list[DsPatternSummaryOut])
def patterns(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    v = _views(session, user_id)
    return [v.pattern_summary(p) for p in sorted(load_patterns().patterns, key=lambda x: x.order)]


@router.get("/patterns/{pattern_id}", response_model=DsPatternOut)
def pattern(pattern_id: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    row = next((p for p in load_patterns().patterns if p.id == pattern_id), None)
    if row is None:
        raise HTTPException(404, "Unknown pattern")
    return _views(session, user_id).pattern(row)


@router.get("/chapters", response_model=list[DsChapterOut])
def chapters(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    return _views(session, user_id).chapters()
