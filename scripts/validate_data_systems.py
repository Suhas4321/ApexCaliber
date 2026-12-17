"""Validate the data-systems registry (content/data_systems/*.yaml) so no wrong pace, pattern or chapter tag can ship.

Usage (from the project root):
  backend/.venv/bin/python scripts/validate_data_systems.py              # the real files
  backend/.venv/bin/python scripts/validate_data_systems.py --report     # also print the DDIA 2E chapter coverage table
  backend/.venv/bin/python scripts/validate_data_systems.py --registry R --patterns P --content-root DIR   # (tests)

Exit 0 = pass, 1 = at least one rule failed. Rule codes (plan 06 § 3.4):
  DS00 file shape (unknown keys, missing fields, wrong types)
  DS01 ids unique; the id prefix matches home_track
  DS02 live <=> the lesson file exists and its module is listed in the track's track.yaml; planned/new rows have no file
  DS03 live rows: tier and prerequisites equal the lesson file's tier and prereqs
  DS04 patterns.primary is one of the declared patterns; also is a subset, not the primary
  DS05 ddia_2e_chapters are integers 1..14 (an empty list is a warning)
  DS06 prerequisites exist (registry or a live lesson); graph is acyclic; a prerequisite's track is the same or earlier
  DS07 fast7 is inside core30; paces are counted: fast7 20-25, core30 45-50, deep 85-100
  DS08 day7 iff fast7 (1..7, no empty day); day30 iff core30 (1..30, every non-review day has a lesson, review days none)
  DS09 a prerequisite's day is <= the lesson's day in every pace that holds both
  DS10 patterns.yaml matches the registry: same ids, order follows requires, drills exist
  DS11 see_also ids exist (registry or a live lesson of any track)
  DS12 needs are supported fixtures; a row with an unsupported fixture is not live
  DS13 drill exists in `drills`; Tier C rows have no drill
  DS14 every DDIA 2E chapter 1..13 has at least one lesson (14 is exempt)
  DS15 every live DBMS lesson of M3..M9 is in the registry or in `excluded`
  DS16 prints the derived counts (information only)
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

import yaml
from pydantic import ValidationError

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))
from app.data_systems_schema import PatternFile, RegistryFile  # noqa: E402

TRACK_ORDER = ["foundation", "genai", "os", "networking", "dbms", "backend", "infra", "dsa"]  # HANDOFF § 2
# Fixtures the runner supports today (merged: B05 a/b, D03, D04): FakeRedis, labclock, fault injection, LabDB engine and tx,
# the schedule explorer, the MVCC model, the replica model and the durable log.
SUPPORTED_FIXTURES = {"fake_redis", "labclock", "faults", "labdb.engine", "labdb.tx", "scheduler.explore", "mvcc", "replica", "durable_log"}
RANGES = {"fast7": (20, 25), "core30": (45, 50), "deep": (85, 100)}
CHAPTERS_REQUIRED = range(1, 14)  # 14 is an interview talking point (plan § 6)
SCOPE_MODULES = range(3, 10)  # DS15: dbms M3..M9


def live_lessons(content_root: Path) -> dict[str, dict]:
    """id -> {tier, prereqs} for every lesson file whose module folder is listed in that track's track.yaml."""
    out: dict[str, dict] = {}
    for track in ("dbms", "backend"):
        tfile = content_root / track / "track.yaml"
        if not tfile.exists():
            continue
        folders = {m["folder"] for m in (yaml.safe_load(tfile.read_text()).get("modules") or [])}
        for folder in folders:
            for f in sorted((content_root / track / folder).glob("*.lesson.yaml")):
                y = yaml.safe_load(f.read_text())
                out[y["id"]] = {"tier": y.get("tier"), "prereqs": list(y.get("prereqs") or [])}
    return out


