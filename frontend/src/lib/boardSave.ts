/**
 * Saving a drawing, the part without React or network (tests/boardSave.test.mjs).
 * Every change goes to this device at once and to the server a moment later, so a refresh or a lost
 * connection loses nothing. The newest save wins, like code drafts.
 */
import type { BoardSaveBody, BoardSaved, Scene, SceneElement } from '../api/boardTypes'

export interface Mine {
  scene: Scene | null
  first: Scene | null
  points: number[]
  /** The answer has been opened at least once. */
  opened: boolean
}
/** The copy on this device. `pending` is what the server does not have yet. */
export interface DeviceCopy extends Mine { at: number; pending: BoardSaveBody | null }

/** Same list as BoardElement in backend/app/schemas.py. No pictures and no embedded pages. */
const ALLOWED = new Set(['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'freedraw', 'text', 'frame'])
export const HEADING = 'heading-'

export const cleanScene = (elements: readonly SceneElement[]): Scene => elements.filter((e) => !e.isDeleted && ALLOWED.has(e.type))

/** Something besides our own four headings. */
export const hasDrawing = (scene: Scene | null) => !!scene?.some((e) => !e.id.startsWith(HEADING))

export const sameScene = (a: Scene | null, b: Scene | null) => {
  const key = (s: Scene | null) => (s ?? []).map((e) => `${e.id}:${e.version ?? 0}`).join()
  return key(a) === key(b)
}

/** A later change on top of an earlier one that is still waiting. The first drawing stays the first. */
export function addPending(earlier: BoardSaveBody | null, later: BoardSaveBody): BoardSaveBody {
  const first = earlier?.first_scene ?? later.first_scene
  return { ...earlier, ...later, ...(first ? { first_scene: first } : {}) }
}

/** What to open with: the server's copy, plus changes from this device that never reached it. */
export function startWith(saved: BoardSaved | null, device: DeviceCopy | null): { mine: Mine; pending: BoardSaveBody | null } {
  const server: Mine = { scene: saved?.scene ?? null, first: saved?.first_scene ?? null, points: saved?.points ?? [], opened: !!saved?.opened_at }
  let pending = device?.pending ?? null
  if (!device || !pending) return { mine: server, pending: null }
  // Changed somewhere else after this device last did: keep that, and send only what can't overwrite it.
  // The server's times are UTC without a zone.
  if (saved && Date.parse(`${saved.updated_at}Z`) > device.at) {
    const { first_scene, answered } = pending
    pending = first_scene || answered ? { ...(first_scene ? { first_scene } : {}), ...(answered ? { answered } : {}) } : null
  }
  return {
    pending,
    mine: {
      scene: pending?.scene ?? server.scene,
      first: server.first ?? pending?.first_scene ?? null,
      points: pending?.points ?? server.points,
      opened: server.opened || !!pending?.answered,
    },
  }
}

export function readDevice(raw: string | null): DeviceCopy | null {
  try {
    const v = JSON.parse(raw ?? 'null') as DeviceCopy | null
    return v && typeof v.at === 'number' && Array.isArray(v.points) ? v : null
  } catch { return null }
}

// ── The clock beside the board. Five steps from the first lesson (sysdesign-m0-the-round). ──

export const STEPS = [
  { name: 'Ask', minutes: 5, help: 'What must it do? What can wait?' },
  { name: 'Actions', minutes: 5, help: 'What can a person do in it?' },
  { name: 'Data', minutes: 2, help: 'What must it remember?' },
  { name: 'Simple drawing', minutes: 15, help: 'The smallest version that works.' },
  { name: 'Improve', minutes: 10, help: 'What breaks first? Fix that.' },
] as const

export interface StepClock { step: number; leftMs: number }
export const stepClock = (step: number): StepClock => ({ step, leftMs: STEPS[step].minutes * 60_000 })
export const clockText = (ms: number) => {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export function readClock(raw: string | null): StepClock {
  try {
    const v = JSON.parse(raw ?? 'null') as StepClock | null
    if (v && STEPS[v.step] && v.leftMs >= 0 && v.leftMs <= STEPS[v.step].minutes * 60_000) return { step: v.step, leftMs: v.leftMs }
  } catch { /* broken value: start again */ }
  return stepClock(0)
}
