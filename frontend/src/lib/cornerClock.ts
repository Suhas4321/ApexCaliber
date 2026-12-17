/**
 * Corner clock: the learner's own stopwatch or countdown, for motivation only.
 * It never feeds the dashboard (the background study tracker does that).
 * Time comes from wall-clock timestamps, never from counting ticks, so it keeps
 * going across a reload or a laptop sleep, like a real stopwatch.
 */

export type ClockMode = 'stopwatch' | 'timer'

export interface ClockState {
  mode: ClockMode
  /** Wall ms when the current run started; null when not running. */
  startedAt: number | null
  /** Time already run before the current start (ms). */
  banked: number
  /** Countdown length (ms); only used in timer mode. */
  durationMs: number
}

export const MIN_MINUTES = 1
export const MAX_MINUTES = 600
export const QUICK_MINUTES = [15, 25, 50]

export const initialClock = (): ClockState => ({ mode: 'stopwatch', startedAt: null, banked: 0, durationMs: 25 * 60_000 })

export const isRunning = (s: ClockState) => s.startedAt !== null
export const isStarted = (s: ClockState) => s.startedAt !== null || s.banked > 0

/** Time run so far (ms), never negative even if the system clock moved back. */
export function elapsed(s: ClockState, now: number): number {
  const live = s.startedAt === null ? 0 : Math.max(0, now - s.startedAt)
  const total = s.banked + live
  return s.mode === 'timer' ? Math.min(total, s.durationMs) : total
}

export const remaining = (s: ClockState, now: number) => Math.max(0, s.durationMs - elapsed(s, now))
export const isDone = (s: ClockState, now: number) => s.mode === 'timer' && isStarted(s) && remaining(s, now) === 0

export const start = (s: ClockState, now: number): ClockState => (isRunning(s) ? s : { ...s, startedAt: now })
export const pause = (s: ClockState, now: number): ClockState =>
  isRunning(s) ? { ...s, banked: elapsed(s, now), startedAt: null } : s
export const reset = (s: ClockState): ClockState => ({ ...s, startedAt: null, banked: 0 })

/** Switching mode or length only while stopped, so a running count is never lost by accident. */
export const setMode = (s: ClockState, mode: ClockMode): ClockState => (isStarted(s) ? s : { ...s, mode })
export function setMinutes(s: ClockState, minutes: number): ClockState {
  if (isStarted(s) || !Number.isFinite(minutes)) return s
  const m = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(minutes)))
  return { ...s, durationMs: m * 60_000 }
}

/** 0:42, 12:05, 1:02:09 */
export function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Spoken form for screen readers: "12 minutes 5 seconds". */
export function speakClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = total % 60
  const parts = []
  if (h) parts.push(`${h} hour${h === 1 ? '' : 's'}`)
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`)
  if (sec || parts.length === 0) parts.push(`${sec} second${sec === 1 ? '' : 's'}`)
  return parts.join(' ')
}

/** Reads saved state; anything odd gives a fresh clock instead of a crash. */
export function parseClock(raw: string | null): ClockState {
  if (!raw) return initialClock()
  try {
    const v = JSON.parse(raw)
    const okNum = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0
    if ((v.mode !== 'stopwatch' && v.mode !== 'timer') || !okNum(v.banked) || !okNum(v.durationMs) || v.durationMs < 60_000
      || !(v.startedAt === null || okNum(v.startedAt))) return initialClock()
    return { mode: v.mode, startedAt: v.startedAt, banked: v.banked, durationMs: v.durationMs }
  } catch {
    return initialClock()
  }
}
