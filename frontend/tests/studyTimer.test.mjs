// A3: study timer engine. A fake clock drives every test; nothing here waits on real time.
process.env.TZ = 'UTC' // the engine must not depend on the machine's zone

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/studyTimer.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const T = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const { StudyTimer, StudySync, studyContextFromPath } = T

const S = 1000
const MIN = 60 * S

/** Monotonic and wall clocks that only move when told to. Wall starts at 10:00:00 UTC (15:30 IST). */
function fakeClock(wallStart = Date.parse('2025-05-05T10:00:00Z')) {
  let mono = 1_000
  let wall = wallStart
  return {
    clock: { mono: () => mono, wall: () => wall },
    /** Time passes and the timer is looked at once a second, as the chip does. */
    run(ms, timer, { inputEvery } = {}) {
      let sinceInput = 0
      for (let left = ms; left > 0; ) {
        const step = Math.min(S, left)
        mono += step
        wall += step
        left -= step
        sinceInput += step
        if (inputEvery && sinceInput >= inputEvery) {
          timer.input()
          sinceInput = 0
        } else timer.tick()
      }
    },
    /** A jump with no look in between (sleep, frozen tab). */
    jump(ms, { monoToo = true } = {}) {
      if (monoToo) mono += ms
      wall += ms
    },
    setWall(ms) {
      wall = ms
    },
  }
}

const total = (t) => Object.values(t.snapshot().todayByTrack).reduce((a, b) => a + b, 0)
const sent = (t) => t.beatsToSend().reduce((a, b) => a + b.active_seconds, 0)

test('counts real elapsed time while visible, focused and active', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(3 * MIN, t, { inputEvery: 20 * S })
  assert.equal(total(t), 3 * MIN)
  assert.equal(t.snapshot().state, 'counting')
  assert.deepEqual(t.snapshot().todayByTrack, { dsa: 3 * MIN })
})

test('no drift: slow, uneven ticks give the same total as steady ones', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  for (const gap of [1300, 4900, 200, 3100, 2500]) {
    c.jump(gap)
    t.input()
  }
  assert.equal(total(t), 1300 + 4900 + 200 + 3100 + 2500)
})

test('tab hidden: stops at once and resumes on return', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(30 * S, t, { inputEvery: 5 * S })
  t.setSignals({ visible: false })
  assert.equal(t.snapshot().state, 'away')
  c.run(10 * MIN, t)
  assert.equal(total(t), 30 * S)
  t.setSignals({ visible: true })
  c.run(10 * S, t, { inputEvery: 5 * S })
  assert.equal(total(t), 40 * S)
})

test('window blur: stops at once with no grace', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(20 * S, t, { inputEvery: 5 * S })
  t.setSignals({ focused: false })
  c.run(2 * MIN, t)
  assert.equal(total(t), 20 * S)
})

test('5-minute idle: trimmed back to last input plus 60 s', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(1 * MIN, t, { inputEvery: 10 * S }) // last input at 60 s
  c.run(4 * MIN, t) // reading, no input: 60 s grace kept now, 3 min held back
  assert.equal(total(t), 2 * MIN)
  assert.equal(t.snapshot().state, 'counting')
  c.run(2 * MIN, t) // past 5 min without input: the held-back time is dropped
  assert.equal(t.snapshot().state, 'away')
  assert.equal(total(t), 2 * MIN)
  assert.equal(sent(t), 120)
})

test('input within 5 minutes keeps the held-back reading time', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(4 * MIN, t) // dense page, no input for 4 min
  t.input()
  assert.equal(total(t), 4 * MIN)
})

test('watching something play counts without input', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'os_concurrency' })
  t.setSignals({ playing: true })
  c.run(8 * MIN, t)
  assert.equal(total(t), 8 * MIN)
  t.setSignals({ playing: false })
  c.run(6 * MIN, t)
  assert.equal(total(t), 9 * MIN) // grace only after playing stops
})

test('laptop sleep: a long gap never counts, even when the wall clock jumps', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(1 * MIN, t, { inputEvery: 10 * S })
  c.jump(2 * 3600 * S) // lid closed for 2 h
  t.input()
  assert.equal(total(t), 1 * MIN)
  c.run(30 * S, t, { inputEvery: 10 * S })
  assert.equal(total(t), 90 * S)
})

