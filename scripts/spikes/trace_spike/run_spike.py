"""Run the five Phase 1 samples under the program tracer and write results JSON.

Usage:  python scripts/spikes/trace_spike/run_spike.py [--out results.json]
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from tracer import run_program  # noqa: E402

SAMPLES = ["streaming_endpoint", "blocking_in_async", "agent_loop", "pandas_pipeline", "thread_race"]


def summarise(name: str, res: dict, wall_ms: float) -> dict:
    events = {}
    for s in res["steps"]:
        events[s["event"]] = events.get(s["event"], 0) + 1
    return {
        "sample": name,
        "ok": res["ok"],
        "result": res["result"],
        "error": res["error"],
        "first_error_line": res["first_error_line"],
        "lanes": res["lanes"],
        "step_count": len(res["steps"]),
        "events": events,
        "truncated": res["truncated"],
        "wall_ms": round(wall_ms, 1),
    }


def run_all() -> list[dict]:
    out = []
    for name in SAMPLES:
        src = (HERE / "samples" / f"{name}.py").read_text()
        t0 = time.perf_counter()
        res = run_program(src)
        out.append({"summary": summarise(name, res, (time.perf_counter() - t0) * 1000), "trace": res})
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=None)
    args = ap.parse_args()
    results = run_all()
    print(json.dumps([r["summary"] for r in results], indent=2))
    if args.out:
        Path(args.out).write_text(json.dumps(results, indent=1, default=str))


if __name__ == "__main__":
    main()