def check(registry: Path, patterns: Path, content_root: Path) -> tuple[list[str], list[str], dict]:
    errs: list[str] = []
    warns: list[str] = []
    try:
        reg = RegistryFile.model_validate(yaml.safe_load(registry.read_text()))
        pat = PatternFile.model_validate(yaml.safe_load(patterns.read_text()))
    except ValidationError as e:
        return [f"DS00 {x['loc']}: {x['msg']}" for x in e.errors()], warns, {}

    rows = reg.lessons
    by = {}
    for r in rows:  # DS01
        if r.id in by:
            errs.append(f"DS01 duplicate id {r.id}")
        by[r.id] = r
        if not r.id.startswith(r.home_track + "-"):
            errs.append(f"DS01 {r.id}: prefix does not match home_track {r.home_track}")
    live = live_lessons(content_root)
    pattern_ids = [p.id for p in pat.patterns]
    drills = set(reg.drills)

    def track_of(i: str) -> str:
        return i.split("-")[0]

    for r in rows:
        # DS02 / DS03
        has_file = r.id in live
        if r.status == "live" and not has_file:
            errs.append(f"DS02 {r.id}: status live but no lesson file in a listed module")
        if r.status != "live" and has_file:
            errs.append(f"DS02 {r.id}: has a lesson file but status is {r.status} (flip it to live)")
        if r.status == "live" and has_file:
            f = live[r.id]
            if f["tier"] != r.tier:
                errs.append(f"DS03 {r.id}: tier {r.tier} but the lesson file says {f['tier']}")
            if sorted(f["prereqs"]) != sorted(r.prerequisites):
                errs.append(f"DS03 {r.id}: prerequisites differ from the lesson file's prereqs")
        # DS04
        if r.patterns.primary not in pattern_ids:
            errs.append(f"DS04 {r.id}: unknown primary pattern {r.patterns.primary}")
        for a in r.patterns.also:
            if a not in pattern_ids or a == r.patterns.primary:
                errs.append(f"DS04 {r.id}: bad also pattern {a}")
        # DS05
        for c in r.ddia_2e_chapters:
            if not 1 <= c <= 14:
                errs.append(f"DS05 {r.id}: chapter {c} not in 1..14")
        if not r.ddia_2e_chapters:
            warns.append(f"DS05 {r.id}: no DDIA 2E chapter")
        # DS07 membership shape
        if "fast7" in r.tracks and "core30" not in r.tracks:
            errs.append(f"DS07 {r.id}: fast7 lesson must also be core30")
        if "deep" not in r.tracks:
            errs.append(f"DS07 {r.id}: every row must list deep")
        # DS08 per-row
        if ("fast7" in r.tracks) != (r.day7 is not None):
            errs.append(f"DS08 {r.id}: day7 must be present exactly when the row is in fast7")
        if ("core30" in r.tracks) != (r.day30 is not None):
            errs.append(f"DS08 {r.id}: day30 must be present exactly when the row is in core30")
        if r.day30 is not None and r.day30 in reg.review_days30:
            errs.append(f"DS08 {r.id}: day30 {r.day30} is a review day")
        # DS12 / DS13
        for n in r.needs:
            if n not in SUPPORTED_FIXTURES and r.status == "live":
                errs.append(f"DS12 {r.id}: live row needs unsupported fixture {n}")
            if n not in SUPPORTED_FIXTURES and not n.replace(".", "").replace("_", "").isalnum():
                errs.append(f"DS12 {r.id}: odd fixture name {n}")
        if r.drill is not None and r.drill not in drills:
            errs.append(f"DS13 {r.id}: drill {r.drill} is not in the drills list")
        if r.tier == "C" and r.drill is not None:
            errs.append(f"DS13 {r.id}: Tier C row must have no drill")

    # DS06 prerequisites
    graph: dict[str, list[str]] = {}
    for r in rows:
        graph[r.id] = []
        for p in r.prerequisites:
            if p == r.id:
                errs.append(f"DS06 {r.id}: lists itself as a prerequisite")
            elif p in by:
                graph[r.id].append(p)
            elif p not in live:
                errs.append(f"DS06 {r.id}: prerequisite {p} is neither in the registry nor a live lesson")
            tp = track_of(p)
            if tp in TRACK_ORDER and TRACK_ORDER.index(tp) > TRACK_ORDER.index(r.home_track):
                errs.append(f"DS06 {r.id}: prerequisite {p} is in a later track")
    state: dict[str, int] = {}

    def dfs(n: str, path: list[str]) -> None:
        state[n] = 1
        for m in graph[n]:
            if state.get(m) == 1:
                errs.append("DS06 cycle: " + " -> ".join(path + [n, m]))
            elif m not in state:
                dfs(m, path + [n])
        state[n] = 2

    for n in graph:
        if n not in state:
            dfs(n, [])

    # DS07 counts
    counts = {p: sum(1 for r in rows if p in r.tracks) for p in ("fast7", "core30", "deep")}
    for p, (lo, hi) in RANGES.items():
        if not lo <= counts[p] <= hi:
            errs.append(f"DS07 {p} has {counts[p]} lessons, expected {lo} to {hi}")

    # DS08 day coverage
    d7 = Counter(r.day7 for r in rows if r.day7)
    for d in range(1, 8):
        if d7[d] == 0:
            errs.append(f"DS08 fast7 day {d} is empty")
    d30 = Counter(r.day30 for r in rows if r.day30)
    for d in range(1, 31):
        if d in reg.review_days30:
            continue
        if d30[d] == 0:
            errs.append(f"DS08 core30 day {d} is empty and not a review day")

    # DS09 day order
    for r in rows:
        for p in r.prerequisites:
            q = by.get(p)
            if q is None:
                continue
            if r.day7 is not None and q.day7 is not None and q.day7 > r.day7:
                errs.append(f"DS09 fast7: {p} (day {q.day7}) comes after {r.id} (day {r.day7})")
            if r.day30 is not None and q.day30 is not None and q.day30 > r.day30:
                errs.append(f"DS09 core30: {p} (day {q.day30}) comes after {r.id} (day {r.day30})")

    # DS10 patterns file
    if sorted(pattern_ids) != sorted(reg.pattern_order):
        errs.append("DS10 patterns.yaml ids differ from registry pattern_order")
    order = {p.id: p.order for p in pat.patterns}
    if [p.id for p in sorted(pat.patterns, key=lambda x: x.order)] != reg.pattern_order:
        errs.append("DS10 pattern order differs from registry pattern_order")
    for p in pat.patterns:
        for q in p.requires:
            if q not in order:
                errs.append(f"DS10 {p.id}: requires unknown pattern {q}")
            elif order[q] >= p.order:
                errs.append(f"DS10 {p.id}: requires {q} which is not earlier")
        for dname in p.drills:
            if dname not in drills:
                errs.append(f"DS10 {p.id}: drill {dname} is not in the registry drills list")
    for p in pattern_ids:
        if not any(r.patterns.primary == p for r in rows):
            errs.append(f"DS10 pattern {p} has no lesson")

    # DS11 see_also
    for r in rows:
        for s in r.see_also:
            if s not in by and s not in live:
                errs.append(f"DS11 {r.id}: see_also {s} does not exist")

    # DS14 chapters
    covered = {c for r in rows for c in r.ddia_2e_chapters}
    for c in CHAPTERS_REQUIRED:
        if c not in covered:
            errs.append(f"DS14 DDIA 2E chapter {c} has no lesson")

    # DS15 scope
    excluded = {e.id for e in reg.excluded}
    for e in excluded:
        if e in by:
            errs.append(f"DS15 {e} is both in the registry and in excluded")
    for lid in live:
        if lid.startswith("dbms-m") and lid.split("-")[1][1:].isdigit() and int(lid.split("-")[1][1:]) in SCOPE_MODULES:
            if lid not in by and lid not in excluded:
                errs.append(f"DS15 live DBMS lesson {lid} is in neither the registry nor excluded")
    for e in excluded:
        if e not in live:
            warns.append(f"DS15 excluded id {e} is not a live lesson")

    info = {"counts": counts, "rows": len(rows), "chapters": Counter(c for r in rows for c in r.ddia_2e_chapters),
            "by_pattern": Counter(r.patterns.primary for r in rows)}
    return errs, warns, info


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--registry", default=str(ROOT / "content/data_systems/registry.yaml"))
    ap.add_argument("--patterns", default=str(ROOT / "content/data_systems/patterns.yaml"))
    ap.add_argument("--content-root", default=str(ROOT / "content"))
    ap.add_argument("--report", action="store_true")
    a = ap.parse_args(argv)
    errs, warns, info = check(Path(a.registry), Path(a.patterns), Path(a.content_root))
    for w in warns:
        print("warn", w)
    for e in errs:
        print("FAIL", e)
    if info:  # DS16
        c = info["counts"]
        print(f"{'OK' if not errs else 'FAILED'} {info['rows']} rows · fast7 {c['fast7']} · core30 {c['core30']} · deep {c['deep']} · "
              f"chapters 1-13 {'covered' if not any(e.startswith('DS14') for e in errs) else 'NOT all covered'}")
        if a.report:
            print("\n2E chapter | lessons")
            for ch in range(1, 15):
                print(f"{ch:>10} | {info['chapters'].get(ch, 0)}")
            print("\npattern | lessons")
            for p, n in info["by_pattern"].items():
                print(f"{p} | {n}")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main())
