import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const pbSource = readFileSync(new URL('../src/features/dashboard/prepBalance.ts', import.meta.url), 'utf8')
const stripped = pbSource.replace(/^import .*$/gm, '')
const { outputText } = ts.transpileModule(
  `const CITADELS = [
    { id: 'dsa', worldIds: [1] },
    { id: 'sql_dbms', worldIds: [17] },
    { id: 'os_concurrency', worldIds: [19] },
    { id: 'backend_apis', worldIds: [20] },
    { id: 'computer_networking', worldIds: [40] },
    { id: 'python_data', worldIds: [14] },
    { id: 'ai_resume', worldIds: [36] },
  ];\n` + stripped,
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
)
const { computePrepBalance } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

function makeWorld(id, solved, total) {
  return {
    id,
    solved,
    total,
    due: 0,
    questions: Array.from({ length: total }, (_, i) => ({
      slug: `w${id}-q${i}`,
      title: `Question ${i + 1}`,
      progress: { status: i < solved ? 'solved' : 'unstarted' },
    })),
  }
}

test('computePrepBalance triggers cross-track nudge when DSA leads another pillar by >= 3', () => {
  const worlds = [makeWorld(1, 4, 10), makeWorld(17, 0, 4), makeWorld(14, 0, 4), makeWorld(36, 0, 4)]
  const res = computePrepBalance(worlds, {}, 0, 27)
  assert.equal(res.pillars.length, 4)
  assert.ok(res.nudge !== null)
  assert.equal(res.nudge.leadingLabel, 'Python & DSA')
  assert.equal(res.nudge.targetPillar.id, 'core_cs')
  assert.equal(res.nudge.targetPillar.nextUrl, '/practice/w17-q0')
})

test('computePrepBalance stays calm (no nudge) when pillars are balanced within < 3 items', () => {
  const worlds = [makeWorld(1, 2, 10), makeWorld(17, 1, 4), makeWorld(14, 1, 4), makeWorld(36, 1, 4)]
  const res = computePrepBalance(worlds, {}, 0, 27)
  assert.equal(res.nudge, null)
})
