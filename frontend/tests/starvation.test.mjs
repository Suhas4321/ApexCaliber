import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/starvation.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulateStarvation, normalise, formatMs } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

// Real runs, 16 Dec 2026: Uvicorn 0.58.0, FastAPI 0.168.1, Starlette 1.10.0, Python 3.13, one worker.
// N slow requests sent at 0 s (10 ms apart), an async def health check at 0.1 s; pool size set with
// anyio.to_thread.current_default_thread_limiter().total_tokens. Finish times in seconds, rounded to 0.1.
const MEASURED = {
  '40 3 async-blocking': [1, 2, 3, 3], '40 3 async-await': [1, 1, 1, 0.1], '40 3 def-sync': [1, 1, 1, 0.1],
  '2 3 async-blocking': [1, 2, 3, 3], '2 3 async-await': [1, 1, 1, 0.1], '2 3 def-sync': [1, 1, 2, 0.1],
  '40 6 async-blocking': [1, 2, 3, 4, 5, 6, 6], '40 6 async-await': [1, 1, 1, 1, 1, 1, 0.1], '40 6 def-sync': [1, 1, 1, 1, 1, 1, 0.1],
  '2 6 async-blocking': [1, 2, 3, 4, 5, 6, 6], '2 6 async-await': [1, 1, 1, 1, 1, 1, 0.1], '2 6 def-sync': [1, 1, 2, 2, 3, 3, 0.1],
}

test('every setting matches the real Uvicorn finish times', () => {
  for (const [key, want] of Object.entries(MEASURED)) {
    const [pool, requests, handler] = key.split(' ')
    const run = simulateStarvation({ handler, requests: Number(requests), pool: Number(pool) })
    assert.deepEqual(run.results.map((r) => r.done / 1000), want, key)
  }
})

test('a blocking async def holds the loop and makes the health check wait for every request', () => {
  const run = simulateStarvation({ handler: 'async-blocking', requests: 3 })
  assert.equal(run.verdict, 'loop-blocked')
  assert.deepEqual(run.segments.filter((s) => s.kind === 'block').map((s) => [s.req, s.start, s.end]), [['R1', 0, 1000], ['R2', 1000, 2000], ['R3', 2000, 3000]])
  assert.equal(run.threadsUsed, 0)
  assert.match(run.explanation, /answered at 3\.0 s/)
})

test('await hands the loop back, so no threads are used and all waits overlap', () => {
  const run = simulateStarvation({ handler: 'async-await', requests: 6, pool: 2 })
  assert.equal(run.verdict, 'all-overlap')
  assert.equal(run.threadsUsed, 0)
  assert.ok(run.segments.every((s) => s.kind === 'tick'))
})

test('def runs in the pool: one thread per request until the pool is full', () => {
  const wide = simulateStarvation({ handler: 'def-sync', requests: 6, pool: 40 })
  assert.equal(wide.threadsUsed, 6)
  assert.equal(wide.verdict, 'all-overlap')
  const narrow = simulateStarvation({ handler: 'def-sync', requests: 3, pool: 2 })
  assert.equal(narrow.threadsUsed, 2)
  assert.equal(narrow.verdict, 'pool-full')
  assert.equal(narrow.results.find((r) => r.id === 'R3').queuedForThread, 0)
  assert.deepEqual(narrow.segments.filter((s) => s.lane === 'thread-1').map((s) => s.req), ['R1', 'R3'])
})

test('moments are in time order and the last one is the last finish', () => {
  for (const handler of ['async-blocking', 'async-await', 'def-sync']) {
    const run = simulateStarvation({ handler, requests: 6, pool: 2 })
    const times = run.moments.map((m) => m.at)
    assert.deepEqual(times, [...times].sort((a, b) => a - b))
    assert.equal(times.at(-1), run.end)
  }
})

test('normalise falls back to the lesson defaults and formatMs reads in seconds', () => {
  assert.deepEqual(normalise({ handler: 'nope', requests: 4, pool: 7 }), { handler: 'async-blocking', requests: 3, pool: 40 })
  assert.equal(formatMs(3000), '3.0 s')
  assert.equal(formatMs(100), '0.1 s')
})
