/**
 * Study time on /progress (plan § 5): today against the daily goal, today per track, the last 30 days
 * per track, and manual book time on its own row. Numbers are written out; bars only repeat them.
 */
import { useEffect, useState } from 'react'
import { api, type StudySummary } from '../../api/client'
import { useAuth } from '../../lib/auth'
import { BOOK_TRACK } from '../../lib/studyTimer'
import { formatStudyTime, studyTrackLabel } from '../../lib/useStudyTimer'

export const DAILY_GOAL_SECONDS = 2 * 3600 // owner decision, 17 Dec 2026: 2 hours to start

function Bars({ rows, labelledBy }: { rows: [string, number][]; labelledBy: string }) {
  const max = Math.max(1, ...rows.map(([, s]) => s))
  return (
    <ul className="grid gap-2 mt-3" aria-labelledby={labelledBy}>
      {rows.map(([track, s]) => (
        <li key={track} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-[14px]">
          <span className="truncate">{studyTrackLabel(track)}{track === BOOK_TRACK ? ' (manual)' : ''}</span>
          <span className="h-2 rounded-full" aria-hidden style={{ background: 'var(--ds-sunken)' }}>
            <span className="block h-2 rounded-full" style={{ width: `${(s / max) * 100}%`, background: track === BOOK_TRACK ? 'var(--ds-text-3)' : 'var(--ds-accent)' }} />
          </span>
          <span className="ds-num text-right">{formatStudyTime(s * 1000)}</span>
        </li>
      ))}
    </ul>
  )
}

const split = (byTrack: Record<string, number>) => {
  const active = Object.entries(byTrack).filter(([t]) => t !== BOOK_TRACK).sort((a, b) => b[1] - a[1])
  return { active, book: byTrack[BOOK_TRACK] ?? 0 }
}

export default function StudyTimeSection() {
  const [data, setData] = useState<StudySummary | null>(null)
  const [failed, setFailed] = useState(false)
  const { session } = useAuth()

  useEffect(() => {
    if (!session) return // signed out: no tracking, nothing to show
    let live = true
    api.studySummary(30).then((d) => live && setData(d), () => live && setFailed(true))
    return () => { live = false }
  }, [session])

  if (!session || failed) return null // the timer is extra; the rest of the page still works
  if (!data) return <section className="ds-panel p-5 sm:p-6 min-h-[180px]" aria-label="Study time, loading" aria-busy="true" />

  const today = split(data.today.by_track)
  const month = split(data.by_track)
  const todayActive = today.active.reduce((a, [, s]) => a + s, 0)
  const pct = Math.min(100, Math.round((todayActive / DAILY_GOAL_SECONDS) * 100))
  const monthActive = month.active.reduce((a, [, s]) => a + s, 0)

  return (
    <section className="ds-panel p-5 sm:p-6 grid gap-6 md:grid-cols-2" aria-labelledby="study-time-h">
      <div>
        <h2 id="study-time-h" className="ds-display text-[20px] font-[650]">Study time today</h2>
        <p className="mt-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
          <span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{formatStudyTime(todayActive * 1000)}</span> of a{' '}
          {formatStudyTime(DAILY_GOAL_SECONDS * 1000)} goal. Active time only; days are India time.
        </p>
        <span className="ds-progress block mt-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Today's study goal">
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <h3 id="study-today-h" className="mt-5 text-[15px] font-[600]">Per track</h3>
        {today.active.length ? <Bars rows={today.active} labelledBy="study-today-h" /> : <p className="mt-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Nothing counted yet today.</p>}
        {today.book > 0 && <p className="mt-3 text-[14px]">Book reading (manual): <span className="ds-num">{formatStudyTime(today.book * 1000)}</span></p>}
      </div>
      <div>
        <h3 id="study-month-h" className="ds-display text-[20px] font-[650]">Last 30 days</h3>
        <p className="mt-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
          <span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{formatStudyTime(monthActive * 1000)}</span> active
          {month.book > 0 && <>, plus <span className="ds-num">{formatStudyTime(month.book * 1000)}</span> book reading</>}
        </p>
        {month.active.length || month.book
          ? <Bars rows={[...month.active, ...(month.book ? [[BOOK_TRACK, month.book] as [string, number]] : [])]} labelledBy="study-month-h" />
          : <p className="mt-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>The timer in the top bar starts counting when you study.</p>}
      </div>
    </section>
  )
}
