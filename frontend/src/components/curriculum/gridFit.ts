/** How a result table fits a phone. Wide screens don't use this. */
import type { GridCell, GridRow } from '../../api/learningTypes'

const CHAR = 7.2 // one letter of the table's font at 12px
const PAD = 12
const ROOM = 312 // what a table gets inside a lesson on a 390px phone
const LONG = 640 // more text than this in one row makes thin, tall columns

const text = (v: GridCell) => (v === null ? 'NULL' : String(v))

/** Words may go onto a second line. A date, a number or a name in one piece stays whole. */
export const wraps = (v: GridCell) => typeof v === 'string' && v.trim().includes(' ')

/** True when columns can't work on a phone, so each row becomes a small card. Rows with a mark or a note stay a table. */
export function needsCards(columns: string[], rows: GridRow[]): boolean {
  if (rows.length === 0 || rows.some((r) => r.group || r.note || (r.state && r.state !== 'kept'))) return false
  let narrowest = 0
  let oneLine = 0
  columns.forEach((c, i) => {
    const cells = [c, ...rows.map((r) => text(r.cells[i]))]
    narrowest += PAD + CHAR * Math.max(...cells.flatMap((t) => t.split(' ').map((w) => w.length)))
    oneLine += PAD + CHAR * Math.max(...cells.map((t) => t.length))
  })
  return narrowest > ROOM || oneLine > LONG
}
