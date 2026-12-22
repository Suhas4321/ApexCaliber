/**
 * The maths behind a system picture: where the parts stand, how the lines run, and what every part looks
 * like after step n. No React here, so it can be tested on its own (tests/systemFigure.test.mjs).
 */
import type { SystemFigure, SystemPart, SystemState } from '../api/learningTypes'

export type Pt = { x: number; y: number }
export type PartView = { state: SystemState; tag: string; fill: number }

/** Parts are drawn in a 96 x 76 box. */
export const PART_W = 96
export const PART_H = 76
/** Half the width a drawing really fills, so a line stops right beside it. */
const halfOf = (p: SystemPart) => (p.crowd || p.type === 'laptop' ? 44 : p.type === 'queue' ? 48 : p.type === 'phone' ? 25 : p.type === 'server' || p.type === 'database' ? 32 : 38)
const MID = 40 // the height at which a line meets a part
const LABEL = 24 // the name under a part
const LABEL_TAG = 40 // the name and the small line under it
const PAD_TOP = 20
const MIN_COL = 134 // room for a part and a line

/** Changes stay until a later step changes them again, so step n is every change up to n. */
export function viewAt(fig: SystemFigure, step: number): Record<string, PartView> {
  const out: Record<string, PartView> = {}
  for (const p of fig.parts) out[p.id] = { state: p.state ?? 'ok', tag: p.tag ?? '', fill: p.fill ?? 3 }
  for (const s of (fig.steps ?? []).slice(0, step + 1)) {
    for (const [id, c] of Object.entries(s.set ?? {})) {
      const v = out[id]
      if (c.state != null) v.state = c.state
      if (c.tag != null) v.tag = c.tag
      if (c.fill != null) v.fill = c.fill
    }
  }
  return out
}

/** `appears` counts steps from 1. A picture without steps shows everything. */
export const isHere = (fig: SystemFigure, p: SystemPart, step: number) => !fig.steps?.length || (p.appears ?? 1) <= step + 1

const everTagged = (fig: SystemFigure, p: SystemPart) =>
  !!p.tag || (p.state ?? 'ok') !== 'ok' || (fig.steps ?? []).some((s) => { const c = s.set?.[p.id]; return !!c?.tag || (c?.state != null && c.state !== 'ok') })

export function layoutSystem(fig: SystemFigure, width: number) {
  const cols = Math.max(...fig.parts.map((p) => p.at[0]))
  const rows = Math.max(...fig.parts.map((p) => p.at[1]))
  // A narrow screen swaps columns and rows: left to right becomes top to bottom.
  const tall = width > 0 && width / cols < MIN_COL && cols > rows
  const nx = tall ? rows : cols, ny = tall ? cols : rows
  const w = width > 0 ? width : cols * 170
  const colW = Math.max(PART_W, Math.min(w / nx, 210))
  const cell = (p: SystemPart) => (tall ? [p.at[1], p.at[0]] : p.at)
  const gap = tall ? 36 : 22
  // A row only gets room for the small line if one of its parts ever shows one.
  const textOf = Array.from({ length: ny }, (_, i) => (fig.parts.some((p) => cell(p)[1] === i + 1 && everTagged(fig, p)) ? LABEL_TAG : LABEL))
  const top = textOf.map((_, i) => PAD_TOP + textOf.slice(0, i).reduce((sum, text) => sum + PART_H + text + gap, 0))
  const at = new Map<string, Pt>()
  const half = new Map<string, number>()
  const foot = new Map<string, number>() // how far below the part its words end
  for (const p of fig.parts) {
    const [cx, cy] = cell(p)
    at.set(p.id, { x: (cx - 0.5) * colW, y: top[cy - 1] })
    half.set(p.id, halfOf(p))
    foot.set(p.id, PART_H + textOf[cy - 1])
  }
  return { at, half, foot, tall, colW, width: nx * colW, height: top[ny - 1] + PART_H + textOf[ny - 1] + 8 }
}
export type SystemLayout = ReturnType<typeof layoutSystem>

const r1 = (n: number) => Math.round(n * 10) / 10

/** The words on a message sit just above its line, or above both parts when the gap is too short for them. */
export const wordsWidth = (carry: string) => carry.length * 6.9 + 16
export function wordsAt(geo: SystemLayout, a: string, b: string, carry: string): Pt {
  const { mid, upright } = lineBetween(geo, a, b)
  const p = geo.at.get(a)!, q = geo.at.get(b)!
  if (upright || Math.abs(p.y - q.y) > 1) return mid
  const gap = Math.abs(q.x - p.x) - geo.half.get(a)! - geo.half.get(b)!
  return { x: mid.x, y: mid.y - (wordsWidth(carry) > gap + 6 ? 45 : 19) }
}

/** A line from part a to part b: straight when they share a row or column, otherwise one soft double bend. */
export function lineBetween(geo: SystemLayout, a: string, b: string): { d: string; mid: Pt; upright: boolean } {
  const p = geo.at.get(a)!, q = geo.at.get(b)!
  const sameX = Math.abs(p.x - q.x) < 1, sameY = Math.abs(p.y - q.y) < 1
  const upright = sameX || (geo.tall && !sameY)
  if (upright) {
    const down = q.y > p.y
    const y0 = down ? p.y + geo.foot.get(a)! : p.y + 4, y1 = down ? q.y + 4 : q.y + geo.foot.get(b)!
    const m = (y0 + y1) / 2
    if (sameX) return { d: `M${r1(p.x)} ${r1(y0)}L${r1(q.x)} ${r1(y1)}`, mid: { x: p.x, y: m }, upright }
    const r = Math.min(9, Math.abs(q.x - p.x) / 2, Math.abs(y1 - y0) / 2), sx = Math.sign(q.x - p.x), sy = down ? 1 : -1
    return {
      d: `M${r1(p.x)} ${r1(y0)}L${r1(p.x)} ${r1(m - sy * r)}Q${r1(p.x)} ${r1(m)} ${r1(p.x + sx * r)} ${r1(m)}L${r1(q.x - sx * r)} ${r1(m)}Q${r1(q.x)} ${r1(m)} ${r1(q.x)} ${r1(m + sy * r)}L${r1(q.x)} ${r1(y1)}`,
      mid: { x: (p.x + q.x) / 2, y: m }, upright,
    }
  }
  const sx = Math.sign(q.x - p.x)
  const x0 = p.x + sx * geo.half.get(a)!, x1 = q.x - sx * geo.half.get(b)!, y0 = p.y + MID, y1 = q.y + MID
  const m = (x0 + x1) / 2
  if (sameY) return { d: `M${r1(x0)} ${r1(y0)}L${r1(x1)} ${r1(y1)}`, mid: { x: m, y: y0 }, upright }
  const sy = Math.sign(y1 - y0), r = Math.min(12, Math.abs(y1 - y0) / 2, Math.abs(x1 - x0) / 2)
  return {
    d: `M${r1(x0)} ${r1(y0)}L${r1(m - sx * r)} ${r1(y0)}Q${r1(m)} ${r1(y0)} ${r1(m)} ${r1(y0 + sy * r)}L${r1(m)} ${r1(y1 - sy * r)}Q${r1(m)} ${r1(y1)} ${r1(m + sx * r)} ${r1(y1)}L${r1(x1)} ${r1(y1)}`,
    mid: { x: m, y: (y0 + y1) / 2 }, upright,
  }
}

/** Long enough to read the step once: 200 words a minute, plus the time the message travels. */
export const readMs = (say: string) => 1600 + say.trim().split(/\s+/).length * 300
