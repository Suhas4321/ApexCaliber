import assert from 'node:assert/strict'
import test from 'node:test'

import { SCENARIOS, allowedCount, mostInSpan, run, runBucket } from '../src/components/curriculum/ratelimiter.ts'

// Expected values come from an independent Python implementation (exact fractions) of the three rules in ratelimiter.ts (15 Dec 2026).
const SUMMARY = {"edge-burst/fixed": {"allowed": 6, "burst2": 6}, "edge-burst/bucket": {"allowed": 4, "burst2": 4}, "edge-burst/sliding": {"allowed": 3, "burst2": 3}, "steady/fixed": {"allowed": 6, "burst2": 2}, "steady/bucket": {"allowed": 10, "burst2": 2}, "steady/sliding": {"allowed": 6, "burst2": 2}, "flood/fixed": {"allowed": 6, "burst2": 3}, "flood/bucket": {"allowed": 9, "burst2": 3}, "flood/sliding": {"allowed": 6, "burst2": 3}}
const ROWS = {"edge-burst/fixed": [[9, true, null], [9, true, null], [9, true, null], [11, true, null], [11, true, null], [11, true, null]], "edge-burst/bucket": [[9, true, null], [9, true, null], [9, true, null], [11, true, null], [11, false, 2], [11, false, 2]], "edge-burst/sliding": [[9, true, null], [9, true, null], [9, true, null], [11, false, 8], [11, false, 8], [11, false, 8]], "steady/fixed": [[0, true, null], [2, true, null], [4, true, null], [6, false, 4], [8, false, 2], [10, true, null], [12, true, null], [14, true, null], [16, false, 4], [18, false, 2]], "steady/bucket": [[0, true, null], [2, true, null], [4, true, null], [6, true, null], [8, true, null], [10, true, null], [12, true, null], [14, true, null], [16, true, null], [18, true, null]], "steady/sliding": [[0, true, null], [2, true, null], [4, true, null], [6, false, 4], [8, false, 2], [10, true, null], [12, true, null], [14, true, null], [16, false, 4], [18, false, 2]], "flood/fixed": [[0, true, null], [1, true, null], [2, true, null], [3, false, 7], [4, false, 6], [5, false, 5], [6, false, 4], [7, false, 3], [8, false, 2], [9, false, 1], [10, true, null], [11, true, null], [12, true, null]], "flood/bucket": [[0, true, null], [1, true, null], [2, true, null], [3, true, null], [4, true, null], [5, false, 1], [6, true, null], [7, false, 1], [8, true, null], [9, false, 1], [10, true, null], [11, false, 1], [12, true, null]], "flood/sliding": [[0, true, null], [1, true, null], [2, true, null], [3, false, 7], [4, false, 6], [5, false, 5], [6, false, 4], [7, false, 3], [8, false, 2], [9, false, 1], [10, true, null], [11, true, null], [12, true, null]]}
const POLICY = { fixed: 'fixed', bucket: 'bucket', sliding: 'sliding' }

test('allowed counts and the busiest 2-second span match the oracle for every scenario and policy', () => {
  for (const sc of SCENARIOS) {
    for (const p of Object.keys(POLICY)) {
      const rows = run(p, sc.times)
      const want = SUMMARY[`${sc.id}/${p}`]
      assert.equal(allowedCount(rows), want.allowed, `${sc.id}/${p} allowed`)
      assert.equal(mostInSpan(rows), want.burst2, `${sc.id}/${p} burst`)
    }
  }
})

test('row by row: allowed flag and Retry-After match the oracle', () => {
  for (const key of Object.keys(ROWS)) {
    const [sid, p] = key.split('/')
    const sc = SCENARIOS.find((s) => s.id === sid)
    const got = run(p, sc.times).map((r) => [r.t, r.allowed, r.retryAfter])
    assert.deepEqual(got, ROWS[key], key)
  }
})

test('the window-edge burst: fixed lets 6 through, token bucket 4, sliding log 3', () => {
  const t = SCENARIOS[0].times
  assert.deepEqual(['fixed', 'bucket', 'sliding'].map((p) => allowedCount(run(p, t))), [6, 4, 3])
})

test('a bucket refills lazily from the gap between requests, never past its capacity', () => {
  const rows = runBucket([0, 100])
  assert.equal(rows[1].state, '2 tokens left')
  assert.equal(runBucket([]).length, 0)
})

test('a denied request always carries a positive whole-second Retry-After, an allowed one carries none', () => {
  for (const sc of SCENARIOS) for (const p of Object.keys(POLICY)) for (const r of run(p, sc.times)) {
    if (r.allowed) assert.equal(r.retryAfter, null)
    else assert.ok(Number.isInteger(r.retryAfter) && r.retryAfter >= 1)
  }
})
