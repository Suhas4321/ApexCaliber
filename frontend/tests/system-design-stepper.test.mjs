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

const sdDataSource = readFileSync(new URL('../src/lib/systemDesignData.ts', import.meta.url), 'utf8')
const { outputText: sdDataOutput } = ts.transpileModule(sdDataSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { SOLID_PLAYBOOK, LLD_PROBLEMS, HLD_PROBLEMS } = await import(
  `data:text/javascript;base64,${Buffer.from(sdDataOutput).toString('base64')}`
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

test('all 20 SOLID, LLD, and HLD topics include >= 3 schema-valid StoryDeck cards', () => {
  const allowedKinds = new Set(['production-bug', 'wrong-pattern', 'architecture-win', 'system-map'])
  const allTopics = [
    ...SOLID_PLAYBOOK.map((s) => ({ key: `solid:${s.letter}`, stories: s.stories ?? [] })),
    ...LLD_PROBLEMS.map((l) => ({ key: l.id, stories: l.stories ?? [] })),
    ...HLD_PROBLEMS.map((h) => ({ key: h.id, stories: h.stories ?? [] })),
  ]
  assert.equal(allTopics.length, 20)

  const seenIds = new Set()
  for (const topic of allTopics) {
    assert.ok(topic.stories.length >= 3, `${topic.key} has only ${topic.stories.length} stories`)
    for (const st of topic.stories) {
      assert.ok(st.id && !seenIds.has(st.id), `Duplicate or missing story id ${st.id} on ${topic.key}`)
      seenIds.add(st.id)
      assert.ok(allowedKinds.has(st.kind), `Invalid kind ${st.kind} on ${topic.key}`)
      assert.ok(st.tag && st.title && st.context && st.trap && st.resolution && st.takeaway)
    }
  }
})
