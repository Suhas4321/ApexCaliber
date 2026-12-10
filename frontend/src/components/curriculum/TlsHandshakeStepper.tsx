/**
 * TlsHandshakeStepper (Networking Tier A, 03_NETWORKS § 6): user-paced stepper walking through
 * TLS 1.3 handshake flights, showing which keys Client and Server know at each step, with
 * toggles for mutual TLS (client certificate) and 0-RTT session resumption (marked replayable).
 * The view is a sequence diagram: two lifelines, one hairline arrow per message, words for state.
 */
import { useId, useMemo, useState } from 'react'

import { simulateTlsHandshake, type TlsConfig, type TlsStep } from './tlsHandshake'

export type { TlsConfig }

function tag(s: TlsStep): string {
  if (s.direction === 'both') return 'computed on both sides, nothing sent'
  if (s.replayable) return 'encrypted, but can be replayed'
  if (s.id === 'server-flight-early') return 'ServerHello readable, the rest encrypted'
  return s.encrypted ? 'encrypted' : 'readable by anyone on the path'
}

export default function TlsHandshakeStepper({ config, alt }: { config: TlsConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [mtls, setMtls] = useState(Boolean(config.mtls))
  const [zeroRtt, setZeroRtt] = useState(Boolean(config.zero_rtt))
  const [stepIndex, setStepIndex] = useState(0)

  const run = useMemo(() => simulateTlsHandshake({ mtls, zeroRtt }), [mtls, zeroRtt])
  const safeIndex = Math.min(stepIndex, run.steps.length - 1)
  const active = run.steps[safeIndex]
  const last = run.steps.length - 1

  return (
    <div className="cv-sim cv-tls" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-tls__toggles">
        <label className="cv-check">
          <input type="checkbox" checked={mtls} onChange={() => { setMtls((v) => !v); setStepIndex(0) }} />
          Mutual TLS (the client shows a certificate too)
        </label>
        <label className="cv-check">
          <input type="checkbox" checked={zeroRtt} onChange={() => { setZeroRtt((v) => !v); setStepIndex(0) }} />
          Returning visit with 0-RTT early data
        </label>
      </div>

      <div className="cv-tls__seq">
        <div className="cv-tls__ends" aria-hidden>
          <span>Client</span>
          <span>Server</span>
        </div>
        <ol aria-label="Handshake messages, in order">
          {run.steps.map((s, idx) => {
            const state = idx < safeIndex ? 'past' : idx === safeIndex ? 'current' : 'future'
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className="cv-tls__msg"
                  data-dir={s.direction}
                  data-state={state}
                  data-replay={s.replayable || undefined}
                  aria-current={state === 'current' ? 'step' : undefined}
                  onClick={() => setStepIndex(idx)}
                >
                  <span className="cv-tls__label">
                    <span className="cv-tls__n">{idx + 1}</span>
                    {s.label}
                  </span>
                  <span className="cv-tls__line" aria-hidden />
                  <span className="cv-tls__tag">
                    {s.direction === 'client-to-server' ? 'Client to server, ' : s.direction === 'server-to-client' ? 'Server to client, ' : ''}
                    {tag(s)}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {active.replayable && (
        <p className="cv-tls__warn" role="note">
          An attacker can copy this first message and send it again. Only put requests in early data that are safe to run twice, such as a GET.
        </p>
      )}

      <div className="cv-tls__keys" aria-label="What each side knows after this step">
        <div>
          <h4 className="cv-rag__label">Client knows</h4>
          <ul>{active.clientKeys.map((k) => <li key={k}>{k}</li>)}</ul>
        </div>
        <div>
          <h4 className="cv-rag__label">Server knows</h4>
          <ul>{active.serverKeys.map((k) => <li key={k}>{k}</li>)}</ul>
        </div>
      </div>

      <div className="cv-sim__actions">
        <button type="button" className="cv-btn" disabled={safeIndex === 0} onClick={() => setStepIndex(safeIndex - 1)}>
          Previous
        </button>
        <button type="button" className="cv-btn cv-btn--key" disabled={safeIndex === last} onClick={() => setStepIndex(safeIndex + 1)}>
          Next message
        </button>
        <button type="button" className="cv-btn cv-btn--quiet" disabled={safeIndex === 0} onClick={() => setStepIndex(0)}>
          Start over
        </button>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        Step {safeIndex + 1} of {run.steps.length}. {active.summary} Application data can flow after{' '}
        <strong>{run.rttBeforeAppData === 0 ? '0 round trips (in the first message)' : `${run.rttBeforeAppData} round trip`}</strong>.
      </p>
    </div>
  )
}
