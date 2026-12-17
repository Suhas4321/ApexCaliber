/**
 * Runs a v3.1 lesson's practice scenario (lesson format v3.1, docs/curriculum/PEDAGOGY_GUIDE.md
 * §3.1). Browser first, as for questions (D2): the same practical runner, the same step cap (D4)
 * and time limits. The server's POST /api/lessons/<id>/practice-run takes over when Python didn't
 * load in this tab, when the code starts threads or an event loop, and when VITE_PYTHON_RUNNER=server.
 * On the hosted site, running code is paused, so this answers 503 without a request.
 *
 * Nothing is recorded: practice runs are not part of mastery yet.
 */
import { ApiError, api } from '../api/client'
import type { PracticeRunResult, PracticeScenarioView } from '../api/learningTypes'
import type { RunError, TestResult, Trace } from '../api/types'
import { browserRunnerUnavailable, runInBrowser, type BrowserOutcome } from './browserRunner'
import { SERVER_ONLY_RULES } from './rules'
import {
  MAX_STEPS,
  PRACTICAL_TRACE_MS,
  chooseRunner,
  countPassed,
  fatalResult,
  packagesFor,
  runLimitMs,
  startedAThread,
} from './runPlan'

const RUNNER = 'python_practical'

interface Raw {
  compile_error: RunError | null
  fatal_error?: RunError | null
  results: TestResult[]
  trace?: Trace | null
}

function asRaw(outcome: BrowserOutcome, tests: Array<{ expected: unknown }>): Raw {
  if (outcome.kind === 'done') return outcome.result as unknown as Raw
  if (outcome.kind === 'timeout') return fatalResult(tests)
  return fatalResult(tests, 'Crashed', outcome.kind === 'crashed' ? outcome.message : 'The runner stopped.')
}

export async function runLessonPractice(opts: {
  lessonId: string
  scenario: PracticeScenarioView
  code: string
  hosted: boolean
}): Promise<PracticeRunResult> {
  const { lessonId, scenario, code } = opts
  const server = () => api.practiceRun(lessonId, { code, visualize: true })
  // Hosted: running code is paused there, so don't send the request (a signed-out learner's 401
  // would move them to the sign-in page and lose their code).
  if (opts.hosted) throw new ApiError(503, 'Code execution is unavailable until isolated runners are deployed')
  const plan = chooseRunner({
    runnerType: RUNNER,
    code,
    rules: SERVER_ONLY_RULES,
    setting: import.meta.env.VITE_PYTHON_RUNNER,
    browserUnavailable: browserRunnerUnavailable(),
  })
  if (plan.where === 'server') return server()

  const tests = scenario.tests.map((t) => ({ args: t.args, expected: t.expected }))
  const base = { runner_type: RUNNER, function: scenario.function, max_steps: MAX_STEPS, code, tests }
  const packages = packagesFor(RUNNER, code)
  // The tests first, then the trace of the first failure in a call of its own, as the server does.
  const outcome = await runInBrowser(
    { ...base, trace_test_index: null, auto_first_failure: true },
    packages,
    runLimitMs(RUNNER, tests.length, false),
  )
  if (outcome.kind === 'unavailable') return server()
  const raw = asRaw(outcome, tests)
  if (startedAThread(raw)) return server()
  let trace: Trace | null = null
  if (raw.results.length && !raw.compile_error && !raw.fatal_error) {
    const traced = await runInBrowser(
      { ...base, trace_test_index: 0, auto_first_failure: true, only: 'trace', results: raw.results },
      packages,
      PRACTICAL_TRACE_MS,
    )
    if (traced.kind === 'done') trace = (traced.result as { trace?: Trace | null }).trace ?? null
  }
  const { passed, passedCount } = countPassed(raw)
  return {
    passed: passed && !raw.fatal_error,
    passed_count: passedCount,
    total_count: tests.length,
    compile_error: raw.compile_error,
    fatal_error: raw.fatal_error ?? null,
    results: raw.results,
    trace,
  }
}
