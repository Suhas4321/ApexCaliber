"""Content-level tests for WO-B04 backend pilot lessons and FastAPI labs."""

from pathlib import Path
import sys

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
sys.path.insert(0, str(ROOT / "scripts"))

import validate_content  # noqa: E402
from validate_curriculum import check_labs  # noqa: E402
from app.curriculum_schema import DOCS_HOSTS, LessonV3  # noqa: E402
from app.runner.dispatcher import dispatch_run  # noqa: E402
from app.services.content_loader import content_path, load_curriculum, read_question_content  # noqa: E402
from app.services.curriculum import read_curriculum  # noqa: E402


def _strip_timing(result: dict) -> dict:
    """Drop per-run wall-clock timings (`runtime_ms`, `http[].ms`) for structural determinism checks."""
    cleaned = dict(result)
    cleaned_results = []
    for item in result.get("results", []):
        entry = {k: v for k, v in item.items() if k != "runtime_ms"}
        if "http" in entry:
            entry["http"] = [{k: v for k, v in h.items() if k != "ms"} for h in entry["http"]]
        cleaned_results.append(entry)
    cleaned["results"] = cleaned_results
    return cleaned


def _load_lab(slug: str):
    curriculum = load_curriculum(CONTENT)
    for world in curriculum["worlds"]:
        for q in world["questions"]:
            if q["slug"] == slug:
                path = content_path(CONTENT, world["id"], world["slug"], slug)
                model = read_question_content(path, slug, q["lc"])
                return model, model.model_dump()
    raise AssertionError(f"missing lab content for {slug}")


def test_pilot1_lesson_loads_and_labs_pass_validation():
    modules = read_curriculum(CONTENT)
    assert check_labs(modules, CONTENT) == []

    lesson_path = CONTENT / "backend" / "m2-schemas" / "response-model.lesson.yaml"
    lesson = LessonV3.model_validate(yaml.safe_load(lesson_path.read_text()))
    assert lesson.id == "backend-m2-response-model"
    assert lesson.lifecycle == "serialization"
    assert lesson.docs_card is not None
    for entry in lesson.docs_card.entries:
        assert entry.url.split("/")[2] in DOCS_HOSTS

    curriculum = load_curriculum(CONTENT)
    world_slugs = {q["slug"] for w in curriculum["worlds"] for q in w["questions"]}
    assert lesson.practice is not None and lesson.practice.labs is not None
    assert lesson.practice.labs.transfer in world_slugs
    assert lesson.practice.labs.review in world_slugs


@pytest.mark.parametrize(
    "slug,expected_starter_failures",
    [
        (
            "lab-response-model-wallet",
            {"create returns 201 and Location", "response never leaks secrets", "negative opening balance is 422", "second wallet gets id 2"},
        ),
        (
            "lab-response-model-pr-clinic",
            {"profile hides secrets", "search hides secrets", "create is 201"},
        ),
    ],
)
def test_pilot1_labs_reference_stub_and_determinism(slug: str, expected_starter_failures: set[str]):
    model, content_dict = _load_lab(slug)
    errors, _ = validate_content.validate(model)
    assert errors == []

    failing = validate_content.failed_checks(model, content_dict, model.starter_code)
    assert expected_starter_failures <= failing

    runs = [
        _strip_timing(
            dispatch_run(
                runner_type="fastapi_lab",
                code=model.solution.code,
                content=content_dict,
                spec={},
                tests=[],
                visualize=False,
            )
        )
        for _ in range(5)
    ]
    assert all(r == runs[0] for r in runs[1:])
