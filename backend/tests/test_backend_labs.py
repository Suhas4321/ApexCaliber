"""Data-driven contract tests over all backend v3 lessons and World-47 FastAPI labs."""

from pathlib import Path
import re
import sys

import pytest

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
sys.path.insert(0, str(ROOT / "scripts"))

import validate_content  # noqa: E402
from validate_curriculum import check_labs  # noqa: E402
from app.curriculum_schema import DOCS_HOSTS  # noqa: E402
from app.services.content_loader import load_curriculum, read_question_content  # noqa: E402
from app.services.curriculum import read_curriculum  # noqa: E402

WORLD47_DIR = CONTENT / "questions" / "47-fastapi-labs"
WORLD47_FILES = sorted(WORLD47_DIR.glob("*.yaml"))
MARKDOWN_LIST_RE = re.compile(r"(?m)^\s*(?:[-*]|\d+\.)\s+")


@pytest.mark.parametrize("yaml_path", WORLD47_FILES, ids=lambda p: p.stem)
def test_world47_lab_validates_cleanly(yaml_path: Path):
    curriculum = load_curriculum(CONTENT)
    by_slug = {
        q["slug"]: q
        for world in curriculum["worlds"]
        if world["id"] == 47
        for q in world["questions"]
    }
    slug = yaml_path.stem
    assert slug in by_slug, f"{yaml_path.name} is missing from content/curriculum.json world 47"

    model = read_question_content(yaml_path, slug, by_slug[slug]["lc"])
    assert not MARKDOWN_LIST_RE.search(model.statement.clean), (
        f"{slug}: statement.clean must be plain prose without Markdown list markers"
    )

    errors, _ = validate_content.validate(model)
    assert errors == [], f"{slug} failed validate_content: {errors}"


def test_backend_lessons_practice_labs_and_docs_hosts():
    modules = read_curriculum(CONTENT)
    assert check_labs(modules, CONTENT) == []

    curriculum = load_curriculum(CONTENT)
    world47_slugs = {
        q["slug"]
        for world in curriculum["worlds"]
        if world["id"] == 47
        for q in world["questions"]
    }
    disk_slugs = {p.stem for p in WORLD47_FILES}
    assert world47_slugs == disk_slugs

    backend_lessons = [
        lesson
        for item in modules
        if item.module.id.startswith("backend-")
        for lesson in item.lessons
    ]
    assert len(backend_lessons) >= 10
    for lesson in backend_lessons:
        if lesson.docs_card is not None:
            for entry in lesson.docs_card.entries:
                assert entry.url.split("/")[2] in DOCS_HOSTS
        if lesson.practice and lesson.practice.labs:
            assert lesson.practice.labs.transfer in world47_slugs
            assert lesson.practice.labs.review in world47_slugs
