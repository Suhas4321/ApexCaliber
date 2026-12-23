/** The logic behind LineCountBoard: one count for each line, X adds 1 and O takes away 1 (sysdesign-m3-tic-tac-toe). */
export type LineCountsConfig = { size?: 3 | 5 }
export type Sign = 1 | -1
export interface Line { id: string; name: string; has: (r: number, c: number) => boolean }

export const signName = (s: Sign) => (s === 1 ? 'X' : 'O')

export function linesOf(size: number): Line[] {
  const each = Array.from({ length: size }, (_, i) => i)
  return [
    ...each.map((i): Line => ({ id: `r${i}`, name: `Row ${i}`, has: (r) => r === i })),
    ...each.map((i): Line => ({ id: `c${i}`, name: `Column ${i}`, has: (_, c) => c === i })),
    { id: 'down', name: 'The diagonal to the right', has: (r, c) => r === c },
    { id: 'up', name: 'The diagonal to the left', has: (r, c) => r + c === size - 1 },
  ]
}

/** Plays the moves in order. X starts, and nothing counts after a win. */
export function play(size: number, moves: [number, number][]) {
  const lines = linesOf(size)
  const counts = new Map(lines.map((l) => [l.id, 0]))
  const board = new Map<string, Sign>()
  let touched: Line[] = []
  let won: { line: Line; sign: Sign } | null = null
  for (const [i, [r, c]] of moves.entries()) {
    if (won || board.has(`${r},${c}`)) continue
    const sign: Sign = i % 2 ? -1 : 1
    board.set(`${r},${c}`, sign)
    touched = lines.filter((l) => l.has(r, c))
    for (const l of touched) counts.set(l.id, counts.get(l.id)! + sign)
    const full = touched.find((l) => counts.get(l.id) === sign * size)
    if (full) won = { line: full, sign }
  }
  const turn: Sign = moves.length % 2 ? -1 : 1
  return { board, counts, touched, won, turn, draw: !won && board.size === size * size }
}
