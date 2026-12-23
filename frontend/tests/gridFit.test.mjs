import assert from 'node:assert/strict'
import test from 'node:test'
import { needsCards, wraps } from '../src/components/curriculum/gridFit.ts'

const rows = (...cells) => cells.map((c) => ({ cells: c }))

test('only text with a space may take a second line', () => {
  assert.equal(wraps('phone asks each time'), true)
  for (const v of ['2026-12-01', 'WebSocket', ' SSE ', 42, true, null]) assert.equal(wraps(v), false)
})

test('a small table stays a table on a phone', () => {
  assert.equal(needsCards(['Way', 'Who sends', 'Good for'], rows(['Ask again', 'phone asks each time', 'news that may be late'], ['SSE', 'only the server', 'order status'])), false)
  assert.equal(needsCards(['id', 'name'], []), false)
})

test('a name too long for its column turns rows into cards', () => {
  assert.equal(needsCards(['pattern', 'SQL tool', 'practice slug'], rows(['Never did X', 'LEFT JOIN', 'sql-customers-never-ordered-anything'])), true)
})

test('three columns of sentences turn into cards', () => {
  const s = 'a sentence that goes on for a good while here'
  assert.equal(needsCards(['a', 'b', 'c'], rows([s, s, s])), true)
})

test('rows with a mark or a note stay a table', () => {
  const long = 'sql-customers-never-ordered-anything-at-all'
  assert.equal(needsCards(['x'], [{ cells: [long], state: 'removed' }]), false)
  assert.equal(needsCards(['x'], [{ cells: [long], note: 'gone' }]), false)
})
