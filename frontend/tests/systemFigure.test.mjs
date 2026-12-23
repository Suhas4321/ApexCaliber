import assert from 'node:assert/strict'
import test from 'node:test'
import { isHere, layoutSystem, lineBetween, viewAt, wordsAt } from '../src/lib/systemFigure.ts'

const fig = {
  kind: 'system', alt: 'x',
  parts: [
    { id: 'phone', type: 'phone', label: 'Phone', at: [1, 1] },
    { id: 'server', type: 'server', label: 'Server', at: [2, 1] },
    { id: 'second', type: 'server', label: 'Server 2', at: [2, 2], appears: 3 },
    { id: 'jobs', type: 'queue', label: 'Queue', tag: 'empty', fill: 0, at: [3, 1] },
  ],
  links: [{ from: 'phone', to: 'server' }],
  steps: [
    { say: 'one', set: { jobs: { fill: 2, tag: '2 waiting' } } },
    { say: 'two', set: { server: { state: 'down' } } },
    { say: 'three', set: { jobs: { tag: '' }, server: { state: 'ok' } } },
  ],
}

test('a change stays until a later step changes it', () => {
  assert.deepEqual(viewAt(fig, -1).jobs, { state: 'ok', tag: 'empty', fill: 0 })
  assert.deepEqual(viewAt(fig, 1).jobs, { state: 'ok', tag: '2 waiting', fill: 2 })
  assert.equal(viewAt(fig, 1).server.state, 'down')
  assert.deepEqual([viewAt(fig, 2).jobs.tag, viewAt(fig, 2).server.state], ['', 'ok'])
})

test('a part joins in its own step, and a picture without steps shows all', () => {
  assert.deepEqual([0, 1, 2].map((s) => isHere(fig, fig.parts[2], s)), [false, false, true])
  assert.equal(isHere({ ...fig, steps: [] }, fig.parts[2], 0), true)
})

test('wide goes left to right, a phone goes top to bottom', () => {
  const wide = layoutSystem(fig, 700), phone = layoutSystem(fig, 330)
  assert.equal(wide.at.get('phone').y, wide.at.get('jobs').y)
  assert.equal(phone.at.get('phone').x, phone.at.get('jobs').x)
  assert.ok(phone.width <= 330)
})

test('a line starts beside the first part and ends beside the second, both ways', () => {
  const geo = layoutSystem(fig, 700)
  const [there, back] = [lineBetween(geo, 'phone', 'server').d, lineBetween(geo, 'server', 'phone').d]
  const ends = (d) => d.match(/-?[\d.]+/g).map(Number)
  const [a, , b] = ends(there), [c, , e] = ends(back)
  assert.ok(a < b && c > e && a === e && b === c)
})

test('words too long for the gap move above the parts', () => {
  const geo = layoutSystem(fig, 420)
  assert.ok(wordsAt(geo, 'phone', 'server', 'send the email').y < wordsAt(geo, 'phone', 'server', 'ok').y)
})
