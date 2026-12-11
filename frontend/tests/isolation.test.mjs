import assert from 'node:assert/strict'
import test from 'node:test'

import { outcomeMatrix, runScenario, SCENARIOS } from '../src/components/curriculum/isolation.ts'

// Expected outcomes follow Martin Kleppmann's Hermitage results for PostgreSQL and the PostgreSQL docs, section 13.2.
// Order of levels: read-uncommitted, read-committed, repeatable-read, serializable.
const EXPECT = {
  'dirty-read': ['prevented', 'prevented', 'prevented', 'prevented'],
  'non-repeatable-read': ['anomaly', 'anomaly', 'prevented', 'prevented'],
  phantom: ['anomaly', 'anomaly', 'prevented', 'prevented'],
  'lost-update': ['anomaly', 'anomaly', 'aborted', 'aborted'],
  'write-skew': ['anomaly', 'anomaly', 'anomaly', 'aborted'],
}
const LV = ['read-uncommitted', 'read-committed', 'repeatable-read', 'serializable']

test('the 5 x 4 outcome matrix matches PostgreSQL', () => {
  const m = outcomeMatrix()
  for (const [sc, row] of Object.entries(EXPECT)) {
    assert.deepEqual(LV.map((l) => m[sc][l]), row, sc)
  }
})

test('Read Uncommitted behaves exactly like Read Committed', () => {
  for (const s of SCENARIOS) {
    const a = runScenario(s.id, 'read-uncommitted', s.steps.length)
    const b = runScenario(s.id, 'read-committed', s.steps.length)
    assert.deepEqual(a.steps, b.steps)
  }
})

test('Read Committed: a second read sees the committed change, Repeatable Read does not', () => {
  const rc = runScenario('non-repeatable-read', 'read-committed', 7)
  assert.deepEqual(rc.steps.filter((s) => s.who === 1 && s.result.startsWith('balance')).map((s) => s.result), ['balance = 100', 'balance = 200'])
  const rr = runScenario('non-repeatable-read', 'repeatable-read', 7)
  assert.deepEqual(rr.steps.filter((s) => s.who === 1 && s.result.startsWith('balance')).map((s) => s.result), ['balance = 100', 'balance = 100'])
})

test('the serialization errors carry PostgreSQL wording', () => {
  const lu = runScenario('lost-update', 'repeatable-read', 8)
  assert.equal(lu.steps.find((s) => s.error)?.error, 'could not serialize access due to concurrent update')
  const ws = runScenario('write-skew', 'serializable', 8)
  assert.equal(ws.steps.find((s) => s.error)?.error, 'could not serialize access due to read/write dependencies among transactions')
})

test('steps after an abort are skipped, and partial runs have no outcome', () => {
  const lu = runScenario('lost-update', 'repeatable-read', 8)
  assert.equal(lu.steps[7].skipped, true)
  assert.equal(runScenario('phantom', 'read-committed', 3).outcome, null)
})

test('row versions: an update leaves the old version with an xmax and adds a new one', () => {
  const r = runScenario('non-repeatable-read', 'repeatable-read', 5)
  assert.equal(r.versions.length, 2)
  assert.equal(r.versions[0].xmax, 102)
  assert.equal(r.versions[1].xmin, 102)
  // after T2 committed, session 1 (snapshot older) still sees the old version under Repeatable Read
  assert.equal(r.versions[0].sees1, true)
  assert.equal(r.versions[1].sees1, false)
})
