/**
 * TlsHandshakeStepper (Networking Tier A, 03_NETWORKS § 6): user-paced stepper walking through
 * TLS 1.3 handshake flights, showing which keys Client and Server know at each step, with
 * toggles for mutual TLS (client certificate) and 0-RTT session resumption (marked replayable).
 */
import { useId, useMemo, useState } from 'react'

import { simulateTlsHandshake, type TlsConfig, type TlsStep } from './tlsHandshake'

export type { TlsConfig }

const SVG_FLIGHT_LABEL: Record<string, string> = {
  'client-hello': 'ClientHello (key share)',
  'server-hello': 'ServerHello (key share)',
  'derive-keys': 'Both derive Handshake keys',
  'server-auth': 'Encrypted Cert + Verify + Fin',
  'app-data': 'Finished + App Data (1 RTT)',
  'client-hello-early': 'ClientHello + 0-RTT Data',
  'server-flight-early': 'ServerHello + Finished',
  'derive-fresh': 'Both derive fresh App keys',
  'client-finish-app': 'Finished + App Data',
}

function getSvgLabel(step: TlsStep, mtls: boolean): string {
  if (step.id === 'server-auth' && mtls) return 'Cert + CertReq + Finished'
  if (step.id === 'server-flight-early' && mtls) return 'ServerHello + CertReq + Fin'
  if ((step.id === 'app-data' || step.id === 'client-finish-app') && mtls) return 'Client Cert + Fin + App Data'
  return SVG_FLIGHT_LABEL[step.id] ?? step.label
}

