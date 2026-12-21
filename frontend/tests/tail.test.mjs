import assert from 'node:assert/strict'
import test from 'node:test'

import { bucketCounts, bucketPercentile, mean, mergeView, ONE_SERVICE, percentile, SERVER_A, SERVER_B, slowPageChance } from '../src/components/curriculum/tail.ts'

test('nearest-rank percentiles of the one-service sample', () => {
  assert.equal(percentile(ONE_SERVICE, 50), 41)
  assert.equal(percentile(ONE_SERVICE, 95), 60)
  assert.equal(percentile(ONE_SERVICE, 99), 900)
  assert.equal(mean(ONE_SERVICE), 67)
})

test('the mean sits above the median and far below the tail', () => {
  assert.ok(mean(ONE_SERVICE) > percentile(ONE_SERVICE, 50))
  assert.ok(mean(ONE_SERVICE) < percentile(ONE_SERVICE, 99))
})

test('fan-out: 1 - 0.99^n', () => {
  assert.equal(slowPageChance(1, 0.01).toFixed(3), '0.010')
  assert.equal(slowPageChance(10, 0.01).toFixed(3), '0.096')
  assert.equal(slowPageChance(100, 0.01).toFixed(3), '0.634')
})

test('averaging p99s is wrong in either direction; merging is right', () => {
  const m99 = mergeView(99)
  assert.deepEqual(m99, { a: 49, b: 1100, averaged: 575, merged: 950 })
  const m95 = mergeView(95)
  assert.ok(m95.averaged > m95.merged)
})

test('summed histogram buckets find the bucket that holds the true p99', () => {
  const sum = bucketCounts(SERVER_A).map((x, i) => x + bucketCounts(SERVER_B)[i])
  const est = bucketPercentile(sum, 100, 99)
  assert.equal(est, 1000)
  assert.ok(mergeView(99).merged <= est)
})
