/** A small result table you can check by eye. Shared by the `table` figure and the SQL simulators.
 * Meaning never rides on colour alone: removed rows are struck through and say so, NULL is a labelled chip,
 * GROUP BY groups carry their number. */
import type { Grid, GridCell, GridRow } from '../../api/learningTypes'
import { needsCards, wraps } from './gridFit'

export function Cell({ v }: { v: GridCell }) {
  if (v === null) return <span className="cv-null">NULL</span>
  return <>{String(v)}</>
}

const MARK: Record<NonNullable<GridRow['state']>, string> = { kept: '', removed: '−', added: '+' }
const SAY: Record<NonNullable<GridRow['state']>, string> = { kept: '', removed: 'removed: ', added: 'added: ' }

export function rowSummary(rows: GridRow[]): string {
  const removed = rows.filter((r) => r.state === 'removed').length
  const left = rows.length - removed
  const n = `${left} ${left === 1 ? 'row' : 'rows'}`
  return removed ? `${n} · ${removed} removed` : n
}

export function ResultGrid({ grid }: { grid: Grid }) {
  const hl = new Set(grid.highlight ?? [])
  const marks = grid.rows.some((r) => (r.state && r.state !== 'kept') || r.group)
  const notes = grid.rows.some((r) => r.note)
  return (
    <div className="cv-grid cv-grid--fit" data-cards={needsCards(grid.columns, grid.rows) || undefined}>
      <div className="cv-grid__head">
        <span className="cv-grid__title">{grid.title}</span>
        <span className="cv-grid__count">{rowSummary(grid.rows)}</span>
      </div>
      {/* Focusable so a keyboard user can scroll a wide table on a phone. */}
      <div className="cv-grid__scroll" tabIndex={0} role="region" aria-label={`Table ${grid.title}`}>
        <table>
          <thead>
            <tr>
              {marks && <th className="cv-grid__mark" scope="col"><span className="sr-only">Row status</span></th>}
              {grid.columns.map((c) => <th key={c} scope="col" data-hl={hl.has(c) || undefined} data-wrap={wraps(c) || undefined}>{c}</th>)}
              {notes && <th scope="col" className="cv-grid__note"><span className="sr-only">Note</span></th>}
            </tr>
          </thead>
          <tbody>
            {grid.rows.length === 0 && (
              <tr><td className="cv-grid__empty" colSpan={grid.columns.length + (marks ? 1 : 0) + (notes ? 1 : 0)}>(no rows)</td></tr>
            )}
            {grid.rows.map((r, i) => {
              const st = r.state ?? 'kept'
              return (
                <tr key={i} data-state={st} data-group={r.group}>
                  {marks && (
                    <td className="cv-grid__mark">
                      <span aria-hidden>{r.group ? r.group : MARK[st]}</span>
                      <span className="sr-only">{SAY[st]}{r.group ? `group ${r.group}` : ''}</span>
                    </td>
                  )}
                  {r.cells.map((v, j) => <td key={j} data-hl={hl.has(grid.columns[j]) || undefined} data-wrap={wraps(v) || undefined} data-label={grid.columns[j]}><Cell v={v} /></td>)}
                  {notes && <td className="cv-grid__note">{r.note}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
