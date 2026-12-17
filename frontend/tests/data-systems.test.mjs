import assert from 'node:assert/strict'
import test from 'node:test'

import { availability, chapterRows, dayRows, isOpenable, lengthText, masteredShare, masteryRank, plural, suggestedPace, tabFrom } from '../src/components/dataSystems/model.ts'

const lesson = (id, state = 'available', status = 'live') => ({ id, title: id, title_is_placeholder: false, home_track: 'dbms', tier: 'B', status, state, lab_pending: false, pattern: 'p', also_patterns: [], chapters: [], paces: [], day: null, drill: null, prerequisites: [] })
const summary = (id, n, avail, mastered, days) => ({ id, title: id, lesson_count: n, available_count: avail, mastered_count: mastered, days })

test('tab falls back to paces for anything unknown', () => {
  assert.equal(tabFrom(null), 'paces')
  assert.equal(tabFrom('nope'), 'paces')
  assert.equal(tabFrom('chapters'), 'chapters')
})

test('pace text comes from the API numbers and is honest about length', () => {
  const p = summary('core30', 47, 10, 3, 30)
  assert.equal(availability(p), '10 of 47 available now')
  assert.equal(masteredShare(p), 6)
  assert.equal(lengthText(p), 'About 30 days')
  assert.equal(lengthText(summary('deep', 85, 85, 0, null)), 'No fixed length')
  assert.equal(masteredShare(summary('x', 0, 0, 0, null)), 0)
})

test('suggested pace is the 30-day one, else the first', () => {
  assert.equal(suggestedPace([summary('fast7', 24, 24, 0, 7), summary('core30', 47, 47, 0, 30)]), 'core30')
  assert.equal(suggestedPace([summary('deep', 85, 85, 0, null)]), 'deep')
  assert.equal(suggestedPace([]), null)
})

test('a planned lesson can never be opened', () => {
  assert.equal(isOpenable(lesson('a', 'planned', 'planned')), false)
  assert.equal(isOpenable(lesson('a', 'planned')), false)
  assert.equal(isOpenable(lesson('a', 'available', 'planned')), false)
  assert.equal(isOpenable(lesson('a', 'mastered')), true)
})

test('day rows keep order and skip ids the server did not send', () => {
  const pace = { ...summary('fast7', 2, 2, 0, 2), lessons: [lesson('a'), lesson('b')], schedule: [{ day: 1, review: false, lessons: ['a', 'ghost'] }, { day: 2, review: true, lessons: ['b'] }] }
  const rows = dayRows(pace)
  assert.deepEqual(rows.map((r) => [r.day, r.review, r.lessons.map((l) => l.id)]), [[1, false, ['a']], [2, true, ['b']]])
  assert.deepEqual(dayRows({ ...pace, schedule: [] }), [])
})

test('chapter rows show a chapter with no lesson as a gap, and count mastered', () => {
  const rows = chapterRows(
    [{ chapter: 1, title: 'One', lesson_count: 2, lessons: ['a', 'b'] }, { chapter: 14, title: 'Fourteen', lesson_count: 0, lessons: [] }],
    [lesson('a', 'mastered'), lesson('b', 'started')],
  )
  assert.equal(rows[0].mastered, 1)
  assert.equal(rows[0].gap, false)
  assert.deepEqual(rows[0].cells.map((c) => c.state), ['mastered', 'started'])
  assert.equal(rows[1].gap, true)
  assert.equal(rows[1].cells.length, 0)
})

test('plural and mastery rank', () => {
  assert.equal(plural(1, 'lesson'), '1 lesson')
  assert.equal(plural(0, 'lesson'), '0 lessons')
  assert.equal(masteryRank('strong'), 4)
  assert.equal(masteryRank('none'), 0)
})
