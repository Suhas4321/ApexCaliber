import assert from 'node:assert/strict'
import test from 'node:test'

import { simulatePipeline } from '../src/components/curriculum/pipeline.ts'

const keptCells = (step) => step.grid.rows.filter((r) => r.state !== 'removed').map((r) => r.cells)
const removedRows = (step) => step.grid.rows.filter((r) => r.state === 'removed')

test("groups query steps through all 8 clauses with exact row counts and values", () => {
  const run = simulatePipeline('groups')
  assert.deepEqual(
    run.steps.map((s) => s.clause),
    ['FROM', 'JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'SELECT', 'ORDER BY', 'LIMIT'],
  )

  const [from, join, where, groupBy, having, select, orderBy, limit] = run.steps

  // FROM: 6 rows
  assert.equal(from.keptCount, 6)
  assert.equal(keptCells(from).length, 6)

  // JOIN: 5 kept; Faye removed because NULL dept_id matches nothing
  assert.equal(join.keptCount, 5)
  assert.equal(keptCells(join).length, 5)
  assert.equal(removedRows(join).length, 1)
  assert.equal(removedRows(join)[0].cells[0], 'Faye')
  assert.match(removedRows(join)[0].note ?? '', /NULL/)

  // WHERE: 4 kept; Chen (38000) removed
  assert.equal(where.keptCount, 4)
  assert.equal(keptCells(where).length, 4)
  assert.equal(removedRows(where).length, 1)
  assert.deepEqual(removedRows(where)[0].cells, ['Chen', 'Support', 38000])

  // GROUP BY: 2 groups (Sales: Asha, Ben; Support: Dina, Eli)
  assert.equal(groupBy.groupCount, 2)
  assert.deepEqual(
    groupBy.grid.rows.map((r) => ({ group: r.group, dept: r.cells[0], name: r.cells[1] })),
    [
      { group: 1, dept: 'Sales', name: 'Asha' },
      { group: 1, dept: 'Sales', name: 'Ben' },
      { group: 2, dept: 'Support', name: 'Dina' },
      { group: 2, dept: 'Support', name: 'Eli' },
    ],
  )

  // HAVING: 2 groups kept
  assert.equal(having.keptCount, 2)
  assert.equal(having.groupCount, 2)
  assert.deepEqual(keptCells(having), [
    ['Sales', 2, 'Asha, Ben'],
    ['Support', 2, 'Dina, Eli'],
  ])

  // SELECT: (Sales, 2, 56500), (Support, 2, 46000)
  assert.deepEqual(keptCells(select), [
    ['Sales', 2, 56500],
    ['Support', 2, 46000],
  ])

  // ORDER BY: Sales first
  assert.deepEqual(keptCells(orderBy), [
    ['Sales', 2, 56500],
    ['Support', 2, 46000],
  ])

  // LIMIT 1: (Sales, 2, 56500)
  assert.equal(limit.keptCount, 1)
  assert.deepEqual(keptCells(limit), [['Sales', 2, 56500]])
  assert.equal(removedRows(limit).length, 1)
  assert.deepEqual(removedRows(limit)[0].cells, ['Support', 2, 46000])
})

test("alias query steps through 5 clauses and computes yearly salary", () => {
  const run = simulatePipeline('alias', false)
  assert.deepEqual(
    run.steps.map((s) => s.clause),
    ['FROM', 'WHERE', 'SELECT', 'ORDER BY', 'LIMIT'],
  )

  const [from, where, select, orderBy, limit] = run.steps

  // FROM: 6
  assert.equal(from.keptCount, 6)
  assert.equal(keptCells(from).length, 6)

  // WHERE: 3 (Chen, Dina, Eli)
  assert.equal(where.keptCount, 3)
  assert.deepEqual(
    keptCells(where).map((r) => r[0]),
    ['Chen', 'Dina', 'Eli'],
  )
  assert.equal(removedRows(where).length, 3)

  // SELECT: yearly 456000, 540000, 564000
  assert.deepEqual(keptCells(select), [
    ['Chen', 456000],
    ['Dina', 540000],
    ['Eli', 564000],
  ])

  // ORDER BY: Eli, Dina, Chen
  assert.deepEqual(keptCells(orderBy), [
    ['Eli', 564000],
    ['Dina', 540000],
    ['Chen', 456000],
  ])

  // LIMIT 2: (Eli, 564000), (Dina, 540000)
  assert.equal(limit.keptCount, 2)
  assert.deepEqual(keptCells(limit), [
    ['Eli', 564000],
    ['Dina', 540000],
  ])
})

test("alias query with useAliasInWhere shows simulated PostgreSQL error at WHERE", () => {
  const run = simulatePipeline('alias', true)
  const whereLine = run.sqlLines.find((l) => l.clause === 'WHERE')
  assert.equal(whereLine?.text, 'WHERE yearly > 500000')

  const whereStep = run.steps.find((s) => s.clause === 'WHERE')
  assert.ok(whereStep?.error)
  assert.match(whereStep.error.message, /column "yearly" does not exist/)
  assert.equal(whereStep.error.label, 'PostgreSQL, simulated output')
  assert.equal(
    whereStep.error.fix,
    "SELECT runs after WHERE, so the alias doesn't exist yet. Write salary * 12 > 500000.",
  )
  assert.equal(
    whereStep.error.note,
    "SQLite allows this alias; PostgreSQL and the SQL standard don't.",
  )
})
