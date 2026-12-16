#!/usr/bin/env python3
"""Fast-track ("Interview essentials") lists per track, for the owner's review.

Prints Markdown: for every v3 track, the lessons marked `fast_track: true` (module, level, tier, minutes),
and, for tracks with no marks yet, a proposal built from data the repo already has:

- DSA: a lesson from M2 on (M0 and M1 teach Python itself) is proposed when it is the refresher of at
  least 3 Top 75 problems, or when at least 3 problems in its `practice.asked` are in Top 75
  (content/prep_sets/dsa.yaml). Lessons with exactly 2 hits are listed separately as "close calls".
  Nothing is written to the lesson files: the owner approves the list first, then each lesson gets
  `fast_track: true`.

For every track it also lists "soft prerequisites": a lesson on the list that builds on a lesson that is
not. A fast-track lesson only waits for prerequisites that are also on the fast track (learning.py), so
these open anyway and show the other lesson as "Builds on". Add it to the list if it should be required.

Run: backend/.venv/bin/python scripts/fast_track_report.py [--track dsa] [--json]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
LEVEL = {"beginner": "Beginner", "builder": "Core", "advanced": "Advanced"}
TOP = "top-75"


def lessons(track: str) -> list[dict]:
    """Live lessons of one track, in module then lesson order."""
    track_dir = CONTENT / track
    modules = yaml.safe_load((track_dir / "track.yaml").read_text())["modules"]
    out = []
    for m in sorted(modules, key=lambda m: m["position"]):
        for path in sorted((track_dir / m["folder"]).glob("*.lesson.yaml")):
            data = yaml.safe_load(path.read_text())
            data["_module_title"] = m["title"]
            data["_module_position"] = m["position"]
            out.append(data)
    return sorted(out, key=lambda d: (d["_module_position"], d["position"]))


def top_set(sets_path: Path, set_id: str = TOP) -> tuple[set[str], dict[str, set[str]]]:
    """Problem slugs in a nested Top N set, and the slugs each refresher lesson covers."""
    sets = {s["id"]: s for s in yaml.safe_load(sets_path.read_text())["sets"]}
    slugs: set[str] = set()
    refreshers: dict[str, set[str]] = {}
    current = sets.get(set_id)
    while current:
        for item in current.get("adds", []):
            slugs.add(item["slug"])
            if item.get("refresher"):
                refreshers.setdefault(item["refresher"], set()).add(item["slug"])
        current = sets.get(current.get("extends", ""))
    return slugs, refreshers


MIN_HITS = 3
SKIP_MODULES = {"dsa-m0", "dsa-m1"}


def propose_dsa(rows: list[dict]) -> list[tuple[dict, str]]:
    slugs, refreshers = top_set(CONTENT / "prep_sets" / "dsa.yaml")
    why: dict[str, str] = {}
    for row in rows:
        if row["module"] in SKIP_MODULES:
            continue
        overlap = set((row.get("practice") or {}).get("asked", [])) & slugs
        covers = refreshers.get(row["id"], set())
        reasons = []
        if len(covers) >= MIN_HITS:
            reasons.append(f"refresher for {len(covers)} Top 75 problems")
        if len(overlap) >= MIN_HITS:
            reasons.append(f"{len(overlap)} of its practice problems are in Top 75")
        if reasons:
            why[row["id"]] = "; ".join(reasons)
    return [(r, why[r["id"]]) for r in rows if r["id"] in why]


def close_calls_dsa(rows: list[dict], picked: set[str]) -> list[tuple[dict, int]]:
    slugs, refreshers = top_set(CONTENT / "prep_sets" / "dsa.yaml")
    out = []
    for row in rows:
        if row["module"] in SKIP_MODULES or row["id"] in picked:
            continue
        hits = max(len(refreshers.get(row["id"], set())),
                   len(set((row.get("practice") or {}).get("asked", [])) & slugs))
        if hits == MIN_HITS - 1:
            out.append((row, hits))
    return out


def gaps(rows: list[dict], ids: set[str]) -> list[tuple[dict, list[dict]]]:
    by_id = {r["id"]: r for r in rows}
    out = []
    for r in rows:
        if r["id"] in ids:
            missing = [by_id[p] for p in r.get("prereqs", []) if p in by_id and p not in ids]
            if missing:
                out.append((r, missing))
    return out


def tracks() -> list[str]:
    return sorted(p.parent.name for p in CONTENT.glob("*/track.yaml"))


def report(only: str | None, as_json: bool) -> str:
    result = {}
    for track in tracks():
        if only and track != only:
            continue
        rows = lessons(track)
        marked = [r for r in rows if r.get("fast_track")]
        proposed = propose_dsa(rows) if track == "dsa" and not marked else []
        result[track] = {
            "lessons": len(rows),
            "minutes": sum(r["minutes"] for r in rows),
            "source": "marked in the lesson files" if marked else ("proposed, not yet written" if proposed else "none"),
            "items": [
                {"id": r["id"], "title": r["title"], "module": r["_module_title"], "level": LEVEL[r["level"]],
                 "tier": r["tier"], "minutes": r["minutes"], **({"why": why} if why else {})}
                for r, why in ([(r, "") for r in marked] or proposed)
            ],
        }
        ids = {i["id"] for i in result[track]["items"]}
        if proposed:
            result[track]["close_calls"] = [{"id": r["id"], "title": r["title"], "level": LEVEL[r["level"]]}
                                            for r, _ in close_calls_dsa(rows, ids)]
        result[track]["gaps"] = [{"lesson": r["title"], "needs": [m["title"] for m in miss]} for r, miss in gaps(rows, ids)]
    if as_json:
        return json.dumps(result, indent=2)
    lines = []
    for track, t in result.items():
        items = t["items"]
        mins = sum(i["minutes"] for i in items)
        levels = {k: sum(1 for i in items if i["level"] == k) for k in ("Beginner", "Core", "Advanced")}
        lines.append(f"### {track}: {len(items)} of {t['lessons']} lessons, about {mins} of {t['minutes']} minutes ({t['source']})")
        lines.append(f"Levels: {levels['Beginner']} beginner, {levels['Core']} core, {levels['Advanced']} advanced.")
        lines.append("")
        lines.append("| # | Lesson | Module | Level | Tier | Min |" + (" Why |" if any("why" in i for i in items) else ""))
        lines.append("|---|---|---|---|---|---|" + ("---|" if any("why" in i for i in items) else ""))
        for n, i in enumerate(items, 1):
            why = f" {i['why']} |" if "why" in i else ""
            lines.append(f"| {n} | {i['title']} (`{i['id']}`) | {i['module']} | {i['level']} | {i['tier']} | {i['minutes']} |{why}")
        lines.append("")
        if t.get("close_calls"):
            lines.append("Close calls (2 Top 75 hits, not on the list):")
            lines += [f"- {c['title']} (`{c['id']}`, {c['level']})" for c in t["close_calls"]]
            lines.append("")
        if t["gaps"]:
            lines.append("Soft prerequisites (on the list, builds on a lesson that is not; it opens anyway and shows it as \"Builds on\"):")
            lines += [f"- {g['lesson']} needs {', '.join(g['needs'])}" for g in t["gaps"]]
            lines.append("")
    return "\n".join(lines)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--track")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()
    print(report(args.track, args.json))
    return 0


if __name__ == "__main__":
    sys.exit(main())
