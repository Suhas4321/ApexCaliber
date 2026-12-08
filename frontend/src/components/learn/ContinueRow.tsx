import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CitadelIcon } from '../CitadelIcon'
import Cover, { type CoverKind } from './Cover'

export interface ContinueItem {
  key: string
  to: string
  trackId: string
  trackName: string
  /** Where in the track, e.g. "Python for DSA · Lesson 4". */
  where: string
  title: string
  step: number
  steps: number
  /** Right-hand note beside the bar, e.g. "8 min left". Omitted when there is no honest number. */
  note?: string
  cover?: CoverKind
}

/** Lessons in progress, each with a cover so the topic is recognisable at a glance. The first one carries the action. */
export default function ContinueRow({ items, title = 'Continue learning' }: { items: ContinueItem[]; title?: string }) {
  return (
    <section className="mt-8" aria-labelledby="continue-h">
      <h2 id="continue-h" className="ds-display text-[20px] font-[650] mb-4">{title}</h2>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        {items.map((l, i) => {
          const first = i === 0
          return (
            <li key={l.key} className={first ? 'md:col-span-2 lg:col-span-1' : ''}>
              <Link to={l.to} className="ds-card-link group grid content-start h-full rounded-[var(--ds-radius-l)] border p-2 no-underline"
                style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)', background: 'var(--ds-surface)' }}>
                <Cover kind={l.cover} trackId={l.trackId} />
                <div className="px-2 pt-3.5 pb-2 grid gap-1">
                  <span className="flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                    <CitadelIcon id={l.trackId} size={14} />
                    {l.trackName} · {l.where}
                  </span>
                  <span className="font-[650] text-[17px] leading-snug">{l.title}</span>
                  <span className="mt-2.5 flex items-center gap-3">
                    <span className="ds-progress flex-1" role="progressbar" aria-valuenow={l.step} aria-valuemin={0} aria-valuemax={l.steps} aria-label={`${l.title}: ${l.step} of ${l.steps} done`}>
                      <span style={{ transform: `scaleX(${l.steps ? l.step / l.steps : 0})` }} />
                    </span>
                    {l.note && <span className="ds-num text-[13px] whitespace-nowrap" style={{ color: 'var(--ds-text-3)' }}>{l.note}</span>}
                  </span>
                  {first && (
                    <span className="ds-btn ds-btn--primary mt-3 justify-self-start">Continue <ArrowRight size={16} aria-hidden /></span>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
