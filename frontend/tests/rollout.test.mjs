import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_PODS, normalise, PODS, REQUESTS, simulateRollout, WANT } from '../src/components/curriculum/rollout.ts'

const run = (readiness, shutdown, version) => simulateRollout({ readiness, shutdown, version })
const ALL = [true, false].flatMap((r) => ['finish', 'abrupt'].flatMap((s) => ['good', 'broken'].map((v) => [r, s, v])))

test('readiness check plus a clean stop: nobody sees an error', () => {
  const r = run(true, 'finish', 'good')
  assert.equal(r.failed, 0)
  assert.equal(r.verdict, 'smooth')
  assert.deepEqual(PODS.filter((p) => r.steps.at(-1).cells[p] === 'serving'), ['v2-a', 'v2-b', 'v2-c'])
})

test('a broken version with a readiness check gets stuck and hurts nobody', () => {
  for (const shutdown of ['finish', 'abrupt']) {
    const r = run(true, shutdown, 'broken')
    assert.equal(r.verdict, 'stuck')
    assert.equal(r.failed, 0)
    assert.ok(['v1-a', 'v1-b', 'v1-c'].every((p) => r.steps.at(-1).cells[p] === 'serving'))
  }
})

test('a broken version without a readiness check takes the app down', () => {
  const r = run(false, 'finish', 'broken')
  assert.equal(r.verdict, 'outage')
  assert.equal(r.steps.at(-1).ok, 0)
})

test('stopping at once drops one share for each of the 3 old pods', () => {
  const r = run(true, 'abrupt', 'good')
  assert.equal(r.failed, 3 * (REQUESTS / 4))
  assert.equal(r.verdict, 'errors')
})

test('no readiness check: requests fail while new pods start, even with a clean stop', () => {
  const r = run(false, 'finish', 'good')
  assert.equal(r.verdict, 'errors')
  assert.equal(r.failed, 78)
})

test('every setting: requests add up and pods stay inside the limits', () => {
  for (const s of ALL) {
    const r = run(...s)
    for (const step of r.steps) {
      assert.equal(step.ok + step.failed, REQUESTS)
      assert.ok(Number.isInteger(step.failed))
      const live = Object.values(step.cells).filter((c) => !['none', 'finishing', 'cut'].includes(c))
      assert.ok(live.length <= MAX_PODS, `${s}: ${live.length} live pods`)
      if (s[0]) assert.ok(live.filter((c) => c === 'serving').length >= WANT, `${s}: fewer than 3 ready`)
    }
    assert.equal(r.ok + r.failed, r.steps.length * REQUESTS)
  }
})

test('bad or missing settings fall back to the safe defaults', () => {
  assert.deepEqual(normalise(undefined), { readiness: true, shutdown: 'finish', version: 'good' })
  assert.deepEqual(normalise({ shutdown: 'x', version: 'y' }), { readiness: true, shutdown: 'finish', version: 'good' })
})