export default function TlsHandshakeStepper({ config, alt }: { config: TlsConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [mtls, setMtls] = useState(Boolean(config.mtls))
  const [zeroRtt, setZeroRtt] = useState(Boolean(config.zero_rtt))
  const [stepIndex, setStepIndex] = useState(0)

  const run = useMemo(() => simulateTlsHandshake({ mtls, zeroRtt }), [mtls, zeroRtt])
  const safeIndex = Math.min(stepIndex, run.steps.length - 1)
  const activeStep = run.steps[safeIndex]

  const toggleMtls = () => {
    setMtls((v) => !v)
    setStepIndex(0)
  }
  const toggleZeroRtt = () => {
    setZeroRtt((v) => !v)
    setStepIndex(0)
  }

  // SVG dimensions sized for readable >= 11px vector text on 390px viewports.
  const W = 340
  const leftX = 28
  const rightX = 312
  const headerY = 18
  const rowH = 38
  const svgH = 28 + run.steps.length * rowH + 6

  return (
    <div className="cv-sim cv-agent" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <label className="cv-check min-h-[44px] sm:min-h-0">
          <input type="checkbox" checked={mtls} onChange={toggleMtls} />
          Mutual TLS (client certificate)
        </label>
        <label className="cv-check min-h-[44px] sm:min-h-0">
          <input type="checkbox" checked={zeroRtt} onChange={toggleZeroRtt} />
          0-RTT on resumption (early data)
        </label>
      </div>

      <ol className="cv-agent__states" aria-label="Handshake steps">
        {run.steps.map((s, idx) => (
          <li key={s.id}>
            <button
              type="button"
              className="cv-agent__state min-h-[36px] sm:min-h-0"
              data-terminal={idx === run.steps.length - 1 || undefined}
              data-on={idx === safeIndex || undefined}
              aria-current={idx === safeIndex ? 'step' : undefined}
              onClick={() => setStepIndex(idx)}
            >
              {idx + 1}. {s.label}
            </button>
          </li>
        ))}
      </ol>

      <svg
        viewBox={`0 0 ${W} ${svgH}`}
        className="block w-full h-auto"
        role="img"
        aria-label={`TLS 1.3 handshake sequence step ${safeIndex + 1} of ${run.steps.length}: ${activeStep.flight}. App data arrives after ${run.rttBeforeAppData} round trips.`}
      >
        <defs>
          <marker id={`${id}-arrow-ok`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8z" fill="var(--ds-stage-key)" />
          </marker>
          <marker id={`${id}-arrow-dim`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8z" fill="var(--ds-stage-edge)" />
          </marker>
          <marker id={`${id}-arrow-warn`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8z" fill="var(--ds-stage-danger)" />
          </marker>
        </defs>

        <text x={leftX} y={headerY} textAnchor="middle" fill="var(--ds-stage-text)" fontSize="13" fontWeight="700" fontFamily="var(--ds-font-text)">
          Client
        </text>
        <text x={rightX} y={headerY} textAnchor="middle" fill="var(--ds-stage-text)" fontSize="13" fontWeight="700" fontFamily="var(--ds-font-text)">
          Server
        </text>

        <line x1={leftX} y1={26} x2={leftX} y2={svgH - 8} stroke="var(--ds-stage-line)" strokeWidth="1.5" />
        <line x1={rightX} y1={26} x2={rightX} y2={svgH - 8} stroke="var(--ds-stage-line)" strokeWidth="1.5" />

        {run.steps.map((s, idx) => {
          const y = 32 + idx * rowH
          const isCurrent = idx === safeIndex
          const isReached = idx <= safeIndex
          const isWarn = s.replayable && isReached
          const stroke = isWarn
            ? 'var(--ds-stage-danger)'
            : isCurrent
              ? 'var(--ds-stage-key)'
              : isReached
                ? 'var(--ds-stage-text)'
                : 'var(--ds-stage-line)'
          const markerId = isWarn
            ? `url(#${id}-arrow-warn)`
            : isCurrent
              ? `url(#${id}-arrow-ok)`
              : `url(#${id}-arrow-dim)`
          const x1 = s.direction === 'server-to-client' ? rightX - 6 : leftX + 6
          const x2 = s.direction === 'server-to-client' ? leftX + 6 : rightX - 6
          const badgeFill = isWarn
            ? 'color-mix(in srgb, var(--ds-stage-danger) 16%, var(--ds-stage-bg))'
            : isCurrent
              ? 'color-mix(in srgb, var(--ds-stage-key) 18%, var(--ds-stage-bg))'
              : 'var(--ds-stage-raised)'
          const textColor = isWarn
            ? 'var(--ds-stage-danger)'
            : isCurrent
              ? 'var(--ds-stage-key)'
              : isReached
                ? 'var(--ds-stage-text)'
                : 'var(--ds-stage-muted)'

          return (
            <g key={s.id} opacity={isReached ? 1 : 0.45}>
              {s.direction === 'both' ? (
                <line
                  x1={leftX + 10}
                  y1={y + 24}
                  x2={rightX - 10}
                  y2={y + 24}
                  stroke={stroke}
                  strokeWidth={isCurrent ? 2 : 1.5}
                  strokeDasharray="4 3"
                />
              ) : (
                <line
                  x1={x1}
                  y1={y + 24}
                  x2={x2}
                  y2={y + 24}
                  stroke={stroke}
                  strokeWidth={isCurrent ? 2 : 1.5}
                  markerEnd={markerId}
                />
              )}
              <rect
                x={44}
                y={y + 1}
                width={252}
                height={18}
                rx={5}
                fill={badgeFill}
                stroke={isCurrent || isWarn ? stroke : 'var(--ds-stage-line)'}
                strokeDasharray={isWarn ? '3 2' : undefined}
              />
              <text
                x={170}
                y={y + 13.5}
                textAnchor="middle"
                fill={textColor}
                fontSize="11.5"
                fontWeight={isCurrent ? '700' : '500'}
                fontFamily="var(--ds-font-mono)"
              >
                {s.encrypted ? '🔒 ' : ''}{getSvgLabel(s, mtls)}{s.replayable ? ' ⚠' : ''}
              </text>
            </g>
          )
        })}
      </svg>

      {activeStep.replayable && (
        <p className="cv-trust__hidden" role="note">
          <span className="cv-rag__label">Security warning</span>
          Can be replayed: an attacker can capture Flight 1 and resend 0-RTT early data. Only send idempotent requests in 0-RTT.
        </p>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2" aria-label="Keys known at this step">
        <div className="cv-rag__panel" data-on={activeStep.clientKeys.length > 0 || undefined}>
          <h4 className="cv-rag__h">Client knows</h4>
          <ul className="cv-rag__ol">
            {activeStep.clientKeys.map((k) => (
              <li key={k} className="text-[13px] leading-snug text-[var(--ds-stage-text)]">
                • {k}
              </li>
            ))}
          </ul>
        </div>
        <div className="cv-rag__panel" data-on={activeStep.serverKeys.length > 0 || undefined}>
          <h4 className="cv-rag__h">Server knows</h4>
          <ul className="cv-rag__ol">
            {activeStep.serverKeys.map((k) => (
              <li key={k} className="text-[13px] leading-snug text-[var(--ds-stage-text)]">
                • {k}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="cv-sim__actions">
        <button
          type="button"
          className="cv-btn min-h-[44px] sm:min-h-[34px]"
          disabled={safeIndex === 0}
          onClick={() => setStepIndex((n) => Math.max(0, n - 1))}
        >
          Previous step
        </button>
        <button
          type="button"
          className="cv-btn cv-btn--key min-h-[44px] sm:min-h-[34px]"
          disabled={safeIndex === run.steps.length - 1}
          onClick={() => setStepIndex((n) => Math.min(run.steps.length - 1, n + 1))}
        >
          Next step
        </button>
        <button
          type="button"
          className="cv-btn min-h-[44px] sm:min-h-[34px]"
          disabled={safeIndex === run.steps.length - 1}
          onClick={() => setStepIndex(run.steps.length - 1)}
        >
          Show all
        </button>
        <button
          type="button"
          className="cv-btn cv-btn--quiet min-h-[44px] sm:min-h-[34px]"
          disabled={safeIndex === 0}
          onClick={() => setStepIndex(0)}
        >
          Reset
        </button>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        App data wait: <strong>{run.rttBeforeAppData} RTT</strong> ({mtls ? 'mTLS' : 'server auth'}{zeroRtt ? ', 0-RTT resumption' : ', full TLS 1.3'}). {activeStep.summary}
      </p>
    </div>
  )
}
