import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/levels.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const L = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const lesson = (id, o = {}) => ({ id, title: id, summary: '', position: 1, mastered: false, ready: true, level: 'beginner', fast_track: false, minutes: 5, prerequisites: [], prerequisite_details: [], ...o })
const path = (...lessons) => ({ citadel_id: 't', modules: [{ id: 'm', title: 'M', summary: '', position: 1, completed: false, cue_card: null, practice_challenges: [], lessons }] })

test('builder is shown as Core; the stored value stays builder', () => {
  assert.deepEqual(L.LEVELS, ['beginner', 'builder', 'advanced'])
  assert.equal(L.LEVEL_LABEL.builder, 'Core')
})

test('the full syllabus is the default; only "essentials" switches the path', () => {
  assert.equal(L.parsePath(null), 'full')
  assert.equal(L.parsePath('anything'), 'full')
  assert.equal(L.parsePath('essentials'), 'essentials')
  assert.equal(L.isLevel('builder'), true)
  assert.equal(L.isLevel('core'), false)
})

test('filters keep fast-track lessons and the picked level; older lessons drop out of any filter', () => {
  const a = lesson('a', { fast_track: true, level: 'beginner' })
  const b = lesson('b', { level: 'advanced' })
  const old = lesson('old', { level: null })
  const keep = (f) => [a, b, old].filter((l) => L.keepLesson(l, f)).map((l) => l.id)
  assert.deepEqual(keep({ path: 'full', level: null }), ['a', 'b', 'old'])
  assert.deepEqual(keep({ path: 'essentials', level: null }), ['a'])
  assert.deepEqual(keep({ path: 'full', level: 'advanced' }), ['b'])
  assert.deepEqual(keep({ path: 'essentials', level: 'advanced' }), [])
  assert.equal(L.isFiltered({ path: 'full', level: null }), false)
  assert.equal(L.isFiltered({ path: 'full', level: 'beginner' }), true)
})

test('tally counts done lessons, minutes left and the first open lesson', () => {
  const t = L.tally([lesson('a', { mastered: true }), lesson('b', { ready: false, minutes: 7 }), lesson('c', { minutes: null })])
  assert.equal(t.total, 3)
  assert.equal(t.done, 1)
  assert.equal(t.minutesLeft, 7)
  assert.equal(t.next.id, 'c')
})

test('nothing is locked: when every lesson left builds on something not done, the first one left is next', () => {
  const t = L.tally([lesson('a', { mastered: true }), lesson('b', { ready: false }), lesson('c', { ready: false })])
  assert.equal(t.next.id, 'b')
  assert.equal(L.tally([lesson('a', { mastered: true })]).next, null)
})

test('an advanced lesson nudges a newcomer towards the first open beginner lesson, never otherwise', () => {
  const p = path(lesson('b1'), lesson('b2'), lesson('x', { level: 'advanced' }))
  assert.equal(L.beginnerNudge(p, 'advanced').id, 'b1')
  assert.equal(L.beginnerNudge(p, 'builder'), null)
  assert.equal(L.beginnerNudge(null, 'advanced'), null)
  // Half the beginner lessons done: no more note.
  const half = path(lesson('b1', { mastered: true }), lesson('b2'), lesson('x', { level: 'advanced' }))
  assert.equal(L.beginnerNudge(half, 'advanced'), null)
  // A lesson whose earlier lessons are done is suggested before one whose are not.
  const later = path(lesson('b1', { ready: false }), lesson('b2'), lesson('b3'))
  assert.equal(L.beginnerNudge(later, 'advanced').id, 'b2')
})

test('minutes read as minutes, then as hours to the nearest half', () => {
  assert.equal(L.minutesText(40), 'about 40 min')
  assert.equal(L.minutesText(157), 'about 2.5 h')
  assert.equal(L.minutesText(180), 'about 3 h')
})
