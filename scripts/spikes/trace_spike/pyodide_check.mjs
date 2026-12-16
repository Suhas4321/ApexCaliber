// Phase 1 spike: run the same tracer and samples inside Pyodide (browser Python) under Node.
//
// Not a repo dependency. To run it:
//   mkdir /tmp/pyo && cd /tmp/pyo && npm i pyodide@314.0.8
//   NODE_PATH=/tmp/pyo/node_modules node scripts/spikes/trace_spike/pyodide_check.mjs
// Packages (fastapi, pandas, ...) are fetched from the Pyodide CDN on first load. Where the
// CDN is unreachable, unpack the official full release (github.com/pyodide/pyodide/releases,
// pyodide-314.0.8.tar.bz2) and set PYODIDE_INDEX_URL=/path/to/pyodide/ to load from disk.
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(join(process.env.NODE_PATH || ".", "x.js"));
const { loadPyodide } = require("pyodide");
const here = dirname(fileURLToPath(import.meta.url));

const py = await loadPyodide(
  process.env.PYODIDE_INDEX_URL ? { indexURL: process.env.PYODIDE_INDEX_URL } : {},
);
const report = { pyodide: py.version };
report.python = py.runPython("import sys; sys.version.split()[0]");

const t0 = Date.now();
await py.loadPackage(["pandas", "fastapi", "httpx"], { messageCallback: () => {} });
report.package_load_ms = Date.now() - t0;

py.FS.mkdirTree("/spike/samples");
for (const f of ["tracer.py", "asgi_driver.py", "run_spike.py"]) {
  py.FS.writeFile(`/spike/${f}`, readFileSync(join(here, f), "utf8"));
}
for (const f of readdirSync(join(here, "samples"))) {
  py.FS.writeFile(`/spike/samples/${f}`, readFileSync(join(here, "samples", f), "utf8"));
}

report.probes = JSON.parse(py.runPython(`
import json, sys
out = {}
try:
    import threading
    t = threading.Thread(target=lambda: None); t.start(); t.join()
    out["threads"] = "ok"
except Exception as exc:
    out["threads"] = f"{type(exc).__name__}: {exc}"
out["has_settrace"] = hasattr(sys, "settrace")
out["has_monitoring"] = hasattr(sys, "monitoring")
import fastapi, pandas, starlette, pydantic
out["versions"] = {"fastapi": fastapi.__version__, "starlette": starlette.__version__,
                   "pydantic": pydantic.VERSION, "pandas": pandas.__version__}
json.dumps(out)
`));

// Pyodide has no threads, so FastAPI's thread pool for plain `def` endpoints can't start.
// The shim runs those endpoints inline on the event loop instead. Reported both ways.
const runAll = (shim) => py.runPythonAsync(`
import sys, json, time, inspect
sys.path.insert(0, "/spike")
from tracer import run_program, run_program_async
from run_spike import SAMPLES, summarise
import anyio.to_thread
if not hasattr(anyio.to_thread, "_real_run_sync"):
    anyio.to_thread._real_run_sync = anyio.to_thread.run_sync
async def _inline(func, *args, **kwargs):
    return func(*args)
anyio.to_thread.run_sync = _inline if ${shim ? "True" : "False"} else anyio.to_thread._real_run_sync
rows = []
for name in SAMPLES:
    src = open(f"/spike/samples/{name}.py").read()
    t0 = time.perf_counter()
    try:
        if "async def amain" in src:
            res = await run_program_async(src)
        else:
            res = run_program(src)
        rows.append(summarise(name, res, (time.perf_counter() - t0) * 1000))
    except BaseException as exc:
        rows.append({"sample": name, "crashed": f"{type(exc).__name__}: {exc}"})
json.dumps(rows, default=str)
`);
report.samples_no_shim = JSON.parse(await runAll(false));
report.samples_with_thread_shim = JSON.parse(await runAll(true));
console.log(JSON.stringify(report, null, 2));
process.exit(0);
