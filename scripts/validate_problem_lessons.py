"""Validate content/dsa/problem_lessons.yaml: which lessons each DSA problem needs.

Usage (from the project root):
  backend/.venv/bin/python scripts/validate_problem_lessons.py

Exit 0 = pass, 1 = at least one rule failed. Rule codes:
  L01 file shape: track dsa, version, last_reviewed date, `problems` is a map of slug -> list
  L02 every DSA problem (content/patterns/dsa.yaml) has an entry, and every entry is one of them
  L03 each problem has 1 to 3 lessons, no repeats
  L04 every lesson id is a lesson in content/dsa/plan.yaml
  L05 (info) an interview-set refresher (content/prep_sets/dsa.yaml) is not among the problem's tags. Expected:
      set refreshers name a building block (e.g. Stack for graph DFS) so they never reveal the hidden pattern
"""
from __future__ import annotations

import datetime as dt
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
TAGS = ROOT / "content/dsa/problem_lessons.yaml"


def check() -> tuple[list[str], list[str]]:
    errs: list[str] = []
    warns: list[str] = []
    data = yaml.safe_load(TAGS.read_text())
    if not isinstance(data, dict) or data.get("track") != "dsa" or not isinstance(data.get("version"), int):
        return ["L01 top level needs track: dsa and an int version"], warns
    if not isinstance(data.get("last_reviewed"), (str, dt.date)):
        errs.append("L01 last_reviewed missing")
    else:
        try:
            dt.date.fromisoformat(str(data["last_reviewed"]))
        except ValueError:
            errs.append(f"L01 last_reviewed is not a date: {data['last_reviewed']!r}")
    tags = data.get("problems")
    if not isinstance(tags, dict):
        return errs + ["L01 problems must be a map of slug -> list of lesson ids"], warns

    problems = set(yaml.safe_load((ROOT / "content/patterns/dsa.yaml").read_text())["problems"])
    plan = yaml.safe_load((ROOT / "content/dsa/plan.yaml").read_text())
    lessons = {l["id"] for m in plan["modules"] for l in m["lessons"]}

    for slug in sorted(problems - set(tags)):
        errs.append(f"L02 {slug}: no entry")
    for slug in sorted(set(tags) - problems):
        errs.append(f"L02 {slug}: not a DSA problem in content/patterns/dsa.yaml")

    for slug, ids in tags.items():
        if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
            errs.append(f"L01 {slug}: must be a list of lesson ids")
            continue
        if not 1 <= len(ids) <= 3:
            errs.append(f"L03 {slug}: {len(ids)} lessons (need 1 to 3)")
        if len(set(ids)) != len(ids):
            errs.append(f"L03 {slug}: repeated lesson")
        for i in ids:
            if i not in lessons:
                errs.append(f"L04 {slug}: {i} is not a lesson in content/dsa/plan.yaml")

    prep = yaml.safe_load((ROOT / "content/prep_sets/dsa.yaml").read_text())
    for s in prep["sets"]:
        for a in s.get("adds", []):
            ref = a.get("refresher")
            if ref and isinstance(tags.get(a["slug"]), list) and ref not in tags[a["slug"]]:
                warns.append(f"L05 {s['id']}/{a['slug']}: refresher {ref} not in tags {tags[a['slug']]}")
    return errs, warns


def main() -> int:
    errs, warns = check()
    for w in warns:
        print("info", w)
    for e in errs:
        print("FAIL", e)
    print(f"{TAGS.relative_to(ROOT)}: {'FAIL' if errs else 'ok'} ({len(errs)} errors, {len(warns)} info notes)")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
