import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CitadelIcon } from '../CitadelIcon'

export interface BoardTrack {
  id: string
  name: string
  done: number
  total: number
  /** Unit for the progress label read by screen readers, e.g. "lessons". */
  unit?: string
  next?: string
  to: string
}

/** Every track as a line on one board: how far along you are and the next station on each. */
export default function TrackBoard({ tracks, title = 'All tracks' }: { tracks: BoardTrack[]; title?: string }) {
  return (
    <section className="mt-10" aria-labelledby="tracks-h">
      <h2 id="tracks-h" className="ds-display text-[20px] font-[650] mb-4">{title}</h2>
      <ul className="ds-panel p-1.5 sm:p-2 grid">
        {tracks.map((t, i) => {
          const pct = t.total ? t.done / t.total : 0
          const color = 'var(--ds-accent)'
          return (
            <li key={t.id} className={i ? 'border-t' : ''} style={{ borderColor: 'var(--ds-line)' }}>
              <Link to={t.to} className="ds-row-link grid gap-x-5 gap-y-2.5 items-center px-3 py-3.5 rounded-[var(--ds-radius-m)] no-underline
                grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[200px_minmax(0,1fr)_64px_minmax(0,220px)_16px]" style={{ color: 'var(--ds-text)' }}>
                <span className="flex items-center gap-2.5 font-[600] text-[15.5px] min-w-0">
                  <CitadelIcon id={t.id} size={16} />
                  <span className="truncate">{t.name}</span>
                </span>
                <span className="ds-num text-[14px] md:order-3 text-right" style={{ color: 'var(--ds-text-2)' }}>{t.done}/{t.total}</span>
                {/* The line: travelled part thick in the accent, you-are-here station, the rest thin. */}
                <span className="relative h-4 col-span-2 md:col-span-1 md:order-2" role="progressbar" aria-valuenow={t.done} aria-valuemin={0} aria-valuemax={t.total} aria-label={`${t.name}: ${t.done} of ${t.total} ${t.unit ?? 'lessons'}`}>
                  <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full" style={{ background: 'var(--ds-line)' }} />
                  <span className="absolute left-0 top-1/2 h-[5px] -translate-y-1/2 rounded-full" style={{ width: `${pct * 100}%`, background: color }} />
                  <span className="absolute top-1/2 size-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${Math.max(pct * 100, 1)}%`, background: 'var(--ds-surface)', border: `3px solid ${t.done ? color : 'var(--ds-line-strong)'}` }} />
                </span>
                <span className="col-span-2 md:col-span-1 md:order-4 text-[14px] truncate" style={{ color: 'var(--ds-text-2)' }}>
                  {t.next ? <>{t.done ? 'Next' : 'Start'}: <span style={{ color: 'var(--ds-text)' }}>{t.next}</span></> : t.total && t.done >= t.total ? 'All done' : ''}
                </span>
                <ChevronRight size={16} className="hidden md:block md:order-5" style={{ color: 'var(--ds-text-3)' }} aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
