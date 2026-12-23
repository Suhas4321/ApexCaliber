"""Draw it yourself: design questions, and the learner's own drawing for each."""

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import optional_student, require_student
from app.curriculum_schema import DesignBoard
from app.db import get_session
from app.models import StudentBoard, utcnow
from app.schemas import MAX_BOARD_BYTES, BoardElement, BoardOut, BoardSavedOut, BoardSaveIn, BoardSummaryOut
from app.services.backup_manager import auto_dump
from app.services.boards import load_boards

router = APIRouter(prefix="/api/boards", tags=["boards"])


def _board(board_id: str) -> DesignBoard:
    board = load_boards().get(board_id)
    if board is None:
        raise HTTPException(404, "No such design question")
    return board


def _saved(row: StudentBoard) -> BoardSavedOut:
    return BoardSavedOut.model_validate(row, from_attributes=True)


@router.get("", response_model=list[BoardSummaryOut])
def list_boards(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    rows = session.execute(select(StudentBoard.board_id, StudentBoard.opened_at).where(StudentBoard.user_id == user_id)).all() if user_id else []
    opened = {board_id: opened_at for board_id, opened_at in rows}
    return [BoardSummaryOut(id=b.id, title=b.title, question=b.question, lesson=b.lesson,
                            started=b.id in opened, answered=opened.get(b.id) is not None)
            for b in load_boards().values()]


@router.get("/{board_id}", response_model=BoardOut)
def get_board(board_id: str, session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)):
    board = _board(board_id)
    row = session.get(StudentBoard, (user_id, board_id)) if user_id else None
    return BoardOut(**board.model_dump(by_alias=True, exclude_none=True), saved=_saved(row) if row else None)


def _elements(scene: list[BoardElement] | None) -> list[dict] | None:
    if scene is None:
        return None
    elements = [e.model_dump() for e in scene]
    if len(json.dumps(elements, ensure_ascii=False).encode()) > MAX_BOARD_BYTES:
        raise HTTPException(413, "This drawing is too big to save")
    return elements


def _save(session: Session, user_id: str, board_id: str, body: BoardSaveIn, scene: list[dict] | None,
          first_scene: list[dict] | None) -> StudentBoard:
    row = session.get(StudentBoard, (user_id, board_id))
    if row is None:
        row = StudentBoard(user_id=user_id, board_id=board_id, points=[])
        session.add(row)
    if scene is not None:
        row.scene = scene
    if body.points is not None:
        row.points = sorted(set(body.points))
    if body.answered and row.opened_at is None:
        row.opened_at = utcnow()
    if first_scene and row.first_scene is None:
        row.first_scene = first_scene
    row.updated_at = utcnow()
    session.commit()
    return row


@router.put("/{board_id}", response_model=BoardSavedOut)
def save_board(board_id: str, body: BoardSaveIn, session: Session = Depends(get_session), user_id: str = Depends(require_student)):
    """The newest save wins, like code drafts. Fields left out stay as they are."""
    board = _board(board_id)
    if body.points and not all(0 <= p < len(board.points) for p in body.points):
        raise HTTPException(422, "Unknown point")
    scene, first_scene = _elements(body.scene), _elements(body.first_scene)
    try:
        row = _save(session, user_id, board_id, body, scene, first_scene)
    except IntegrityError:
        # Two first saves at the same moment: the other one made the row, so change that one.
        session.rollback()
        row = _save(session, user_id, board_id, body, scene, first_scene)
    if body.answered or body.points is not None:
        auto_dump(session)  # not for every stroke
    return _saved(row)
