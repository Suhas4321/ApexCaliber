import test from 'node:test'
import assert from 'node:assert/strict'
import { needsFullWidth } from '../src/lib/figureRoom.ts'

const table = (columns, ...rows) => ({ kind: 'table', alt: '', tables: [{ columns, rows: rows.map((cells) => ({ cells })) }] })

test('a small table stays beside the text', () => {
  assert.equal(needsFullWidth(table(['key', 'place'], ['menu', '25'])), false)
})

test('a table that is wider than the side column goes under the text', () => {
  assert.equal(needsFullWidth(table(['chat', 'number', 'from', 'text'], ['12', '7', 'Asha', "I'm at the door"])), true)
})

test('code needs the full width, a flow does not', () => {
  assert.equal(needsFullWidth({ kind: 'code' }), true)
  assert.equal(needsFullWidth({ kind: 'flow' }), false)
})
