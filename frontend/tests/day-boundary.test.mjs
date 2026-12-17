// A1: the app's day is the Asia/Kolkata day, whatever zone the machine running it is set to.
// The process zone is forced to UTC so a 00:45 IST event would land on the day before if
// streak.ts used the machine's local date.
process.env.TZ = 'UTC'

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/streak.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { dayKey, computeStreak, heatmapWeeks } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('the process really runs in UTC for this file', () => {
  assert.equal(new Date('2025-03-10T19:15:00Z').getHours(), 19)
})

test('dayKey names the IST day: 00:45 IST on 11 Mar is 2025-03-11, not the UTC day', () => {
  assert.equal(dayKey(new Date('2025-03-10T19:15:00Z')), '2025-03-11')
})

test('dayKey edges: 23:59:59 IST, 00:00 IST, 05:29 IST', () => {
  assert.equal(dayKey(new Date('2025-03-10T18:29:59Z')), '2025-03-10')
  assert.equal(dayKey(new Date('2025-03-10T18:30:00Z')), '2025-03-11')
  assert.equal(dayKey(new Date('2025-03-10T23:59:00Z')), '2025-03-11')
})

test('a run at 00:30 IST counts for today in the streak', () => {
  const now = new Date('2025-03-10T19:30:00Z') // 01:00 IST, 11 Mar
  const events = [{ t: Date.parse('2025-03-10T19:00:00Z'), kind: 'drill', passed: true }] // 00:30 IST
  const s = computeStreak(events, now)
  assert.equal(s.today.runs, 1)
  assert.equal(s.current, 1)
  assert.equal(s.atRisk, false)
})

test('streak walks back over consecutive IST days', () => {
  const now = new Date('2025-03-12T19:00:00Z') // 00:30 IST, 13 Mar
  const at = (iso) => ({ t: Date.parse(iso), kind: 'solve', passed: true })
  // 00:10 IST on 11, 12 and 13 Mar (all fall on the UTC day before)
  const s = computeStreak([at('2025-03-10T18:40:00Z'), at('2025-03-11T18:40:00Z'), at('2025-03-12T18:40:00Z')], now)
  assert.equal(s.current, 3)
  assert.deepEqual([...s.byDay.keys()].sort(), ['2025-03-11', '2025-03-12', '2025-03-13'])
})

test('heatmap ends on the Saturday of the IST week and contains today', () => {
  const now = new Date('2025-03-15T19:00:00Z') // 00:30 IST, Sunday 16 Mar
  const weeks = heatmapWeeks(2, now)
  const keys = weeks.flat().map(dayKey)
  assert.equal(keys.length, 14)
  assert.equal(keys[0], '2025-03-09') // a Sunday
  assert.equal(keys.at(-1), '2025-03-22') // the Saturday after
  assert.ok(keys.includes('2025-03-16'))
  assert.equal(new Set(keys).size, 14, 'no day repeats or is skipped')
})

// A6: from the first study-timer day, a day needs 25 active minutes; earlier days keep the old rule.
test('streak rule: old days by runs, timer days by 25 minutes, first timer day by either', () => {
  const now = new Date('2025-06-05T14:00:00Z') // 19:30 IST, 5 Jun
  const run = (day) => ({ t: Date.parse(`2025-06-0${day}T05:00:00Z`), kind: 'drill', passed: true })
  const events = [run(1), run(2), run(3), run(5)]
  const timer = { firstDay: '2025-06-03', days: new Set(['2025-06-04']) }
  const s = computeStreak(events, now, timer)
  assert.equal(s.atRisk, true, 'day 5 has a run but under 25 timer minutes, so today is not done yet')
  assert.equal(s.current, 4) // days 4, 3 (first timer day, by its run), 2, 1
  assert.equal(s.totalDays, 4)
  assert.equal(computeStreak(events, now).atRisk, false, 'without the timer the old rule is unchanged: a run is enough')
})
