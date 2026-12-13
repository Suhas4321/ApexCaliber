import assert from 'node:assert/strict'
import test from 'node:test'

import {
  formatProblem,
  formatStatusCounts,
  heartbeatBarRatio,
  truncateBody,
} from '../src/components/lab/labResult.ts'

test('formatProblem handles every documented structured problem kind', () => {
  const cases = [
    [{ kind: 'status', step: 2, expected: 201, actual: 200 }, 'status expected 201, got 200'],
    [{ kind: 'status_in', step: 1, expected: [200, 201], actual: 500 }, 'status expected in [200,201], got 500'],
    [{ kind: 'json_equals', step: 1, expected: { ok: true }, actual: { ok: false } }, 'does not equal'],
    [{ kind: 'json_subset', step: 1, missing: { balance: 500 }, body: { owner: 'Asha' } }, 'missing {"balance":500}'],
    [{ kind: 'json_lacks', step: 1, field: 'password_hash' }, 'must not contain "password_hash"'],
    [{ kind: 'header', step: 1, name: 'Location', expected: '/wallets/1', actual: null }, 'got none'],
    [{ kind: 'header_match', step: 1, name: 'set-cookie', pattern: 'sid=.*', actual: 'bad' }, 'expected match /sid=.*/'],
    [{ kind: 'header_absent', step: 1, name: 'X-Debug' }, 'must not be present'],
    [{ kind: 'status_counts', expected: { '200': 3, '429': 7 }, actual: { '200': 10 } }, '200 × 3, 429 × 7'],
    [{ kind: 'heartbeat', ticks: 3, needed: 100 }, 'ran 3 times'],
    [{ kind: 'redis', key: 'c', expected: '3', actual: '10' }, 'Redis c: expected "3", found "10"'],
    [{ kind: 'redis_ttl', key: 'c', expected: 60, actual: -1 }, 'found no expiry'],
    [{ kind: 'rule', rule: 'blocking_call_in_async', line: 12, message: 'time.sleep blocks' }, 'time.sleep blocks'],
    [{ kind: 'error', type: 'AttributeError', message: 'missing attr' }, 'AttributeError: missing attr'],
  ]

  for (const [problem, needle] of cases) {
    const out = formatProblem(problem)
    assert.ok(out.summary.includes(needle), `${problem.kind}: ${out.summary}`)
  }

  const rule = formatProblem({ kind: 'rule', rule: 'blocking_call_in_async', line: 12, message: 'blocks loop' })
  assert.equal(rule.line, 12)
  assert.equal(formatStatusCounts({ '429': 7, '200': 3 }), '200 × 3, 429 × 7')
})

test('unknown problem kind falls back to plain actual string', () => {
  const out = formatProblem({ kind: 'future_check_v9' }, 'violated in schedule A B A B: sum > limit')
  assert.equal(out.kind, 'future_check_v9')
  assert.equal(out.summary, 'violated in schedule A B A B: sum > limit')
})

test('truncateBody pretty-prints JSON and truncates at 1500 chars', () => {
  const small = truncateBody('{"ok":true}')
  assert.equal(small.truncated, false)
  assert.ok(small.text.includes('\n'))

  const big = 'a'.repeat(2200)
  const cut = truncateBody(big, 1500)
  assert.equal(cut.truncated, true)
  assert.equal(cut.text.length, 1500)
  assert.equal(cut.originalLength, 2200)
})

test('heartbeatBarRatio scales logarithmically between 0 and 1', () => {
  assert.equal(heartbeatBarRatio(0, 100), 0)
  assert.equal(heartbeatBarRatio(100, 100), 1)
  const low = heartbeatBarRatio(3, 100)
  assert.ok(low > 0.25 && low < 0.35, `expected ~0.3, got ${low}`)
})
