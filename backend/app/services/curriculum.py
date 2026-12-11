"""Read curriculum v3 lessons from content/<track>/ (PEDAGOGY_GUIDE § 2).

content/<track>/track.yaml lists the track's modules; each module folder holds one
<slug>.lesson.yaml per lesson. Everything is validated by app.curriculum_schema before it can be seeded.
"""

from dataclasses import dataclass
from pathlib import Path

import yaml

from app.curriculum_schema import LessonV3, TrackFile, TrackModule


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
                             exclude={"id", "track", "module", "title", "summary", "position", "prereqs"})
    body["format"] = "v3"
    return body
