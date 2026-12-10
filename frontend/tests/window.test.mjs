import assert from 'node:assert/strict'
import test from 'node:test'

import { simulateWindow } from '../src/components/curriculum/window.ts'

const EXPECTED_ORDER = ['Ben', 'Asha', 'Cara', 'Eli', 'Dina', 'Faye', 'Gus']

const resultsOf = (fn, partition, frame = 'range') =>
  simulateWindow({ fn, partition, frame }, 6).rows.map((r) => r.result)

test('row order is Ben, Asha, Cara, Eli, Dina, Faye, Gus both unpartitioned and partitioned', () => {
  assert.deepEqual(
    simulateWindow({ fn: 'ROW_NUMBER', partition: false, frame: 'range' }, 0).rows.map((r) => r.name),
    EXPECTED_ORDER,
  )
  assert.deepEqual(
    simulateWindow({ fn: 'ROW_NUMBER', partition: true, frame: 'range' }, 0).rows.map((r) => r.name),
    EXPECTED_ORDER,
  )
})

test('unpartitioned window functions match SQLite output for all 6 configurations', () => {
  assert.deepEqual(resultsOf('ROW_NUMBER', false), [1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(resultsOf('RANK', false), [1, 2, 2, 4, 5, 5, 7])
  assert.deepEqual(resultsOf('DENSE_RANK', false), [1, 2, 2, 3, 4, 4, 5])
  assert.deepEqual(resultsOf('SUM', false, 'range'), [61000, 165000, 165000, 212000, 302000, 302000, 341000])
  assert.deepEqual(resultsOf('SUM', false, 'rows'), [61000, 113000, 165000, 212000, 257000, 302000, 341000])
  assert.deepEqual(resultsOf('LAG', false), [null, 61000, 52000, 52000, 47000, 45000, 45000])
})

test('PARTITION BY dept window functions match SQLite output for all 6 configurations', () => {
  assert.deepEqual(resultsOf('ROW_NUMBER', true), [1, 2, 3, 1, 2, 3, 4])
  assert.deepEqual(resultsOf('RANK', true), [1, 2, 2, 1, 2, 2, 4])
  assert.deepEqual(resultsOf('DENSE_RANK', true), [1, 2, 2, 1, 2, 2, 3])
  assert.deepEqual(resultsOf('SUM', true, 'range'), [61000, 165000, 165000, 47000, 137000, 137000, 176000])
  assert.deepEqual(resultsOf('SUM', true, 'rows'), [61000, 113000, 165000, 47000, 92000, 137000, 176000])
  assert.deepEqual(resultsOf('LAG', true), [null, 61000, 52000, null, 47000, 45000, 45000])
})

test('stepping marks current row, frame/partition rows, and other-partition rows accurately', () => {
  // Asha (index 1, Sales, 52000) under SUM default RANGE with PARTITION BY dept:
  // Ben (0) and Cara (2, tied at 52000) are in window; Support rows (3..6) are other dept.
  const sumRange = simulateWindow({ fn: 'SUM', partition: true, frame: 'range' }, 1)
  assert.deepEqual(
    sumRange.rows.map((r) => r.mark),
    ['in window', '▶ current', 'in window', 'other dept', 'other dept', 'other dept', 'other dept'],
  )

  // Asha (index 1) under SUM ROWS frame: Ben (0) is in window, Cara (2) is outside frame.
  const sumRows = simulateWindow({ fn: 'SUM', partition: true, frame: 'rows' }, 1)
  assert.deepEqual(
    sumRows.rows.map((r) => r.mark),
    ['in window', '▶ current', '', 'other dept', 'other dept', 'other dept', 'other dept'],
  )
  assert.equal(sumRows.usesIdTieBreaker, true)
  assert.match(sumRows.sql, /ORDER BY salary DESC, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW/)
})
