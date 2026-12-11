/**
 * IsolationTimeline (DBMS Tier A, dbms-m7-isolation-levels). Two sessions side by side, one step per line
 * (Hermitage layout), a level selector, and a row-versions panel with xmin / xmax.
 * Logic lives in isolation.ts: outcomes are produced by running the steps, never looked up.
 */
import { useId, useMemo, useState } from 'react'

import { LEVELS, SCENARIOS, runScenario, type Level, type ScenarioId } from './isolation'

export type IsolationConfig = { scenario?: ScenarioId; level?: Level }

const OUTCOME_TEXT = {
  anomaly: 'Anomaly happened',
  prevented: 'Prevented',
  aborted: 'Transaction aborted',
} as const

export default function IsolationTimeline({ config, alt }: { config: IsolationConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [scenarioId, setScenarioId] = useState<ScenarioId>(config?.scenario ?? 'non-repeatable-read')
  const [level, setLevel] = useState<Level>(config?.level ?? 'read-committed')
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!
  const total = scenario.steps.length
  const [step, setStep] = useState(0)

  const run = useMemo(() => runScenario(scenarioId, level, step), [scenarioId, level, step])
  const full = useMemo(() => runScenario(scenarioId, level, total), [scenarioId, level, total])

  const pick = (s: ScenarioId) => { setScenarioId(s); setStep(0) }

  return (
    <div className="cv-sim cv-iso" data-zone="night" role="group" aria-label={alt}>
      <p className="cv-win__intro">{scenario.blurb}</p>

      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">Scenario</legend>
        <div className="cv-win__radios">
          {SCENARIOS.map((s) => (
            <label key={s.id} className="cv-win__radio" data-checked={scenarioId === s.id || undefined}>
              <input type="radio" name={`${id}-sc`} checked={scenarioId === s.id} onChange={() => pick(s.id)} />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="cv-iso__level">
        <span className="cv-rag__label">Isolation level</span>
        <select className="cv-iso__select" value={level} onChange={(e) => { setLevel(e.target.value as Level); setStep(0) }}>
          {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
      </label>

      <div className="cv-iso__grid" role="table" aria-label="Two sessions, one step per row">
        <div role="row" className="cv-iso__row cv-iso__row--head">
          <span role="columnheader">Session 1</span>
          <span role="columnheader">Session 2</span>
        </div>
        {scenario.steps.map((st, i) => {
          const r = run.steps[i]
          const reached = i < step
          const current = i === step - 1
          return (
            <div role="row" key={i} className="cv-iso__row" data-state={reached ? (current ? 'current' : 'done') : 'todo'}>
              {[1, 2].map((who) => (
                <div role="cell" key={who} className="cv-iso__cell">
                  {st.who === who ? (
                    <>
                      <code className="cv-iso__sql">{st.sql}</code>
                      {reached && r ? (
                        <span className="cv-iso__res" data-bad={r.error || r.skipped || undefined}>
                          {r.error ? `ERROR: ${r.error}` : r.result}
                        </span>
                      ) : (
                        <span className="cv-iso__res cv-iso__res--wait">not run yet</span>
                      )}
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <div className="cv-grid">
        <div className="cv-grid__head">
          <span className="cv-grid__title">{scenario.table}: row versions</span>
          <span className="cv-grid__count">{run.versions.length} version{run.versions.length === 1 ? '' : 's'}</span>
        </div>
        <div className="cv-grid__scroll" tabIndex={0} role="region" aria-label={`Row versions of ${scenario.table}`}>
          <table className="cv-win__table">
            <thead>
              <tr>
                <th scope="col">row</th>
                {scenario.columns.map((c) => <th scope="col" key={c}>{c}</th>)}
                <th scope="col">xmin</th>
                <th scope="col">xmax</th>
                <th scope="col">session 1 sees</th>
                <th scope="col">session 2 sees</th>
              </tr>
            </thead>
            <tbody>
              {run.versions.map((v, i) => (
                <tr key={i} className="cv-win__row" data-role={v.dead ? 'other' : 'window'}>
                  <td>{v.key}</td>
                  <td>{v.data}</td>
                  <td>{v.xmin}</td>
                  <td>{v.xmax ?? '–'}</td>
                  <td>{v.sees1 ? 'yes' : 'no'}</td>
                  <td>{v.sees2 ? 'yes' : 'no'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {run.done && run.outcome
          ? `${OUTCOME_TEXT[run.outcome]}. ${run.explanation}`
          : `Step ${step} of ${total}. Press Next step to run the next line.`}
      </p>
      {level === 'read-uncommitted' && (
        <p className="cv-win__tie">PostgreSQL treats Read Uncommitted exactly like Read Committed.</p>
      )}

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={step >= total} onClick={() => setStep((s) => Math.min(total, s + 1))}>Next step</button>
          <button type="button" className="cv-btn" disabled={step >= total} onClick={() => setStep(total)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">
          {full.outcome ? `Final: ${OUTCOME_TEXT[full.outcome].toLowerCase()}` : ''}
        </span>
      </div>
    </div>
  )
}
