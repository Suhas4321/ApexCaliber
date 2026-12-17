#!/usr/bin/env python3
"""Validates question content files: schema, curriculum match, and *execution*.

For every content file it checks that:
  - the file matches the schema and its slug/lc match content/curriculum.json
  - the reference solution (and brute force, if given) passes every test
  - every drill's reference solution passes that drill's tests
  - the starter code compiles
  - trigger keywords actually appear in the clean statement (warning only)

Usage (from the project root):
  backend/.venv/bin/python scripts/validate_content.py            # everything
  backend/.venv/bin/python scripts/validate_content.py --world 1  # one world
  backend/.venv/bin/python scripts/validate_content.py two-sum    # specific questions
"""

import argparse
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from pydantic import ValidationError  # noqa: E402

from app.content_schema import QuestionContent  # noqa: E402
from app.runner.dispatcher import dispatch_run  # noqa: E402
from app.services.content_loader import content_path, load_curriculum, read_question_content  # noqa: E402


def known_lesson_ids(root: Path = ROOT) -> set[str]:
    """Return every valid lesson id across live v3 tracks, the data-systems registry, and the 05b roadmap."""
    ids: set[str] = set()
    content_dir = root / "content"
    for track_path in sorted(content_dir.glob("*/track.yaml")):
        track_doc = yaml.safe_load(track_path.read_text()) or {}
        for mod in track_doc.get("modules") or []:
            folder = track_path.parent / mod["folder"]
            if not folder.is_dir():
                continue
            for lesson_file in folder.glob("*.lesson.yaml"):
                doc = yaml.safe_load(lesson_file.read_text()) or {}
                if doc.get("id"):
                    ids.add(doc["id"])
    reg_path = content_dir / "data_systems" / "registry.yaml"
    if reg_path.exists():
        reg = yaml.safe_load(reg_path.read_text()) or {}
        for row in reg.get("lessons") or []:
            if isinstance(row, dict) and row.get("id"):
                ids.add(row["id"])
    roadmap_path = root / "docs" / "curriculum" / "05b_BACKEND_DDIA_MASTER_ROADMAP.md"
    if roadmap_path.exists():
        ids.update(
            re.findall(r"^\|\s*`(backend-m\d+-[a-z0-9-]+)`", roadmap_path.read_text(), re.M)
        )
    return ids


def check_solution(runner_type: str, content_dict: dict, label: str, code: str, function: dict, tests: list[dict], reference_code: str = "",
                   expect_errors_only: bool = False) -> list[str]:
    result = dispatch_run(
        runner_type=runner_type,
        code=code,
        content=content_dict,
        spec=function,
        tests=tests,
        reference_code=reference_code or code,
        visualize=False,
    )
    if result.get("compile_error"):
        return [f"{label}: compile error {result['compile_error']}"]
    if result.get("fatal_error"):
        return [f"{label}: fatal error {result['fatal_error']}"]
    problems = []
    for r in result["results"]:
        if expect_errors_only:
            if r.get("error"):
                problems.append(f"{label}: test {r['index']} raised {r['error']}")
            continue
        if not r["passed"]:
            detail = r.get("error") or {"expected": r.get("expected"), "actual": r.get("actual")}
            problems.append(f"{label}: test {r['index']} failed: {detail}")
    return problems


def _run_lab(content_dict: dict, code: str) -> dict:
    return dispatch_run(runner_type="fastapi_lab", code=code, content=content_dict, spec={}, tests=[], visualize=False)


def failed_checks(content: QuestionContent, content_dict: dict, code: str) -> set[str]:
    """Names of the lab checks (scenarios and rules) that `code` fails."""
    result = _run_lab(content_dict, code)
    if result.get("compile_error") or result.get("fatal_error"):
        return {"<does not run>"}
    names = content.lab.check_names()
    return {names[r["index"]] for r in result["results"] if not r["passed"]}


def _check_explore_result(content: QuestionContent, result: dict, *, role: str) -> tuple[list[str], list[str]]:
    """Inspect `explore` scenarios in a runner result: return `(errors, schedule_notes)`."""
    errors: list[str] = []
    notes: list[str] = []
    if result.get("compile_error") or result.get("fatal_error"):
        return errors, notes
    explore_indices = {
        i: sc.name for i, sc in enumerate(content.lab.scenarios) if sc.schedule == "explore"
    }
    if not explore_indices:
        return errors, notes

    violated_any = False
    for r in result["results"]:
        idx = r["index"]
        if idx not in explore_indices:
            continue
        sc_name = explore_indices[idx]
        err = r.get("error") or {}
        if err.get("type") == "ExploreLimitError":
            errors.append(f"{role} {sc_name!r}: {err.get('message', 'explore limit reached')}")
            continue
        if err:
            errors.append(f"{role} {sc_name!r}: {err.get('type')}: {err.get('message')}")
            continue
        sched_count = r.get("schedules")
        if sched_count is not None:
            notes.append(f"{sc_name}: {sched_count} schedules")
        if not r["passed"]:
            violated_any = True

    if role == "starter" and not errors and not violated_any:
        errors.append("the starter code does not violate the invariant in any explore schedule")
    return errors, notes


