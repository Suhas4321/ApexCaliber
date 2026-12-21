/**
 * SerializableStrategies (DBMS Tier A, dbms-m7-serializable). One schedule of two transactions,
 * its precedence graph, and the same ops run one at a time, with two-phase locking, or with SSI.
 * Logic lives in serializable.ts: waits, deadlocks and aborts come from running the ops.
 */
import { useId, useMemo, useState } from 'react'

import { SCHEDULES, STRATEGIES, precedenceGraph, runStrategy, summary, type ScheduleId, type Strategy } from './serializable'

export type SerializableConfig = { schedule?: ScheduleId; strategy?: Strategy }

const KIND_TEXT = { run: 'runs', wait: 'waits', commit: 'commits', abort: 'aborted' } as const

export default function SerializableStrategies({ config, alt }: { config: SerializableConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [scheduleId, setScheduleId] = useState<ScheduleId>(config?.schedule ?? 'write-skew')
  const [strategy, setStrategy] = useState<Strategy>(config?.strategy ?? '2pl')
  const schedule = SCHEDULES.find((s) => s.id === scheduleId)!
  const graph = useMemo(() => precedenceGraph(schedule.ops), [schedule])
  const result = useMemo(() => runStrategy(scheduleId, strategy), [scheduleId, strategy])
  const total = result.events.length
  const [step, setStep] = useState(0)

  const pickSchedule = (s: ScheduleId) => { setScheduleId(s); setStep(0) }
  const pickStrategy = (s: Strategy) => { setStrategy(s); setStep(0) }

  return (
    <div className="cv-sim cv-iso" data-zone="night" role="group" aria-label={alt}>
      <p className="cv-win__intro">{schedule.blurb}</p>

      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">Schedule</legend>
        <div className="cv-win__radios">
          {SCHEDULES.map((s) => (
            <label key={s.id} className="cv-win__radio" data-checked={scheduleId === s.id || undefined}>
              <input type="radio" name={`${id}-sc`} checked={scheduleId === s.id} onChange={() => pickSchedule(s.id)} />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="cv-grid">
        <div className="cv-grid__head">
          <span className="cv-grid__title">Precedence graph of the schedule as written</span>
          <span className="cv-grid__count">{graph.cycle ? 'cycle: not serializable' : `serializable as ${graph.order!.map((t) => `T${t}`).join(' then ')}`}</span>
        </div>
        <ol className="cv-iso__edges">
          {schedule.ops.map((o, i) => (
            <li key={i}><code className="cv-iso__sql">T{o.tx}: {o.sql}</code></li>
          ))}
        </ol>
        <p className="cv-win__tie">
          {graph.edges.length
            ? graph.edges.map((e) => `T${e.from} → T${e.to} (${e.why})`).join('; ')
            : 'No edges: the two transactions touch no common item.'}
        </p>
      </div>

      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">How the database makes it safe</legend>
        <div className="cv-win__radios">
          {STRATEGIES.map((s) => (
            <label key={s.id} className="cv-win__radio" data-checked={strategy === s.id || undefined}>
              <input type="radio" name={`${id}-st`} checked={strategy === s.id} onChange={() => pickStrategy(s.id)} />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="cv-iso__grid" role="table" aria-label="What happens, one event per row">
        <div role="row" className="cv-iso__row cv-iso__row--head">
          <span role="columnheader">T1</span>
          <span role="columnheader">T2</span>
        </div>
        {result.events.map((ev, i) => {
          const reached = i < step
          return (
            <div role="row" key={i} className="cv-iso__row" data-state={reached ? (i === step - 1 ? 'current' : 'done') : 'todo'}>
              {[1, 2].map((who) => (
                <div role="cell" key={who} className="cv-iso__cell">
                  {ev.tx === who ? (
                    reached ? (
                      <span className="cv-iso__res" data-bad={ev.kind === 'abort' || ev.kind === 'wait' || undefined}>
                        {KIND_TEXT[ev.kind]}: {ev.text}
                      </span>
                    ) : (
                      <span className="cv-iso__res cv-iso__res--wait">not run yet</span>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {step >= total ? `Result: ${summary(result)}.` : `Event ${step} of ${total}. Press Next to see what happens.`}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={step >= total} onClick={() => setStep((s) => Math.min(total, s + 1))}>Next</button>
          <button type="button" className="cv-btn" disabled={step >= total} onClick={() => setStep(total)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">{`Final: ${summary(result)}`}</span>
      </div>
    </div>
  )
}
