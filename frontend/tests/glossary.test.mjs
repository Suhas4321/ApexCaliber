import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// Which words of a lesson are underlined (src/lib/glossary.ts). It imports inlineCode.ts, so both are joined here.
const read = (name) => readFileSync(new URL(`../src/lib/${name}`, import.meta.url), 'utf8').replace(/^import .*$/gm, '')
const { outputText } = ts.transpileModule(read('inlineCode.ts') + read('glossary.ts'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { planWords, splitBlocks } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const entry = (word, o = {}) => ({ word, also: [], tracks: [], not_in: [], meaning: 'x', lesson: null, ...o })
const mutex = entry('mutex', { lesson: { id: 'os-m3-mutex', title: 'Mutex' } })
const words = [mutex, entry('cache'), entry('KV cache'), entry('RAG'), entry('token', { tracks: ['genai'] }), entry('N+1')]
const lesson = (o) => ({ deck: [], ...o })
const found = (plan) => [...plan.values()].flat().flatMap((p) => (p.parts ?? [p]).filter((q) => q.type === 'word').map((q) => q.value))
const plan = (o, id = 'os-m4-deadlock') => planWords(lesson(o), id, words)

test('only the first use in the lesson text is underlined', () => {
  assert.deepEqual(found(plan({ question: 'Mutexes help. A mutex waits.', idea: { text: 'The mutex again.' } })), ['Mutexes'])
})

test('the lesson that teaches the word never underlines it', () => {
  assert.deepEqual(found(plan({ question: 'What is a mutex?' }, 'os-m3-mutex')), [])
})

test('a word explained in bold is not underlined after that, but it is before that', () => {
  assert.deepEqual(found(plan({ idea: { text: 'A **mutex** is a lock.\n\nTake the mutex.' } })), [])
  assert.deepEqual(found(plan({ question: 'Why a mutex?', idea: { text: '**Mutex** (lock): one at a time.' } })), ['mutex'])
})

test('a word inside a longer bold phrase is underlined and stays bold', () => {
  const [pieces] = plan({ question: 'So **take the mutex first** and go.' }).values()
  assert.deepEqual(pieces.map((p) => p.type), ['text', 'bold', 'text'])
  assert.deepEqual(pieces[1].parts.map((p) => p.type), ['text', 'word', 'text'])
})

test('code, parts of other words and other meanings are left alone', () => {
  assert.deepEqual(found(plan({ question: 'Call `mutex` in cache-aside; a rag is cloth; mutexed.' })), [])
  assert.deepEqual(found(plan({ question: 'Send the token.' })), [])
  assert.deepEqual(found(plan({ question: 'Send the token.' }, 'genai-m1-x')), ['token'])
})

test('a phrase with another meaning is skipped, and the next use is found', () => {
  const lock = [entry('lock', { not_in: ['lock the user'] })]
  const p = planWords(lesson({ question: 'Lock the user out. Then take the lock.' }), 'dbms-m1-x', lock)
  assert.deepEqual(found(p), ['lock'])
})

test('the longest name wins, and special characters work', () => {
  assert.deepEqual(found(plan({ question: 'A KV cache and the N+1 problem.' })), ['KV cache', 'N+1'])
})

test('no text is lost', () => {
  const text = 'Use a **mutex now**, *then* `code`, a cache and RAG.'
  const join = (pieces) => pieces.map((p) => p.value).join('')
  assert.equal(join(plan({ question: text }).get(text)), text.replace(/[*`]/g, ''))
})

test('blocks: paragraphs and dash lists', () => {
  assert.deepEqual(splitBlocks('a\nb\n\n- c\n- d'), [{ list: false, items: ['a b'] }, { list: true, items: ['c', 'd'] }])
})
