import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/features/workspace/errorDiagnosis.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { diagnoseRunOutcome } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

const SPEC = {
  kind: 'function',
  name: 'containsDuplicate',
  params: [{ name: 'nums', type: 'int[]' }],
  returns: 'bool',
  compare: 'exact',
  inplace_arg: null,
}

const SAMPLE_TEST = { args: [[1, 2, 3, 1]], expected: true, note: '' }

test('diagnoses syntax and indentation errors cleanly with line reference', () => {
  const card = diagnoseRunOutcome({
    target: 'main',
    passed: false,
    passed_count: 0,
    total_count: 1,
    compile_error: { type: 'SyntaxError', message: "expected ':'", line: 3 },
    fatal_error: null,
    results: [],
    trace: null,
    progress: {},
    custom: false,
  })
  assert.equal(card.tone, 'crimson')
  assert.equal(card.targetLine, 3)
  assert.match(card.whereAndData, /line 3/)
  assert.match(card.nextCheck, /":"/)
})

test('diagnoses runtime IndexError with concrete test context', () => {
  const res = {
    index: 0,
    passed: false,
    expected: true,
    actual: null,
    error: { type: 'IndexError', message: 'list index out of range', line: 5 },
    stdout: '',
    runtime_ms: 1.2,
  }
  const card = diagnoseRunOutcome(
    {
      target: 'main',
      passed: false,
      passed_count: 0,
      total_count: 1,
      compile_error: null,
      fatal_error: null,
      results: [res],
      trace: null,
      progress: {},
      custom: false,
    },
    res,
    SAMPLE_TEST,
    SPEC,
  )
  assert.equal(card.tone, 'crimson')
  assert.equal(card.targetLine, 5)
  assert.match(card.headline, /out of bounds/i)
  assert.match(card.whereAndData, /nums = \[1,2,3,1\]/)
})

test('diagnoses early return false vs true clearly without writing code', () => {
  const res = {
    index: 0,
    passed: false,
    expected: true,
    actual: false,
    error: null,
    stdout: '',
    runtime_ms: 0.9,
  }
  const card = diagnoseRunOutcome(
    {
      target: 'main',
      passed: false,
      passed_count: 0,
      total_count: 1,
      compile_error: null,
      fatal_error: null,
      results: [res],
      trace: null,
      progress: {},
      custom: false,
    },
    res,
    SAMPLE_TEST,
    SPEC,
  )
  assert.equal(card.tone, 'amber')
  assert.match(card.headline, /False too early/i)
  assert.match(card.nextCheck, /indented inside your loop/i)
})

test('diagnoses None return when value is expected', () => {
  const res = {
    index: 0,
    passed: false,
    expected: true,
    actual: null,
    error: null,
    stdout: '',
    runtime_ms: 0.4,
  }
  const card = diagnoseRunOutcome(
    {
      target: 'main',
      passed: false,
      passed_count: 0,
      total_count: 1,
      compile_error: null,
      fatal_error: null,
      results: [res],
      trace: null,
      progress: {},
      custom: false,
    },
    res,
    SAMPLE_TEST,
    SPEC,
  )
  assert.equal(card.tone, 'amber')
  assert.match(card.headline, /returned None/i)
})
