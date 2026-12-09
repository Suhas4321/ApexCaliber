import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/agent.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { runAgent } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const call = (tool, risky) => ({ kind: 'call', tool, args: 'x', result: 'ok', risky })
const sc = (...events) => ({ label: 't', task: 't', events })
const S = (o = {}) => ({ max_steps: 6, max_repairs: 1, approval: true, approve: true, ...o })

test('a clean run finishes with one step per model turn', () => {
  const r = runAgent(sc(call('a'), call('b'), { kind: 'final', text: 'done' }), S())
  assert.equal(r.outcome, 'done')
  assert.equal(r.steps, 3)
  assert.deepEqual(r.trace.map((e) => e.state), ['model', 'tool', 'model', 'tool', 'model', 'done'])
})

test('the step limit stops a run before the answer', () => {
  const r = runAgent(sc(call('a'), call('b'), { kind: 'final', text: 'done' }), S({ max_steps: 2 }))
  assert.equal(r.outcome, 'limit')
  assert.equal(r.steps, 2)
})

test('broken JSON is repaired within the budget and fails past it', () => {
  const two = sc({ kind: 'invalid', text: '{' }, { kind: 'invalid', text: '{' }, { kind: 'final', text: 'ok' })
  assert.equal(runAgent(two, S({ max_repairs: 2 })).outcome, 'done')
  const r = runAgent(two, S({ max_repairs: 1 }))
  assert.equal(r.outcome, 'failed')
  assert.equal(r.repairs, 2)
  assert.equal(runAgent(sc({ kind: 'invalid', text: '{' }, { kind: 'final', text: 'ok' }), S({ max_repairs: 0 })).outcome, 'failed')
})

test('a denied risky tool never runs and the model answers instead', () => {
  const r = runAgent(sc(call('refund', true), { kind: 'final', text: 'refunded' }), S({ approve: false }))
  assert.equal(r.outcome, 'done')
  assert.ok(!r.trace.some((e) => e.text.startsWith('refund returns')))
  assert.ok(r.trace.some((e) => e.state === 'approval'))
})

test('with approval off, the risky tool runs without a pause', () => {
  const r = runAgent(sc(call('refund', true), { kind: 'final', text: 'refunded' }), S({ approval: false }))
  assert.ok(!r.trace.some((e) => e.state === 'approval'))
  assert.ok(r.trace.some((e) => e.text.startsWith('refund returns')))
})

test('a model that never answers is stopped by the limit, not left looping', () => {
  const r = runAgent(sc(call('search')), S({ max_steps: 10 }))
  assert.equal(r.outcome, 'limit')
  assert.equal(r.steps, 10)
})
