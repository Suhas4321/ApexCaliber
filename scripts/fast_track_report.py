#!/usr/bin/env python3
"""Fast-track ("Interview essentials") lists per track, for the owner's review.

Prints Markdown: for every v3 track, the lessons marked `fast_track: true` (module, level, tier, minutes).
DSA has no fast-track lessons on purpose (owner, 16 Dec 2026): its interview sets (Top 30 to Top 120,
content/prep_sets/dsa.yaml) already are its fast track.

For every track it also lists "soft prerequisites": a lesson on the list that builds on a lesson that is
not. A fast-track lesson only waits for prerequisites that are also on the fast track (learning.py), so
these open anyway and show the other lesson as "Builds on". Add it to the list if it should be required.
Prerequisites in other tracks count too. It also lists "cross-track gates": a lesson on the list that waits
for a fast-track lesson in another track, so it stays locked until that one is mastered.

Run: backend/.venv/bin/python scripts/fast_track_report.py [--track os] [--json]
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
            data["_track"] = track
            out.append(data)
    return sorted(out, key=lambda d: (d["_module_position"], d["position"]))


def gaps(rows: list[dict], every: dict[str, dict], fast: set[str]) -> tuple[list[tuple[dict, list[dict]]], list[tuple[dict, list[dict]]]]:
    """For the fast-track lessons in `rows`: (soft prerequisites, cross-track gates). A soft prerequisite is
    one that is not on the fast track, in any track; the lesson opens without it. A cross-track gate is a
    fast-track prerequisite in another track; the lesson stays locked until it is mastered."""
    soft, cross = [], []
    for r in rows:
        if r["id"] not in fast:
            continue
        parents = [every[p] for p in r.get("prereqs", []) if p in every]
        missing = [p for p in parents if p["id"] not in fast]
        gates = [p for p in parents if p["id"] in fast and p["_track"] != r["_track"]]
        if missing:
            soft.append((r, missing))
        if gates:
            cross.append((r, gates))
    return soft, cross


def _label(p: dict, track: str) -> str:
    return p["title"] if p["_track"] == track else f"{p['title']} ({p['_track']})"


def tracks() -> list[str]:
    return sorted(p.parent.name for p in CONTENT.glob("*/track.yaml"))


def report(only: str | None, as_json: bool) -> str:
    result = {}
    every = {r["id"]: r for t in tracks() for r in lessons(t)}
    fast = {i for i, r in every.items() if r.get("fast_track")}
    for track in tracks():
        if only and track != only:
            continue
        rows = lessons(track)
        marked = [r for r in rows if r.get("fast_track")]
        if not marked:
            continue
        result[track] = {
            "lessons": len(rows),
            "minutes": sum(r["minutes"] for r in rows),
            "items": [
                {"id": r["id"], "title": r["title"], "module": r["_module_title"], "level": LEVEL[r["level"]],
                 "tier": r["tier"], "minutes": r["minutes"]}
                for r in marked
            ],
        }
        soft, cross = gaps(rows, every, fast)
        result[track]["gaps"] = [{"lesson": r["title"], "needs": [_label(m, track) for m in miss]} for r, miss in soft]
        result[track]["cross_track_gates"] = [{"lesson": r["title"], "waits_for": [_label(m, track) for m in g]} for r, g in cross]
    if as_json:
        return json.dumps(result, indent=2)
    lines = []
    for track, t in result.items():
        items = t["items"]
        mins = sum(i["minutes"] for i in items)
        levels = {k: sum(1 for i in items if i["level"] == k) for k in ("Beginner", "Core", "Advanced")}
        lines.append(f"### {track}: {len(items)} of {t['lessons']} lessons, about {mins} of {t['minutes']} minutes")
        lines.append(f"Levels: {levels['Beginner']} beginner, {levels['Core']} core, {levels['Advanced']} advanced.")
        lines.append("")
        lines.append("| # | Lesson | Module | Level | Tier | Min |")
        lines.append("|---|---|---|---|---|---|")
        for n, i in enumerate(items, 1):
            lines.append(f"| {n} | {i['title']} (`{i['id']}`) | {i['module']} | {i['level']} | {i['tier']} | {i['minutes']} |")
        lines.append("")
        if t["gaps"]:
            lines.append("Soft prerequisites (on the list, builds on a lesson that is not; it opens anyway and shows it as \"Builds on\"):")
            lines += [f"- {g['lesson']} needs {', '.join(g['needs'])}" for g in t["gaps"]]
            lines.append("")
        if t["cross_track_gates"]:
            lines.append("Locked by another track's essentials (on the list, waits for a fast-track lesson in another track):")
            lines += [f"- {g['lesson']} waits for {', '.join(g['waits_for'])}" for g in t["cross_track_gates"]]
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
