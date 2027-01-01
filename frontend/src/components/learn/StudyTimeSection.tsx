/**
 * Study time on /progress: today against the daily goal, then one bar per day (or per hour of today) split
 * by track, and the time per track. All numbers come from the automatic timer (GET /api/study/summary).
 * Each track has its own colour here and only here (UI_UX_PLAN decision #29); its name is always next to it.
 */
import { BookOpen } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { api, type StudySummary } from '../../api/client'
import { useAuth } from '../../lib/auth'
import { STUDY_TRACK_ORDER, studyBars, studyTicks, studyTotals, tracksWithoutTime, type StudyBar, type StudyRange } from '../../lib/studyChart'
import { BOOK_TRACK } from '../../lib/studyTimer'
import { formatStudyTime, studyTrackLabel } from '../../lib/useStudyTimer'
import { CitadelIcon } from '../CitadelIcon'

export const DAILY_GOAL_SECONDS = 2 * 3600 // owner decision, 17 Dec 2026: 2 hours to start

const RANGES: [StudyRange, string, string][] = [
  [1, '1D', 'today'],
  [7, '7D', 'in the last 7 days'],
  [30, '30D', 'in the last 30 days'],
]

const AXIS_WIDTH = 52 // left margin of .ds-study-plot

const time = (seconds: number) => formatStudyTime(seconds * 1000)
const name = (track: string) => (track === BOOK_TRACK ? 'Book (manual)' : studyTrackLabel(track))
const colour = (track: string) => `var(--ds-study-${track}, var(--ds-text-3))`
const withoutBook = (by: Record<string, number>) => Object.entries(by).reduce((n, [t, s]) => (t === BOOK_TRACK ? n : n + s), 0)

const Swatch = ({ track }: { track: string }) => (
  <span className="size-2.5 shrink-0 rounded-[3px]" aria-hidden style={{ background: colour(track) }} />
)

/** Beside its bar, on the side with more room, and never past the edges of the panel (phones). */
function Popup({ bar, at }: { bar: StudyBar; at: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const plot = el?.parentElement
    if (!el || !plot) return
    const x = at * plot.clientWidth
    const beside = at > 0.5 ? x - 18 - el.offsetWidth : x + 18
    el.style.left = `${Math.max(-AXIS_WIDTH, Math.min(plot.clientWidth - el.offsetWidth, beside))}px`
  })
  return (
    <div
      ref={ref}
      role="status"
      className="pointer-events-none absolute top-0 z-10 grid w-max min-w-[150px] gap-1 rounded-[8px] border px-3 py-2 text-[12px]"
      style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line-strong)', boxShadow: 'var(--ds-shadow-overlay)' }}
    >
      <p className="flex justify-between gap-4 font-[600]"><span>{bar.title}</span><span className="ds-num">{time(bar.total)}</span></p>
      {bar.parts.map(([track, s]) => (
        <p key={track} className="flex items-center gap-2">
          <Swatch track={track} />{name(track)}<span className="ds-num ml-auto pl-3 font-[600]">{time(s)}</span>
        </p>
      ))}
    </div>
  )
}

/** Hover or tap a bar for its numbers; with the keyboard, the arrow keys move from bar to bar. */
function Bars({ bars, label }: { bars: StudyBar[]; label: string }) {
  const [active, setActive] = useState<number | null>(null)
  const ticks = studyTicks(Math.max(...bars.map((b) => b.total)))
  const top = ticks[ticks.length - 1]
  const last = bars.length - 1

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setActive(Math.min(last, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * bars.length))))
  }
  const key = (e: KeyboardEvent) => {
    const now = active ?? last
    const next = { ArrowLeft: Math.max(0, now - 1), ArrowRight: Math.min(last, now + 1), Home: 0, End: last, Escape: null }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setActive(next)
  }

  return (
    <div className="ds-study-plot">
      {ticks.map((t) => (
        <div key={t} className="ds-study-grid" aria-hidden style={{ bottom: `${(t / top) * 100}%` }}><span className="ds-num">{t ? time(t) : '0'}</span></div>
      ))}
      <div
        className="ds-study-bars"
        tabIndex={0}
        role="group"
        aria-label={`${label}. Use the arrow keys to read each bar.`}
        onPointerMove={(e) => e.pointerType === 'mouse' && point(e)}
        onPointerDown={point}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive((a) => a ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={key}
      >
        {bars.map((b, i) => (
          <div key={b.title} className="ds-study-bar" data-active={active === i || undefined} aria-hidden>
            {b.parts.map(([track, s]) => <span key={track} style={{ height: `calc(${(s / top) * 100}% - 2px)`, background: colour(track) }} />)}
            {b.show !== 'never' && <small className="ds-num" data-wide={b.show === 'wide' || undefined}>{b.label}</small>}
          </div>
        ))}
        {active !== null && bars[active] && <Popup bar={bars[active]} at={(active + 0.5) / bars.length} />}
      </div>
    </div>
  )
}

