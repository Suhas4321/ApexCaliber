import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/landing/landingData.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const L = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const files = (path) => readdirSync(new URL(`../../content/${path}`, import.meta.url), { recursive: true }).map(String)

test('the landing page never claims more lessons than content/ has', () => {
  assert.equal(L.LANDING_TRACKS.length, 9)
  for (const track of L.LANDING_TRACKS) {
    const real = files(track.content).filter((name) => name.endsWith('.lesson.yaml')).length
    assert.ok(real >= track.lessons, `${track.name}: the page says ${track.lessons}, content/ has ${real}`)
  }
})

test('every track card opens a real track page', () => {
  const tracks = readFileSync(new URL('../src/lib/citadels.ts', import.meta.url), 'utf8')
  for (const { path } of L.LANDING_TRACKS) {
    const id = path.replace('/tracks/', '')
    assert.ok(tracks.includes(`'${id}'`) || tracks.includes(`'${path}'`), path)
  }
})

test('the loop demo shows what the five lines really do', () => {
  const steps = L.biggestSteps(L.NUMBERS)
  assert.deepEqual(steps.filter((step) => step.line === 3).map((step) => step.biggest), [40, 70, 90])
  assert.equal(steps.filter((step) => step.line === 2).length, L.NUMBERS.length)
  assert.equal(steps.at(-1).say, `The biggest is ${Math.max(...L.NUMBERS)}.`)
  for (const step of steps) assert.ok(step.line < L.BIGGEST_CODE.length)
})
