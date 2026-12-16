"""Open every legacy lesson id through the lessons API and check it lands on the live lesson.

Reads legacy_ids from content/**/*.lesson.yaml. Runs the app on a throwaway
SQLite file in a temp folder, so backend/patternforge.db is never opened.

Fails (exit 1) when an old id does not answer 200 with the live lesson's id.

Usage (from the project root):
  backend/.venv/bin/python scripts/check_legacy_ids_api.py
"""
import glob
import os
import sys
import tempfile
from pathlib import Path

import yaml

tmp = Path(tempfile.mkdtemp(prefix="pf-scratch-"))
os.environ["DATABASE_URL"] = f"sqlite:///{tmp / 'scratch.db'}"
os.environ["BACKUP_DIR"] = str(tmp / "backups")
sys.path.insert(0, "backend")

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

expected = {}
for path in sorted(glob.glob("content/**/*.lesson.yaml", recursive=True)):
    data = yaml.safe_load(open(path, encoding="utf-8")) or {}
    for old in data.get("legacy_ids") or []:
        expected[old] = data.get("id")

bad = 0
with TestClient(app) as client:
    session = client.get("/api/local-auth/session").json()
    if session.get("needs_setup"):
        client.post("/api/local-auth/setup", json={"username": "scratch", "password": "scratch-password-1234"})
    for old, live in sorted(expected.items()):
        reply = client.get(f"/api/lessons/{old}")
        got = reply.json().get("id") if reply.status_code == 200 else None
        if reply.status_code != 200 or got != live:
            bad += 1
            print(f"BAD {old} -> {reply.status_code} {got} (expected {live})")

print(f"{len(expected)} legacy ids opened through /api/lessons, {bad} bad")
sys.exit(1 if bad else 0)
