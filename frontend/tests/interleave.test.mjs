import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/interleave.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const m = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const run = (order, lock) => order.split('').reduce((s, t) => m.counterStep(s, t, lock), m.counterStart(5))

test('one thread after the other: 5 → 7', () => {
  assert.equal(run('AAABBB', false).shared, 7)
})

test('both read before either writes: an update is lost (6)', () => {
  assert.equal(run('ABABAB', false).shared, 6)
  assert.equal(run('AABBAB', false).shared, 6)
})

test('with the lock, B cannot read while A is mid-update, so every order gives 7', () => {
  let s = m.counterStart(5)
  s = m.counterStep(s, 'A', true)
  assert.match(m.counterBlocked(s, 'B', true), /lock/)
  assert.equal(m.counterStep(s, 'B', true), s)
  for (const order of ['ABABABBB', 'ABBBAAABBB', 'AAABBB']) assert.equal(run(order, true).shared, 7)
})

const G = (mutex, semaphores) => ({ mutex, semaphores })
const go = (order, g, size = 3) => order.split(' ').reduce((s, a) => m.bufferStep(s, a, g), m.bufferStart(size))

test('no mutex: two producers claim the same slot and one item is lost', () => {
  const s = go('P1 P2 P1 P2', G(false, true))
  assert.equal(s.lost, 1)
})

test('mutex: the second producer waits, nothing is lost', () => {
  let s = go('P1', G(true, true))
  assert.match(m.bufferBlocked(s, 'P2', G(true, true)), /mutex/)
  s = go('P1 P2 P1 P2 P2', G(true, true))
  assert.equal(s.lost, 0)
  assert.deepEqual(s.slots.filter(Boolean), ['a1', 'b1'])
})

test('no semaphores: a full buffer gets overwritten and an empty one gets read', () => {
  const full = go('P1 P1 P1 P1 P1 P1 P1 P1', G(true, false), 3)
  assert.equal(full.lost, 1)
  const empty = go('C', G(true, false))
  assert.equal(empty.emptyTakes, 1)
})

test('semaphores: producer waits when full, consumer waits when empty', () => {
  assert.match(m.bufferBlocked(m.bufferStart(2), 'C', G(true, true)), /empty/)
  const s = go('P1 P1 P1 P1', G(true, true), 2)
  assert.match(m.bufferBlocked(s, 'P2', G(true, true)), /full/)
  const after = go('P1 P1 P1 P1 C C', G(true, true), 2)
  assert.deepEqual(after.taken, ['a1', 'a2'])
})
