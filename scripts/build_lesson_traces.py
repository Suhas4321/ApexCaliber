#!/usr/bin/env python3
"""Build (or check) the traces of every v3.1 lesson's worked scenario, and check its practice scenario.

Lesson format v3.1 (PEDAGOGY_GUIDE § 3.1) shows a worked scenario's code with a line-by-line trace.
The trace is made here, at build time, by trace engine v2 (backend/app/runner/program_trace.py),
and written next to the lesson as <slug>.trace.json. read_curriculum attaches it when it seeds the
lesson, so the browser only plays it back: nothing runs on the lesson page until the learner runs
the practice scenario.

For each v3.1 lesson this also checks the practice scenario with the practical runner's own code
(backend/app/runner/practical_core.py), the same code that grades the learner:
- the solution passes every test;
- the starter loads and fails at least one test (so the practice is not already solved).

Memory addresses in reprs (``at 0x7f…``) become ``0x…`` and each step's ``ms`` (wall-clock time) is
dropped, so the file does not change between runs. A worked scenario must finish (no error) within LESSON_MAX_STEPS steps.

Run: backend/.venv/bin/python scripts/build_lesson_traces.py          # write the trace files
     backend/.venv/bin/python scripts/build_lesson_traces.py --check  # exit 1 if one is stale or a check fails
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.curriculum_schema import LessonV3  # noqa: E402
from app.runner import practical_core  # noqa: E402
from app.runner.program_trace import run_program  # noqa: E402
from app.services.curriculum import trace_path  # noqa: E402

CONTENT = ROOT / "content"
LESSON_MAX_STEPS = 400   # a worked scenario is short; one that needs more should be cut down
ADDRESS = re.compile(r"0x[0-9a-fA-F]{4,}")


def v31_lessons(problems: list[str]) -> list[tuple[Path, LessonV3]]:
    """Every lesson with format: v3.1. A lesson that breaks the schema goes into problems instead."""
    out = []
    for path in sorted(CONTENT.glob("*/*/*.lesson.yaml")):
        try:
            raw = yaml.safe_load(path.read_text())
            if raw.get("format") != "v3.1":
                continue
            out.append((path, LessonV3.model_validate(raw)))
        except (ValueError, yaml.YAMLError) as exc:  # pydantic's ValidationError is a ValueError
            problems.append(f"{path.relative_to(ROOT)}: {exc}")
    return out


def _stable(node):
    if isinstance(node, str):
        return ADDRESS.sub("0x…", node)
    if isinstance(node, list):
        return [_stable(x) for x in node]
    if isinstance(node, dict):  # "ms" is wall-clock time since the run started: it differs every run
        return {k: _stable(v) for k, v in node.items() if k != "ms"}
    return node


def worked_trace(lesson: LessonV3) -> dict:
    """The worked scenario's run, in the shape the trace player reads (practical_core.build_trace)."""
    w = lesson.worked_scenario
    run = run_program(w.code, entry=w.entry, max_steps=LESSON_MAX_STEPS)
    if run["truncated"]:
        raise ValueError(f"{lesson.id}: the worked scenario needs more than {LESSON_MAX_STEPS} steps; cut it down")
    if not run["ok"]:
        raise ValueError(f"{lesson.id}: the worked scenario failed: {run['error']} (line {run['first_error_line']})")
    return _stable({
        "type": "program_trace",
        "steps": run["steps"],
        "truncated": False,
        "stopped": None,
        "error": None,
        "lanes": run["lanes"],
        "lane_labels": run["lane_labels"],
        "output": run["output"],
        "http": run["http"],
        "result": run["result"],
    })


def practice_problems(lesson: LessonV3) -> list[str]:
    """What is wrong with the practice scenario, as sentences; empty when it is sound."""
    p = lesson.practice_scenario
    if p is None:
        return []
    function = p.function.model_dump()
    tests = [t.model_dump() for t in p.tests]
    problems = []
    for name, code, want_all in (("solution", p.solution, True), ("starter", p.starter, False)):
        target, early = practical_core.prepare(code, function)
        if early is not None:
            err = early["compile_error"] or early["fatal_error"]
            problems.append(f"{lesson.id}: practice {name} does not load: {err.get('type')}: {err.get('message')}")
            continue
        results = practical_core.run_tests(target, tests)
        passed = [r["passed"] for r in results]
        if want_all and not all(passed):
            failed = [p.tests[i].name for i, ok in enumerate(passed) if not ok]
            problems.append(f"{lesson.id}: practice solution fails {failed}")
        if not want_all and all(passed):
            problems.append(f"{lesson.id}: practice starter already passes every test")
    return problems


def dump(data: dict) -> str:
    return json.dumps(data, indent=1, sort_keys=True, ensure_ascii=False) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="compare instead of writing")
    args = ap.parse_args()
    stale, problems = [], []
    lessons = v31_lessons(problems)
    for path, lesson in lessons:
        problems += practice_problems(lesson)
        if lesson.worked_scenario is None:
            continue
        try:
            text = dump(worked_trace(lesson))
        except ValueError as exc:
            problems.append(str(exc))
            continue
        target = trace_path(path)
        if args.check:
            if not target.exists() or target.read_text() != text:
                stale.append(str(target.relative_to(ROOT)))
        else:
            target.write_text(text)
    for p in problems:
        print("FAIL", p)
    for s in stale:
        print("STALE", s, "(run scripts/build_lesson_traces.py)")
    print(f"{len(lessons)} v3.1 lessons, {len(problems)} problems, {len(stale)} stale traces")
    return 1 if problems or stale else 0


if __name__ == "__main__":
    raise SystemExit(main())
