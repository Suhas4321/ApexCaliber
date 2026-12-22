import assert from 'node:assert/strict'
import test from 'node:test'

import { assign, EVENTS, normalise, PARTITIONS, simulateLag, SPEED, STEPS } from '../src/components/curriculum/lag.ts'

const run = (partitions, readers, traffic = 'even') => simulateLag({ partitions, readers, traffic })
const end = (r) => r.steps.at(-1).lag

test('every partition has one reader, and extra readers have none', () => {
  assert.deepEqual(assign(3, 1), [0, 0, 0])
  assert.deepEqual(assign(3, 2), [0, 0, 1])
  assert.deepEqual(assign(3, 6), [0, 1, 2])
  assert.deepEqual(assign(6, 4), [0, 0, 1, 1, 2, 3])
  assert.deepEqual(run(3, 6).idle, [3, 4, 5])
})

test('one reader falls behind by 8 in every step; three readers keep up', () => {
  assert.equal(end(run(3, 1)), (EVENTS - SPEED) * STEPS)
  assert.equal(run(3, 1).cause, 'few-readers')
  assert.equal(end(run(3, 3)), 0)
  assert.equal(run(3, 3).cause, 'ok')
})

test('two partitions: six readers are no better than two', () => {
  assert.equal(end(run(2, 2)), 32)
  assert.equal(end(run(2, 6)), 32)
  assert.equal(run(2, 6).cause, 'few-partitions')
  assert.equal(run(2, 6).idle.length, 4)
})

test('a busy key keeps one partition behind even with a reader for each', () => {
  const r = run(6, 6, 'busy')
  assert.equal(r.inflow[0], 7)
  assert.equal(end(r), 24)
  assert.equal(r.cause, 'busy-key')
  assert.ok(r.steps.at(-1).partitions.slice(1).every((p) => p.lag === 0))
})

test('every setting: events add up, lag is newest minus bookmark, and more readers never hurt', () => {
  for (const traffic of ['even', 'busy']) {
    for (const partitions of PARTITIONS) {
      let before = Infinity
      for (let readers = 1; readers <= 6; readers++) {
        const r = run(partitions, readers, traffic)
        assert.equal(r.inflow.reduce((a, b) => a + b, 0), EVENTS)
        assert.ok(r.inflow.every(Number.isInteger))
        r.steps.forEach((s, i) => {
          assert.equal(s.partitions.reduce((a, p) => a + p.newest, 0), EVENTS * (i + 1))
          assert.ok(s.partitions.every((p) => p.lag === p.newest - p.bookmark && p.lag >= 0))
        })
        assert.ok(end(r) <= before, `${traffic} ${partitions} ${readers}`)
        before = end(r)
      }
    }
  }
})

test('bad settings fall back', () => {
  assert.deepEqual(normalise(undefined), { partitions: 3, readers: 1, traffic: 'even' })
  assert.deepEqual(normalise({ partitions: 5, readers: 99, traffic: 'x' }), { partitions: 3, readers: 1, traffic: 'even' })
})
