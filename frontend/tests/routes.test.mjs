import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/routes.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { isBoardPath, isLessonPath, isSystemDesignPath, trackFromPath } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

test('reads the track from track, lessons-list and lesson URLs (B-7)', () => {
  assert.equal(trackFromPath('/tracks/dsa'), 'dsa')
  assert.equal(trackFromPath('/tracks/os_concurrency/lessons'), 'os_concurrency')
  assert.equal(trackFromPath('/tracks/os_concurrency/os-thread'), 'os_concurrency')
  assert.equal(trackFromPath('/tracks/system-design/lld-01-parking-lot'), 'system_design')
  assert.equal(trackFromPath('/home'), null)
})

test('tells lessons apart from the lessons list and System Design topics', () => {
  assert.ok(isLessonPath('/tracks/dsa/py-strings'))
  assert.ok(isLessonPath('/lesson/py-strings'))
  assert.ok(!isLessonPath('/tracks/dsa/lessons'))
  assert.ok(!isLessonPath('/tracks/dsa'))
  assert.ok(isSystemDesignPath('/tracks/system-design'))
  assert.ok(!isSystemDesignPath('/tracks/system-designs'))
})

test('a drawing board has its own page, counts for its track and is not a lesson', () => {
  assert.ok(isBoardPath('/tracks/system_design/draw/search-box-ideas'))
  assert.ok(!isBoardPath('/tracks/system_design/draw'))
  assert.ok(!isBoardPath('/tracks/system_design/sysdesign-m1-cache'))
  assert.ok(!isLessonPath('/tracks/system_design/draw/search-box-ideas'))
  assert.equal(trackFromPath('/tracks/system_design/draw/search-box-ideas'), 'system_design')
})
