import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Lesson format v3.1: where the worked and practice scenarios sit in the lesson's steps
// (src/components/curriculum/sections.ts).
const source = readFileSync(new URL('../src/components/curriculum/sections.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const S = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const ids = (c) => S.v3Sections(c).map(([id]) => id)

test('a v3 lesson keeps its ten steps', () => {
  assert.deepEqual(ids({ tier: 'A' }), ['question', 'idea', 'analogy', 'example', 'see-it', 'real-life', 'must-know', 'check', 'interview', 'next-read'])
})

test('a v3.1 lesson adds the worked scenario and then the practice, after the real-life step', () => {
  const got = ids({ tier: 'B', worked_scenario: {}, practice_scenario: {} })
  assert.equal(got.length, 12)
  assert.deepEqual(got.slice(5, 8), ['real-life', 'worked', 'practise'])
  assert.equal(new Set(got).size, got.length)
})

test('a tier C lesson takes the worked scenario only, after the essentials', () => {
  assert.deepEqual(ids({ tier: 'C', worked_scenario: {} }), ['essentials', 'worked', 'check', 'interview', 'next-read'])
})