def _check_sqlite_result(content: QuestionContent, sol_res: dict, starter_res: dict) -> list[str]:
    """Validate § B5 rules: query_plan is non-vacuous and max_queries separates starter from solution."""
    errors: list[str] = []
    if sol_res.get("compile_error") or sol_res.get("fatal_error"):
        return errors
    if starter_res.get("compile_error") or starter_res.get("fatal_error"):
        return errors

    for i, sc in enumerate(content.lab.scenarios):
        sol_r = sol_res["results"][i]
        st_r = starter_res["results"][i]
        if sc.query_plan:
            for qp, st_qp in zip(sc.query_plan, st_r.get("query_plans", [])):
                if qp.contains in st_qp.get("plan", ""):
                    errors.append(
                        f"scenario {sc.name!r}: query_plan {qp.contains!r} already matches starter code (vacuous check)"
                    )
        if sc.max_queries is not None and not st_r.get("error"):
            st_q = st_r.get("db_queries")
            sol_q = sol_r.get("db_queries")
            if sol_q is not None and sol_q > sc.max_queries:
                errors.append(f"scenario {sc.name!r}: solution ran {sol_q} queries > max_queries={sc.max_queries}")
            if content.kind == "review" and st_q is not None and st_q <= sc.max_queries:
                errors.append(
                    f"scenario {sc.name!r}: broken PR ran {st_q} queries <= max_queries={sc.max_queries}"
                )
    return errors


def validate_lab(content: QuestionContent, runner_type: str, content_dict: dict, fn: dict) -> list[str]:
    """Lab rules on top of the reference check: the stub or the broken PR must really fail."""
    from app.content_schema import lab_slots, lab_with_slot
    errors = []
    has_explore = any(s.schedule == "explore" for s in content.lab.scenarios)
    has_sqlite = "sqlite" in content.lab.fixtures
    if content.kind == "review":
        starter_res = _run_lab(content_dict, content.starter_code)
        if starter_res.get("compile_error") or starter_res.get("fatal_error"):
            failing = {"<does not run>"}
        else:
            names = content.lab.check_names()
            failing = {names[r["index"]] for r in starter_res["results"] if not r["passed"]}
            if has_explore:
                exp_errs, _ = _check_explore_result(content, starter_res, role="starter")
                errors += exp_errs
            if has_sqlite:
                sol_res = _run_lab(content_dict, content.solution.code)
                errors += _check_sqlite_result(content, sol_res, starter_res)
        for bug in content.bugs:
            if bug.fails not in failing:
                errors.append(f"broken PR does not fail {bug.fails!r} (bug at line {bug.line}: {bug.label})")
        return errors

    starter_res = _run_lab(content_dict, content.starter_code)
    if starter_res.get("compile_error") or starter_res.get("fatal_error"):
        failing = {"<does not run>"}
    else:
        names = content.lab.check_names()
        failing = {names[r["index"]] for r in starter_res["results"] if not r["passed"]}
        if has_explore:
            exp_errs, _ = _check_explore_result(content, starter_res, role="starter")
            errors += exp_errs
        if has_sqlite:
            sol_res = _run_lab(content_dict, content.solution.code)
            errors += _check_sqlite_result(content, sol_res, starter_res)
    if not failing:
        errors.append("the starter code already passes every check")

    stubs = lab_slots(content.starter_code)
    for slot in stubs:  # each slot must matter: stubbing only that one must fail something
        if not failed_checks(content, content_dict, lab_with_slot(content.solution.code, slot, stubs[slot])):
            errors.append(f"slot {slot!r} is not needed: the reference passes with its stub")
    return errors


