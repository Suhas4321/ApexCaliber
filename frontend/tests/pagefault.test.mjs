import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/pagefault.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulate } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const belady = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
const faults = (algo, n, refs = belady) => simulate(refs, n, algo).faults

test("Belady's anomaly: FIFO gives 9 faults with 3 frames but 10 with 4", () => {
  assert.equal(faults('fifo', 3), 9)
  assert.equal(faults('fifo', 4), 10)
})

test('LRU and Optimal never get worse with more frames on this string', () => {
  assert.deepEqual([3, 4].map((n) => faults('lru', n)), [10, 8])
  assert.deepEqual([3, 4].map((n) => faults('opt', n)), [7, 6])
})

test('Optimal is never beaten by FIFO or LRU', () => {
  const refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0]
  for (const n of [2, 3, 4]) {
    assert.ok(faults('opt', n, refs) <= faults('fifo', n, refs))
    assert.ok(faults('opt', n, refs) <= faults('lru', n, refs))
  }
})

test('a hit keeps the frames as they are, and a fault records what it evicted', () => {
  const { steps } = simulate([1, 2, 1, 3], 2, 'lru')
  assert.deepEqual(steps.map((s) => s.hit), [false, false, true, false])
  assert.deepEqual(steps[2].frames, [1, 2])
  assert.equal(steps[3].evicted, 2) // 1 was used more recently
  assert.deepEqual(steps[3].frames, [1, 3])
})
