/**
 * QueryPipelineStepper (DBMS Tier A, dbms-m1-logical-order): steps through SQL's logical clause
 * order (FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT) for two fixed
 * queries, showing the surviving/removed rows at each step via ResultGrid and the simulated
 * PostgreSQL error when a SELECT alias is used in WHERE.
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import {
  simulatePipeline,
  type PipelineQueryId,
  type QueryPipelineConfig,
} from './pipeline'
import { ResultGrid } from './ResultGrid'

export type { QueryPipelineConfig }

const QUERIES: { id: PipelineQueryId; label: string }[] = [
  { id: 'groups', label: 'All 8 clauses' },
  { id: 'alias', label: 'Alias in WHERE' },
]

export default function QueryPipelineStepper({ config, alt }: { config: QueryPipelineConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const initialQuery: PipelineQueryId = config?.query === 'alias' ? 'alias' : 'groups'
  const [query, setQuery] = useState<PipelineQueryId>(initialQuery)
  const [useAliasInWhere, setUseAliasInWhere] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const run = useMemo(() => simulatePipeline(query, useAliasInWhere), [query, useAliasInWhere])
  const safeIndex = Math.min(stepIndex, run.steps.length - 1)
  const step = run.steps[safeIndex]

  const selectQuery = (next: PipelineQueryId) => {
    setQuery(next)
    setStepIndex(0)
  }

  const toggleAliasInWhere = () => {
    setUseAliasInWhere((prev) => {
      const next = !prev
      // Jump straight to WHERE (step index 1) so the learner immediately sees the effect.
      setStepIndex(1)
      return next
    })
  }

  const onRadioKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (idx + delta + QUERIES.length) % QUERIES.length
    selectQuery(QUERIES[nextIdx].id)
    radioRefs.current[nextIdx]?.focus()
  }

  return (
    <div className="cv-sim cv-pipe" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-pipe__bar">
        <div className="cv-seg" role="radiogroup" aria-label="Example query">
          {QUERIES.map((q, idx) => (
            <button
              key={q.id}
              ref={(el) => { radioRefs.current[idx] = el }}
              type="button"
              role="radio"
              aria-checked={query === q.id}
              tabIndex={query === q.id ? 0 : -1}
              className="cv-seg__btn"
              onClick={() => selectQuery(q.id)}
              onKeyDown={(e) => onRadioKeyDown(e, idx)}
            >
              {q.label}
            </button>
          ))}
        </div>

        {query === 'alias' && (
          <label className="cv-check">
            <input type="checkbox" checked={useAliasInWhere} onChange={toggleAliasInWhere} />
            Use the alias in <code>WHERE</code>
          </label>
        )}
      </div>

      <div className="cv-pipe__body">
        <div className="cv-pipe__sql-wrap">
          <span className="cv-rag__label">SQL as written</span>
          <ol className="cv-pipe__sql" aria-label="SQL clauses in written order">
            {run.sqlLines.map((line) => {
              const active = line.clause === step.clause
              return (
                <li
                  key={line.clause}
                  className="cv-pipe__line"
                  data-active={active || undefined}
                  data-error={(active && Boolean(step.error)) || undefined}
                  aria-current={active ? 'step' : undefined}
                >
                  <span className="cv-pipe__mark" aria-hidden>
                    {active ? '▶' : '·'}
                  </span>
                  <code className="cv-pipe__code">{line.text}</code>
                  {active && (
                    <span className="cv-pipe__badge">
                      {step.error ? 'error' : `step ${safeIndex + 1}`}
                    </span>
                  )}
                  <span className="sr-only">{active ? ' (current clause)' : ''}</span>
                </li>
              )
            })}
          </ol>
          <p className="cv-pipe__order">
            <span className="cv-rag__label">Logical order</span>
            <span className="cv-mono">
              {run.steps.map((s, i) => (
                <span key={s.clause}>
                  {i > 0 && ' → '}
                  <span className="cv-pipe__order-item" data-active={i === safeIndex || undefined}>
                    {s.clause}
                  </span>
                </span>
              ))}
            </span>
          </p>
        </div>

        <div className="cv-pipe__out">
          {step.error ? (
            <div className="cv-pipe__error" role="alert">
              <div className="cv-pipe__error-head">
                <span className="cv-pipe__error-title">Error at WHERE</span>
                <span className="cv-pipe__error-label">{step.error.label}</span>
              </div>
              <pre className="cv-pipe__error-msg"><code>{step.error.message}</code></pre>
              <p className="cv-pipe__error-fix">{step.error.fix}</p>
              <p className="cv-pipe__error-note">{step.error.note}</p>
            </div>
          ) : (
            <ResultGrid grid={step.grid} />
          )}
        </div>
      </div>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button
            type="button"
            className="cv-btn"
            disabled={safeIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          >
            Prev
          </button>
          <button
            type="button"
            className="cv-btn cv-btn--key"
            disabled={safeIndex >= run.steps.length - 1}
            onClick={() => setStepIndex((i) => Math.min(run.steps.length - 1, i + 1))}
          >
            Next
          </button>
          <button
            type="button"
            className="cv-btn cv-btn--quiet"
            disabled={safeIndex === 0}
            onClick={() => setStepIndex(0)}
          >
            Start over
          </button>
        </div>
        <span className="cv-pipe__counter" aria-live="polite">
          Step {safeIndex + 1} of {run.steps.length}
        </span>
      </div>

      <p className="cv-sim__tally" aria-live="polite" data-bad={Boolean(step.error) || undefined}>
        <strong>{step.clause}:</strong> {step.explanation}
      </p>
    </div>
  )
}
