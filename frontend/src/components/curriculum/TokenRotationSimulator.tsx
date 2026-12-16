/**
 * TokenRotationSimulator (Backend Tier A, 05_FASTAPI_AND_INFRA § M4, backend-m6-refresh-rotation).
 * A real app, a thief holding a copied refresh token, and the auth server, one event per step.
 * Pick what happens and how the server treats refresh tokens; the token family, who holds what,
 * and the server's answers come from running the events in rotation.ts. Every state is named in words.
 */
import { useMemo, useState } from 'react'

import SegRadios, { type Option } from './SegRadios'
import {
  SCENARIOS,
  SERVER_LABEL,
  WHO_NAME,
  formatTime,
  normalise,
  simulateRotation,
  type RotationConfig,
  type ScenarioId,
  type ServerMode,
  type Who,
} from './rotation'

export type { RotationConfig }

const SCENARIO_OPTIONS: Option<ScenarioId>[] = SCENARIOS.map((s) => ({ id: s.id, label: s.label }))
const SERVER_OPTIONS: Option<ServerMode>[] = (['static', 'rotate', 'detect'] as ServerMode[]).map((id) => ({ id, label: SERVER_LABEL[id] }))
type Overlap = 'off' | 'on'
const OVERLAP_OPTIONS: Option<Overlap>[] = [
  { id: 'off', label: 'Off' },
  { id: 'on', label: '30 seconds' },
]

const STATE_WORD = { active: 'active', used: 'spent', revoked: 'revoked' } as const
const HOLDER_WORD = { client: 'real app', thief: 'thief', lost: 'lost in transit' } as const
const VERDICT_WORD = {
  'thief-locked-out': 'Thief locked out',
  'thief-keeps-access': 'Thief keeps access',
  'user-logged-out': 'Real user signed out',
  'all-good': 'User stays signed in',
  'in-progress': '',
} as const

export default function TokenRotationSimulator({ config, alt }: { config: RotationConfig; alt: string }) {
  const start = normalise(config)
  const [scenario, setScenario] = useState<ScenarioId>(start.scenario)
  const [server, setServer] = useState<ServerMode>(start.server)
  const [overlap, setOverlap] = useState<Overlap>(start.leeway > 0 ? 'on' : 'off')
  const [step, setStep] = useState(0)

  const total = SCENARIOS.find((s) => s.id === scenario)!.events.length
  const run = useMemo(
    () => simulateRotation({ scenario, server, leeway: server === 'detect' && overlap === 'on' ? 30 : 0 }, step),
    [scenario, server, overlap, step],
  )

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setStep(0) }
  const bad = run.done && (run.verdict === 'thief-keeps-access' || run.verdict === 'user-logged-out')
  const hasThief = run.scenario.events.some((e) => e.kind === 'steal')
  // The live region must say what the last step did, or a screen reader hears only the step number.
  const last = step > 0 ? run.steps[step - 1] : null
  const lastLine = last ? `${last.who === 'server' ? 'Server' : WHO_NAME[last.who]}: ${last.action}. Server: ${last.answer}.` : 'Press Next step to run the next event.'

  return (
    <div className="cv-sim cv-rot" data-zone="night" role="group" aria-label={alt}>
      <div className="cv-rot__controls">
        <SegRadios label="What happens" options={SCENARIO_OPTIONS} value={scenario} onChange={reset(setScenario)} />
        <SegRadios label="Auth server" options={SERVER_OPTIONS} value={server} onChange={reset(setServer)} />
        <SegRadios
          label={server === 'detect' ? 'Overlap for retries' : 'Overlap (needs reuse detection)'}
          options={OVERLAP_OPTIONS}
          // Only reuse detection uses the overlap, so any other server shows the Off it really runs with.
          value={server === 'detect' ? overlap : 'off'}
          onChange={reset(setOverlap)}
          disabled={server !== 'detect'}
        />
      </div>
      <p className="cv-win__intro">{run.scenario.blurb}</p>

      <div className="cv-rot__family">
        <span className="cv-rag__label">Refresh token family on the server</span>
        {run.family.length ? (
          <ol className="cv-rot__chain" aria-label="Refresh tokens in the order they were issued">
            {run.family.map((t) => (
              <li key={t.id} className="cv-rot__token" data-state={t.state}>
                <span className="cv-rot__tid">{t.id}</span>
                <span className="cv-rot__tstate">{STATE_WORD[t.state]}</span>
                <span className="cv-rot__tholder">to {HOLDER_WORD[t.issuedTo]}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="cv-grid__empty">No tokens yet. Press Next step.</p>
        )}
      </div>

      <div className="cv-rot__holders">
        {((hasThief ? ['client', 'thief'] : ['client']) as Who[]).map((w) => {
          const h = w === 'client' ? run.client : run.thief
          return (
            <div key={w} className="cv-rot__holder" data-who={w}>
              <span className="cv-rot__who">{WHO_NAME[w]}</span>
              <span>Refresh token: <code>{h.rt ?? 'none'}</code></span>
              <span>Access token: <code>{h.at ?? 'none'}</code></span>
              {step > 0 && <span className="cv-rot__can" data-ok={h.signedIn || undefined}>{h.signedIn ? 'can refresh' : 'cannot refresh'}</span>}
            </div>
          )
        })}
      </div>

      <ol className="cv-rot__log" aria-label="Events, one per step">
        {run.scenario.events.map((ev, i) => {
          const r = run.steps[i]
          const state = i < step ? (i === step - 1 ? 'current' : 'done') : 'todo'
          const who = ev.kind === 'login' ? 'client' : ev.kind === 'steal' ? 'thief' : ev.who
          return (
            <li key={i} className="cv-rot__event" data-state={state} data-who={who} data-status={r?.status}>
              <span className="cv-rot__time">{formatTime(ev.at)}</span>
              <span className="cv-rot__actor">{WHO_NAME[who]}</span>
              {r ? (
                <span className="cv-rot__body">
                  <span className="cv-rot__action">{r.action}</span>
                  <span className="cv-rot__answer">Server: {r.answer}</span>
                  {r.why && <span className="cv-rot__why">{r.why}</span>}
                </span>
              ) : (
                <span className="cv-rot__body cv-rot__body--wait">not run yet</span>
              )}
            </li>
          )
        })}
      </ol>

      <p className="cv-sim__tally" aria-live="polite" data-bad={bad || undefined}>
        {run.done
          ? `${VERDICT_WORD[run.verdict]}. ${run.explanation}`
          : `Step ${step} of ${total}. ${lastLine}`}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={step >= total} onClick={() => setStep((s) => Math.min(total, s + 1))}>Next step</button>
          <button type="button" className="cv-btn" disabled={step >= total} onClick={() => setStep(total)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">{step} / {total}</span>
      </div>
    </div>
  )
}
