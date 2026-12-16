/**
 * Browser runner (Phase 4): the page's side of the Pyodide worker. One worker per tab, loaded on
 * the first run and kept for the next ones; runs go one at a time. A run past its time limit ends
 * the worker (the hard stop, like the server killing its subprocess) and the next run starts a new
 * one. If Python can't load (offline, the CDN blocked), the runner is marked unavailable and the
 * caller sends runs to the server.
 */
import { DEFAULT_PYODIDE_URL, LOAD_MS } from './runPlan'
import type { WorkerReply, WorkerRequest } from './python.worker'

export type BrowserOutcome =
  | { kind: 'done'; result: Record<string, unknown> }
  | { kind: 'timeout' }
  | { kind: 'crashed'; message: string }
  | { kind: 'unavailable'; message: string }

export const PYODIDE_URL: string = import.meta.env.VITE_PYODIDE_URL || DEFAULT_PYODIDE_URL

let worker: Worker | null = null
let loadedOnce = false
let unavailable = false
let nextId = 1
let queue: Promise<unknown> = Promise.resolve()

export function browserRunnerUnavailable(): boolean {
  return unavailable || typeof Worker === 'undefined'
}

/** True until Python has loaded once in this tab: the first run also downloads it. */
export function browserRunnerLoading(): boolean {
  return !loadedOnce
}

function freshWorker(): Worker {
  worker?.terminate()
  worker = new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' })
  return worker
}

function runOnce(payload: Record<string, unknown>, packages: string[], runMs: number): Promise<BrowserOutcome> {
  const w = worker ?? freshWorker()
  const id = nextId++
  return new Promise((resolve) => {
    let timer = 0
    const finish = (outcome: BrowserOutcome, kill: boolean) => {
      window.clearTimeout(timer)
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
      if (kill) {
        w.terminate()
        if (worker === w) worker = null
      }
      resolve(outcome)
    }
    const onMessage = (event: MessageEvent<WorkerReply>) => {
      const msg = event.data
      if (msg.id !== id) return
      if (msg.type === 'loaded') {
        // Python is ready: the run's own limit starts now, not during the download.
        loadedOnce = true
        window.clearTimeout(timer)
        timer = window.setTimeout(() => finish({ kind: 'timeout' }, true), runMs)
      } else if (msg.type === 'done') {
        try {
          finish({ kind: 'done', result: JSON.parse(msg.result) as Record<string, unknown> }, false)
        } catch {
          finish({ kind: 'crashed', message: 'The runner sent back a result it could not read.' }, true)
        }
      } else if (msg.stage === 'load') {
        unavailable = true
        finish({ kind: 'unavailable', message: msg.message }, true)
      } else {
        finish({ kind: 'crashed', message: msg.message }, true)
      }
    }
    const onError = (event: ErrorEvent) => {
      // The worker script itself failed (it couldn't load, or Python's stack overflowed).
      if (!loadedOnce) unavailable = true
      finish(loadedOnce ? { kind: 'crashed', message: event.message || 'The runner stopped.' }
        : { kind: 'unavailable', message: event.message || 'The runner could not start.' }, true)
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    timer = window.setTimeout(() => {
      unavailable = true
      finish({ kind: 'unavailable', message: 'Python took too long to load.' }, true)
    }, LOAD_MS)
    const request: WorkerRequest = { id, indexURL: PYODIDE_URL, payload, packages }
    w.postMessage(request)
  })
}

/** Runs one payload through browser_entry.run, after any run already in progress. */
export function runInBrowser(payload: Record<string, unknown>, packages: string[], runMs: number): Promise<BrowserOutcome> {
  const next = queue.then(() => runOnce(payload, packages, runMs))
  queue = next.catch(() => undefined)
  return next
}
