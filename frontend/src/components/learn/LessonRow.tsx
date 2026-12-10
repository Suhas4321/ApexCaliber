import { Check, Lock } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'

export type LessonState = 'done' | 'current' | 'next' | 'locked'

export interface LessonRowData {
  key: string
  title: string
  summary: string
  state: LessonState
  /** Minutes, only when the content gives an honest estimate. */
  mins?: number
  /** Practice problems attached to this lesson, when the data has them. */
  practice?: number
  /** Lessons stay readable as a preview even when locked. */
  to: string
  /** Label for the current row; defaults to "In progress". */
  note?: string
  /** Extra metadata on the right, such as a difficulty badge. */
  tag?: ReactNode
  /** For locked lessons: what to learn first. */
  first?: { title: string; to: string }
}

const STATE_LABEL: Record<LessonState, string> = { done: 'Done', current: 'In progress', next: '', locked: 'Locked' }

/**
 * One row of the lesson index: tabular number, title and summary, honest metadata on the right.
 * Done shows a check in the number column; the current lesson gets a tint and an accent edge;
 * locked rows keep title and summary visible and say what to learn first (UI_UX_PLAN § 6).
 * Use inside <ol className="ds-index">.
 */
export default function LessonRow({ lesson: l, n }: { lesson: LessonRowData; n: number }) {
  const label = STATE_LABEL[l.state]
  return (
    // --i lets a list stagger its rows in CSS (track page topics).
    <li data-state={l.state} aria-current={l.state === 'current' ? 'step' : undefined} style={{ '--i': n - 1 } as CSSProperties}>
      <span className="ds-index-n" aria-hidden>
        {l.state === 'done' ? <Check size={16} strokeWidth={2.25} /> : l.state === 'locked' ? <Lock size={14} /> : String(n).padStart(2, '0')}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <Link to={l.to} className="ds-index-title">{l.title}</Link>
          {l.state === 'current' && <span className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>{l.note ?? 'In progress'}</span>}
          {label && l.state !== 'current' && <span className="sr-only">{label}</span>}
        </div>
        {l.summary && <p className="text-[14.5px] mt-1 leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{l.summary}</p>}
        {l.state === 'locked' && l.first && (
          // Above the row's stretched link so it stays clickable on its own.
          <p className="relative z-[1] text-[14px] mt-1.5" style={{ color: 'var(--ds-text-2)' }}>
            Learn first: <Link to={l.first.to} style={{ color: 'var(--ds-accent-text)' }}>{l.first.title}</Link>
          </p>
        )}
      </div>
      {(l.mins !== undefined || l.practice || l.tag) && (
        <span className="ds-index-meta">
          {l.tag}
          {l.practice ? <span className="ds-badge">{l.practice} practice</span> : null}
          {l.mins !== undefined && <span className="ds-num">{l.mins} min</span>}
        </span>
      )}
    </li>
  )
}
