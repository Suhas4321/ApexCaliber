/**
 * Browser runner (Phase 4): Python in Pyodide, in a module Web Worker, so learner code never runs
 * on the server or on the page's own thread. It loads the same Python files the server uses and
 * calls browser_entry.run. The page owns the time limit: it terminates this worker when a run
 * passes its limit (src/runner/browserRunner.ts).
 */
import browserEntry from '../../../backend/app/runner/browser_entry.py?raw'
import harness from '../../../backend/app/runner/harness.py?raw'
import practicalCore from '../../../backend/app/runner/practical_core.py?raw'
import programTrace from '../../../backend/app/runner/program_trace.py?raw'

interface Pyodide {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void }
  globals: { set(name: string, value: unknown): void }
  runPython(code: string): unknown
  runPythonAsync(code: string): Promise<unknown>
  loadPackage(names: string[]): Promise<unknown>
  loadPackagesFromImports(code: string): Promise<unknown>
}

export type WorkerRequest = { id: number; indexURL: string; payload: Record<string, unknown>; packages: string[] }
export type WorkerReply =
  | { id: number; type: 'loaded' }
  | { id: number; type: 'done'; result: string }
  | { id: number; type: 'failed'; stage: 'load' | 'run'; message: string }

// The app's TypeScript settings carry DOM types, not WebWorker ones; this is the worker's own scope.
const scope = self as unknown as {
  postMessage(message: WorkerReply): void
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  onunhandledrejection: ((event: PromiseRejectionEvent) => void) | null
}
let ready: Promise<Pyodide> | null = null

async function boot(indexURL: string): Promise<Pyodide> {
  const mod = (await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`)) as {
    loadPyodide(opts: { indexURL: string }): Promise<Pyodide>
  }
  const py = await mod.loadPyodide({ indexURL })
  py.FS.mkdirTree('/runner')
  const files: Record<string, string> = {
    'browser_entry.py': browserEntry,
    'harness.py': harness,
    'practical_core.py': practicalCore,
    'program_trace.py': programTrace,
  }
  for (const [name, text] of Object.entries(files)) py.FS.writeFile(`/runner/${name}`, text)
  py.runPython("import sys\nsys.path.insert(0, '/runner')\nimport browser_entry")
  return py
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const { id, indexURL, payload, packages } = event.data
  const reply = (msg: WorkerReply) => scope.postMessage(msg)
  let py: Pyodide
  try {
    ready ??= boot(indexURL)
    py = await ready
    if (packages.length) {
      await py.loadPackage(packages)
      // Import them now: a first pandas import takes seconds, which must not count against the run.
      py.runPython('import numpy, pandas')
    }
    await py.loadPackagesFromImports(String(payload.code ?? ''))
  } catch (e) {
    ready = null
    reply({ id, type: 'failed', stage: 'load', message: (e as Error)?.message ?? String(e) })
    return
  }
  reply({ id, type: 'loaded' })
  // When Python itself dies mid-run (its stack overflowed), the await below never settles and the
  // error only shows up here. Ask Python for something small: a dead one throws.
  scope.onunhandledrejection = (e) => {
    try {
      py.runPython('0')
    } catch {
      reply({ id, type: 'failed', stage: 'run', message: (e.reason as Error)?.message ?? String(e.reason) })
    }
  }
  try {
    py.globals.set('payload_json', JSON.stringify(payload))
    const result = await py.runPythonAsync('import browser_entry\nawait browser_entry.run(payload_json)')
    reply({ id, type: 'done', result: String(result) })
  } catch (e) {
    reply({ id, type: 'failed', stage: 'run', message: (e as Error)?.message ?? String(e) })
  }
}
