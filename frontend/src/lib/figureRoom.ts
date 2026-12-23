import type { LessonFigure } from '../api/learningTypes'

/** The room beside the text (248px) minus the frame. */
const SIDE = 214
/** One letter of the 13px table font, and the space around a cell. */
const LETTER = 7.8
const CELL = 20

/** Does this picture need the full reading width? If yes, it sits under the text rather than beside it. */
export function needsFullWidth(fig: LessonFigure): boolean {
  if (fig.kind === 'code' || fig.kind === 'command' || fig.kind === 'system') return true
  if (fig.kind !== 'table') return false
  return fig.tables.some(({ columns, rows }) => {
    const longest = columns.map((name, i) => Math.max(name.length, ...rows.map((r) => String(r.cells[i] ?? '').length)))
    return longest.reduce((sum, letters) => sum + letters * LETTER + CELL, 0) > SIDE
  })
}
