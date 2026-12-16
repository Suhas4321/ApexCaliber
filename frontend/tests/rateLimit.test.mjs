import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/rateLimit.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulateRateLimit, normalise, ALGOS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

// Allowed (1) or refused (0) for each request, from a separate Python model written another way
// (exact fractions, a fresh scan of the log each time), run on 16 Dec 2026.
const PYTHON = {"burst": {"token-bucket": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0], "fixed-window": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], "sliding-log": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0], "sliding-counter": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]}, "boundary": {"token-bucket": [1, 1, 1, 1, 1, 1, 0, 0, 0, 0], "fixed-window": [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], "sliding-log": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0], "sliding-counter": [1, 1, 1, 1, 1, 1, 0, 0, 0, 0]}, "steady": {"token-bucket": [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], "fixed-window": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], "sliding-log": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], "sliding-counter": [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]}}

test('every pattern matches the independent Python model, request by request', () => {
  for (const [pattern, want] of Object.entries(PYTHON)) {
    const run = simulateRateLimit({ pattern })
    for (const a of ALGOS) {
      assert.deepEqual(run.decisions[a.id].map((d) => (d.allowed ? 1 : 0)), want[a.id], `${pattern} ${a.id}`)
    }
  }
})

test('a burst of 10 at 0 s: each limiter allows 5, and only the bucket refills by 2 s', () => {
  const run = simulateRateLimit({ pattern: 'burst' })
  for (const a of ALGOS) assert.equal(run.moments[0].allowed[a.id], 5, a.id)
  assert.deepEqual(run.moments[1].allowed, { 'token-bucket': 2, 'fixed-window': 0, 'sliding-log': 0, 'sliding-counter': 0 })
})

test('at the window edge the fixed window allows 10 inside one second, the log allows 5', () => {
  const run = simulateRateLimit({ pattern: 'boundary' })
  assert.deepEqual(run.totals, { 'token-bucket': 6, 'fixed-window': 10, 'sliding-log': 5, 'sliding-counter': 6 })
  assert.equal(run.peakPerSecond['fixed-window'], 10)
  assert.equal(run.peakPerSecond['sliding-log'], 5)
  assert.match(run.moments[1].state['sliding-counter'], /estimate 5\.5 of 5/)
})

test('steady traffic: the bucket allows 14 of 20, the windows 10 each', () => {
  const run = simulateRateLimit({ pattern: 'steady' })
  assert.equal(run.total, 20)
  assert.deepEqual(run.totals, { 'token-bucket': 14, 'fixed-window': 10, 'sliding-log': 10, 'sliding-counter': 10 })
  assert.match(run.explanation, /14/)
})

test('the live line names the time, the arrivals and every limiter', () => {
  const run = simulateRateLimit({ pattern: 'burst' })
  assert.match(run.moments[0].line, /^10 requests arrive\. Token bucket allows 5 \(0 tokens left\); fixed window allows 5/)
  assert.match(run.moments[1].line, /sliding counter allows 0 \(estimate 5 of 5\)\.$/)
  const steady = simulateRateLimit({ pattern: 'steady' })
  assert.match(steady.moments[6].line, /Token bucket allows 1 \(1 token left\)/)
})

test('unknown config falls back to the burst pattern', () => {
  assert.deepEqual(normalise({ pattern: 'flood' }), { pattern: 'burst' })
  assert.deepEqual(normalise(undefined), { pattern: 'burst' })
  assert.equal(simulateRateLimit({ pattern: 42 }).pattern, 'burst')
})