/** The same numbers as text, for screen readers. The wrapper is what hides it: a table ignores the 1px size. */
function BarsTable({ bars, label }: { bars: StudyBar[]; label: string }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{label}</caption>
        <thead><tr><th scope="col">When</th><th scope="col">Total</th><th scope="col">By track</th></tr></thead>
        <tbody>
          {bars.filter((b) => b.total > 0).map((b) => (
            <tr key={b.title}><th scope="row">{b.title}</th><td>{time(b.total)}</td><td>{b.parts.map(([t, s]) => `${name(t)} ${time(s)}`).join(', ')}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function StudyTimeSection() {
  const [data, setData] = useState<StudySummary | null>(null)
  const [failed, setFailed] = useState(false)
  const [range, setRange] = useState<StudyRange>(7)
  const [track, setTrack] = useState('all')
  const { session } = useAuth()

  useEffect(() => {
    if (!session) return // signed out: no tracking, nothing to show
    let live = true
    api.studySummary(30).then((d) => live && setData(d), () => live && setFailed(true))
    return () => { live = false }
  }, [session])

  if (!session || failed) return null // the timer is extra; the rest of the page still works
  if (!data) return <section className="ds-panel p-5 sm:p-6 min-h-[480px]" aria-label="Study time, loading" aria-busy="true" />

  const today = withoutBook(data.today.by_track)
  const pct = Math.min(100, Math.round((today / DAILY_GOAL_SECONDS) * 100))
  const bars = studyBars(data, range, track)
  const totals = studyTotals(bars)
  const all = totals.reduce((n, [, s]) => n + s, 0)
  const book = track === 'all' ? (totals.find(([t]) => t === BOOK_TRACK)?.[1] ?? 0) : 0
  const noTime = tracksWithoutTime(totals)
  const when = RANGES.find(([r]) => r === range)![2]
  const chartTitle = range === 1 ? 'Time by hour' : 'Time by day'

  return (
    <section className="ds-panel p-5 sm:p-6" aria-labelledby="study-time-h">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <h2 id="study-time-h" className="ds-display text-[20px] font-[650]">Study time</h2>
          <p className="mt-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }} aria-live="polite">
            <span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{time(all - book)}</span> {when}
            {book > 0 && <>, plus <span className="ds-num">{time(book)}</span> book reading</>}. Active time only, India time.
          </p>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <div className="ds-seg" role="group" aria-label="Time range">
            {RANGES.map(([r, text, full]) => (
              <button key={r} type="button" aria-pressed={range === r} aria-label={`Study time ${full}`} onClick={() => setRange(r)}>{text}</button>
            ))}
          </div>
          <select className="ds-input w-auto min-w-0 flex-1 px-2 text-[14px] sm:flex-none" aria-label="Track" value={track} onChange={(e) => setTrack(e.target.value)}>
            <option value="all">All tracks</option>
            {STUDY_TRACK_ORDER.map((t) => <option key={t} value={t}>{name(t)}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-[8px] px-4 py-3 text-[14px] sm:grid-cols-[auto_1fr_auto]" style={{ background: 'var(--ds-sunken)' }}>
        <span>Today <span className="ds-num font-[600]">{time(today)}</span> of {time(DAILY_GOAL_SECONDS)}</span>
        <span
          className="ds-progress order-last col-span-2 sm:order-none sm:col-span-1"
          style={{ background: 'var(--ds-line)' }}
          role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Today's study goal"
        >
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <span className="ds-num" style={{ color: 'var(--ds-text-2)' }}>{pct}%</span>
      </div>

      <div className="mt-6 grid gap-x-8 gap-y-7 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          <h3 className="text-[15px] font-[600]">{chartTitle}</h3>
          {all > 0 ? (
            <>
              <Bars key={`${range}-${track}`} bars={bars} label={`${chartTitle}, ${when}`} />
              <BarsTable bars={bars} label={`${chartTitle}, ${when}`} />
            </>
          ) : (
            <div className="mt-3 grid min-h-[220px] place-items-center rounded-[8px] border border-dashed p-5 text-center text-[14px]" style={{ borderColor: 'var(--ds-line-strong)', color: 'var(--ds-text-2)' }}>
              <p>{track === 'all' ? 'No study time' : `No ${name(track)} time`} {when} yet.<br />Open a lesson or a problem and the timer counts by itself.</p>
            </div>
          )}
        </div>
        <div>
          <h3 id="study-tracks-h" className="text-[15px] font-[600]">Time by track</h3>
          {totals.length > 0 && (
            <ul className="mt-3 grid gap-3 text-[14px]" aria-labelledby="study-tracks-h">
              {totals.map(([t, s]) => {
                const share = Math.round((s / all) * 100)
                return (
                  <li key={t}>
                    <div className="flex items-center gap-2">
                      <Swatch track={t} />
                      {t === BOOK_TRACK ? <BookOpen size={16} strokeWidth={1.75} aria-hidden /> : <CitadelIcon id={t} size={16} className="shrink-0" />}
                      <span className="truncate">{name(t)}</span>
                      <span className="ds-num ml-auto shrink-0 pl-2" style={{ color: 'var(--ds-text-2)' }}>
                        <span className="font-[600]" style={{ color: 'var(--ds-text)' }}>{time(s)}</span>{track === 'all' && ` · ${share || '<1'}%`}
                      </span>
                    </div>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full" aria-hidden style={{ background: 'var(--ds-sunken)' }}>
                      <span className="block h-full rounded-full" style={{ width: `max(4px, ${(s / all) * 100}%)`, background: colour(t) }} />
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {totals.length === 0 && (
            <p className="mt-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Each track shows up here with its own colour after you study it.</p>
          )}
          {track === 'all' && totals.length > 0 && noTime.length > 0 && (
            <p className="mt-4 border-t pt-3 text-[13px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-3)' }}>
              No time {when}: {noTime.map(name).join(', ')}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
