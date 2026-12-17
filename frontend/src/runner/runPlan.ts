/**
 * Browser runner (Phase 4): where a run happens and what its limits are. Pure functions only, so
 * tests/browserRunner.test.mjs can check them without a browser.
 *
 * D2: learner code runs in the browser first (Pyodide in a Web Worker). The server runs it when
 * the browser can't: SQL and FastAPI labs, code that starts threads or calls asyncio.run (see
 * serverOnly.json), or when Pyodide didn't load. D4: today's step cap (200) and time limits.
 */
import type { RunError, ScaleResult, TestResult } from '../api/types'

export type ServerOnlyRule = { pattern: string; reason: 'threads' | 'event_loop' | string }
export type Where = 'browser' | 'server'
export interface RunPlan {
  where: Where
  /** Why it isn't the browser: a runner the browser doesn't have, the VITE_PYTHON_RUNNER setting,
   * a serverOnly.json rule, or Python that didn't load in this tab. */
  reason: 'runner' | 'threads' | 'event_loop' | 'setting' | 'unavailable' | null
}

export const BROWSER_RUNNERS = ['python_trace', 'python_practical'] as const
export const DEFAULT_PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
export const MAX_STEPS = 200 // D4: the learner cap, as POST /api/questions/<slug>/run passes it
export const PER_TEST_MS = 2000 // python_runner.PER_TEST_TIMEOUT
export const RUN_TIMEOUT_MS = 5000 // settings.run_timeout_seconds
export const PRACTICAL_MS = 6000 // run_practical's timeout_seconds
export const PRACTICAL_TRACE_MS = 3000 // practical_core.TRACE_TIMEOUT_S + 1 s, as run_practical adds
export const SCALE_MS = 16000 // python_runner adds 16 s for the big test
export const LOAD_MS = 90000 // first load downloads Python (and pandas when needed)

export function serverOnlyReason(code: string, rules: ServerOnlyRule[]): string | null {
  for (const rule of rules) if (new RegExp(rule.pattern).test(code)) return rule.reason
  return null
}

export function chooseRunner(opts: {
  runnerType: string
  code: string
  rules: ServerOnlyRule[]
  setting?: string | null
  browserUnavailable: boolean
}): RunPlan {
  if (!(BROWSER_RUNNERS as readonly string[]).includes(opts.runnerType)) return { where: 'server', reason: 'runner' }
  if (opts.setting === 'server') return { where: 'server', reason: 'setting' }
  const rule = serverOnlyReason(opts.code, opts.rules)
  if (rule === 'threads' || rule === 'event_loop') return { where: 'server', reason: rule }
  if (opts.browserUnavailable) return { where: 'server', reason: 'unavailable' }
  return { where: 'browser', reason: null }
}

/** The run's wall-clock limit once Python has loaded: the same budgets as the server runners. */
export function runLimitMs(runnerType: string, testCount: number, traced: boolean): number {
  if (runnerType === 'python_practical') return PRACTICAL_MS + (traced ? PRACTICAL_TRACE_MS : 0)
  return Math.max(PER_TEST_MS * (testCount + 3) + 2000, RUN_TIMEOUT_MS)
}

/** pandas and numpy are preloaded as pd and np in practical code, so a mention needs the packages. */
export function packagesFor(runnerType: string, code: string): string[] {
  if (runnerType !== 'python_practical') return []
  return /\bpd\.|\bnp\.|\bpandas\b|\bnumpy\b/.test(code) ? ['pandas'] : []
}

/** Same shape as the server's result when a run stops as a whole (python_runner._fatal): a run past
 * its wall-clock limit is TimeLimitExceeded, a worker that died mid-run is Crashed. */
export function fatalResult(
  tests: Array<{ expected: unknown }>,
  type = 'TimeLimitExceeded',
  message = 'Your code took too long to run.',
) {
  const error: RunError = { type, message, line: null }
  return {
    compile_error: null,
    fatal_error: error,
    results: tests.map((t, index): TestResult => ({
      index, passed: false, expected: t.expected, actual: null, error, stdout: '', runtime_ms: 0,
    })),
    trace: null,
  }
}

/** The big test didn't finish inside the browser's limit: shown as too slow, like the server's timer. */
export function scaleTimedOut(n: number): ScaleResult {
  return { n, passed: false, too_slow: true, runtime_ms: null, limit_ms: SCALE_MS, reference_ms: null, error: null, estimate: null }
}

/** The runner stopped during the big test (for example a stack overflow in deep recursion). */
export function scaleStopped(n: number, message: string): ScaleResult {
  return { n, passed: false, too_slow: false, runtime_ms: null, limit_ms: null, reference_ms: null, error: `big test could not run: ${message}`, estimate: null }
}

const NO_THREAD = "can't start new thread"

/** Pyodide can't start a thread; code that does so only at run time goes to the server. The error
 * can come from a test, or from the file itself as it loads (compile_error or fatal_error). */
export function startedAThread(out: {
  compile_error?: { message?: string } | null
  fatal_error?: { message?: string } | null
  results: Array<{ error: { message?: string } | null }>
}): boolean {
  return out.compile_error?.message === NO_THREAD || out.fatal_error?.message === NO_THREAD
    || out.results.some((r) => r.error?.message === NO_THREAD)
}

export function countPassed(out: { compile_error: unknown; results: Array<{ passed: boolean }> }) {
  const passedCount = out.results.filter((r) => r.passed).length
  return {
    passedCount,
    totalCount: out.results.length,
    passed: !out.compile_error && out.results.length > 0 && passedCount === out.results.length,
  }
}
