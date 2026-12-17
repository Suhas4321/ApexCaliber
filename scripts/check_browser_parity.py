#!/usr/bin/env python3
"""Check that the browser runner gives the same results as the server runners (Phase 4).

The browser runner (frontend/src/runner) runs Python in Pyodide inside a Web Worker. It loads
backend/app/runner/browser_entry.py with harness.py, practical_core.py and program_trace.py, the
same files the server uses. This script runs every DSA (python_trace) and practical
(python_practical) question twice and compares the results:

- server: app.runner.dispatcher.dispatch_run, as POST /api/questions/<slug>/run calls it (a
  subprocess per run, per-test timers, a watchdog thread for traces);
- browser, simulated in CPython: one long-lived child process (like the worker, reused across
  runs) where starting a thread raises "can't start new thread" and there is no interval timer,
  as in Pyodide. It calls browser_entry.run the way the worker does, with the big test (scale)
  in a second call of its own.

Pyodide itself is not run here (it isn't installed on the build machine); this checks the Python
side of the browser runner: no watchdog, no timers, coroutines awaited instead of asyncio.run.

Cases: each question's main target with its solution and with its starter code, and each drill
with its solution. Code that the browser runner sends to the server (threads, asyncio.run: see
frontend/src/runner/serverOnly.json) is skipped and counted.

Compared: compile and fatal error types, each test's passed flag, actual value and error type,
the trace's test index, truncation, error type and step skeleton (event, line, function), and the
big test's passed and too_slow flags and growth label. Run times and timings are not compared.

Run: backend/.venv/bin/python scripts/check_browser_parity.py [--limit N] [--only SLUG]
Exit 1 if any case differs.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import signal
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
SERVER_ONLY = json.loads((ROOT / "frontend/src/runner/serverOnly.json").read_text())["rules"]
RUNNERS = {"python_trace", "python_practical"}


def server_only(code: str) -> str | None:
    for rule in SERVER_ONLY:
        if re.search(rule["pattern"], code):
            return rule["reason"]
    return None


def load_cases(only: str | None) -> list[dict]:
    import yaml

    cases = []
    for path in sorted((ROOT / "content/questions").glob("*/*.yaml")):
        q = yaml.safe_load(path.read_text())
        runner = q.get("runner_type") or "python_trace"
        if runner not in RUNNERS or "function" not in q or "tests" not in q:
            continue
        if only and q["slug"] != only:
            continue
        reference = q["solution"]["code"]
        base = {"slug": q["slug"], "runner_type": runner}
        main = {**base, "function": q["function"], "tests": q["tests"], "trace_test_index": q.get("visualize_test", 0),
                "scale": {**q["scale"], "reference": reference} if q.get("scale") else None}
        cases.append({**main, "case": "main/solution", "code": reference})
        if q.get("starter_code"):
            cases.append({**main, "case": "main/starter", "code": q["starter_code"]})
        for i, d in enumerate(q.get("drills") or []):
            if "function" in d and "tests" in d and d.get("solution"):
                cases.append({**base, "case": f"drill:{i}/solution", "code": d["solution"], "function": d["function"],
                              "tests": d["tests"], "trace_test_index": 0, "scale": None})
    return cases


def run_server(c: dict) -> dict:
    from app.runner.dispatcher import dispatch_run

    return dispatch_run(runner_type=c["runner_type"], code=c["code"], content={}, spec=c["function"],
                        tests=c["tests"], trace_test_index=c["trace_test_index"], visualize=True, max_steps=200,
                        auto_first_failure=True, scale=c["scale"])


def browser_child() -> None:
    """One process for every browser run, set up like Pyodide: no threads, no interval timer."""
    import threading

    def no_thread(self):
        raise RuntimeError("can't start new thread")

    threading.Thread.start = no_thread

    def no_timer(*_args):
        raise AttributeError("no interval timer")

    signal.setitimer = no_timer  # still true after browser_entry reloads harness between runs
    from app.runner import browser_entry

    browser_entry.ISOLATE = True  # one interpreter for every run, reset in between, as in the tab

    def call(payload: dict) -> dict:
        return json.loads(asyncio.run(browser_entry.run(json.dumps(payload))))

    for line in sys.stdin:
        c = json.loads(line)
        payload = {**c, "max_steps": 200, "auto_first_failure": True, "scale": None}
        if c["runner_type"] == "python_practical":  # the page's two calls: the tests, then the trace
            out = call({**payload, "trace_test_index": None})
            if out.get("results") and c["trace_test_index"] is not None:
                out["trace"] = call({**payload, "only": "trace", "results": out["results"]}).get("trace")
        else:
            out = call(payload)
        results = out.get("results") or []
        if c["scale"] and results and all(r["passed"] for r in results):  # the worker's second call
            big = call({**payload, "scale": c["scale"], "only": "scale"})
            out["scale"] = big.get("scale")
        print(json.dumps(out, default=repr), flush=True)


def summary(out: dict) -> dict:
    def kind(e):
        return (e or {}).get("type")

    trace = out.get("trace") or None
    scale = out.get("scale") or None
    return {
        "compile_error": kind(out.get("compile_error")),
        "fatal_error": kind(out.get("fatal_error")),
        "tests": [(r["passed"], json.dumps(r["actual"], sort_keys=True, default=repr), kind(r["error"]))
                  for r in out.get("results") or []],
        "trace": None if trace is None else {
            "test_index": trace.get("test_index"),
            "truncated": trace.get("truncated"),
            "error": kind(trace.get("error")),
            "skeleton": [(s.get("event"), s.get("line"), s.get("func")) for s in trace.get("steps") or []],
        },
        "scale": None if scale is None else {
            "passed": scale.get("passed"), "too_slow": scale.get("too_slow"),
            "label": (scale.get("estimate") or {}).get("label"),
        },
    }


def first_difference(a, b, path="") -> str:
    if isinstance(a, dict) and isinstance(b, dict):
        for k in a.keys() | b.keys():
            if a.get(k) != b.get(k):
                return first_difference(a.get(k), b.get(k), f"{path}.{k}")
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        for i, (x, y) in enumerate(zip(a, b)):
            if x != y:
                return first_difference(x, y, f"{path}[{i}]")
    return f"{path}: server {str(a)[:160]} | browser {str(b)[:160]}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int)
    ap.add_argument("--only")
    ap.add_argument("--browser-child", action="store_true")
    args = ap.parse_args()
    if args.browser_child:
        browser_child()
        return 0

    cases = load_cases(args.only)
    skipped = [c for c in cases if server_only(c["code"])]
    cases = [c for c in cases if not server_only(c["code"])][: args.limit]
    child = subprocess.Popen([sys.executable, __file__, "--browser-child"], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, text=True, cwd=ROOT / "backend")
    with ThreadPoolExecutor(4) as pool:
        server = list(pool.map(run_server, cases))
    browser = []
    for c in cases:
        child.stdin.write(json.dumps(c) + "\n")
        child.stdin.flush()
        browser.append(json.loads(child.stdout.readline()))
    child.stdin.close()
    child.wait()

    bad = 0
    for c, s, b in zip(cases, server, browser):
        ss, bs = summary(s), summary(b)
        if ss != bs:
            bad += 1
            print(f"DIFF {c['slug']} {c['case']} {first_difference(ss, bs)}")
    print(f"{len(cases)} cases, {bad} differ, {len(skipped)} skipped as server-only "
          f"({', '.join(sorted({c['slug'] for c in skipped})) or 'none'})")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
