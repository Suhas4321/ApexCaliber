#!/usr/bin/env python3
"""Export the TypeScript IsolationTimeline 5x4 outcome matrix to backend/tests/fixtures/isolation_matrix.json.

Usage (from project root):
  backend/.venv/bin/python scripts/export_isolation_matrix.py          # write JSON
  backend/.venv/bin/python scripts/export_isolation_matrix.py --check  # fail if JSON on disk differs
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MJS = ROOT / "scripts/_isolation_export.mjs"
FIXTURE = ROOT / "backend/tests/fixtures/isolation_matrix.json"


def generate_json() -> str:
    proc = subprocess.run(
        ["node", str(MJS)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    data = json.loads(proc.stdout)
    return json.dumps(data, indent=2) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="verify fixture matches TypeScript model")
    args = ap.parse_args()

    rendered = generate_json()
    if args.check:
        if not FIXTURE.exists():
            print(f"FAIL: {FIXTURE.relative_to(ROOT)} does not exist", file=sys.stderr)
            return 1
        current = FIXTURE.read_text()
        if current != rendered:
            print(
                f"FAIL: {FIXTURE.relative_to(ROOT)} is stale; run scripts/export_isolation_matrix.py",
                file=sys.stderr,
            )
            return 1
        data = json.loads(rendered)
        cells = sum(len(sc["cells"]) for sc in data["scenarios"])
        print(f"OK: {FIXTURE.relative_to(ROOT)} matches isolation.ts ({len(data['scenarios'])} scenarios, {cells} cells)")
        return 0

    FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE.write_text(rendered)
    data = json.loads(rendered)
    cells = sum(len(sc["cells"]) for sc in data["scenarios"])
    print(f"wrote {FIXTURE.relative_to(ROOT)} ({len(data['scenarios'])} scenarios, {cells} cells)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
