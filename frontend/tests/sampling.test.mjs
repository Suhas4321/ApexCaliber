import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/sampling.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { distribution, rng } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const two = [{ token: 'a', logit: 2 }, { token: 'b', logit: 0 }]
const near = (x, y) => assert.ok(Math.abs(x - y) < 0.001, `${x} is not ${y}`)

test('temperature reshapes the odds exactly as the lesson works them out by hand', () => {
  near(distribution(two, 1, 1)[0].after, 0.881)
  near(distribution(two, 0.5, 1)[0].after, 0.982)
  near(distribution(two, 2, 1)[0].after, 0.731)
})

test('temperature 0 is greedy: the top token gets everything', () => {
  assert.deepEqual(distribution(two, 0, 1).map((d) => d.after), [1, 0])
})

test('top-p keeps the smallest top set reaching p, then rescales it', () => {
  const kept = distribution(two, 1, 0.8)
  assert.deepEqual(kept.map((d) => d.kept), [true, false])
  near(kept[0].after, 1)
  assert.deepEqual(distribution(two, 1, 0.9).map((d) => d.kept), [true, true])
})

test('chances always add up to 1', () => {
  const eight = [3.2, 2.6, 2.3, 1.9, 1.5, 1.2, 0.6, 0.1].map((logit, i) => ({ token: `t${i}`, logit }))
  for (const t of [0, 0.3, 1, 2]) for (const p of [0.1, 0.5, 0.9, 1]) {
    near(distribution(eight, t, p).reduce((s, d) => s + d.after, 0), 1)
  }
})

test('the seeded draw is repeatable', () => {
  const a = rng(7), b = rng(7)
  assert.deepEqual([a(), a(), a()], [b(), b(), b()])
})
