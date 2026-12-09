import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/attention.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { attend } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const near = (x, y, tol = 0.006) => assert.ok(Math.abs(x - y) < tol, `${x} is not ${y}`)
const bank = { text: 'bank', q: [2, 2, 0], k: [0.6, 0.6, 0.3] }
const river = [
  { text: 'We', q: [0, 0, 1], k: [0, 0, 0.5] },
  { text: 'walked', q: [1, 0, 0.5], k: [0.6, 0, 0.2] },
  { text: 'along', q: [0.5, 0, 1], k: [0.3, 0, 1] },
  { text: 'the', q: [0, 0, 1], k: [0, 0, 1] },
  { text: 'river', q: [1, 0, 0.5], k: [2, 0, 0] },
  bank,
]

test('a score is the dot product of query and key, divided by √d', () => {
  const { scores } = attend(river, 5)
  near(scores[4], 4 / Math.sqrt(3), 1e-9) // bank·river = 2×2 + 2×0 + 0×0 = 4
})

test('"bank" looks at "river" most, as the lesson says (about 52%)', () => {
  const { weights } = attend(river, 5)
  near(weights[4], 0.52)
  assert.equal(weights.indexOf(Math.max(...weights)), 4)
})

test('causal: a word gives no weight to words after it', () => {
  const { weights, scores } = attend(river, 3)
  assert.equal(weights[4], 0)
  assert.equal(scores[5], null)
})

test('weights add up to 1 and the output is the weighted mix of values', () => {
  const { weights, output } = attend(river, 5)
  near(weights.reduce((a, b) => a + b, 0), 1, 1e-9)
  near(output[0], 1.24, 0.01) // the nature part grows from 0.6 to about 1.24
  near(output[1], 0.12, 0.01) // the money part shrinks from 0.6 to about 0.12
})
