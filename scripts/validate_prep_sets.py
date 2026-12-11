"""Validate interview-set files (content/prep_sets/<track>.yaml) so no broken or wrong set can ship.

Usage (from the project root):
  backend/.venv/bin/python scripts/validate_prep_sets.py                  # every file in content/prep_sets/
  backend/.venv/bin/python scripts/validate_prep_sets.py content/prep_sets/dsa.yaml

Exit 0 = pass, 1 = at least one rule failed. Rule codes:
  P01 file shape (unknown keys, missing fields, wrong types)
  P02 every slug is a live problem of the file's track
  P03 `extends` names an earlier set in the file (so chains can't loop)
  P04 the resolved set (its own adds + everything it extends) has exactly `size` problems, no repeats
  P05 every Top N set covers every Core pattern (primary tag, content/patterns/<track>.yaml)
  P06 passes run A → B → C inside each set's `adds`; every pass and source code is declared
  P07 campus-40: all Easy, and includes every problem of the coding-round warm-up world (43)
  P08 pending_additions: none is already hosted (if it is, put it in a set or delete the entry)
  P09 last_reviewed is a real date, not in the future (a warning once older than review_every_days)
  P10 every refresher is a lesson id: in content/learning_paths.yaml, or a v3 lesson in content/dsa/plan.yaml
"""
from __future__ import annotations

import datetime as dt
import json
import sys
from pathlib import Path
import yaml
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
from app.prep_schema import PrepFile, PrepSet, resolve  # noqa: E402
WARMUP_WORLD = 43


def check(path: Path) -> tuple[list[str], list[str]]:
    errs: list[str] = []
    warns: list[str] = []
    try:
        f = PrepFile.model_validate(yaml.safe_load(path.read_text()))
    except ValidationError as e:
        return [f"P01 {x['loc']}: {x['msg']}" for x in e.errors()], warns

    cur = json.loads((ROOT / "content/curriculum.json").read_text())
    live = {q["slug"]: q for w in cur["worlds"]
            if w.get("citadel_id", "dsa") == f.track and w.get("status", "live") != "archived"
            for q in w["questions"]}
    hosted_lc = {q["lc"] for q in live.values()}
    warmup = [q["slug"] for w in cur["worlds"] if w["id"] == WARMUP_WORLD for q in w["questions"]]
    pat_file = ROOT / f"content/patterns/{f.track}.yaml"
    pat = yaml.safe_load(pat_file.read_text()) if pat_file.exists() else None

    lesson_ids = {l["id"] for m in yaml.safe_load((ROOT / "content/learning_paths.yaml").read_text())["modules"]
                  for l in m.get("lessons", [])}
    plan_file = ROOT / f"content/{f.track}/plan.yaml"
    if plan_file.exists():
        lesson_ids |= {l["id"] for m in yaml.safe_load(plan_file.read_text())["modules"] for l in m["lessons"]}
    codes = {s.code for s in f.sources}
    seen: dict[str, PrepSet] = {}
    for s in f.sets:
        if s.id in seen:
            errs.append(f"P01 set id {s.id!r} appears twice")
        if s.extends and s.extends not in seen:
            errs.append(f"P03 {s.id}: extends {s.extends!r}, which is not an earlier set")
            s = s.model_copy(update={"extends": None})  # keep checking the rest without following the bad link
        seen[s.id] = s
        for e in s.adds:
            if e.slug not in live:
                errs.append(f"P02 {s.id}: {e.slug!r} is not a live {f.track} problem")
            if e.refresher and e.refresher not in lesson_ids:
                errs.append(f"P10 {s.id}: {e.slug} refresher {e.refresher!r} is not a lesson id")
            bad = [c for c in e.sources if c not in codes]
            if bad:
                errs.append(f"P06 {s.id}: {e.slug} uses undeclared source codes {bad}")
        passes = [e.pass_ for e in s.adds]
        if passes != sorted(passes):
            errs.append(f"P06 {s.id}: adds must run pass A, then B, then C")
        full = resolve(seen, s.id)
        dupes = sorted({x for x in full if full.count(x) > 1})
        if dupes:
            errs.append(f"P04 {s.id}: repeated problems {dupes}")
        if len(full) != s.size:
            errs.append(f"P04 {s.id}: resolves to {len(full)} problems, size says {s.size}")
        if s.id.startswith("top-") and pat:
            core = {p["id"] for p in pat["patterns"] if p["priority"] == "core"}
            have = {pat["problems"].get(x, {}).get("pattern") for x in full}
            if core - have:
                errs.append(f"P05 {s.id}: no problem for Core patterns {sorted(core - have)}")
        if s.id == "campus-40":
            not_easy = [x for x in full if x in live and live[x]["difficulty"] != "Easy"]
            if not_easy:
                errs.append(f"P07 campus-40: not Easy: {not_easy}")
            missing = [x for x in warmup if x not in full]
            if missing:
                errs.append(f"P07 campus-40: missing warm-up problems {missing}")
        mix = {d: sum(live.get(x, {}).get("difficulty") == d for x in full) for d in ("Easy", "Medium", "Hard")}
        warns.append(f"info {s.id:<10} {len(full):>3} problems  E/M/H {mix['Easy']}/{mix['Medium']}/{mix['Hard']}")

    for p in f.pending_additions:
        if p.lc is not None and p.lc in hosted_lc:
            errs.append(f"P08 pending addition LC {p.lc} ({p.title}) is now hosted: add it to a set or delete the entry")
        if p.stand_in and p.stand_in not in live:
            errs.append(f"P08 stand_in {p.stand_in!r} is not a live problem")

    today = dt.date.today()
    if f.last_reviewed > today:
        errs.append(f"P09 last_reviewed {f.last_reviewed} is in the future")
    elif (today - f.last_reviewed).days > f.review_every_days:
        warns.append(f"warn P09 last reviewed {f.last_reviewed}: older than {f.review_every_days} days, due for review")
    return errs, warns


def main() -> int:
    paths = [Path(p) for p in sys.argv[1:]] or sorted((ROOT / "content/prep_sets").glob("*.yaml"))
    failed = 0
    for p in paths:
        errs, warns = check(p)
        print(f"{'FAIL' if errs else 'ok'}  {p}")
        for line in warns:
            print(f"      {line}")
        for line in errs:
            print(f"      - {line}")
        failed += bool(errs)
    print(f"\n{len(paths)} checked · {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
