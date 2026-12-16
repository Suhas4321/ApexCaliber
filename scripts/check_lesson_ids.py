"""Check lesson ids across every track.

Fails (exit 1) when:
  - a lesson file has no id,
  - a lesson id appears in more than one file,
  - a legacy_id equals a live lesson id, or two lessons claim the same legacy_id,
  - a prereq or see_also names an id that is not a live lesson.

Usage (from the project root):
  backend/.venv/bin/python scripts/check_lesson_ids.py
"""
import glob
import sys
from collections import defaultdict

import yaml

files = sorted(glob.glob("content/**/*.lesson.yaml", recursive=True))
problems = []
owners = defaultdict(list)    # id -> files
legacy = defaultdict(list)    # legacy id -> lesson ids
links = []                    # (file, key, target)
for path in files:
    data = yaml.safe_load(open(path, encoding="utf-8")) or {}
    lid = data.get("id")
    if not lid:
        problems.append(f"{path}: no id")
        continue
    owners[lid].append(path)
    for old in data.get("legacy_ids") or []:
        legacy[old].append(lid)
    for key in ("prereqs", "see_also"):
        for target in data.get(key) or []:
            links.append((path, key, target))

for lid, paths in owners.items():
    if len(paths) > 1:
        problems.append(f"duplicate id {lid}: {', '.join(paths)}")
for old, lids in legacy.items():
    if old in owners:
        problems.append(f"legacy id {old} (on {', '.join(lids)}) is also a live id")
    if len(set(lids)) > 1:
        problems.append(f"legacy id {old} is claimed by {', '.join(sorted(set(lids)))}")
for path, key, target in links:
    if target not in owners:
        problems.append(f"{path}: {key} names {target}, which is not a live lesson")

print(f"{len(owners)} lesson ids, {len(legacy)} legacy ids, {len(links)} prereq/see_also links checked")
for p in problems:
    print("FAIL", p)
sys.exit(1 if problems else 0)
