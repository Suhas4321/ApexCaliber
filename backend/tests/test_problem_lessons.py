"""content/dsa/problem_lessons.yaml must stay valid (rules L01-L04 in scripts/validate_problem_lessons.py)."""
import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts/validate_problem_lessons.py"


def test_problem_lesson_tags_are_valid():
    spec = importlib.util.spec_from_file_location("validate_problem_lessons", SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    errs, _warns = mod.check()
    assert errs == []
