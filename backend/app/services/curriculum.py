"""Read curriculum v3 lessons from content/<track>/ (PEDAGOGY_GUIDE § 2).

content/<track>/track.yaml lists the track's modules; each module folder holds one
<slug>.lesson.yaml per lesson. Everything is validated by app.curriculum_schema before it can be seeded.
"""

import json
from dataclasses import dataclass
from pathlib import Path

import yaml
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.curriculum_schema import LessonV3, TrackFile, TrackModule
from app.models import Lesson


@dataclass
class ModuleContent:
    citadel_id: str
    module: TrackModule
    lessons: list[LessonV3]


def read_curriculum(content_dir: Path) -> list[ModuleContent]:
    """Every v3 module, in track order. Raises ValueError naming the file on any broken rule."""
    out: list[ModuleContent] = []
    seen: dict[str, Path] = {}
    for track_path in sorted(content_dir.glob("*/track.yaml")):
        track = TrackFile.model_validate(yaml.safe_load(track_path.read_text()))
        if track.track != track_path.parent.name:
            raise ValueError(f"{track_path}: track {track.track!r} does not match its folder")
        for module in track.modules:
            folder = track_path.parent / module.folder
            if not folder.is_dir():
                raise ValueError(f"{track_path}: module folder {module.folder!r} is missing")
            lessons: list[LessonV3] = []
            for path in sorted(folder.glob("*.lesson.yaml")):
                try:
                    lesson = LessonV3.model_validate(yaml.safe_load(path.read_text()))
                except Exception as exc:  # name the file, keep pydantic's detail
                    raise ValueError(f"{path}: {exc}") from exc
                if lesson.worked_scenario is not None:
                    lesson.worked_scenario._trace = _read_trace(path)
                if lesson.track != track.track or lesson.module != module.id:
                    raise ValueError(f"{path}: track/module {lesson.track}/{lesson.module} do not match {track.track}/{module.id}")
                if lesson.id in seen:
                    raise ValueError(f"{path}: duplicate lesson id {lesson.id} (also in {seen[lesson.id]})")
                seen[lesson.id] = path
                lessons.append(lesson)
            if not lessons:
                raise ValueError(f"{folder}: module has no lessons")
            positions = [lesson.position for lesson in lessons]
            if len(positions) != len(set(positions)):
                raise ValueError(f"{folder}: two lessons share a position")
            lessons.sort(key=lambda lesson: lesson.position)
            out.append(ModuleContent(track.citadel_id, module, lessons))
    return out


def trace_path(lesson_path: Path) -> Path:
    """content/<track>/<module>/<slug>.lesson.yaml -> <slug>.trace.json beside it."""
    return lesson_path.with_name(lesson_path.name.removesuffix(".lesson.yaml") + ".trace.json")


def _read_trace(lesson_path: Path) -> dict:
    """The worked scenario's trace, generated at build time (scripts/build_lesson_traces.py)."""
    path = trace_path(lesson_path)
    if not path.exists():
        raise ValueError(f"{lesson_path}: {path.name} is missing; run scripts/build_lesson_traces.py")
    try:
        trace = json.loads(path.read_text())
    except json.JSONDecodeError as exc:
        raise ValueError(f"{path}: not valid JSON ({exc})") from exc
    if not isinstance(trace, dict) or not isinstance(trace.get("steps"), list):
        raise ValueError(f"{path}: a trace needs a steps list")
    return trace


def unswitched_plan_lessons(content_dir: Path) -> dict[str, set[str]]:
    """Per-track lesson ids planned in plan.yaml whose module is not yet in track.yaml."""
    out: dict[str, set[str]] = {}
    for plan_path in sorted(content_dir.glob("*/plan.yaml")):
        track_dir = plan_path.parent
        track_path = track_dir / "track.yaml"
        live_modules = (
            {m.id for m in TrackFile.model_validate(yaml.safe_load(track_path.read_text())).modules}
            if track_path.exists() else set()
        )
        plan = yaml.safe_load(plan_path.read_text()) or {}
        pending = {
            lesson["id"]
            for module in plan.get("modules", [])
            if module.get("id") not in live_modules
            for lesson in module.get("lessons", [])
        }
        if pending:
            out[track_dir.name] = pending
    return out


def lesson_content(lesson: LessonV3) -> dict:
    """The JSON stored in lessons.content. `checks` keeps the legacy shape so the check endpoint works unchanged."""
    body = lesson.model_dump(by_alias=True, exclude_none=True,
                             exclude={"id", "track", "module", "title", "summary", "position", "prereqs",
                                      "format"})
    body["format"] = "v3"  # the renderer's key; v3.1 is v3 plus the two scenario blocks
    if lesson.format == "v3.1":
        body["format_version"] = "3.1"
    if lesson.worked_scenario is not None:
        body["worked_scenario"]["trace"] = lesson.worked_scenario._trace
    if lesson.practice_scenario is not None:
        body["practice_scenario"].pop("solution", None)  # the learner writes their own
    return body


def lab_index(session: Session) -> dict[str, list[Lesson]]:
    """Map transfer lab slug -> lessons whose practice.labs.transfer names that slug."""
    index: dict[str, list[Lesson]] = {}
    for lesson in session.scalars(select(Lesson).order_by(Lesson.module_id, Lesson.position)):
        practice = (lesson.content or {}).get("practice")
        labs = practice.get("labs") if isinstance(practice, dict) else None
        if isinstance(labs, dict) and labs.get("transfer"):
            index.setdefault(labs["transfer"], []).append(lesson)
    return index


def lab_context_for(session: Session, slug: str) -> dict | None:
    """Return `{lesson_id, role, docs_card}` for a transfer or review lab slug, or None."""
    for lesson in session.scalars(select(Lesson).order_by(Lesson.module_id, Lesson.position)):
        content = lesson.content or {}
        practice = content.get("practice")
        labs = practice.get("labs") if isinstance(practice, dict) else None
        if not isinstance(labs, dict):
            continue
        if labs.get("transfer") == slug:
            return {"lesson_id": lesson.id, "role": "transfer", "docs_card": content.get("docs_card")}
        if labs.get("review") == slug:
            return {"lesson_id": lesson.id, "role": "review", "docs_card": content.get("docs_card")}
    return None
