import assert from 'node:assert/strict'
import test from 'node:test'
import { home, homes, KEYS, load, MACHINES } from '../src/components/curriculum/ringPlaces.ts'
import { call, goNext, newLift, waited } from '../src/components/curriculum/lift.ts'
import { linesOf, play } from '../src/components/curriculum/lineCounts.ts'

const ride = (lift, rule, stops, busy) => { for (let i = 0; i < stops; i++) lift = goNext(lift, rule, busy); return lift }

test('tic-tac-toe: the counts are the same as adding up the whole board', () => {
  const moves = [[1, 1], [0, 0], [0, 2], [2, 0], [1, 0], [1, 2], [0, 1]]
  for (let n = 1; n <= moves.length; n++) {
    const { board, counts, touched } = play(3, moves.slice(0, n))
    for (const l of linesOf(3)) {
      const sum = [...board].filter(([k]) => l.has(...k.split(',').map(Number))).reduce((s, [, v]) => s + v, 0)
      assert.equal(counts.get(l.id), sum, l.id)
    }
    assert.ok(touched.length >= 2 && touched.length <= 4)
  }
})

test('tic-tac-toe: a full line wins, a full board is a draw, and a big board changes no more counts', () => {
  const won = play(3, [[0, 0], [1, 1], [0, 1], [2, 0], [0, 2]])
  assert.deepEqual([won.won.line.id, won.won.sign], ['r0', 1])
  assert.equal(play(3, [[0, 0], [1, 1], [2, 2], [0, 1], [2, 1], [2, 0], [0, 2], [1, 2], [1, 0]]).draw, true)
  assert.equal(play(5, [[2, 2]]).touched.length, 4)
})

test('lift: the orders in the lesson', () => {
  assert.deepEqual(ride(newLift(4, [2, 6, 9, 3]), 'nearest', 4).stops, [3, 2, 6, 9])
  const kept = ride(newLift(4, [2, 6, 9, 3]), 'direction', 4)
  assert.deepEqual([kept.stops, kept.turns], [[6, 9, 3, 2], 1])
  assert.equal(ride(newLift(4, [2, 6, 9, 3]), 'nearest', 4).turns, 2)
  const pressed = call(goNext(newLift(4, [2, 6, 9]), 'direction'), 8)
  assert.deepEqual(ride(pressed, 'direction', 3).stops, [6, 8, 9, 2])
})

test('lift: busy lower floors let floor 9 wait forever only with "nearest first"', () => {
  const near = ride(newLift(4, [2, 6, 9, 3]), 'nearest', 200, 2)
  assert.equal(waited(near, 9), 200)
  assert.ok(near.stops.every((f) => f <= 3))
  assert.ok(ride(newLift(4, [2, 6, 9, 3]), 'direction', 2, 2).stops.includes(9))
})

test('ring: the places of the lesson, and only the keys of a dead machine move', () => {
  const three = ['A', 'B', 'C']
  assert.deepEqual([25, 38, 55, 71, 90].map((k) => home(k, 'ring', three)), ['B', 'B', 'C', 'C', 'A'])
  for (const rule of ['ring', 'many']) for (const dead of MACHINES) {
    const before = homes(rule, MACHINES), after = homes(rule, MACHINES.filter((m) => m !== dead))
    before.forEach((m, i) => assert.equal(after[i] !== m, m === dead))
  }
})

test('ring: the remainder moves most keys, and many places share the work of B', () => {
  const left = ['A', 'C', 'D']
  const count = (rule) => homes(rule, MACHINES).filter((m, i) => m !== homes(rule, left)[i]).length
  assert.ok(count('remainder') > KEYS.length / 2)
  const gain = (rule) => left.map((m) => load(homes(rule, left), m) - load(homes(rule, MACHINES), m))
  assert.deepEqual([gain('ring'), gain('many')], [[0, 6, 0], [2, 2, 2]])
})
