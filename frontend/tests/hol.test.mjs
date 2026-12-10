import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/hol.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulateHol } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const byVersion = (lanes, v) => lanes.find((l) => l.version === v)

test('no loss: all three lanes finish all 3 streams in 2 RTTs, HTTP/1.1 pays 3 handshakes', () => {
  const lanes = simulateHol(['R1', 'R2', 'R3'], null)
  const h1 = byVersion(lanes, 'http1')
  const h2 = byVersion(lanes, 'http2')
  const h3 = byVersion(lanes, 'http3')

  assert.deepEqual(h1.streams.map((s) => s.finishRtt), [2, 2, 2])
  assert.equal(h1.handshakes, 3)
  assert.deepEqual(h2.streams.map((s) => s.finishRtt), [2, 2, 2])
  assert.equal(h2.handshakes, 1)
  assert.deepEqual(h3.streams.map((s) => s.finishRtt), [2, 2, 2])
  assert.equal(h3.handshakes, 1)
})

test('one lost packet on stream 1: HTTP/2 stalls streams 2 and 3; HTTP/3 and separate HTTP/1.1 do not', () => {
  const lanes = simulateHol(['R1', 'R2', 'R3'], 0)
  const h1 = byVersion(lanes, 'http1')
  const h2 = byVersion(lanes, 'http2')
  const h3 = byVersion(lanes, 'http3')

  assert.deepEqual(h1.streams.map((s) => s.finishRtt), [3, 2, 2])
  assert.deepEqual(h2.streams.map((s) => s.finishRtt), [3, 3, 3])
  assert.deepEqual(h2.streams.map((s) => s.blockedByTcp), [false, true, true])
  assert.deepEqual(h3.streams.map((s) => s.finishRtt), [3, 2, 2])
  assert.deepEqual(h3.streams.map((s) => s.blockedByTcp), [false, false, false])
})

test('single HTTP/1.1 connection shows app-layer head-of-line blocking even without loss', () => {
  const noLoss = byVersion(simulateHol(['R1', 'R2', 'R3'], null, true), 'http1')
  assert.deepEqual(noLoss.streams.map((s) => s.finishRtt), [2, 3, 4])

  const withLoss = byVersion(simulateHol(['R1', 'R2', 'R3'], 0, true), 'http1')
  assert.deepEqual(withLoss.streams.map((s) => s.finishRtt), [3, 4, 5])
})
