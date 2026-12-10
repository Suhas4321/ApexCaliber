import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/deadlock.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const m = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const c = { resources: ['R1', 'R2'], processes: [{ name: 'P1', needs: ['R1', 'R2'] }, { name: 'P2', needs: ['R2', 'R1'] }] }
const run = (order, ordered) => order.split(' ').reduce((s, p) => m.dStep(c, s, p, ordered), m.dStart(c))

test('each takes its first lock, then asks for the other: a cycle', () => {
  const s = run('P1 P2 P1 P2', false)
  assert.deepEqual(m.cycle(c, s).sort(), ['P1', 'P2'])
  const k = m.conditions(c, s, false)
  assert.ok(k.mutualExclusion && k.holdAndWait && k.noPreemption && k.circularWait)
})

test('once deadlocked, nobody can move', () => {
  const s = run('P1 P2 P1 P2', false)
  assert.equal(m.dStep(c, s, 'P1', false), s)
})

test('one after the other: no deadlock', () => {
  const s = run('P1 P1 P1 P2 P2 P2', false)
  assert.equal(m.cycle(c, s), null)
  assert.ok(m.done(c, s, 'P1') && m.done(c, s, 'P2'))
})

test('lock ordering: the same interleaving cannot deadlock', () => {
  const s = run('P1 P2 P1 P2', true)
  assert.equal(m.cycle(c, s), null)
  assert.equal(s.waiting.P2, 'R1') // P2 waits for R1 while holding nothing
  const end = run('P1 P2 P1 P2 P1 P2 P2 P2', true)
  assert.ok(m.done(c, end, 'P1') && m.done(c, end, 'P2'))
})
