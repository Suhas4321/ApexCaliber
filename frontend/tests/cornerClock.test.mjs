// Corner clock: stopwatch and countdown from timestamps. Plain numbers stand in for the clock.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/cornerClock.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const C = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const S = 1000, MIN = 60 * S
const T0 = 1_700_000_000_000

test('stopwatch counts up from timestamps, pause keeps the time, resume continues', () => {
  let s = C.start(C.initialClock(), T0)
  assert.equal(C.elapsed(s, T0 + 90 * S), 90 * S)
  s = C.pause(s, T0 + 90 * S)
  assert.equal(C.elapsed(s, T0 + 10 * MIN), 90 * S, 'paused time does not grow')
  s = C.start(s, T0 + 10 * MIN)
  assert.equal(C.elapsed(s, T0 + 10 * MIN + 30 * S), 120 * S)
  assert.equal(C.formatClock(C.elapsed(s, T0 + 10 * MIN + 30 * S)), '2:00')
})

test('stopwatch keeps going across a reload or sleep (timestamps, not ticks)', () => {
  const s = C.parseClock(JSON.stringify(C.start(C.initialClock(), T0)))
  assert.equal(C.elapsed(s, T0 + 2 * 3600 * S), 2 * 3600 * S)
  assert.equal(C.formatClock(2 * 3600 * S + 9 * S), '2:00:09')
})

test('custom countdown: any minutes, done at zero, never below zero', () => {
  let s = C.setMinutes(C.setMode(C.initialClock(), 'timer'), 40)
  assert.equal(s.durationMs, 40 * MIN)
  s = C.start(s, T0)
  assert.equal(C.formatClock(C.remaining(s, T0 + 15 * MIN)), '25:00')
  assert.equal(C.isDone(s, T0 + 39 * MIN), false)
  assert.equal(C.isDone(s, T0 + 40 * MIN), true)
  assert.equal(C.remaining(s, T0 + 99 * MIN), 0)
})

test('minutes are clamped and rounded; bad input is ignored', () => {
  const t = C.setMode(C.initialClock(), 'timer')
  assert.equal(C.setMinutes(t, 0).durationMs, 1 * MIN)
  assert.equal(C.setMinutes(t, 9999).durationMs, 600 * MIN)
  assert.equal(C.setMinutes(t, 12.6).durationMs, 13 * MIN)
  assert.equal(C.setMinutes(t, NaN), t)
})

test('mode and length cannot change while a count is going, so nothing is lost', () => {
  const s = C.start(C.initialClock(), T0)
  assert.equal(C.setMode(s, 'timer').mode, 'stopwatch')
  const t = C.start(C.setMode(C.initialClock(), 'timer'), T0)
  assert.equal(C.setMinutes(t, 50).durationMs, 25 * MIN)
  assert.equal(C.reset(t).startedAt, null)
  assert.equal(C.setMode(C.reset(t), 'stopwatch').mode, 'stopwatch')
})

test('system clock moved back never gives negative time', () => {
  const s = C.start(C.initialClock(), T0)
  assert.equal(C.elapsed(s, T0 - 5 * MIN), 0)
})

test('bad saved state gives a fresh clock', () => {
  for (const raw of [null, '', '{', '{"mode":"x"}', '{"mode":"timer","banked":-1,"durationMs":60000,"startedAt":null}', '{"mode":"timer","banked":0,"durationMs":5,"startedAt":null}']) {
    assert.deepEqual(C.parseClock(raw), C.initialClock(), String(raw))
  }
})

test('spoken time for screen readers', () => {
  assert.equal(C.speakClock(0), '0 seconds')
  assert.equal(C.speakClock(12 * MIN + 5 * S), '12 minutes 5 seconds')
  assert.equal(C.speakClock(3600 * S + MIN), '1 hour 1 minute')
})
