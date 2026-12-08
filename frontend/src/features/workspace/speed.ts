/**
 * Honest speed numbers for "is the simple way fast enough?".
 * Measured on our runner (9 Dec 2026): CPython does about 10^7 simple loop steps per second.
 * Judges stop a run after 1–2 seconds, so we call anything over 1 second "too slow".
 */
export const PY_STEPS_PER_SECOND = 1e7
export const TIME_LIMIT_SECONDS = 1

const SUPERSCRIPT: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' }
const sup = (n: number) => String(n).split('').map((d) => SUPERSCRIPT[d] ?? d).join('')

const trim = (x: number) => (x >= 10 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''))

/** 2.5e9 → "2.5 billion"; 1e30 → "10³⁰". Words up to trillions, powers of ten beyond. */
export function formatSteps(steps: number): string {
  if (steps < 1e6) return Math.round(steps).toLocaleString('en-US')
  if (steps < 1e9) return `${trim(steps / 1e6)} million`
  if (steps < 1e12) return `${trim(steps / 1e9)} billion`
  if (steps < 1e15) return `${trim(steps / 1e12)} trillion`
  return `10${sup(Math.round(Math.log10(steps)))}`
}

const YEAR = 365 * 24 * 3600
const AGE_OF_UNIVERSE = 13.8e9 * YEAR

/** Seconds → a feeling: "about 40 ms", "about 4 minutes", "longer than the age of the universe". */
export function formatDuration(seconds: number): string {
  if (seconds < 0.001) return 'under 1 ms'
  if (seconds < 1) return `about ${Math.max(1, Math.round(seconds * 1000))} ms`
  if (seconds < 60) return `about ${trim(seconds)} second${seconds >= 1.5 ? 's' : ''}`
  if (seconds < 3600) return `about ${Math.round(seconds / 60)} minute${seconds >= 90 ? 's' : ''}`
  if (seconds < 86400) return `about ${Math.round(seconds / 3600)} hour${seconds >= 5400 ? 's' : ''}`
  if (seconds < YEAR) return `about ${Math.round(seconds / 86400)} days`
  if (seconds < 1000 * YEAR) return `about ${Math.round(seconds / YEAR)} years`
  if (seconds < 1e6 * YEAR) return 'thousands of years'
  if (seconds < 1e9 * YEAR) return 'millions of years'
  if (seconds < AGE_OF_UNIVERSE) return 'billions of years'
  return 'longer than the age of the universe'
}

export interface SpeedVerdict {
  stepsText: string
  durationText: string
  tooSlow: boolean
}

export function judgeSpeed(steps: number): SpeedVerdict {
  const seconds = steps / PY_STEPS_PER_SECOND
  return { stepsText: formatSteps(steps), durationText: formatDuration(seconds), tooSlow: seconds > TIME_LIMIT_SECONDS }
}