test('sleep where the monotonic clock stops: only the wall clock jumps, nothing extra counts', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(10 * S, t, { inputEvery: 5 * S })
  c.jump(3600 * S, { monoToo: false })
  c.run(5 * S, t, { inputEvery: 5 * S })
  assert.equal(total(t), 15 * S)
  const minutes = t.beatsToSend().map((b) => b.minute_start)
  assert.ok(minutes.includes('2025-05-05T11:00:00.000Z'), 'post-wake time is named by the new wall minute')
})

test('system clock moved back an hour: durations unchanged', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(20 * S, t, { inputEvery: 5 * S })
  c.setWall(Date.parse('2025-05-05T09:00:20Z'))
  c.run(20 * S, t, { inputEvery: 5 * S })
  assert.equal(total(t), 40 * S)
})

test('two open tabs: only the focused one counts', () => {
  const c = fakeClock()
  const a = new StudyTimer(c.clock, 'tab-a', { track: 'dsa' })
  const b = new StudyTimer(c.clock, 'tab-b', { track: 'sql_dbms' })
  b.setSignals({ focused: false })
  for (let i = 0; i < 60; i++) {
    c.jump(S)
    a.input()
    b.tick()
  }
  assert.equal(total(a), 60 * S)
  assert.equal(total(b), 0)
  // switch windows
  a.setSignals({ focused: false })
  b.setSignals({ focused: true })
  for (let i = 0; i < 30; i++) {
    c.jump(S)
    a.tick()
    b.input()
  }
  assert.equal(total(a), 60 * S)
  assert.equal(total(b), 30 * S)
})

test('track switch mid-minute splits the minute', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(40 * S, t, { inputEvery: 5 * S })
  t.setContext({ track: 'sql_dbms', lessonId: 'dbms-m1-joins' })
  c.run(20 * S, t, { inputEvery: 5 * S })
  const beats = t.beatsToSend()
  assert.deepEqual(
    beats.map((b) => [b.minute_start, b.track, b.lesson_id, b.active_seconds]),
    [
      ['2025-05-05T10:00:00.000Z', 'dsa', undefined, 40],
      ['2025-05-05T10:00:00.000Z', 'sql_dbms', 'dbms-m1-joins', 20],
    ],
  )
})

test('crossing midnight IST: time lands on both IST days', () => {
  const c = fakeClock(Date.parse('2025-05-05T18:20:00Z')) // 23:50 IST
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(10 * MIN, t, { inputEvery: 30 * S })
  assert.equal(total(t), 0, 'the new IST day starts empty') // snapshot is for 00:00 IST, 6 May
  c.run(20 * MIN, t, { inputEvery: 30 * S })
  assert.equal(total(t), 20 * MIN)
  const minutes = t.beatsToSend().map((b) => b.minute_start)
  assert.equal(minutes[0], '2025-05-05T18:20:00.000Z')
  assert.equal(minutes.length, 30)
})

test('manual pause: nothing counts; activity while paused offers Resume, never resumes by itself', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(10 * S, t, { inputEvery: 5 * S })
  t.pause()
  c.run(3 * MIN, t, { inputEvery: 10 * S })
  const snap = t.snapshot()
  assert.equal(snap.state, 'paused')
  assert.equal(snap.offerResume, true)
  assert.equal(total(t), 10 * S)
  t.resume()
  c.run(10 * S, t, { inputEvery: 5 * S })
  assert.equal(total(t), 20 * S)
})

test('break offered after 90 minutes of continuous counting', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(89 * MIN, t, { inputEvery: 30 * S })
  assert.equal(t.snapshot().offerBreak, false)
  c.run(1 * MIN, t, { inputEvery: 30 * S })
  assert.equal(t.snapshot().offerBreak, true)
  t.setSignals({ visible: false })
  assert.equal(t.snapshot().offerBreak, false)
})

test('book mode: counts without input or focus, asks at 45 min, keeps time when answered', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  t.startBook()
  t.setSignals({ visible: false, focused: false })
  c.run(45 * MIN, t)
  assert.equal(t.snapshot().askStillReading, true)
  c.run(2 * MIN, t)
  t.stillReading()
  assert.deepEqual(t.snapshot().todayByTrack, { book: 47 * MIN })
  assert.equal(t.snapshot().askStillReading, false)
})

test('book mode: unanswered for 5 min stops and drops the unanswered stretch', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  t.startBook()
  c.run(51 * MIN, t)
  assert.notEqual(t.snapshot().state, 'book')
  assert.equal(t.takeBookTimeout(), true)
  assert.equal(t.takeBookTimeout(), false)
  assert.deepEqual(t.snapshot().todayByTrack, { book: 45 * MIN })
})

