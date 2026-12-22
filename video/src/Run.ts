import data from './data/container.json'
import type { Pointer } from './Bars'
import { lerp } from './theme'
import { INOUT, go } from './time'

export const VALUES = data.input
export const CODE = data.code
export const STEPS = 41 // the app shows one closing step after the 40 recorded ones

type S = { line: number; l: number; r: number; best: number; area: number }
const step = (n: number) => data.steps[n - 1] as S
/**
 * When each recorded step lights its line. A step's values are the state before its line runs, so the picture
 * changes first (MOVE seconds, while the old line is still lit) and only then does the light go to the next line.
 */
const PLAN: [step: number, at: number][] = [[8, -9], [9, 1.32], [10, 1.72], [11, 2.14], [12, 2.6], [13, 3.02], [14, 3.6], [15, 3.94], [16, 4.36], [17, 4.86], [18, 5.3]]
const MOVE = 0.42

export function runAt(t: number) {
  let i = 0
  while (i + 1 < PLAN.length && t >= PLAN[i + 1][1] - MOVE) i++
  const now = step(PLAN[i][0]), old = step(PLAN[Math.max(0, i - 1)][0])
  const f = i === 0 ? 1 : go(t, PLAN[i][1] - MOVE, MOVE - 0.04, INOUT)
  const lit = i === 0 ? 1 : go(t, PLAN[i][1], 0.1)
  const pointers: Pointer[] = [{ name: 'l', at: lerp(old.l, now.l, f) }, { name: 'r', at: lerp(old.r, now.r, f) }]
  const shown = f > 0.5 ? now : old
  return {
    pointers, area: shown.area, best: shown.best,
    row: lerp(old.line, now.line, lit), line: lit > 0.5 ? now.line : old.line, step: PLAN[lit > 0.5 ? i : Math.max(0, i - 1)][0],
    bestPop: shown.best !== old.best || now.best !== old.best ? Math.sin(Math.min(1, Math.max(0, (t - (PLAN[i][1] - MOVE / 2)) / 0.4)) * Math.PI) : 0,
  }
}
