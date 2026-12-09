import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/retrieval.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { rrf, runPipeline } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const cfg = { k: 60, top_k: 3 }
const ON = { keyword: true, meaning: true, filter: true, rerank: true }
const c = (id, tag, bm25, dense, rerank, gold) => ({ id, text: id, tag, bm25, dense, rerank, gold })

// The "exact error code" case: the answer C1 is only found by keyword search.
const codes = {
  label: 'codes', query: 'E42?', filter: { label: 'X200', tag: 'X200' },
  chunks: [
    c('C1', 'X200', 1, null, 0.95, true), c('C2', 'X100', null, 1, 0.4), c('C3', 'X200', 2, 3, 0.55),
    c('C4', 'General', null, 2, 0.3), c('C5', 'X100', 3, null, 0.5), c('C6', 'X200', null, 4, 0.1),
    c('C7', 'X200', 4, null, 0.05), c('C8', 'General', null, 5, 0.08),
  ],
}

test('RRF adds 1 / (k + rank) for every list a chunk is in', () => {
  assert.equal(rrf(1, 60), 1 / 61)
  const p = runPipeline(codes, cfg, ON)
  const c3 = p.fused.find((f) => f.chunk.id === 'C3')
  assert.equal(c3.score, 1 / 62 + 1 / 63)
  assert.deepEqual(p.fused.map((f) => f.chunk.id), ['C3', 'C1', 'C2', 'C4', 'C5', 'C6', 'C7', 'C8'])
})

test('with every stage on, the answer reaches the model first', () => {
  const p = runPipeline(codes, cfg, ON)
  assert.deepEqual(p.filteredOut.map((f) => f.chunk.id), ['C2', 'C4', 'C5', 'C8'])
  assert.deepEqual(p.sent.map((f) => f.chunk.id), ['C1', 'C3', 'C6'])
  assert.equal(p.lostAt, null)
})

test('without keyword search the answer is never found', () => {
  assert.equal(runPipeline(codes, cfg, { ...ON, keyword: false }).lostAt, 'search')
})

test('without the filter, a chunk about the wrong product reaches the model', () => {
  const p = runPipeline(codes, cfg, { ...ON, filter: false })
  assert.deepEqual(p.sent.map((f) => f.chunk.id), ['C1', 'C3', 'C5'])
})

test('a mis-tagged answer is lost at the filter, and found without it', () => {
  const leave = {
    label: 'leave', query: 'leave days 2026?', filter: { label: 'HR', tag: 'HR policy' },
    chunks: [
      c('D1', 'Wiki', 2, 1, 0.92, true), c('D2', 'HR policy', 1, 2, 0.7), c('D3', 'HR policy', 4, 3, 0.35),
      c('D4', 'HR policy', 3, 4, 0.3), c('D5', 'HR policy', null, 5, 0.2), c('D6', 'Wiki', 5, null, 0.05),
    ],
  }
  const on = runPipeline(leave, cfg, ON)
  assert.equal(on.lostAt, 'filter')
  assert.deepEqual(on.sent.map((f) => f.chunk.id), ['D2', 'D3', 'D4'])
  const off = runPipeline(leave, cfg, { ...ON, filter: false })
  assert.equal(off.lostAt, null)
  assert.equal(off.sent[0].chunk.id, 'D1')
})

test('a found answer ranked below the cut is lost at the cut', () => {
  const p = runPipeline({ ...codes, filter: undefined }, { k: 60, top_k: 1 }, { ...ON, rerank: false })
  assert.equal(p.sent[0].chunk.id, 'C3')
  assert.equal(p.lostAt, 'cut')
})
