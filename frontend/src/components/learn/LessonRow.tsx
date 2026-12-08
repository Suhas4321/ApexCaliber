import { Lock } from 'lucide-react'
import { Link } from 'react-router-dom'

export type LessonState = 'done' | 'current' | 'next' | 'locked'

export interface LessonRowData {
  key: string
  title: string
  summary: string
  state: LessonState
  /** Minutes, only when the content gives an honest estimate. */
  mins?: number
  /** Where the title links (lessons stay readable as a preview even when locked). */
  to?: string
  /** For locked lessons: what to learn first. */
  first?: { title: string; to: string }
}

/**
 * One station on a track line. Done rows are travelled end to end; the current row only up to its station.
 * Locked rows keep their title and summary visible and say what to learn first (UI_UX_PLAN § 6).
 */
export default function LessonRow({ lesson: l, first, last }: { lesson: LessonRowData; first: boolean; last: boolean }) {
  const current = l.state === 'current'
  const on = 'var(--ds-accent)', off = 'var(--ds-line-strong)'
  const line = l.state === 'done' ? on : current ? `linear-gradient(${on} 50%, ${off} 50%)` : off
  return (
    <li className="grid grid-cols-[40px_1fr] sm:grid-cols-[40px_1fr_auto] gap-x-3 items-stretch rounded-[var(--ds-radius-s)] px-2"
      style={current ? { background: 'color-mix(in srgb, var(--ds-accent) 9%, var(--ds-surface))' } : undefined} aria-current={current ? 'step' : undefined}>
      <span className="relative flex justify-center" aria-hidden>
        <span className="absolute w-[4px]" style={{ top: first ? '50%' : 0, bottom: last ? '50%' : 0, background: line }} />
        <span className="relative self-center rounded-full" style={{
          width: current ? 20 : 14, height: current ? 20 : 14,
          background: l.state === 'done' ? on : 'var(--ds-surface)',
          border: `3px solid ${l.state === 'done' || current ? on : off}`,
        }} />
      </span>
      <div className="py-3.5 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          {l.to
            ? <Link to={l.to} className="font-[600] text-[16px] no-underline hover:underline" style={{ color: 'var(--ds-text)' }}>{l.title}</Link>
            : <span className="font-[600] text-[16px]">{l.title}</span>}
          {current && <span className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>In progress</span>}
          {l.state === 'done' && <span className="sr-only">Done</span>}
        </div>
        <p className="text-[14.5px] mt-0.5" style={{ color: 'var(--ds-text-2)' }}>{l.summary}</p>
        {l.state === 'locked' && l.first && (
          <p className="text-[14px] mt-1.5 flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}>
            <Lock size={14} aria-hidden /> Learn first: <Link to={l.first.to} style={{ color: 'var(--ds-accent-text)' }}>{l.first.title}</Link> · you can still read the preview
          </p>
        )}
      </div>
      {l.mins !== undefined && <span className="hidden sm:flex items-center ds-num text-[14px]" style={{ color: 'var(--ds-text-3)' }}>{l.mins} min</span>}
    </li>
  )
}
