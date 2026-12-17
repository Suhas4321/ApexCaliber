/**
 * Browser runner (Phase 4): runs a question's Python in the browser the way
 * POST /api/questions/<slug>/run runs it on the server (routers/questions.py run_code), then
 * records the counts with POST /api/questions/<slug>/browser-run. Same RunResult shape, so the
 * results panel and the trace player don't change.
 *
 * The server still runs: SQL and FastAPI labs, code that starts threads or calls asyncio.run,
 * every run when Python didn't load in this tab, and every run when VITE_PYTHON_RUNNER=server.
 * The hosted site stays paused until the owner turns it on: there this calls the server, which
 * answers 503 as before.
 */
import { ApiError, api } from '../api/client'
import type { QuestionContent, RunResult, ScaleResult, TestCase, TestResult, Trace, RunError } from '../api/types'
import { browserRunnerUnavailable, runInBrowser, type BrowserOutcome } from './browserRunner'
import { SERVER_ONLY_RULES } from './rules'
import {
  MAX_STEPS,
  SCALE_MS,
  chooseRunner,
  countPassed,
  fatalResult,
  packagesFor,
  runLimitMs,
  PRACTICAL_TRACE_MS,
  scaleStopped,
  scaleTimedOut,
  startedAThread,
} from './runPlan'

export interface RunRequest {
  code: string
  target: string
  visualize?: boolean
  trace_test_index?: number
  custom_args?: unknown
}

interface Raw {
  compile_error: RunError | null
  fatal_error?: RunError | null
  results: TestResult[]
  trace: Trace | null
  scale?: ScaleResult | null
}

function targetSpec(content: QuestionContent, target: string) {
  if (target === 'main') {
    return { spec: content.function, tests: content.tests, reference: content.solution.code, defaultTrace: content.visualize_test }
  }
  const drill = content.drills[Number(target.split(':')[1])]
  if (!drill) throw new Error(`Drill ${target} does not exist.`)
  return { spec: drill.function, tests: drill.tests, reference: drill.solution, defaultTrace: 0 }
}

function asRaw(outcome: BrowserOutcome, tests: Array<{ expected: unknown }>): Raw {
  if (outcome.kind === 'done') return outcome.result as unknown as Raw
  if (outcome.kind === 'timeout') return fatalResult(tests)
  // 'crashed' (unavailable is handled before this is called)
  return fatalResult(tests, 'Crashed', outcome.kind === 'crashed' ? outcome.message : 'The runner stopped.')
}

/** The question's runner, as the server picks it (Question.runner_type, else the content's). */
export function runnerTypeOf(question: { runner_type?: string | null; content?: QuestionContent | null }): string {
  return question.runner_type || question.content?.runner_type || 'python_trace'
}

/** Runs the code where the plan says. Hosted: the server, as before (it answers 503 while paused). */
export async function runQuestionCode(opts: {
  slug: string
  content: QuestionContent
  runnerType: string
  hosted: boolean
  body: RunRequest
}): Promise<RunResult> {
  const { slug, content, body } = opts
  const server = () => api.run(slug, body)
  if (opts.hosted) return server()
  const plan = chooseRunner({
    runnerType: opts.runnerType,
    code: body.code,
    rules: SERVER_ONLY_RULES,
    setting: import.meta.env.VITE_PYTHON_RUNNER,
    browserUnavailable: browserRunnerUnavailable(),
  })
  if (plan.where === 'server') return server()

  const { spec, tests: targetTests, reference, defaultTrace } = targetSpec(content, body.target)
  const custom = body.custom_args !== undefined && body.custom_args !== null
  const base = { runner_type: opts.runnerType, function: spec, max_steps: MAX_STEPS }
  let tests: Array<{ args: unknown; expected: unknown }> = targetTests as TestCase[]
  let traceIndex: number

  if (custom) {
    // Custom input: the expected output comes from the reference solution, as on the server.
    const probe = [{ args: body.custom_args, expected: null }]
    const refOutcome = await runInBrowser(
      { ...base, code: reference, tests: probe, trace_test_index: null, auto_first_failure: false },
      packagesFor(opts.runnerType, reference),
      runLimitMs(opts.runnerType, 1, false),
    )
    if (refOutcome.kind === 'unavailable') return server()
    const ref = asRaw(refOutcome, probe)
    const first = ref.results[0]
    if (ref.compile_error || !first || first.error) {
      const err = first?.error ?? ref.compile_error
      throw new ApiError(400, `invalid custom input: ${err?.message ?? 'reference solution failed'}`)
    }
    tests = [{ args: body.custom_args, expected: first.actual }]
    traceIndex = 0
  } else {
    traceIndex = body.trace_test_index ?? defaultTrace
  }

  const visualize = body.visualize ?? true
  const practical = opts.runnerType === 'python_practical'
  const packages = packagesFor(opts.runnerType, body.code)
  const traceArgs = {
    trace_test_index: visualize ? traceIndex : null,
    auto_first_failure: body.trace_test_index == null && !custom,
  }
  // Practical: the tests, then the trace in a call of its own, so a traced re-run that passes the
  // time limit loses only the trace (the server keeps the results the same way).
  const outcome = await runInBrowser(
    { ...base, code: body.code, tests, ...traceArgs, ...(practical ? { trace_test_index: null } : {}) },
    packages,
    runLimitMs(opts.runnerType, tests.length, visualize && !practical),
  )
  if (outcome.kind === 'unavailable') return server()
  const raw = asRaw(outcome, tests)
  // Pyodide can't start threads; code that only does so at run time goes to the server.
  if (startedAThread(raw)) return server()
  if (practical && traceArgs.trace_test_index !== null && raw.results.length && !raw.compile_error && !raw.fatal_error) {
    const traced = await runInBrowser(
      { ...base, code: body.code, tests, ...traceArgs, only: 'trace', results: raw.results },
      packages,
      PRACTICAL_TRACE_MS,
    )
    if (traced.kind === 'done') raw.trace = (traced.result as { trace?: Trace | null }).trace ?? null
  }

  const { passed, passedCount, totalCount } = countPassed(raw)
  let scale: ScaleResult | null = null
  const bigTest = content.scale
  if (bigTest && body.target === 'main' && !custom && opts.runnerType === 'python_trace' && passed) {
    // The big test is its own call, so a solution too slow for it keeps its test results.
    const big = await runInBrowser(
      { ...base, code: body.code, tests, trace_test_index: null, scale: { ...bigTest, reference }, only: 'scale' },
      [],
      SCALE_MS,
    )
    if (big.kind === 'done') scale = (big.result as { scale?: ScaleResult | null }).scale ?? null
    else if (big.kind === 'timeout') scale = scaleTimedOut(bigTest.n)
    else if (big.kind === 'crashed') scale = scaleStopped(bigTest.n, big.message)
  }

  const recorded = await api.recordBrowserRun(slug, {
    code: body.code,
    target: body.target,
    custom,
    compile_error: Boolean(raw.compile_error),
    fatal_error: Boolean(raw.fatal_error),
    passed_count: passedCount,
    total_count: totalCount,
  })
  return {
    target: body.target,
    passed,
    passed_count: passedCount,
    total_count: totalCount,
    compile_error: raw.compile_error,
    fatal_error: raw.fatal_error ?? null,
    results: raw.results,
    trace: raw.trace,
    progress: recorded.progress,
    custom,
    scale,
    unlocked_lessons: recorded.unlocked_lessons,
  }
}
