"""Validate curriculum v3 lessons (content/<track>/**/*.lesson.yaml) against the teaching contract.

    backend/.venv/bin/python scripts/validate_curriculum.py

Checks the schema and every machine-checkable rule in backend/app/curriculum_schema.py, plus the shared
prerequisite graph with content/learning_paths.yaml. Prints a one-line summary per lesson and exits 1 on
the first broken file.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.curriculum_schema import words  # noqa: E402
from app.services.boards import read_boards  # noqa: E402
from app.services.curriculum import read_curriculum  # noqa: E402
from app.services.learning_paths import read_learning_paths  # noqa: E402


def check_labs(modules, content: Path) -> list[str]:
    """Backend active-loop lessons: both labs exist, have the right kind, and use another domain than the example."""
    import yaml
    errors = []
    for item in modules:
        for lesson in item.lessons:
            labs = lesson.practice.labs if lesson.practice else None
            if not labs:
                continue
            for role, want, slug in (("transfer", "build", labs.transfer), ("review", "review", labs.review)):
                found = list((content / "questions").glob(f"*/{slug}.yaml"))
                if not found:
                    errors.append(f"{lesson.id}: {role} lab {slug!r} has no question file")
                    continue
                q = yaml.safe_load(found[0].read_text())
                if q.get("kind", "build") != want or not q.get("lab"):
                    errors.append(f"{lesson.id}: {role} lab {slug!r} must be a lab question with kind={want}")
                elif q["lab"]["domain"].lower() == lesson.annotated_example.domain.lower():
                    errors.append(f"{lesson.id}: {role} lab {slug!r} uses the same domain as the worked example")
    return errors


def main() -> int:
    content = ROOT / "content"
    try:
        modules = read_curriculum(content)
        boards = read_boards(content)
        read_learning_paths(content / "learning_paths.yaml")  # shared prerequisite graph and id clashes
    except ValueError as exc:
        print(f"FAIL {exc}", file=sys.stderr)
        return 1
    known = {lesson.id for item in modules for lesson in item.lessons}
    problems = check_labs(modules, content) + [
        f"board {b.id}: unknown lesson {b.lesson!r}" for b in boards.values() if b.lesson not in known]
    if problems:
        print("FAIL " + "\nFAIL ".join(problems), file=sys.stderr)
        return 1
    total = 0
    for item in modules:
        print(f"{item.module.id}  {item.module.title}")
        for lesson in item.lessons:
            core = sum(words(t) for _, t in lesson.core_text())
            print(f"  {lesson.position}. {lesson.id:<38} tier {lesson.tier}  {core:>4} words  {lesson.pictures()} pictures  "
                  f"{len(lesson.checks)} checks  {len(lesson.deck)} cards  {len(lesson.resources)} links")
            total += 1
    print(f"OK {total} lessons in {len(modules)} modules, {len(boards)} design boards")
    return 0


if __name__ == "__main__":
    sys.exit(main())