def validate(content: QuestionContent) -> tuple[list[str], list[str]]:
    errors, warnings = [], []
    runner_type = content.runner_type or "python_trace"
    content_dict = content.model_dump()
    fn = content.function.model_dump()
    tests = [t.model_dump() for t in content.tests]

    errors += check_solution(runner_type, content_dict, "solution", content.solution.code, fn, tests, reference_code=content.solution.code)
    if content.solution.brute_force_code:
        errors += check_solution(runner_type, content_dict, "brute_force", content.solution.brute_force_code, fn, tests, reference_code=content.solution.code)

    if content.starter_code:
        starter = dispatch_run(
            runner_type=runner_type,
            code=content.starter_code,
            content=content_dict,
            spec=fn,
            tests=tests[:1],
            reference_code=content.solution.code,
            visualize=False,
        )
        if starter.get("compile_error"):
            errors.append(f"starter_code does not compile: {starter['compile_error']}")

    if content.lab is not None:
        if any(s.schedule == "explore" for s in content.lab.scenarios):
            sol_res = _run_lab(content_dict, content.solution.code)
            _, notes = _check_explore_result(content, sol_res, role="solution")
            for note in notes:
                print(f"    explore: {note}")
        errors += validate_lab(content, runner_type, content_dict, fn)

    for i, drill in enumerate(content.drills):
        d_fn = drill.function.model_dump()
        d_tests = [t.model_dump() for t in drill.tests]
        errors += check_solution(runner_type, content_dict, f"drill {i} solution", drill.solution, d_fn, d_tests, reference_code=drill.solution)
        if drill.starter_code:
            d_starter = dispatch_run(
                runner_type=runner_type,
                code=drill.starter_code,
                content=content_dict,
                spec=d_fn,
                tests=d_tests[:1],
                reference_code=drill.solution,
                visualize=False,
            )
            if d_starter.get("compile_error"):
                errors.append(f"drill {i} starter_code does not compile: {d_starter['compile_error']}")

    for i, rung in enumerate(content.ladder):
        if rung.code:
            errors += check_solution(runner_type, content_dict, f"ladder {i} ({rung.name})", rung.code["python"], fn, tests,
                                     reference_code=content.solution.code)
        elif rung.same_as == "brute_force" and not content.solution.brute_force_code:
            errors.append(f"ladder {i} reuses brute_force_code, but there is none")

    if content.scale is not None:
        # The big-input maker must build valid arguments: run it at the step-count size.
        import random
        gen: dict = {"random": random, "math": __import__("math"), "string": __import__("string")}
        try:
            exec(content.scale.make, gen)
            sample = gen["make"](content.scale.count_n, random.Random(1))
            if fn.get("kind") == "design":
                shape_ok = isinstance(sample, dict) and set(sample) == {"ops", "args"} and \
                    len(sample["ops"]) == len(sample["args"]) and sample["ops"][:1] == [fn["name"]]
                shape_error = 'scale.make must return {"ops": [...], "args": [...]} starting with the constructor'
            else:
                shape_ok = isinstance(sample, list) and len(sample) == len(fn.get("params", []))
                shape_error = "scale.make must return a list with one item per parameter"
            if not shape_ok:
                errors.append(shape_error)
            else:
                errors += check_solution(runner_type, content_dict, "solution on a scale sample", content.solution.code, fn,
                                         [{"args": sample, "expected": None}], reference_code=content.solution.code,
                                         expect_errors_only=True)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"scale.make failed: {type(exc).__name__}: {exc}")

    clean = content.statement.clean.lower()
    for kw in content.statement.trigger_keywords:
        if kw.lower() not in clean:
            warnings.append(f"trigger keyword {kw!r} not found in clean statement")

    if content.archived is not None:
        valid_ids = known_lesson_ids(ROOT)
        if content.archived.redirect_lesson not in valid_ids:
            errors.append(
                f"archived.redirect_lesson {content.archived.redirect_lesson!r} is not a live v3 lesson or plan registry id"
            )
    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("slugs", nargs="*")
    parser.add_argument("--world", type=int)
    args = parser.parse_args()

    curriculum = load_curriculum(ROOT / "content")
    checked = failed = missing = 0
    for w in curriculum["worlds"]:
        if args.world and w["id"] != args.world:
            continue
        for q in w["questions"]:
            if args.slugs and q["slug"] not in args.slugs:
                continue
            path = content_path(ROOT / "content", w["id"], w["slug"], q["slug"])
            if not path.exists():
                missing += 1
                continue
            checked += 1
            try:
                content = read_question_content(path, q["slug"], q["lc"])
            except (ValidationError, ValueError) as exc:
                failed += 1
                print(f"FAIL {q['slug']}: schema\n  {exc}")
                continue
            errors, warnings = validate(content)
            expected_archived = content.archived.model_dump() if content.archived is not None else None
            if q.get("archived") != expected_archived:
                errors.append("curriculum.json archived block does not match question YAML")
            status = "FAIL" if errors else "ok  "
            failed += bool(errors)
            print(f"{status} W{w['id']:02d} #{q['lc']:<5} {q['slug']}")
            for e in errors:
                print(f"    error: {e}")
            for wmsg in warnings:
                print(f"    warn:  {wmsg}")

    print(f"\n{checked} checked, {failed} failed, {missing} without content yet")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
