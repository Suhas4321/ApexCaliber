import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import ts from 'typescript'

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(read('../src/lib/boardSave.ts'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const m = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const el = (id, more = {}) => ({ id, type: 'rectangle', version: 1, ...more })
const at = Date.parse('2026-12-23T10:00:00Z')
const saved = (more = {}) => ({ scene: [el('server')], first_scene: null, points: [1], opened_at: null, updated_at: '2026-12-23T10:00:00', ...more })
const device = (more = {}) => ({ scene: [el('device')], first: null, points: [], opened: false, at: at + 1000, pending: null, ...more })

test('only drawable parts that are still there are saved', () => {
  const scene = [el('a'), el('gone', { isDeleted: true }), el('pic', { type: 'image' }), el('web', { type: 'embeddable' }), el('t', { type: 'text' })]
  assert.deepEqual(m.cleanScene(scene).map((e) => e.id), ['a', 't'])
})

test('our headings alone are not a drawing', () => {
  assert.equal(m.hasDrawing(null), false)
  assert.equal(m.hasDrawing([el('heading-ask')]), false)
  assert.equal(m.hasDrawing([el('heading-ask'), el('x')]), true)
})

test('with nothing waiting on this device, the server copy opens', () => {
  assert.deepEqual(m.startWith(saved(), device()).mine.scene[0].id, 'server')
  assert.deepEqual(m.startWith(null, null), { mine: { scene: null, first: null, points: [], opened: false }, pending: null })
})

test('a change that never reached the server comes back after a refresh', () => {
  const { mine, pending } = m.startWith(saved(), device({ pending: { scene: [el('offline')] } }))
  assert.equal(mine.scene[0].id, 'offline')
  assert.deepEqual(mine.points, [1])
  assert.ok(pending.scene)
})

test('an old waiting change does not overwrite newer work from another device', () => {
  const first = [el('first')]
  const old = device({ at: at - 1000, pending: { scene: [el('old')], points: [5], answered: true, first_scene: first } })
  const { mine, pending } = m.startWith(saved(), old)
  assert.equal(mine.scene[0].id, 'server')
  assert.deepEqual(mine.points, [1])
  assert.deepEqual(pending, { first_scene: first, answered: true })
  assert.equal(mine.opened, true)
  assert.equal(m.startWith(saved(), device({ at: at - 1000, pending: { scene: [el('old')] } })).pending, null)
})

test('waiting changes join, and the first drawing stays the first', () => {
  const a = m.addPending(null, { scene: [el('a')], answered: true, first_scene: [el('a')] })
  const b = m.addPending(a, { scene: [el('b')], first_scene: [el('b')] })
  assert.equal(b.scene[0].id, 'b')
  assert.equal(b.first_scene[0].id, 'a')
  assert.equal(b.answered, true)
})

test('broken values on the device are ignored', () => {
  for (const raw of [null, '', '{', '3', '{"at":1}']) assert.equal(m.readDevice(raw), null)
  for (const raw of [null, '{', '{"step":9,"leftMs":1}', '{"step":0,"leftMs":-1}', '{"step":0,"leftMs":999999999}']) assert.deepEqual(m.readClock(raw), { step: 0, leftMs: 300_000 })
  assert.deepEqual(m.readClock('{"step":3,"leftMs":1000}'), { step: 3, leftMs: 1000 })
})

test('the clock shows minutes and seconds', () => {
  assert.equal(m.clockText(300_000), '5:00')
  assert.equal(m.clockText(61_000), '1:01')
  assert.equal(m.clockText(0), '0:00')
})

test('the board fonts named in loadBoard.ts exist in the installed package', () => {
  const files = [...read('../src/components/board/loadBoard.ts').matchAll(/'(\w+\/[\w-]+\.woff2)'/g)].map((x) => x[1])
  assert.equal(files.length, 2)
  for (const f of files) assert.ok(existsSync(new URL(`../node_modules/@excalidraw/excalidraw/dist/prod/fonts/${f}`, import.meta.url)), f)
})
