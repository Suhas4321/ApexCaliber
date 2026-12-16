/**
 * Interview essentials (Phase 2): the fast track across every track, one row each, with progress, so the
 * short path feels finishable. The full syllabus stays the default on each track page; this page only
 * gathers the lessons marked `fast_track: true`. DSA has no fast-track lessons on purpose: its interview sets
 * (Top 30 to Top 120) are its fast track, so its row only links there.
 */
import { ArrowRight, ListChecks, Lock, Star } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { PrepSets } from '../api/prepTypes'
import { CitadelIcon } from '../components/CitadelIcon'
import { displayTitle } from '../components/learn/format'
import { ErrorNote, Skeleton } from '../components/ui'
import { STUDIO_TRACKS } from '../lib/citadels'
import { allLessons, minutesText, tally } from '../lib/levels'
import { useTrackProgress } from '../lib/useTrackProgress'

const shell = 'mx-auto max-w-5xl px-[var(--shell-px)]'
const TOP_SET = 'top-75'

function Bar({ done, total, label, width = 'w-[120px]' }: { done: number; total: number; label: string; width?: string }) {
  return (
    <span className={`ds-roadmap-bar ${width}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <span style={{ '--fill': total ? done / total : 0 } as CSSProperties} />
    </span>
  )
}

export default function EssentialsPage() {
  const { paths, error } = useTrackProgress()
  const [sets, setSets] = useState<PrepSets | null>(null)
  useEffect(() => {
    let live = true
    api.prepSets('dsa').then((d) => live && setSets(d)).catch(() => { /* the DSA row then links without counts */ })
    return () => { live = false }
  }, [])

  if (error) return <div className={`${shell} py-10`}><ErrorNote message={error} /></div>
  if (!paths) {
    return (
      <div className={`${shell} pb-16`} role="status" aria-label="Loading interview essentials">
        <Skeleton className="mt-14 h-12 w-[360px] max-w-full rounded-md" />
        <div className="mt-10 grid gap-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-[var(--ds-radius-s)]" />)}</div>
      </div>
    )
  }

  const rows = STUDIO_TRACKS.flatMap((t) => {
    const essentials = allLessons(paths[t.id]).filter((l) => l.fast_track)
    return essentials.length || t.id === 'dsa' ? [{ track: t, essentials, tally: tally(essentials) }] : []
  })
  const later = STUDIO_TRACKS.filter((t) => !rows.some((r) => r.track.id === t.id))
  const all = tally(rows.flatMap((r) => r.essentials))
  const topSet = sets?.sets.find((s) => s.id === TOP_SET)

  return (
    <div className={`${shell} pb-20`}>
      <header className="pt-8 sm:pt-14">
        <p className="ds-home-eyebrow flex items-center gap-3">
          <span className="h-px w-8 shrink-0" style={{ background: 'var(--ds-accent)' }} aria-hidden />
          Fast track
        </p>
        <h1 className="ds-display mt-6 text-[36px] sm:text-[46px] leading-[1.05] font-[650] tracking-[-0.03em]">Interview essentials</h1>
        <p className="mt-4 max-w-[58ch] text-[16px] sm:text-[17px] leading-[1.6]" style={{ color: 'var(--ds-text-2)' }}>
          The lessons that come up most in interviews, track by track. The full syllabus is still there on every track page.
        </p>
        <p className="ds-num mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
          <Bar done={all.done} total={all.total} label="Interview essentials done" width="w-[160px]" />
          <span><b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{all.done}</b> of {all.total} lessons done</span>
          {all.minutesLeft > 0 && <span>{minutesText(all.minutesLeft)} of reading left</span>}
        </p>
      </header>

      <ol className="mt-10 grid gap-3" aria-label="Interview essentials by track">
        {rows.map(({ track: t, essentials, tally: s }) => {
          const list = `/tracks/${t.id}?path=essentials`
          return (
            <li key={t.id} className="rounded-[14px] border p-5 sm:p-6" style={{ borderColor: 'var(--ds-card-edge)', background: 'var(--ds-card-panel)' }}>
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0">
                  <h2 className="flex items-center gap-2.5 text-[19px] font-[650]">
                    <CitadelIcon id={t.id} size={18} />
                    <Link to={essentials.length ? list : t.to} className="ds-row-link ds-tap no-underline" style={{ color: 'var(--ds-text)' }}>{t.title}</Link>
                  </h2>
                  {essentials.length > 0 ? (
                    <p className="ds-num mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
                      <Bar done={s.done} total={s.total} label={`${t.title} essentials done`} />
                      <span>{s.done} of {s.total} lessons</span>
                      {s.minutesLeft > 0 && <span>· {minutesText(s.minutesLeft)} left</span>}
                    </p>
                  ) : (
                    <p className="mt-2 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>DSA's fast track is its interview sets, from Top 30 to Top 120.</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.next && (
                    <Link to={`/tracks/${t.id}/${s.next.id}`} className="ds-btn ds-btn--secondary ds-btn--s max-w-full">
                      <span className="truncate">{s.done ? 'Continue' : 'Start'}: {displayTitle(s.next.title)}</span> <ArrowRight size={15} aria-hidden className="shrink-0" />
                    </Link>
                  )}
                  {!s.next && s.done < s.total && (
                    // Every essential left waits for another track's essential (cross-track gates): open the
                    // first one, whose page lists what comes first.
                    <Link to={`/tracks/${t.id}/${essentials.find((l) => !l.mastered)!.id}`} className="ds-btn ds-btn--secondary ds-btn--s max-w-full">
                      <Lock size={14} aria-hidden className="shrink-0" /> <span className="truncate">See what comes first</span>
                    </Link>
                  )}
                  {essentials.length > 0 && !s.next && s.done === s.total && (
                    <span className="flex items-center gap-1.5 text-[13.5px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}><Star size={14} aria-hidden /> All done</span>
                  )}
                </div>
              </div>
              {t.id === 'dsa' && (
                <Link to="/tracks/dsa?view=sets" className="ds-tap mt-4 flex items-center gap-2 text-[14px] font-[600] no-underline" style={{ color: 'var(--ds-accent-text)' }}>
                  <ListChecks size={15} aria-hidden />
                  {topSet ? `Top 75 interview set: ${topSet.solved} of ${topSet.items.length} solved` : 'Interview sets: Top 30 to Top 120'}
                  <ArrowRight size={14} aria-hidden />
                </Link>
              )}
              {essentials.length > 0 && (
                <Link to={list} className="ds-tap mt-3 text-[13.5px] no-underline ds-row-link" style={{ color: 'var(--ds-text-2)' }}>See the list</Link>
              )}
            </li>
          )
        })}
      </ol>

      {later.length > 0 && (
        <p className="mt-6 text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>
          {later.map((t) => t.title).join(', ')}: essentials come with their new lessons.
        </p>
      )}
    </div>
  )
}
