import assert from 'node:assert/strict'
import test from 'node:test'

import { simulateJoin } from '../src/components/curriculum/joins.ts'

const INNER_EXPECTED = [
  [1, 'Asha', 10, 300],
  [2, 'Ben', 11, 150],
  [2, 'Ben', 12, 90],
  [4, 'Dina', 14, 200],
]

const cells = (sim) => sim.grid.rows.map((r) => r.cells)

test('INNER join returns the 4 matching customer-order rows', () => {
  const sim = simulateJoin('INNER')
  assert.equal(sim.rowCount, 4)
  assert.deepEqual(cells(sim), INNER_EXPECTED)
})

test('LEFT join returns INNER 4 plus unmatched Chen with NULL order columns', () => {
  const sim = simulateJoin('LEFT')
  assert.equal(sim.rowCount, 5)
  assert.deepEqual(cells(sim), [...INNER_EXPECTED, [3, 'Chen', null, null]])
  assert.equal(sim.grid.rows[4].note, 'no orders')
})

test('RIGHT join returns INNER 4 plus unmatched order 13 with NULL customer columns', () => {
  const sim = simulateJoin('RIGHT')
  assert.equal(sim.rowCount, 5)
  assert.deepEqual(cells(sim), [...INNER_EXPECTED, [null, null, 13, 60]])
  assert.equal(sim.grid.rows[4].note, 'no customer')
})

test('FULL join returns INNER 4 plus Chen and order 13', () => {
  const sim = simulateJoin('FULL')
  assert.equal(sim.rowCount, 6)
  assert.deepEqual(cells(sim), [
    ...INNER_EXPECTED,
    [3, 'Chen', null, null],
    [null, null, 13, 60],
  ])
  assert.equal(sim.grid.rows[4].note, 'no orders')
  assert.equal(sim.grid.rows[5].note, 'no customer')
})

test('CROSS join returns all 20 pairs while ON matches only 4 pairs', () => {
  const sim = simulateJoin('CROSS')
  assert.equal(sim.rowCount, 20)
  assert.equal(sim.grid.rows.length, 20)

  const flatPairs = sim.pairs.flat()
  assert.equal(flatPairs.length, 20)
  assert.equal(flatPairs.filter((p) => p.kept).length, 20)
  assert.deepEqual(
    flatPairs.filter((p) => p.matchesOn).map((p) => [p.customerId, p.orderId]),
    [
      [1, 10],
      [2, 11],
      [2, 12],
      [4, 14],
    ],
  )
})
