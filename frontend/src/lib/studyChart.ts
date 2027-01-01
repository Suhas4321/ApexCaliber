/** The numbers behind the study time graph on /progress. Pure logic, no DOM. */
import type { StudySummary } from '../api/client'

/** Bottom of a bar to the top. Fixed, so a track keeps its place and colour (--ds-study-<id> in tokens.css). */
export const STUDY_TRACK_ORDER = [
  'dsa', 'infra_messaging', 'system_design', 'os_concurrency', 'computer_networking', 'interview_prep',
  'backend_apis', 'sql_dbms', 'ai_resume', 'python_data', 'planning', 'book',
]
/** Time that belongs to no track: shown, but never listed as "not studied yet". */
const NOT_TRACKS = ['planning', 'book']

export type StudyRange = 1 | 7 | 30
export type Seconds = Record<string, number>

export interface StudyBar {
  /** Short text under the bar. */
  label: string
  /** Full name for the popup and the table. */
  title: string
  /** Widest screens show `label` on these bars only; phones on fewer. */
  show: 'always' | 'wide' | 'never'
  parts: [track: string, seconds: number][]
  total: number
}

const rank = (track: string) => {
  const i = STUDY_TRACK_ORDER.indexOf(track)
  return i < 0 ? STUDY_TRACK_ORDER.length : i
}

const pick = (by: Seconds, track: string): Seconds => (track === 'all' ? by : track in by ? { [track]: by[track] } : {})

function bar(by: Seconds, track: string, label: string, title: string, show: StudyBar['show']): StudyBar {
  const parts = Object.entries(pick(by, track)).filter(([, s]) => s > 0).sort((a, b) => rank(a[0]) - rank(b[0]))
  return { label, title, show, parts, total: parts.reduce((n, [, s]) => n + s, 0) }
}

const hourName = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`

// A plain date from the server is already an India-time day: read it as UTC so no zone can move it.
const dayName = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`))

/** One bar per hour of today (range 1) or per day, for every track or only one. */
export function studyBars(data: Pick<StudySummary, 'days' | 'today_hours'>, range: StudyRange, track = 'all'): StudyBar[] {
  if (range === 1) {
    return data.today_hours.map((by, h) =>
      bar(by, track, hourName(h), `${hourName(h)} to ${hourName(h + 1)}`, h % 6 === 0 ? 'always' : h % 3 === 0 ? 'wide' : 'never'))
  }
  const days = data.days.slice(-range)
  return days.map((d, i) => {
    const back = days.length - 1 - i // counted from today, so today always has its label
    const show = range === 7 || back % 10 === 0 ? 'always' : back % 5 === 0 ? 'wide' : 'never'
    const label = dayName(d.date, range === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })
    return bar(d.by_track, track, label, dayName(d.date, { weekday: 'short', day: 'numeric', month: 'short' }), show)
  })
}

/** Seconds per track over all bars, most first. */
export function studyTotals(bars: StudyBar[]): [track: string, seconds: number][] {
  const sum: Seconds = {}
  for (const b of bars) for (const [t, s] of b.parts) sum[t] = (sum[t] ?? 0) + s
  return Object.entries(sum).sort((a, b) => b[1] - a[1] || rank(a[0]) - rank(b[0]))
}

/** Tracks without any time in these totals. */
export const tracksWithoutTime = (totals: [string, number][]) =>
  STUDY_TRACK_ORDER.filter((t) => !NOT_TRACKS.includes(t) && !totals.some(([id]) => id === t))

const STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360].map((m) => m * 60)

/** Round axis marks from 0 up to or just above `max` seconds: at most four steps. */
export function studyTicks(max: number): number[] {
  const step = STEPS.find((s) => max <= s * 4) ?? STEPS[STEPS.length - 1]
  const count = Math.max(1, Math.ceil(max / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}
