import { Check } from 'lucide-react'
import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'

export interface RailModule {
  title: string
  to: string
  done?: boolean
}

const two = (n: number) => String(n).padStart(2, '0')

/**
 * Where you are in a track: a 1px rail for overall progress, then every module in one scrollable strip.
 * Replaces the 13-dot line: labels stay full size and the strip scrolls instead of squeezing.
 */
export default function TrackRail({ modules, current, lessonsDone, lessonsTotal }: {
  modules: RailModule[]
  /** Index of the module you are on. */
  current: number
  /** Lessons done / total in the current module. */
  lessonsDone: number
  lessonsTotal: number
}) {
  const strip = useRef<HTMLElement>(null)
  // Earlier modules count as travelled; the current one counts by its lessons.
  const fill = modules.length ? (current + (lessonsTotal ? lessonsDone / lessonsTotal : 0)) / modules.length : 0

  useEffect(() => {
    const nav = strip.current
    const here = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    // Horizontal only: never move the page.
    if (nav && here) nav.scrollLeft = Math.max(0, here.offsetLeft - nav.offsetLeft - 16)
  }, [current])

  return (
    <section className="mt-9" aria-label="Track progress">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13.5px]">
        <span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>
          Module {two(current + 1)} <span style={{ color: 'var(--ds-text-3)' }}>/ {two(modules.length)}</span>
        </span>
        <span className="ds-num" style={{ color: 'var(--ds-text-2)' }}>{lessonsDone} of {lessonsTotal} lessons done in this module</span>
      </div>
      <div className="ds-rail mt-3" role="progressbar" aria-label="Progress through the track"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fill * 100)}>
        <span style={{ '--fill': fill } as CSSProperties} />
      </div>
      <nav ref={strip} aria-label="Modules" className="ds-strip ds-scroll-quiet mt-4">
        {modules.map((m, i) => (
          <Link key={`${m.title}-${i}`} to={m.to} aria-current={i === current ? 'page' : undefined}>
            <b>{two(i + 1)}</b>{m.title}
            {m.done && <Check size={14} style={{ color: 'var(--ds-accent-text)' }} aria-label="done" />}
          </Link>
        ))}
      </nav>
    </section>
  )
}
