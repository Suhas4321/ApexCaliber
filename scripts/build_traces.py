#!/usr/bin/env python3
"""Build (or check) the golden traces for the five Phase 1 spike programs.

The programs live in backend/tests/golden_traces/programs/. For each one this runs trace engine v2
(backend/app/runner/program_trace.py) and writes backend/tests/golden_traces/<name>.json with the
parts of the run that do not change from run to run:

- for every program but thread_race: the step skeleton (event, line, func, lane, depth), the lanes
  and their labels, the output log, the HTTP log, ok, error and the first failing line;
- for thread_race only a summary (ok, lanes, labels), because which thread runs which line, and so
  the final count, depends on the OS scheduler. That is what the program teaches.

Locals are left out of the golden files: they hold timings (time.perf_counter) and object ids.
blocking_in_async's result is a timing too, so its test checks the shape (blocking > awaiting)
instead of the numbers.

These traces are also what the build would serve for thread-based programs, because threads can't
start in Pyodide (Phase 1 spike): the server traces them at build time and the browser plays them.

Run: backend/.venv/bin/python scripts/build_traces.py          # rewrite the golden files
     backend/.venv/bin/python scripts/build_traces.py --check  # exit 1 if any golden file is out of date
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.runner.program_trace import run_program  # noqa: E402

GOLDEN = ROOT / "backend" / "tests" / "golden_traces"
PROGRAMS = GOLDEN / "programs"
NONDETERMINISTIC = {"thread_race"}
RESULT_IS_TIMING = {"blocking_in_async"}


def golden(name: str) -> dict:
    run = run_program((PROGRAMS / f"{name}.py").read_text())
    out = {
        "program": name,
        "ok": run["ok"],
        "error": run["error"],
        "first_error_line": run["first_error_line"],
        "lanes": run["lanes"],
        "lane_labels": run["lane_labels"],
        "truncated": run["truncated"],
    }
    if name in NONDETERMINISTIC:
        out["lanes"] = sorted(out["lanes"])  # which worker records its first step first varies
        return out
    if name not in RESULT_IS_TIMING:
        out["result"] = run["result"]
    out["output"] = [{"text": o["text"], "lane": o.get("lane")} for o in run["output"]]
    out["http"] = run["http"]
    out["skeleton"] = [[s["event"], s["line"], s["func"], s["lane"], s["depth"]] for s in run["steps"]]
    return out


def dump(data: dict) -> str:
    return json.dumps(data, indent=1, sort_keys=True, ensure_ascii=False) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="compare instead of writing")
    args = ap.parse_args()
    stale = []
    for path in sorted(PROGRAMS.glob("*.py")):
        name = path.stem
        text = dump(golden(name))
        target = GOLDEN / f"{name}.json"
        if args.check:
            if not target.exists() or target.read_text() != text:
                stale.append(name)
        else:
            target.write_text(text)
            print(f"wrote {target.relative_to(ROOT)}")
    if stale:
        print("out of date: " + ", ".join(stale) + " (run scripts/build_traces.py)")
        return 1
    if args.check:
        print("golden traces up to date")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
