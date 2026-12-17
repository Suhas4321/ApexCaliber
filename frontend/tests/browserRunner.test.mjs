import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Phase 4 browser runner: where a run goes and what its limits are (src/runner/runPlan.ts).
const source = readFileSync(new URL('../src/runner/runPlan.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const P = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const { rules } = JSON.parse(readFileSync(new URL('../src/runner/serverOnly.json', import.meta.url), 'utf8'))

const plan = (o) => P.chooseRunner({ runnerType: 'python_trace', code: 'def f(): pass', rules, setting: undefined, browserUnavailable: false, ...o })

test('DSA and practical code runs in the browser first (D2)', () => {
  assert.deepEqual(plan({}), { where: 'browser', reason: null })
  assert.deepEqual(plan({ runnerType: 'python_practical' }), { where: 'browser', reason: null })
})

test('SQL and FastAPI labs stay on the server', () => {
  assert.deepEqual(plan({ runnerType: 'sql_sqlite' }), { where: 'server', reason: 'runner' })
  assert.deepEqual(plan({ runnerType: 'fastapi_lab' }), { where: 'server', reason: 'runner' })
})

test('threads and asyncio.run go to the server; a mention in other words does not', () => {
  for (const code of [
    'from threading import Thread\nt = Thread(target=f)',
    'from concurrent.futures import ThreadPoolExecutor',
    'import multiprocessing',
    'await asyncio.to_thread(f)',
    'loop.run_in_executor(None, f)',
  ]) assert.equal(plan({ code }).reason, 'threads', code)
  assert.equal(plan({ code: 'asyncio.run(main())' }).reason, 'event_loop')
  assert.equal(plan({ code: 'loop.run_until_complete(main())' }).reason, 'event_loop')
  assert.equal(plan({ code: 'async def f():\n    await asyncio.sleep(0)\nthreads = 3' }).where, 'browser')
})

test('the server setting and a failed load send runs to the server', () => {
  assert.deepEqual(plan({ setting: 'server' }), { where: 'server', reason: 'setting' })
  assert.deepEqual(plan({ setting: 'browser' }), { where: 'browser', reason: null })
  assert.deepEqual(plan({ browserUnavailable: true }), { where: 'server', reason: 'unavailable' })
})

test('time limits match the server runners (D4)', () => {
  assert.equal(P.runLimitMs('python_trace', 1, true), 10000) // 2 s * (1 + 3) + 2 s
  assert.equal(P.runLimitMs('python_trace', 0, false), 8000)
  assert.equal(P.runLimitMs('python_trace', 12, true), 32000)
  assert.equal(P.runLimitMs('python_practical', 5, false), 6000)
  assert.equal(P.runLimitMs('python_practical', 5, true), 9000)
  assert.equal(P.MAX_STEPS, 200)
})

test('a run past its limit looks like the server one', () => {
  const out = P.fatalResult([{ expected: 1 }, { expected: [2] }])
  assert.equal(out.fatal_error.type, 'TimeLimitExceeded')
  assert.equal(out.fatal_error.message, 'Your code took too long to run.')
  assert.equal(out.results.length, 2)
  assert.deepEqual(out.results[1], { index: 1, passed: false, expected: [2], actual: null, error: out.fatal_error, stdout: '', runtime_ms: 0 })
  assert.equal(P.fatalResult([], 'Crashed', 'boom').fatal_error.type, 'Crashed')
  assert.deepEqual(P.countPassed(out), { passedCount: 0, totalCount: 2, passed: false })
})

test('a big test that runs out of time shows as too slow', () => {
  const s = P.scaleTimedOut(100000)
  assert.equal(s.too_slow, true)
  assert.equal(s.passed, false)
  assert.equal(s.n, 100000)
})

test('pandas loads only for practical code that uses it', () => {
  assert.deepEqual(P.packagesFor('python_practical', 'df = pd.DataFrame(rows)'), ['pandas'])
  assert.deepEqual(P.packagesFor('python_practical', 'return sorted(xs)'), [])
  assert.deepEqual(P.packagesFor('python_trace', 'import pandas'), [])
})

test('a thread start that failed at run time is caught; other errors are not', () => {
  assert.equal(P.startedAThread({ results: [{ error: { message: "can't start new thread" } }] }), true)
  assert.equal(P.startedAThread({ results: [{ error: { message: 'boom' } }, { error: null }] }), false)
})

test('counts: no tests or a compile error is never a pass', () => {
  assert.equal(P.countPassed({ compile_error: null, results: [] }).passed, false)
  assert.equal(P.countPassed({ compile_error: { type: 'SyntaxError' }, results: [] }).passed, false)
  assert.equal(P.countPassed({ compile_error: null, results: [{ passed: true }, { passed: true }] }).passed, true)
})

test('a thread started while the file loads is caught too, and threading.Timer is a thread', () => {
  const err = { message: "can't start new thread" }
  assert.equal(P.startedAThread({ compile_error: err, results: [] }), true)
  assert.equal(P.startedAThread({ fatal_error: err, results: [] }), true)
  assert.equal(plan({ code: 't = threading.Timer(0.1, f)' }).reason, 'threads')
  assert.equal(plan({ code: '_thread.start_new_thread(f, ())' }).reason, 'threads')
})

test('a big test the runner could not finish says so', () => {
  const s = P.scaleStopped(5000, 'The runner stopped.')
  assert.equal(s.passed, false)
  assert.equal(s.too_slow, false)
  assert.equal(s.error, 'big test could not run: The runner stopped.')
})
