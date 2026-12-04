import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/inlineCode.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { splitInlineCode } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

test('splits single and multiple inline backtick spans cleanly', () => {
  assert.deepEqual(splitInlineCode('Track `formed == required` in `O(1)` time.'), [
    { type: 'text', value: 'Track ' },
    { type: 'code', value: 'formed == required' },
    { type: 'text', value: ' in ' },
    { type: 'code', value: 'O(1)' },
    { type: 'text', value: ' time.' },
  ])
})

test('preserves unmatched backticks and empty spans as plain text', () => {
  assert.deepEqual(splitInlineCode('Trailing `unclosed snippet'), [
    { type: 'text', value: 'Trailing `unclosed snippet' },
  ])
  assert.deepEqual(splitInlineCode('Empty `` marker stays intact'), [
    { type: 'text', value: 'Empty `` marker stays intact' },
  ])
})

test('parses **bold** and tight *emphasis* while leaving arithmetic 2 * 10^5 intact', () => {
  assert.deepEqual(splitInlineCode('Evict *only* when *unrelated* to `2 * 10^5` or 3 * 4.'), [
    { type: 'text', value: 'Evict ' },
    { type: 'italic', value: 'only' },
    { type: 'text', value: ' when ' },
    { type: 'italic', value: 'unrelated' },
    { type: 'text', value: ' to ' },
    { type: 'code', value: '2 * 10^5' },
    { type: 'text', value: ' or 3 * 4.' },
  ])
  assert.deepEqual(splitInlineCode('Distinguish **active path (`visiting = 1`)** cleanly.'), [
    { type: 'text', value: 'Distinguish ' },
    { type: 'bold', value: 'active path (`visiting = 1`)' },
    { type: 'text', value: ' cleanly.' },
  ])
})

test('handles empty strings and backtick-free prose with zero overhead', () => {
  assert.deepEqual(splitInlineCode(''), [])
  assert.deepEqual(splitInlineCode('Plain engineering text'), [
    { type: 'text', value: 'Plain engineering text' },
  ])
})
