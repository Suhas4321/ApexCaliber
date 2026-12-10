import assert from 'node:assert/strict'
import test from 'node:test'

import { simulateTcpLifecycle } from '../src/components/curriculum/tcpLifecycle.ts'

test('normal open reaches ESTABLISHED on both client and server in 3 segments', () => {
  const run = simulateTcpLifecycle({ closeFirst: 'client', neverClose: false })
  assert.deepEqual(run.initial, { client: 'CLOSED', server: 'LISTEN' })
  const open = run.steps.slice(0, 3)
  assert.deepEqual(
    open.map((s) => s.segment),
    ['SYN', 'SYN-ACK', 'ACK'],
  )
  assert.deepEqual(
    open.map((s) => [s.client, s.server]),
    [
      ['SYN_SENT', 'SYN_RECEIVED'],
      ['ESTABLISHED', 'SYN_RECEIVED'],
      ['ESTABLISHED', 'ESTABLISHED'],
    ],
  )
})

test('normal close (client first) leaves TIME_WAIT on client and CLOSED on server', () => {
  const run = simulateTcpLifecycle({ closeFirst: 'client', neverClose: false })
  const close = run.steps.slice(3)
  assert.deepEqual(
    close.map((s) => s.segment),
    ['FIN', 'ACK', 'FIN', 'ACK'],
  )
  assert.deepEqual(
    close.map((s) => [s.client, s.server]),
    [
      ['FIN_WAIT_1', 'CLOSE_WAIT'],
      ['FIN_WAIT_2', 'CLOSE_WAIT'],
      ['FIN_WAIT_2', 'LAST_ACK'],
      ['TIME_WAIT', 'CLOSED'],
    ],
  )
})

test('server-first close puts TIME_WAIT on server and CLOSED on client', () => {
  const run = simulateTcpLifecycle({ closeFirst: 'server', neverClose: false })
  const close = run.steps.slice(3)
  assert.deepEqual(
    close.map((s) => [s.client, s.server]),
    [
      ['CLOSE_WAIT', 'FIN_WAIT_1'],
      ['CLOSE_WAIT', 'FIN_WAIT_2'],
      ['LAST_ACK', 'FIN_WAIT_2'],
      ['CLOSED', 'TIME_WAIT'],
    ],
  )
})

test('never-closes case leaves server stuck in CLOSE_WAIT and client in FIN_WAIT_2', () => {
  const run = simulateTcpLifecycle({ closeFirst: 'client', neverClose: true })
  assert.equal(run.stuckCloseWait, true)
  assert.equal(run.steps.length, 5)
  const last = run.steps.at(-1)
  assert.ok(last)
  assert.equal(last.client, 'FIN_WAIT_2')
  assert.equal(last.server, 'CLOSE_WAIT')
})
