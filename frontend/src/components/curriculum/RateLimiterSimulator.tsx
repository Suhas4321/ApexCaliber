/**
 * RateLimiterSimulator (backend Tier A, backend-m8-rate-limit-algorithms).
 * Logic lives in ratelimiter.ts (pure, tested against an independent Python run). Every count on screen is computed, not typed.
 */
import { useId, useMemo, useState } from 'react'

import {
  POLICY_RULES,
  POLICY_TITLES,
  SCENARIOS,
  allowedCount,
  mostInSpan,
  run,
  scenario,
  type Policy,
  type ScenarioId,
} from './ratelimiter'

export type RateLimiterConfig = { scenario?: ScenarioId; policy?: Policy }

const POLICIES: Policy[] = ['fixed', 'bucket', 'sliding']

export default function RateLimiterSimulator({ config, alt }: { config: RateLimiterConfig; alt: string }) {
  const uid = useId().replace(/:/g, '')
  const [scId, setScId] = useState<ScenarioId>(config?.scenario ?? 'edge-burst')
  const [policy, setPolicy] = useState<Policy>(config?.policy ?? 'fixed')
  const [shown, setShown] = useState(0)

  const sc = scenario(scId)
  const rows = useMemo(() => run(policy, sc.times), [policy, sc])
  const done = shown >= rows.length
  const seen = rows.slice(0, shown)

  const change = (fn: () => void) => { fn(); setShown(0) }

  return (
    <div className="cv-sim cv-rl" data-zone="night" role="group" aria-label={alt}>
      <p className="cv-win__intro">Pick a traffic pattern and a limiter, then step through the requests. The same requests give different answers under each rule.</p>
      <div className="cv-rl__controls">
        <label className="cv-rl__field" htmlFor={`${uid}-sc`}>
          <span className="cv-rag__label">Traffic</span>
          <select id={`${uid}-sc`} className="cv-iso__select" value={scId} onChange={(e) => change(() => setScId(e.target.value as ScenarioId))}>
            {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
        <label className="cv-rl__field" htmlFor={`${uid}-po`}>
          <span className="cv-rag__label">Limiter</span>
          <select id={`${uid}-po`} className="cv-iso__select" value={policy} onChange={(e) => change(() => setPolicy(e.target.value as Policy))}>
            {POLICIES.map((p) => <option key={p} value={p}>{POLICY_TITLES[p]}</option>)}
          </select>
        </label>
      </div>
      <p className="cv-sim__tally">{POLICY_RULES[policy]} {sc.note}</p>

      <div className="cv-rl__grid" role="table" aria-label="Requests and results">
        <div className="cv-rl__row cv-rl__row--head" role="row">
          <span role="columnheader">Time</span><span role="columnheader">Result</span><span role="columnheader">Limiter state</span>
        </div>
        {rows.map((r, i) => {
          const state = i < shown ? (i === shown - 1 ? 'current' : 'done') : 'todo'
          return (
            <div key={i} className="cv-rl__row" role="row" data-state={state}>
              <span role="cell" className="cv-rl__t">{r.t} s</span>
              <span role="cell" className="cv-rl__res" data-blocked={state !== 'todo' && !r.allowed ? '' : undefined}>
                {state === 'todo' ? 'waiting' : r.allowed ? 'Allowed' : `Blocked: 429, Retry-After ${r.retryAfter}`}
              </span>
              <span role="cell" className="cv-rl__st">{state === 'todo' ? '' : r.state}</span>
            </div>
          )
        })}
      </div>

      <div className="cv-rl__buttons">
        <button type="button" className="cv-btn cv-btn--key" onClick={() => setShown((n) => Math.min(rows.length, n + 1))} disabled={done}>Next request</button>
        <button type="button" className="cv-btn" onClick={() => setShown(rows.length)} disabled={done}>Run all</button>
        <button type="button" className="cv-btn cv-btn--quiet" onClick={() => setShown(0)} disabled={shown === 0}>Reset</button>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {shown === 0
          ? `${rows.length} requests are waiting.`
          : `Allowed ${allowedCount(seen)} of ${shown} so far. Most allowed inside any 2 seconds: ${mostInSpan(seen)}.`}
      </p>
      {done && (
        <p className="cv-sim__tally cv-rl__compare">
          Same {rows.length} requests, all three limiters:{' '}
          {POLICIES.map((p) => `${POLICY_TITLES[p]} let ${allowedCount(run(p, sc.times))} through (busiest 2 seconds: ${mostInSpan(run(p, sc.times))})`).join('; ')}.
        </p>
      )}
    </div>
  )
}
