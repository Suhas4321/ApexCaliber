import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { oldTopicPath } from '../src/lib/oldTopics.ts'
import { COURSE } from '../src/lib/systemDesignCourse.ts'

const lessons = COURSE.flatMap((p) => p.lessons.map((l) => ({ ...l, id: `${p.id}-${l.slug}` })))

test('the course has 8 parts, 55 lessons and a short path of 21', () => {
  assert.equal(COURSE.length, 8)
  assert.equal(lessons.length, 55)
  assert.equal(lessons.filter((l) => l.star).length, 21)
  assert.equal(new Set(lessons.map((l) => l.id)).size, 55)
})

test('every written lesson has a place in the picture, and the short-path mark matches its file', () => {
  const root = new URL('../../content/sysdesign/', import.meta.url)
  const files = readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.lesson.yaml'))
  assert.ok(files.length >= 15)
  for (const f of files) {
    const text = readFileSync(new URL(f, root), 'utf8')
    const id = /^id: (\S+)$/m.exec(text)[1]
    const planned = lessons.find((l) => l.id === id)
    assert.ok(planned, `${id} is not on the course map`)
    assert.ok(planned.adds, `${id} needs "adds"`)
    assert.equal(/^fast_track: true$/m.test(text), Boolean(planned.star), id)
  }
})

test('each picture is complete: every lesson adds a piece, every line joins two pieces, nothing overlaps', () => {
  for (const part of COURSE) {
    const keys = part.pieces.map((x) => x.key)
    assert.equal(new Set(keys).size, keys.length, part.id)
    assert.deepEqual(new Set(part.pieces.map((x) => x.by)), new Set(part.lessons.map((l) => l.slug)), part.id)
    for (const line of part.wires) for (const end of [line.from, line.to]) assert.ok(keys.includes(end), `${part.id} ${end}`)
    for (const size of ['wide', 'phone']) {
      for (const [i, a] of part.pieces.entries()) for (const b of part.pieces.slice(i + 1)) {
        const [ax, ay] = a[size], [bx, by] = b[size]
        assert.ok(Math.abs(ax - bx) >= 110 || Math.abs(ay - by) >= 110, `${part.id} ${size}: ${a.key} and ${b.key}`)
      }
    }
  }
})

test('the links to the 29 old topics open the lesson about the same problem', () => {
  const two = (n) => String(n).padStart(2, '0')
  const old = [...'solid'].map((x) => `solid-${x}`).concat(...['lld', 'sys'].map((k) => Array.from({ length: 12 }, (_, i) => `${k}-${two(i + 1)}`)))
  const to = old.map(oldTopicPath)
  assert.equal(new Set(to).size, 29)
  for (const [i, path] of to.entries()) assert.ok(lessons.some((l) => path === `/tracks/system_design/${l.id}`), `${old[i]} -> ${path}`)
  assert.equal(oldTopicPath('lld-04-elevator'), '/tracks/system_design/sysdesign-m3-elevator')
  assert.equal(oldTopicPath('solid-S'), '/tracks/system_design/sysdesign-m2-one-reason')
  assert.equal(oldTopicPath('sys-08-video-streaming'), '/tracks/system_design/sysdesign-m6-video-works')
  assert.equal(oldTopicPath('topics'), '/tracks/system-design')
  assert.equal(oldTopicPath('sys-99'), '/tracks/system-design')
})
