import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/features/workspace/workspaceState.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const {
  getVisibleWorkspaceSteps,
  nextWorkspaceStep,
  prevWorkspaceStep,
  restoreWorkspaceState,
  canUnlockReferenceWalkthrough,
  stepFromSlug,
  slugFromLegacyStage,
} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const explainerSource = readFileSync(
  new URL('../src/features/workspace/constraintExplainer.ts', import.meta.url),
  'utf8',
)
const { outputText: explainerOutput } = ts.transpileModule(explainerSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { resolveConstraintExplanation } = await import(
  `data:text/javascript;base64,${Buffer.from(explainerOutput).toString('base64')}`
)

test('zero-drill problems omit step 2 cleanly and number sequentially 1-2-3', () => {
  const noDrills = getVisibleWorkspaceSteps(false)
  assert.deepEqual(
    noDrills.map((s) => [s.step, s.displayNum]),
    [
      [1, '1'],
      [3, '2'],
      [4, '3'],
    ],
  )
  assert.equal(nextWorkspaceStep(1, false), 3)
  assert.equal(prevWorkspaceStep(3, false), 1)
  assert.equal(nextWorkspaceStep(1, true), 2)
})

test('corrupted or out-of-range storage falls back safely to step 1', () => {
  for (const raw of [null, 'not-json', '[]', '{"step":99}']) {
    const s = restoreWorkspaceState(raw, {
      hasDrills: true,
      freeAccess: false,
      requestedStep: null,
      blind: false,
    })
    assert.equal(s.step, 1)
    assert.equal(s.step1Cleared, false)
  }
})

test('cannot skip step 1 via stale storage before clearing the gate', () => {
  const restored = restoreWorkspaceState(
    JSON.stringify({ step: 4, step1Cleared: false, drillsSkipped: false }),
    { hasDrills: true, freeAccess: false, requestedStep: null, blind: false },
  )
  assert.equal(restored.step, 1)
  assert.equal(restored.step1Cleared, false)
})

test('valid cleared session restores step 2/3/4 and clamps step 2 when drills are absent', () => {
  const withDrills = restoreWorkspaceState(
    JSON.stringify({ step: 2, step1Cleared: true, drillsSkipped: false }),
    { hasDrills: true, freeAccess: false, requestedStep: null, blind: false },
  )
  assert.equal(withDrills.step, 2)

  const withoutDrills = restoreWorkspaceState(
    JSON.stringify({ step: 2, step1Cleared: true, drillsSkipped: false }),
    { hasDrills: false, freeAccess: false, requestedStep: null, blind: false },
  )
  assert.equal(withoutDrills.step, 3)
})

test('?step= opens a named step only once step 1 is cleared', () => {
  const ctx = { hasDrills: true, freeAccess: false, blind: false }
  const locked = restoreWorkspaceState(null, { ...ctx, requestedStep: stepFromSlug('code') })
  assert.equal(locked.step, 1)
  const cleared = JSON.stringify({ step: 2, step1Cleared: true, drillsSkipped: false })
  assert.equal(restoreWorkspaceState(cleared, { ...ctx, requestedStep: stepFromSlug('code') }).step, 4)
  assert.equal(restoreWorkspaceState(null, { ...ctx, freeAccess: true, requestedStep: stepFromSlug('trick') }).step, 3)
  assert.equal(restoreWorkspaceState(cleared, { ...ctx, hasDrills: false, requestedStep: stepFromSlug('blocks') }).step, 3)
  assert.equal(stepFromSlug('nope'), null)
  assert.equal(slugFromLegacyStage('3'), 'code')
  assert.equal(slugFromLegacyStage('4'), 'interview')
})

test('blind review opens step 4 while keeping reference trace locked until attempted', () => {
  const blindState = restoreWorkspaceState(null, {
    hasDrills: true,
    freeAccess: true,
    requestedStep: null,
    blind: true,
  })
  assert.equal(blindState.step, 4)

  assert.equal(
    canUnlockReferenceWalkthrough({
      solved: true,
      blind: true,
      hasAttemptedInSession: false,
      serverAttempts: 3,
      localFailedRuns: 0,
    }),
    false,
  )

  assert.equal(
    canUnlockReferenceWalkthrough({
      solved: false,
      blind: false,
      hasAttemptedInSession: false,
      serverAttempts: 1,
      localFailedRuns: 1,
    }),
    false,
  )

  assert.equal(
    canUnlockReferenceWalkthrough({
      solved: false,
      blind: false,
      hasAttemptedInSession: true,
      serverAttempts: 2,
      localFailedRuns: 2,
    }),
    true,
  )
})

test('resolveConstraintExplanation prioritizes authored complexity_story trigger and falls back cleanly', () => {
  const customStory = {
    trigger: '10^5',
    title: 'Custom Limit Title',
    summary: 'Custom production stall summary.',
    rule: 'Custom linear rule.',
  }
  const matched = resolveConstraintExplanation('1 <= nums.length <= 10^5', customStory, 0)
  assert.deepEqual(matched, {
    explainerTitle: 'Custom Limit Title',
    explainerBody: 'Custom production stall summary.',
    timingRule: 'Custom linear rule.',
  })

  const nonMatching = resolveConstraintExplanation('-10^9 <= nums[i] <= 10^9', customStory, 1)
  assert.equal(nonMatching?.explainerTitle, 'Value Magnitude Limit (Not List Length)')

  const signed32BitCoin = resolveConstraintExplanation('1 <= coins[i] <= 2^31 - 1', undefined, 0)
  assert.equal(signed32BitCoin?.explainerTitle, 'Value Magnitude Limit (Not List Length)')

  const signed32BitInterval = resolveConstraintExplanation(
    '-2^31 <= x_start < x_end <= 2^31 - 1',
    undefined,
    0,
  )
  assert.equal(signed32BitInterval?.explainerTitle, 'Value Magnitude Limit (Not List Length)')
})
