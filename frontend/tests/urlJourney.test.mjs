import assert from 'node:assert/strict'
import test from 'node:test'

import { simulateUrlJourney } from '../src/components/curriculum/urlJourney.ts'

test('first visit over TCP + TLS 1.3 takes 4 round trips before first byte', () => {
  const run = simulateUrlJourney({ rttMs: 20, secondVisit: false, http3: false })
  assert.equal(run.totalRtts, 4)
  assert.equal(run.networkTtfbMs, 80)
  assert.equal(run.hops.filter((h) => h.skipped).length, 0)
})

test('second visit 30 s later skips DNS, TCP and TLS and finishes in 1 round trip', () => {
  const run = simulateUrlJourney({ rttMs: 150, secondVisit: true, http3: false })
  assert.equal(run.totalRtts, 1)
  assert.equal(run.networkTtfbMs, 150)
  assert.deepEqual(
    run.hops.filter((h) => h.skipped).map((h) => h.id),
    ['dns', 'tcp', 'tls'],
  )
})

test('HTTP/3 first visit combines transport and TLS handshakes for 3 round trips', () => {
  const run = simulateUrlJourney({ rttMs: 150, secondVisit: false, http3: true })
  assert.equal(run.totalRtts, 3)
  assert.equal(run.networkTtfbMs, 450)
  const tlsHop = run.hops.find((h) => h.id === 'tls')
  assert.equal(tlsHop?.rtts, 1)
  assert.equal(tlsHop?.skipped, false)
  assert.equal(run.hops.find((h) => h.id === 'tcp')?.skipped, true)
})
