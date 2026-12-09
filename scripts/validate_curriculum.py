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
from app.services.curriculum import read_curriculum  # noqa: E402
from app.services.learning_paths import read_learning_paths  # noqa: E402


def main() -> int:
    content = ROOT / "content"
    try:
        modules = read_curriculum(content)
        read_learning_paths(content / "learning_paths.yaml")  # shared prerequisite graph and id clashes
    except ValueError as exc:
        print(f"FAIL {exc}", file=sys.stderr)
        return 1
    total = 0
    for item in modules:
        print(f"{item.module.id}  {item.module.title}")
        for lesson in item.lessons:
            core = sum(words(t) for _, t in lesson.core_text())
            print(f"  {lesson.position}. {lesson.id:<38} tier {lesson.tier}  {core:>4} words  {lesson.pictures()} pictures  "
                  f"{len(lesson.checks)} checks  {len(lesson.deck)} cards  {len(lesson.resources)} links")
            total += 1
    print(f"OK {total} lessons in {len(modules)} modules")
    return 0


if __name__ == "__main__":
    sys.exit(main())
