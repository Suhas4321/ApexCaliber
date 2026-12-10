import assert from 'node:assert/strict'
import test from 'node:test'

import { simulateTlsHandshake } from '../src/components/curriculum/tlsHandshake.ts'

test('full TLS 1.3 handshake takes 1 RTT before application data and includes key steps', () => {
  const run = simulateTlsHandshake({ mtls: false, zeroRtt: false })
  assert.equal(run.rttBeforeAppData, 1)
  assert.equal(run.steps.length, 5)
  assert.deepEqual(
    run.steps.map((s) => s.id),
    ['client-hello', 'server-hello', 'derive-keys', 'server-auth', 'app-data'],
  )
  assert.equal(run.steps.some((s) => s.replayable), false)
})

test('mutual TLS adds server CertificateRequest and client certificate authentication', () => {
  const run = simulateTlsHandshake({ mtls: true, zeroRtt: false })
  assert.equal(run.rttBeforeAppData, 1)
  const serverAuth = run.steps.find((s) => s.id === 'server-auth')
  const appData = run.steps.find((s) => s.id === 'app-data')
  assert.ok(serverAuth?.flight.includes('CertificateRequest'))
  assert.ok(appData?.flight.includes('Client Certificate'))
  assert.ok(appData?.serverKeys.includes('Verified client identity'))
})

test('0-RTT resumption allows 0 RTT early data and marks it as replayable', () => {
  const run = simulateTlsHandshake({ mtls: false, zeroRtt: true })
  assert.equal(run.rttBeforeAppData, 0)
  assert.equal(run.steps.length, 4)
  assert.equal(run.steps[0].replayable, true)
  assert.match(run.steps[0].summary, /can be replayed/i)
})

test('0-RTT resumption with mutual TLS sends no certificates (RFC 8446 § 4.3.2)', () => {
  const run = simulateTlsHandshake({ mtls: true, zeroRtt: true })
  assert.equal(run.rttBeforeAppData, 0)
  assert.ok(run.steps.every((s) => !s.flight.includes('Certificate')))
  assert.equal(run.steps[1].encrypted, false)
  assert.ok(run.steps.at(-1).serverKeys.includes('Client identity from the first visit'))
})
