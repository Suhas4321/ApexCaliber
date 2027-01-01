// The study time graph on /progress: bars, totals, axis marks, and the colour list in tokens.css.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(read('../src/lib/studyChart.ts'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { STUDY_TRACK_ORDER, studyBars, studyTicks, studyTotals, tracksWithoutTime } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const day = (i) => new Date(Date.UTC(2026, 11, 3 + i)).toISOString().slice(0, 10)
const days = Array.from({ length: 30 }, (_, i) => ({ date: day(i), total_seconds: 0, by_track: {} }))
days[29].by_track = { book: 1200, python_data: 300, dsa: 600, new_track: 60 }
days[24].by_track = { sql_dbms: 900, dsa: 0 }
days[2].by_track = { os_concurrency: 60 }
const today_hours = Array.from({ length: 24 }, () => ({}))
today_hours[23] = { dsa: 600 }
const data = { days, today_hours }

test('a bar stacks its tracks in the fixed order, a new track last', () => {
  const bars = studyBars(data, 7)
  assert.equal(bars.length, 7)
  assert.deepEqual(bars[6].parts, [['dsa', 600], ['python_data', 300], ['book', 1200], ['new_track', 60]])
  assert.equal(bars[6].total, 2160)
  assert.deepEqual(bars[1].parts, [['sql_dbms', 900]]) // zero seconds draw nothing
})

test('the range picks the days, and today always has a label', () => {
  assert.deepEqual(studyBars(data, 7).map((b) => b.label), ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
  const month = studyBars(data, 30)
  assert.equal(month.length, 30)
  assert.equal(month[29].title, 'Fri 1 Jan')
  assert.equal(month[29].show, 'always')
  assert.equal(month.filter((b) => b.show === 'always').length, 3)
})

test('1D gives 24 hours of today', () => {
  const bars = studyBars(data, 1)
  assert.equal(bars.length, 24)
  assert.equal(bars[0].label, '12 am')
  assert.equal(bars[12].label, '12 pm')
  assert.equal(bars[23].title, '11 pm to 12 am')
  assert.equal(bars[23].total, 600)
})

test('the track filter keeps only that track', () => {
  const bars = studyBars(data, 30, 'dsa')
  assert.deepEqual(studyTotals(bars), [['dsa', 600]])
  assert.deepEqual(studyTotals(studyBars(data, 30, 'ai_resume')), [])
})

test('totals are sorted, and the rest are listed without planning and book', () => {
  const totals = studyTotals(studyBars(data, 30))
  assert.deepEqual(totals.map(([t]) => t), ['book', 'sql_dbms', 'dsa', 'python_data', 'os_concurrency', 'new_track'])
  const rest = tracksWithoutTime(totals)
  assert.ok(rest.includes('ai_resume') && !rest.includes('dsa') && !rest.includes('planning') && !rest.includes('book'))
})

test('axis marks are round, reach the highest bar and stay few', () => {
  assert.deepEqual(studyTicks(66 * 60), [0, 1200, 2400, 3600, 4800])
  assert.deepEqual(studyTicks(10), [0, 60])
  for (const max of [1, 59, 61, 3600, 7201, 16 * 3600]) {
    const t = studyTicks(max)
    assert.ok(t.at(-1) >= max && t.length <= 5, `${max}: ${t}`)
  }
})

test('every track has its own colour in light and dark', () => {
  const css = read('../src/design/tokens.css')
  const sets = [[], []]
  for (const t of STUDY_TRACK_ORDER) {
    const found = [...css.matchAll(new RegExp(`--ds-study-${t}: (#[0-9a-f]{6});`, 'g'))].map((m) => m[1])
    assert.equal(found.length, 2, `${t} needs a light and a dark colour`)
    found.forEach((c, i) => sets[i].push(c))
  }
  for (const s of sets) assert.equal(new Set(s).size, STUDY_TRACK_ORDER.length)
})
