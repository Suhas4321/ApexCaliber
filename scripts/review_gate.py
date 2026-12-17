"""Run every mechanical review check on a worker branch, cheapest first, before a human reads a line.

Usage (from the project root):
  backend/.venv/bin/python scripts/review_gate.py WO-05 wo/05-m3-linear
  backend/.venv/bin/python scripts/review_gate.py WO-05 wo/05-m3-linear --base feat/dsa-concept-first

It checks the branch out into a temporary git worktree, so your own checkout is never touched, and
removes that worktree at the end. Exit 0 = every gate passed, 1 = at least one failed.

Gates, in order (see docs/work-orders/REVIEW_PROTOCOL.md):
  G1 branch contains the base branch (it was cut from it, or rebased on it)
  G2 every commit message names the work order ("Work-Order: WO-xx")
  G3 only files listed in the work order's "Files to create / change" table were touched
  G4 content/dsa/track.yaml unchanged (only WO-14* switch orders may change it)
  G5 content validators: validate_dsa.py on touched lesson folders, validate_prep_sets.py, validate_curriculum.py
  G6 backend tests, when backend/ or content/ was touched
  G7 frontend type check and build, when frontend/ was touched
"""
from __future__ import annotations

import argparse
import fnmatch
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PY = ROOT / "backend/.venv/bin/python"


def sh(cmd: list[str], cwd: Path = ROOT, timeout: int = 900) -> tuple[int, str]:
    run = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return run.returncode, (run.stdout + run.stderr).strip()


def allowed_files(order: str) -> list[str]:
    """Paths (or globs) in backticks in the first column of the order's 'Files to create / change' table."""
    path = next((ROOT / "docs/work-orders").glob(f"{order}-*.md"), None)
    if path is None:
        sys.exit(f"no work order file docs/work-orders/{order}-*.md")
    text = path.read_text()
    m = re.search(r"^## Files to create / change.*?$(.*?)^## ", text, re.S | re.M)
    if not m:
        sys.exit(f"{path.name} has no '## Files to create / change' section")
    out = []
    for line in m.group(1).splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if line.lstrip().startswith("|") and len(cells) >= 2:
            col = cells[1] if cells[0].isdigit() else cells[0]
            out += re.findall(r"`([^`]+)`", col)
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("order", help="work order id, e.g. WO-05")
    ap.add_argument("branch")
    ap.add_argument("--base", default="feat/dsa-concept-first")
    a = ap.parse_args()
    results: list[tuple[str, bool, str]] = []

    def gate(code: str, ok: bool, detail: str = "") -> None:
        results.append((code, ok, detail))
        print(f"{'PASS' if ok else 'FAIL'}  {code}  {detail.splitlines()[0] if detail else ''}")
        if not ok and detail.count("\n"):
            print("      " + "\n      ".join(detail.splitlines()[1:40]))

    rc, _ = sh(["git", "merge-base", "--is-ancestor", a.base, a.branch])
    gate("G1 based on " + a.base, rc == 0)

    _, log = sh(["git", "log", "--format=%H%x00%B%x1e", f"{a.base}..{a.branch}"])
    commits = [c.strip() for c in log.split("\x1e") if c.strip()]
    missing = [c.split("\x00")[0][:8] for c in commits if f"Work-Order: {a.order}" not in c]
    gate(f"G2 {len(commits)} commits name {a.order}", bool(commits) and not missing,
         f"commits without 'Work-Order: {a.order}': {missing}" if missing else "")

    _, names = sh(["git", "diff", "--name-only", f"{a.base}...{a.branch}"])
    changed = [n for n in names.splitlines() if n]
    allow = allowed_files(a.order)
    extra = [f for f in changed if not any(fnmatch.fnmatch(f, g) for g in allow)]
    gate(f"G3 {len(changed)} files touched, all listed in the order", not extra,
         "not in the order's file list:\n" + "\n".join(extra) if extra else "")

    tmp = Path(tempfile.mkdtemp(prefix=f"gate-{a.order}-"))
    wt = tmp / "wt"
    sh(["git", "worktree", "add", "--detach", str(wt), a.branch])
    try:
        if not a.order.startswith("WO-14"):  # only the switch orders may change which modules are live
            gate("G4 content/dsa/track.yaml unchanged", "content/dsa/track.yaml" not in changed)

        folders = sorted({str(Path(f).parent) for f in changed if f.startswith("content/dsa/") and f.endswith(".lesson.yaml")
                          and (wt / f).exists()})
        if folders:
            rc, out = sh([str(PY), "scripts/validate_dsa.py", *folders], cwd=wt)
            gate("G5 validate_dsa " + " ".join(folders), rc == 0, out.splitlines()[-1] + "\n" + out)
        rc, out = sh([str(PY), "scripts/validate_prep_sets.py"], cwd=wt)
        gate("G5 validate_prep_sets", rc == 0, out.splitlines()[-1] + "\n" + out)
        rc, out = sh([str(PY), "scripts/validate_curriculum.py"], cwd=wt)
        gate("G5 validate_curriculum", rc == 0, out.splitlines()[-1] + "\n" + out)

        if any(f.startswith(("backend/", "content/")) for f in changed):  # content changes can break backend tests too
            env = {**os.environ, "DATABASE_URL": f"sqlite:///{tmp / 'gate.db'}"}
            run = subprocess.run([str(PY), "-m", "pytest", "-q", "-x"], cwd=wt / "backend", capture_output=True, text=True, env=env, timeout=2400)
            out = (run.stdout + run.stderr).strip()
            gate("G6 backend tests", run.returncode == 0, out.splitlines()[-1] + "\n" + "\n".join(out.splitlines()[-30:]))

        if any(f.startswith("frontend/") for f in changed):
            (wt / "frontend/node_modules").symlink_to(ROOT / "frontend/node_modules")
            rc, out = sh(["npx", "tsc", "--noEmit"], cwd=wt / "frontend")
            gate("G7 frontend tsc", rc == 0, out[-2000:])
            rc, out = sh(["npm", "run", "build"], cwd=wt / "frontend")
            gate("G7 frontend build", rc == 0, out.splitlines()[-1] + "\n" + out[-2000:])
    finally:
        sh(["git", "worktree", "remove", "--force", str(wt)])

    failed = [c for c, ok, _ in results if not ok]
    print(f"\n{len(results)} gates · {len(failed)} failed" + (f": {', '.join(failed)}" if failed else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