test('refresh: rows saved to storage come back in a new engine and still send', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  c.run(50 * S, t, { inputEvery: 5 * S })
  const saved = t.serialize()
  const again = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  again.restore(saved)
  assert.equal(sent(again), 50)
  again.restore('not json')
  again.restore('{"x":1}')
  again.restore('[{"minute":"bad"}]')
  assert.equal(again.rowCount, 1)
})

test('offline queue: failures back off, rows wait, then sync when the network is back', async () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  let online = false
  const server = new Map() // key -> seconds, keeping the larger like the API
  const post = async (beats) => {
    if (!online) throw new Error('offline')
    for (const b of beats) {
      const k = `${b.minute_start}|${b.track}`
      server.set(k, Math.max(server.get(k) ?? 0, b.active_seconds))
    }
    return { accepted: beats.length, rejected: [] }
  }
  const sync = new StudySync(t, { post, mono: c.clock.mono })

  c.run(3 * MIN, t, { inputEvery: 10 * S })
  assert.equal(await sync.flush(), 'failed')
  const waits = [sync.nextAttemptAt - c.clock.mono()]
  assert.equal(await sync.flush(), 'waiting')
  c.jump(5 * S)
  assert.equal(await sync.flush(), 'failed')
  waits.push(sync.nextAttemptAt - c.clock.mono())
  assert.deepEqual(waits, [5 * S, 10 * S])

  online = true
  c.jump(10 * S)
  t.input()
  assert.equal(await sync.flush(), 'sent')
  assert.equal([...server.values()].reduce((a, b) => a + b, 0), total(t) / S) // 3 min + the 5 s step (gaps over 5 s never count)
  // sending again changes nothing on the server and nothing is pending
  assert.equal(await sync.flush(), 'idle')
})

test('rejected rows are dropped so they never block the queue', async () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'not-a-track' })
  c.run(10 * S, t, { inputEvery: 5 * S })
  const sync = new StudySync(t, { post: async (b) => ({ accepted: 0, rejected: b.map((_, index) => ({ index })) }), mono: c.clock.mono })
  assert.equal(await sync.flush(), 'sent')
  assert.equal(t.rowCount, 0)
})

test('the queue keeps at most MAX_ROWS, dropping the oldest', () => {
  const c = fakeClock()
  const t = new StudyTimer(c.clock, 'tab-1', { track: 'dsa' })
  for (let i = 0; i < T.MAX_ROWS + 50; i++) {
    t.setContext({ track: 'dsa', lessonId: `l${i}` })
    c.jump(S)
    t.input()
  }
  assert.equal(t.rowCount, T.MAX_ROWS)
  assert.ok(!t.beatsToSend(T.MAX_ROWS).some((b) => b.lesson_id === 'l0'))
})

test('track from the URL', () => {
  assert.deepEqual(studyContextFromPath('/tracks/dsa'), { track: 'dsa' })
  assert.deepEqual(studyContextFromPath('/tracks/dsa/lessons'), { track: 'dsa' })
  assert.deepEqual(studyContextFromPath('/tracks/sql_dbms/dbms-m1-joins/'), { track: 'sql_dbms', lessonId: 'dbms-m1-joins' })
  assert.deepEqual(studyContextFromPath('/tracks/system-design/lld-01'), { track: 'system_design' })
  assert.deepEqual(studyContextFromPath('/practice/two-sum'), { track: 'dsa', questionSlug: 'two-sum' })
  assert.deepEqual(studyContextFromPath('/lesson/py-strings'), { track: 'planning', lessonId: 'py-strings' })
  assert.deepEqual(studyContextFromPath('/mixed-review/dsa'), { track: 'dsa' })
  assert.deepEqual(studyContextFromPath('/private/resume'), { track: 'interview_prep' })
  for (const p of ['/home', '/progress', '/essentials', '/finder', '/curriculum', '/']) assert.deepEqual(studyContextFromPath(p), { track: 'planning' })
})

test('a malformed URL escape never throws', () => {
  assert.deepEqual(studyContextFromPath('/tracks/dsa/%E0'), { track: 'dsa', lessonId: '%E0' })
  assert.deepEqual(studyContextFromPath('/practice/%'), { track: 'dsa', questionSlug: '%' })
})
