"""Design questions to draw: content/<track>/boards/<id>.board.yaml. Read-only, cached per process."""
from functools import lru_cache
from pathlib import Path

import yaml

from app.config import settings
from app.curriculum_schema import DesignBoard


def read_boards(content_dir: Path) -> dict[str, DesignBoard]:
    """Every board by id. Raises ValueError naming the file on any broken rule."""
    out: dict[str, DesignBoard] = {}
    for path in sorted(content_dir.glob("*/boards/*.board.yaml")):
        try:
            board = DesignBoard.model_validate(yaml.safe_load(path.read_text()))
        except Exception as exc:  # name the file, keep pydantic's detail
            raise ValueError(f"{path}: {exc}") from exc
        if path.name != f"{board.id}.board.yaml":
            raise ValueError(f"{path}: id {board.id!r} does not match the file name")
        if board.id in out:
            raise ValueError(f"{path}: duplicate board id {board.id}")
        out[board.id] = board
    return out


@lru_cache
def load_boards() -> dict[str, DesignBoard]:
    return read_boards(settings.content_dir)


def board_for_lesson(lesson_id: str) -> DesignBoard | None:
    return next((b for b in load_boards().values() if b.lesson == lesson_id), None)
