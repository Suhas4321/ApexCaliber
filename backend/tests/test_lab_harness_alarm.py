"""The scenario time limit must hold wherever SIGALRM lands, even inside the event loop's own callbacks.

Under load the alarm sometimes fired while asyncio ran a callback outside any coroutine. asyncio.Handle._run
logged and swallowed the ScenarioTimeout there, the loop lost that step and waited until the runner's wall
clock killed the whole lab ("broken PR does not fail ..." in test_world47_lab_validates_cleanly).
These tests deliver SIGALRM from a plain loop callback, which is the same spot, without needing load.
"""

import signal

from app.content_schema import Lab
from app.runner import lab_harness

# Normalised the way the runner receives it (defaults such as `concurrent` filled in).
SCENARIO = Lab.model_validate({
    "domain": "test",
    "scenarios": [{"name": "slow", "steps": [{"request": {"method": "GET", "path": "/slow"}, "expect": {"status": 200}}]}],
}).model_dump(mode="json")["scenarios"][0]

# The alarm is raised from a call_soon callback, then the handler awaits far longer than any test should take.
ALARM_IN_LOOP_CALLBACK = """
import asyncio, signal
from fastapi import FastAPI

app = FastAPI()

@app.get("/slow")
async def slow():
    asyncio.get_running_loop().call_soon(signal.raise_signal, signal.SIGALRM)
    await asyncio.sleep(30)
    return {"ok": True}
"""

# A task that ignores cancellation: asyncio.run's final clean-up would wait for it forever.
IGNORES_CANCEL = """
import asyncio, signal
from fastapi import FastAPI

app = FastAPI()
keep = []

async def stubborn():
    while True:
        try:
            await asyncio.sleep(10)
        except asyncio.CancelledError:
            pass

@app.get("/slow")
async def slow():
    keep.append(asyncio.create_task(stubborn()))
    asyncio.get_running_loop().call_soon(signal.raise_signal, signal.SIGALRM)
    await asyncio.sleep(30)
    return {"ok": True}
"""

FAST = """
from fastapi import FastAPI

app = FastAPI()

@app.get("/slow")
async def slow():
    return {"ok": True}
"""


def _run(code):
    previous = signal.getsignal(signal.SIGALRM)
    try:
        # A long real limit: only the alarm raised from the loop callback can stop this scenario in time.
        return lab_harness.run_scenario(code, SCENARIO, timeout=60, index=0)
    finally:
        signal.signal(signal.SIGALRM, previous)


def test_alarm_inside_a_loop_callback_reports_the_time_limit():
    res = _run(ALARM_IN_LOOP_CALLBACK)
    assert res["passed"] is False
    assert res["error"]["type"] == "TimeLimitExceeded"
    assert res["runtime_ms"] < 10_000  # it stopped at the alarm, not after the 30 s sleep


def test_time_limit_does_not_wait_for_tasks_that_ignore_cancel():
    res = _run(IGNORES_CANCEL)
    assert res["error"]["type"] == "TimeLimitExceeded"
    assert res["runtime_ms"] < 10_000


def test_no_alarm_still_passes():
    res = _run(FAST)
    assert res["passed"] is True and res["error"] is None


DEF_ENDPOINT_SLEEPS = """
import time
from fastapi import FastAPI

app = FastAPI()

@app.get("/slow")
def slow():
    time.sleep(2)
    return {"ok": True}
"""


def test_harness_process_exits_after_a_def_endpoint_times_out(tmp_path):
    # A plain `def` endpoint runs in an AnyIO worker thread. After the time limit that thread must not keep
    # the harness process alive, or the runner's wall clock kills the lab and drops every scenario result.
    import json
    import subprocess
    import sys

    payload = {"code": DEF_ENDPOINT_SLEEPS, "lab": {"scenarios": [SCENARIO], "fixtures": []}, "scenario_timeout": 1}
    (tmp_path / "payload.json").write_text(json.dumps(payload))
    harness = lab_harness.__file__
    proc = subprocess.run([sys.executable, "-I", harness, "payload.json", "result.json"], cwd=tmp_path,
                          capture_output=True, text=True, timeout=20)
    assert proc.returncode == 0
    result = json.loads((tmp_path / "result.json").read_text())
    assert result["results"][0]["error"]["type"] == "TimeLimitExceeded"
