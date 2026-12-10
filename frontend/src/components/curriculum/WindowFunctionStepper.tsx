/**
 * WindowFunctionStepper (DBMS Tier A, dbms-m2-window-basics): steps row by row through
 * ROW_NUMBER, RANK, DENSE_RANK, running SUM (Default RANGE vs ROWS frame), and LAG(salary)
 * with optional PARTITION BY dept. Reuses Cell and rowSummary from ResultGrid.tsx and .cv-grid.
 */
import { useId, useMemo, useState } from 'react'

import type { GridRow } from '../../api/learningTypes'
import { Cell, rowSummary } from './ResultGrid'
import {
  simulateWindow,
  WINDOW_FNS,
  WINDOW_FRAMES,
  type WindowConfig,
  type WindowFn,
  type WindowFrame,
} from './window'

export type { WindowConfig }

const VALID_FNS = new Set<WindowFn>(WINDOW_FNS.map((f) => f.id))

export default function WindowFunctionStepper({ config, alt }: { config: WindowConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const initialFn: WindowFn = config?.fn && VALID_FNS.has(config.fn) ? config.fn : 'ROW_NUMBER'
  const [fn, setFn] = useState<WindowFn>(initialFn)
  const [partition, setPartition] = useState<boolean>(Boolean(config?.partition))
  const [frame, setFrame] = useState<WindowFrame>('range')
  const [rowIndex, setRowIndex] = useState(0)

  const sim = useMemo(
    () => simulateWindow({ fn, partition, frame }, rowIndex),
    [fn, partition, frame, rowIndex],
  )

  const gridRows: GridRow[] = sim.rows.map((r) => ({
    cells: [r.name, r.dept, r.salary, r.result],
    state: 'kept',
  }))
  const lastIndex = sim.rows.length - 1

  return (
    <div className="cv-sim cv-win" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <p className="cv-win__intro">
        A window function looks at nearby rows without merging them; every row stays.
      </p>

      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">Window function</legend>
        <div className="cv-win__radios">
          {WINDOW_FNS.map((f) => (
            <label key={f.id} className="cv-win__radio" data-checked={fn === f.id || undefined}>
              <input
                type="radio"
                name={`${id}-fn`}
                value={f.id}
                checked={fn === f.id}
                onChange={() => setFn(f.id)}
              />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="cv-win__opts">
        <label className="cv-check">
          <input
            type="checkbox"
            checked={partition}
            onChange={() => setPartition((v) => !v)}
          />
          <code>PARTITION BY dept</code>
        </label>

        {fn === 'SUM' && (
          <fieldset className="cv-win__group">
            <legend className="cv-rag__label">Frame</legend>
            <div className="cv-win__radios">
              {WINDOW_FRAMES.map((fr) => (
                <label key={fr.id} className="cv-win__radio" data-checked={frame === fr.id || undefined}>
                  <input
                    type="radio"
                    name={`${id}-frame`}
                    value={fr.id}
                    checked={frame === fr.id}
                    onChange={() => setFrame(fr.id)}
                  />
                  <span>{fr.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div className="cv-win__sql-box">
        <span className="cv-rag__label">Simulated SQL</span>
        <pre className="cv-win__sql"><code>{sim.sql}</code></pre>
        {sim.tieNote && <p className="cv-win__tie">{sim.tieNote}</p>}
      </div>

      <div className="cv-grid">
        <div className="cv-grid__head">
          <span className="cv-grid__title">salaries</span>
          <span className="cv-grid__count">{rowSummary(gridRows)}</span>
        </div>
        <div className="cv-grid__scroll" tabIndex={0} role="region" aria-label="Table salaries">
          <table className="cv-win__table">
            <thead>
              <tr>
                <th scope="col" className="cv-win__mark-col"><span className="sr-only">Window role</span></th>
                <th scope="col">name</th>
                <th scope="col">dept</th>
                <th scope="col">salary</th>
                <th scope="col" data-hl>result</th>
              </tr>
            </thead>
            <tbody>
              {sim.rows.map((r, i) => {
                const reached = i <= sim.currentIndex
                return (
                  <tr key={r.id} className="cv-win__row" data-role={r.role}>
                    <td className="cv-win__mark">
                      {r.mark || (r.role === 'outside' && <span className="sr-only">outside window</span>)}
                    </td>
                    <td>{r.name}</td>
                    <td>{r.dept}</td>
                    <td>{r.salary}</td>
                    <td data-hl>{reached ? <Cell v={r.result} /> : <span className="sr-only">not yet computed</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {sim.explanation}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button
            type="button"
            className="cv-btn"
            disabled={sim.currentIndex === 0}
            onClick={() => setRowIndex((i) => Math.max(0, i - 1))}
          >
            Prev
          </button>
          <button
            type="button"
            className="cv-btn cv-btn--key"
            disabled={sim.currentIndex >= lastIndex}
            onClick={() => setRowIndex((i) => Math.min(lastIndex, i + 1))}
          >
            Next row
          </button>
          <button
            type="button"
            className="cv-btn"
            disabled={sim.currentIndex >= lastIndex}
            onClick={() => setRowIndex(lastIndex)}
          >
            Show all
          </button>
          <button
            type="button"
            className="cv-btn cv-btn--quiet"
            disabled={sim.currentIndex === 0}
            onClick={() => setRowIndex(0)}
          >
            Start over
          </button>
        </div>
        <span className="cv-pipe__counter" aria-live="polite">
          Row {sim.currentIndex + 1} of {sim.rows.length}
        </span>
      </div>

    </div>
  )
}
