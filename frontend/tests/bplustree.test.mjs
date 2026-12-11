import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildTree,
  depth,
  insertKey,
  lookup,
  planComposite,
  rangeScan,
  shape,
  emptyTree,
} from '../src/components/curriculum/bplustree.ts'

const one = (n) => [n]
const ordered = Array.from({ length: 10 }, (_, i) => one(i + 1))
const shuffled = [50, 20, 70, 10, 60, 30, 90, 40, 80, 100].map(one)

// Expected shapes come from an independent Python implementation of the split rules in bplustree.ts (11 Dec 2026).
test('inserting 1 to 3 keeps one leaf, and the 4th key splits it', () => {
  assert.deepEqual(shape(buildTree([1, 2, 3].map(one))), [[[1, 2, 3]]])
  assert.deepEqual(shape(buildTree([1, 2, 3, 4].map(one))), [[[3]], [[1, 2], [3, 4]]])
})

test('inserting 1 to 10 in order gives the expected 3-level tree', () => {
  assert.deepEqual(shape(buildTree(ordered)), [
    [[7]],
    [[3, 5], [9]],
    [[1, 2], [3, 4], [5, 6], [7, 8], [9, 10]],
  ])
})

test('inserting a fixed shuffled order gives the expected tree', () => {
  assert.deepEqual(shape(buildTree(shuffled)), [
    [[70]],
    [[30, 50], [90]],
    [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]],
  ])
})

test('a duplicate key is ignored', () => {
  const t = buildTree(ordered)
  const res = insertKey(t, one(5))
  assert.equal(res.duplicate, true)
  assert.deepEqual(shape(res.tree), shape(t))
})

test('insert reports a split message, and never mutates the old tree', () => {
  const t3 = buildTree([1, 2, 3].map(one))
  const res = insertKey(t3, one(4))
  assert.equal(res.splits.length >= 2, true) // leaf split and new root
  assert.match(res.splits[0], /Leaf \[1, 2, 3, 4\] was full/)
  assert.deepEqual(shape(t3), [[[1, 2, 3]]])
  assert.equal(depth(emptyTree()), 1)
})

test('a lookup reads one page per level', () => {
  const t = buildTree(ordered)
  assert.equal(depth(t), 3)
  const hit = lookup(t, one(8))
  assert.equal(hit.found, true)
  assert.equal(hit.pages, 3)
  assert.equal(lookup(t, one(11)).found, false)
  assert.equal(lookup(buildTree([1, 2, 3].map(one)), one(2)).pages, 1)
})

test('a range scan seeks once, then walks the leaf links', () => {
  const t = buildTree(ordered)
  const r = rangeScan(t, one(4), one(8))
  assert.deepEqual(r.matches.map((k) => k[0]), [4, 5, 6, 7, 8])
  assert.equal(r.pages, 6) // 3 down to leaf [3,4], then leaves [5,6] and [7,8], then [9,10] is read and stops
  const whole = rangeScan(t, one(1), one(10))
  assert.equal(whole.matches.length, 10)
  assert.equal(whole.pages, 7) // 3 down + 4 more leaves
})

// Composite index on (city, age): 9 rows. Expected values from an independent Python scan of the same sorted tuples.
test('composite index: city seek reads a short path, an age-only query reads every leaf', () => {
  const city = planComposite('city', false)
  assert.deepEqual(city.visit.matches.map((k) => k[1]), [24, 28, 30, 35])
  const cityAge = planComposite('city-age', false)
  assert.deepEqual(cityAge.visit.matches.map((k) => k[1]), [30, 35])
  const age = planComposite('age', false)
  assert.deepEqual(age.visit.matches.map((k) => k.join('|')), ['Mumbai|30'])
  assert.equal(age.indexPages > city.indexPages, true)
  assert.equal(age.visit.leaves.length >= city.visit.leaves.length, true)
})

test('covering removes the table fetches and nothing else', () => {
  const a = planComposite('city', false)
  const b = planComposite('city', true)
  assert.equal(a.heapFetches, 4)
  assert.equal(b.heapFetches, 0)
  assert.equal(a.indexPages, b.indexPages)
})
