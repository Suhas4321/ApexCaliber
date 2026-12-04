import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(
  new URL('../src/features/system-design/stepperState.ts', import.meta.url),
  'utf8',
)
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { SYSTEM_DESIGN_STEPS, clampSdStep, restoreSdStep } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

test('every system design track defines exactly 4 progressive steps', () => {
  for (const kind of ['solid', 'lld', 'hld']) {
    assert.equal(SYSTEM_DESIGN_STEPS[kind].length, 4)
    assert.deepEqual(
      SYSTEM_DESIGN_STEPS[kind].map((s) => s.step),
      [1, 2, 3, 4],
    )
  }
})

test('corrupted or out-of-range persisted SD step falls back safely to 1', () => {
  assert.equal(clampSdStep(0), 1)
  assert.equal(clampSdStep(9), 1)
  assert.equal(clampSdStep('2'), 1)
  assert.equal(restoreSdStep(null), 1)
  assert.equal(restoreSdStep('{broken'), 1)
  assert.equal(restoreSdStep('[2]'), 1)
  assert.equal(restoreSdStep('{"step":3}'), 3)
  assert.equal(restoreSdStep('2'), 2)
})
