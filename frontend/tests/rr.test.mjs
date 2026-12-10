import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/rr.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { schedule } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

// The classic textbook set (all arrive at 0): P1 24, P2 3, P3 3.
const classic = [{ name: 'P1', arrival: 0, burst: 24 }, { name: 'P2', arrival: 0, burst: 3 }, { name: 'P3', arrival: 0, burst: 3 }]

test('FCFS: waits 0, 24, 27, average 17', () => {
  const s = schedule(classic, 'fcfs')
  assert.deepEqual(s.stats.map((x) => x.waiting), [0, 24, 27])
  assert.equal(s.avgWaiting, 17)
})

test('SJF: the short jobs go first, average wait 3', () => {
  const s = schedule(classic, 'sjf')
  assert.deepEqual(s.stats.map((x) => x.waiting), [6, 0, 3])
  assert.equal(s.avgWaiting, 3)
})

test('RR with quantum 4: waits 6, 4, 7, average 17/3', () => {
  const s = schedule(classic, 'rr', 4)
  assert.deepEqual(s.stats.map((x) => x.waiting), [6, 4, 7])
  assert.ok(Math.abs(s.avgWaiting - 17 / 3) < 1e-9)
})

test('RR with a huge quantum behaves like FCFS', () => {
  assert.deepEqual(schedule(classic, 'rr', 100).stats, schedule(classic, 'fcfs').stats)
})

test('switch cost adds a gap on every change of process', () => {
  const s = schedule(classic, 'rr', 4, 1)
  assert.equal(s.segments.filter((x) => x.kind === 'switch').length, s.switches)
  assert.ok(s.avgTurnaround > schedule(classic, 'rr', 4).avgTurnaround)
})

test('idle time when nothing has arrived yet', () => {
  const s = schedule([{ name: 'A', arrival: 2, burst: 1 }], 'fcfs')
  assert.deepEqual(s.segments[0], { name: 'idle', start: 0, end: 2, kind: 'idle' })
  assert.equal(s.stats[0].waiting, 0)
})
