# 07 · Trace everywhere and real-world practice: Phase 1 tracer test

> **Status:** Phase 1 done 16 Dec 2026 on branch `spike/phase1-tracer-test` (PR #9 to `main`, waiting for the owner, unchanged). Phase 2 (fast track and levels) is in its own PR #8. On 16 Dec the owner asked for phases 3 to 8 to be built overnight as stacked PRs on the joined backend line, none merged; this spike is joined onto that line as `spike/phase1-tracer-test-joined`. Progress is in [`OVERNIGHT_REPORT.md`](../OVERNIGHT_REPORT.md).
> **Plan:** the phased plan lives in the owner's Claude Doc "ApexCaliber: phased plan for the next stage". This file holds the Phase 1 result and what it changes for later phases.
> **Scope of Phase 1:** a throwaway test under `scripts/spikes/trace_spike/`. No product code, content, database or frontend changed. `backend/app/runner/` is untouched.

## 1. The question Phase 1 answers

Can one line tracer follow a whole learner program, not only one DSA function, including async tasks, a streaming FastAPI endpoint, FastAPI's thread pool, threads and pandas, and stop at the line where it breaks? And does the same tracer run in browser Python (Pyodide), where Phase 4 wants to run practice code?

## 2. How to run it

```bash
python -m pytest scripts/spikes/trace_spike -q            # 9 checks
python scripts/spikes/trace_spike/run_spike.py            # summary of the five samples
# Pyodide (optional; not a repo dependency):
mkdir /tmp/pyo && (cd /tmp/pyo && npm i pyodide@314.0.8)
NODE_PATH=/tmp/pyo/node_modules node scripts/spikes/trace_spike/pyodide_check.mjs
```

The Pyodide CDN (`cdn.jsdelivr.net`) was not reachable from the build machine, so the Pyodide run loaded packages from the official full release (`pyodide-314.0.8.tar.bz2` from the GitHub release page) with `PYODIDE_INDEX_URL`.

Files: `tracer.py` (the tracer, standard library only), `asgi_driver.py` (calls an ASGI app in-process, no server), `samples/` (five learner-style programs), `run_spike.py`, `test_trace_spike.py`, `pyodide_check.mjs`.

## 3. Results

CPython 3.13.18 (fastapi 0.168.1, pandas from `backend/requirements.txt`) and Pyodide 314.0.8 (Python 3.14.2, fastapi 0.136.1, starlette 1.0.0, pydantic 2.12.5, pandas 3.0.2) under Node 22.

| Sample | What it shows | CPython 3.13 | Pyodide |
| :--- | :--- | :--- | :--- |
| `streaming_endpoint` | FastAPI `async def` streaming 4 tokens, plus a plain `def` endpoint | Runs. Lanes: main, the request task, Starlette's streaming task, and `AnyIO worker thread` for the `def` endpoint | Fails with `can't start new thread` at the `def` endpoint. Runs once FastAPI's thread pool call is replaced by an inline call (see § 4.5) |
| `blocking_in_async` | `time.sleep` inside `async def` vs `await asyncio.sleep`, two requests at once | Runs. 0.4 s blocking vs 0.2 s awaiting; the trace shows request b's first line only after request a's sleep line ends | Same result when run on Pyodide's own event loop |
| `agent_loop` | Agent graph with unconditional edges, stopped by a step guard | Fails at the guard's `raise` line, as expected | Same |
| `pandas_pipeline` | Group-by then a wrong column name | Fails with `KeyError: 'order'` on that line; DataFrame locals shown as shape and columns | Same |
| `thread_race` | Two threads doing read, `sleep(0)`, write on a shared counter | Runs with one lane per worker; ended at 20 or 21 of 40 in our runs | Can't run: no threads in Pyodide |

All 9 checks in `test_trace_spike.py` pass, five runs in a row. The repo's own checks also pass on the branch (see the PR).

## 4. What we learned

1. **One tracer covers whole programs.** `sys.settrace` plus `threading.settrace`, filtered to the learner's own file (`<solution>`), traces async tasks, async generators, FastAPI's thread pool and plain threads. Library code (FastAPI, Starlette, pandas) never shows up as steps. Each step carries its lane, so the player can draw one row per request or thread.
2. **`await` looks like a finished function to `settrace`.** Every pause shows up as a `return`, and every resume as a new `call` followed by a `StopIteration` exception. Our first run therefore flagged a "failing line" in code that passed. The spike fixes this: a pause is recorded as `suspend` and a resume as `resume` (detected from the frame's flags and its current instruction on CPython 3.12+), and `StopIteration`, `StopAsyncIteration` and `GeneratorExit` are not treated as errors. Phase 3 must carry this over; the current `harness.py` never met it because DSA code has no `await`.
3. **The failing line comes from the traceback, not from the first exception event.** A learner may catch an exception on purpose. The spike takes the deepest line of the learner's own file in the final traceback, which is the line that actually broke.
4. **The streaming 504 story is visible in a trace.** With `time.sleep` in `async def`, request b's first step waits about 200 ms behind request a's sleep line; with `await asyncio.sleep` the two interleave. That is exactly the picture the streaming incident module needs, and it came from real code, not a hand-made animation.
5. **Pyodide runs the tracer, pandas and FastAPI, with two changes.**
   - `asyncio.run` fails under Node 22 (it needs WebAssembly stack switching). Awaiting the learner's `async def amain()` on Pyodide's own event loop works, so the browser runner should call an async entry point instead of `asyncio.run`. Real browsers were not tested.
   - Pyodide has no threads. FastAPI runs plain `def` endpoints in a thread pool, so they fail. Replacing `anyio.to_thread.run_sync` with an inline call made the endpoint work. The cost is that a blocking `def` endpoint no longer shows the thread-pool lesson in the browser.
6. **Thread lessons can't run in the browser.** The race sample, and lessons on locks, the GIL and thread pools (Python Concurrency Labs in `python_data`), need a server runner or a trace recorded ahead of time in CPython. Phase 3 already plans build-time traces for lesson code; Phase 4 should list thread-based practice as server-only or trace-only.
7. **Cost.** A 20,000-iteration loop took 0.4 ms untraced and 137 ms traced (40,005 steps, about 3.4 µs per step including the locals snapshot). A step cap is required; 5,000 steps per run is the spike's default and was never reached by the samples.
8. **Lane names need work.** asyncio names tasks `Task-1`, and Starlette's streaming task has a long internal name. Phase 3 should map lanes to labels a learner understands ("request a", "token stream", "thread pool").
9. **Tracing changes timing.** The race lost about half the updates in our runs. Race lessons should say that the exact count varies from run to run.

## 5. What this changes in the plan

- **Phase 3 (trace engine v2):** start from `tracer.py`'s approach: program mode, lanes, suspend and resume, failing line from the traceback, control-flow exceptions ignored, friendly lane labels.
- **Phase 4 (browser runner):** async entry point instead of `asyncio.run`; ship the thread-pool shim for FastAPI; mark thread-based practice as server-only or trace-only. The runner-location decision in the plan stays the owner's.
- **Still untested:** real browsers (Chrome, Firefox, Safari), the real LangGraph library (the sample is a plain-Python graph with the same shape), `sys.monitoring` (present in both runtimes), memory limits, and package download time from the CDN.

## 6. Phase 3 built: trace engine v2 (overnight step 4)

`backend/app/runner/program_trace.py` replaces the spike tracer for product code. It is standard library only, so Phase 4 can load the same file in Pyodide.

- **Program mode:** `run_program(source, entry="main", tests_source=None)` traces a whole file, including its top-level code, then an optional tests file whose `test_*` functions stop at the first failure. It returns steps, lanes with readable labels, an output log, an HTTP log (requests through the injected `asgi_driver` module), the first failing line and file, and the tests.
- **Steps** keep `harness.py`'s shape (`event`, `line`, `func`, `depth`, `frames`, `heap`), so the existing trace player shows them, and add `lane`, `ms`, `params`, `raised`, and the events `suspend` and `resume`.
- **Practical runs** (`python_practical`) now return a real trace of one test (the visualize test, or the first failing one), with the learner step cap of 200 (D4). Before, they returned a made-up three-step timeline that showed the same rows three times.
- **Golden traces** for the five spike programs are in `backend/tests/golden_traces/`, written by `scripts/build_traces.py` and checked by `--check` and `tests/test_program_trace.py`. They keep only what is the same on every run: the step skeleton (event, line, function, lane, depth), lanes, output, HTTP log and result. `thread_race` keeps only a summary, because which thread runs which line changes from run to run, and that is what it teaches. `blocking_in_async`'s numbers are timings, so its test checks only that blocking takes longer than awaiting.

What the spike found for each program, and what Phase 3 does with it:

| Program | Spike result | In Phase 3 |
| :--- | :--- | :--- |
| `streaming_endpoint` | CPython: 4 lanes. Pyodide: **FastAPI's thread pool for plain `def` endpoints does not work** (`can't start new thread`). An inline call in place of `anyio.to_thread.run_sync` makes it run, but the thread-pool lane is lost | Golden trace recorded in CPython at build time: 4 lanes, labelled Main thread, Async task 1, Streaming response task, Thread pool worker (def endpoint). **Fallback:** the browser plays this server-made trace; Phase 4 marks thread-pool practice as server-only or trace-only |
| `blocking_in_async` | Same in both: 0.4 s blocking vs 0.2 s awaiting | Golden skeleton; the test checks blocking > awaiting |
| `agent_loop` | Fails at the guard's `raise` in both | Golden: `GraphRecursionError` at line 17 |
| `pandas_pipeline` | `KeyError: 'order'` in both | Golden: line 13; DataFrames show as shape and columns |
| `thread_race` | CPython 20 or 21 of 40; Pyodide can't run it | Golden summary only (3 lanes); same server-made-trace fallback as above |

Fixed from the Phase 1 review, each with a test in `tests/test_program_trace.py`: a `__repr__` that raises, pooled worker threads keeping an old run's tracer, a step cap swallowed by a bare `except:`, a cap hit inside a worker thread reporting success, an error in top-level code escaping, a cancelled task recorded as a pause, and a generator closed early recorded as a pause.

**Limits:** Python turns tracing off whenever the trace function raises, so code that nests bare `except:` two deep inside a loop can still outrun the in-process step cap; the practical runner's subprocess timeout (and, in Phase 4, `worker.terminate()`) is the hard stop. Async entry points use `asyncio.run`, which fails under Node 22's Pyodide; Phase 4 must await `amain()` instead. SQL traces are unchanged (still three fixed steps); a clause-by-clause SQL trace is left for later.


## 7. Phase 4 built: browser runner (overnight step 5)

DSA questions (`python_trace`) and practical questions (`python_practical`) now run in the learner's browser first (D2), in Pyodide inside a module Web Worker, with today's step cap of 200 and today's time limits (D4). The worker loads the same four Python files the server uses (`browser_entry.py`, `harness.py`, `practical_core.py`, `program_trace.py`), so results, traces and the big test have the server's shape and the results panel and trace player are unchanged. The page records each browser run with `POST /api/questions/<slug>/browser-run` (Submission language `py-browser`); a browser pass marks the practice done but proves nothing, as for any client-side check.

- **Where a run goes** (`frontend/src/runner/runPlan.ts`): SQL and FastAPI labs stay on the server. So does code that starts threads or processes or calls `asyncio.run` (`frontend/src/runner/serverOnly.json`), code that only starts a thread at run time ("can't start new thread"), every run in a tab where Python didn't load, and every run when `VITE_PYTHON_RUNNER=server`. `VITE_PYODIDE_URL` changes where Pyodide loads from (default: Pyodide 314.0.8 on jsDelivr).
- **No threads in Pyodide:** the trace engine has no watchdog there; it checks the step cap and a deadline at each traced step. Async targets are awaited on the running loop, not with `asyncio.run`. The DSA harness has no per-test timer there; the page's limit ends the worker instead (so one endless test times out the whole run, where the server marks only that test), and a big test that finishes after its limit is marked too slow.
- **Calls:** the tests, then the big test (DSA) or the trace (practical) in a call of its own, so a slow big test or traced re-run loses only its own part. One interpreter per tab, reset after every run (builtins, `sys.path`, recursion limit, the runner modules).
- **Evidence:** `scripts/check_browser_parity.py` runs every DSA and practical question's solution, starter and drill solutions through the server runners and through `browser_entry` set up like Pyodide (no threads, no interval timer, one reset interpreter): 1242 cases, 0 differ, 5 skipped as server-only. `backend/tests/test_browser_runner.py` and `frontend/tests/browserRunner.test.mjs` cover the rest.
- **Not checked:** Pyodide itself never ran here (it isn't installed, and installing it is not allowed). Unchecked in a real browser: the worker loading Pyodide, the first-load wait, pandas in Pyodide, and the recursion limit of 5000 (a stack overflow ends the worker, reported as Crashed). The hosted site stays paused: both `/run` and `/browser-run` answer 503 there until the owner turns the browser runner on.

## 8. Phase 5 built: lesson format v3.1 (overnight step 6)

Worked scenarios are traced at build time with Phase 3's `program_trace.run_program` (step cap 400
for authored code) and stored beside the lesson, so the page never runs them. Addresses and
timings are taken out so a rebuild gives the same file. Practice scenarios use the practical
runner format, so Phase 4's browser runner runs them unchanged (cap 200, D4), with the server as
the fallback. Format rules: `PEDAGOGY_GUIDE.md` § 3.1.
