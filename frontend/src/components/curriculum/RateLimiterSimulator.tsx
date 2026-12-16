/**
 * RateLimiterSimulator (Backend Tier A, 05_FASTAPI_AND_INFRA § M6, backend-m6-rate-limit-algorithms).
 * One client sends the same requests to four limiters that share one limit, 5 requests per 5 s:
 * token bucket, fixed window, sliding window log and sliding window counter. Pick a traffic pattern
 * and step through the arrivals. Each request shows as a numbered chip marked allowed or 429, and the
 * state of each limiter is written out in words. The decisions come from rateLimit.ts.
 */
import { useMemo, useState } from 'react'

import SegRadios, { type Option } from './SegRadios'
import {
  ALGOS,
  PATTERNS,
  formatS,
  normalise,
  simulateRateLimit,
  type Pattern,
  type RateLimitConfig,
} from './rateLimit'

export type { RateLimitConfig }

const PATTERN_OPTIONS: Option<Pattern>[] = PATTERNS.map((p) => ({ id: p.id, label: p.label }))

export default function RateLimiterSimulator({ config, alt }: { config: RateLimitConfig; alt: string }) {
  const start = normalise(config)
  const [pattern, setPattern] = useState<Pattern>(start.pattern)
  const [step, setStep] = useState(0)

  const run = useMemo(() => simulateRateLimit({ pattern }), [pattern])
  const total = run.moments.length
  const done = step >= total
  const shown = run.moments.slice(0, step).reduce((n, m) => n + m.arrived, 0)
  const current = step === 0 ? null : run.moments[step - 1]
  const info = PATTERNS.find((p) => p.id === pattern)!
  const pick = (p: Pattern) => { setPattern(p); setStep(0) }

  return (
    <div className="cv-sim cv-rl" data-zone="night" role="group" aria-label={alt}>
      <div className="cv-rl__controls">
        <SegRadios label="Traffic" options={PATTERN_OPTIONS} value={pattern} onChange={pick} />
        <p className="cv-rl__limit">
          Limit for all four: <strong>5 requests per 5 s</strong>. The bucket holds 5 tokens and gains 1 each second.
        </p>
        <p className="cv-win__intro">{info.blurb}</p>
      </div>

      <div className="cv-rl__algos">
        {ALGOS.map((a) => {
          const seen = run.decisions[a.id].slice(0, shown)
          const passed = seen.filter((d) => d.allowed).length
          return (
            <section key={a.id} className="cv-rl__algo" aria-label={a.label}>
              <header className="cv-rl__head">
                <span className="cv-rl__name">{a.label}</span>
                <span className="cv-rl__rule">{a.rule}</span>
              </header>
              <ol className="cv-rl__chips" aria-label={`${a.label}: each request so far`}>
                {seen.map((d) => (
                  <li
                    key={d.req}
                    className="cv-rl__chip"
                    data-ok={d.allowed || undefined}
                    data-new={(current !== null && d.at === current.at) || undefined}
                    aria-label={`Request ${d.req} at ${formatS(d.at)}: ${d.allowed ? 'allowed' : 'refused with 429'}`}
                  >
                    <span aria-hidden="true">{d.req}</span>
                    <span className="cv-rl__mark" aria-hidden="true">{d.allowed ? 'ok' : '429'}</span>
                  </li>
                ))}
              </ol>
              <p className="cv-rl__state">
                {current === null
                  ? 'No requests yet.'
                  : `${passed} of ${shown} allowed. Now: ${current.state[a.id]}.`}
              </p>
            </section>
          )
        })}
      </div>

      <ol className="cv-loop__log" aria-label="What happened at each arrival">
        {run.moments.slice(0, step).map((m, i) => (
          <li key={m.at} data-current={i === step - 1 || undefined}>
            <span className="cv-loop__time">{formatS(m.at)}</span>
            <span>{m.line}</span>
          </li>
        ))}
      </ol>

      <p className="cv-sim__tally" aria-live="polite">
        {current === null
          ? 'Press Next arrival to send the first requests.'
          : `At ${formatS(current.at)}: ${current.line}${done ? ` ${run.explanation}` : ''}`}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={done} onClick={() => setStep((s) => Math.min(total, s + 1))}>Next arrival</button>
          <button type="button" className="cv-btn" disabled={done} onClick={() => setStep(total)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">{step} / {total}</span>
      </div>
    </div>
  )
}
