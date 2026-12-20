import assert from 'node:assert/strict'
import test from 'node:test'

import { precedenceGraph, runStrategy, SCHEDULES, summary } from '../src/components/curriculum/serializable.ts'

const ops = (id) => SCHEDULES.find((s) => s.id === id).ops

test('precedence graph: write skew and lost update have a cycle, the others do not', () => {
  assert.equal(precedenceGraph(ops('write-skew')).cycle, true)
  assert.equal(precedenceGraph(ops('lost-update')).cycle, true)
  assert.deepEqual(precedenceGraph(ops('reader-writer')).order, [1, 2])
  assert.deepEqual(precedenceGraph(ops('no-conflict')).edges, [])
})

test('serial execution never waits or aborts', () => {
  for (const s of SCHEDULES) assert.equal(summary(runStrategy(s.id, 'serial')), 'both commit, no waits')
})

test('2PL: write skew deadlocks and one transaction is aborted', () => {
  const r = runStrategy('write-skew', '2pl')
  assert.deepEqual(r.aborted, [2])
  assert.deepEqual(r.committed, [1])
  assert.ok(r.events.some((e) => e.kind === 'wait' && /shared lock on alice/.test(e.text)))
})

test('2PL: a reader waits for the writer, SSI lets it read the old version', () => {
  assert.equal(summary(runStrategy('reader-writer', '2pl')), 'both commit, 1 wait')
  const ssi = runStrategy('reader-writer', 'ssi')
  assert.equal(summary(ssi), 'both commit, no waits')
  assert.ok(ssi.events.some((e) => /snapshot, no wait/.test(e.text)))
})

test('SSI uses PostgreSQL wording for both kinds of abort', () => {
  const ws = runStrategy('write-skew', 'ssi')
  assert.deepEqual(ws.aborted, [2])
  assert.match(ws.events.at(-1).text, /read\/write dependencies among transactions/)
  const lu = runStrategy('lost-update', 'ssi')
  assert.deepEqual(lu.aborted, [1])
  assert.ok(lu.events.some((e) => /concurrent update/.test(e.text)))
})

test('no shared rows: every strategy commits both without waiting', () => {
  for (const st of ['serial', '2pl', 'ssi']) assert.equal(summary(runStrategy('no-conflict', st)), 'both commit, no waits')
})
