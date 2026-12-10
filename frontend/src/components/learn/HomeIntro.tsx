/**
 * Home intro (8 Dec 2026): greeting, a short heading and one line on what ApexCaliber is for, then the continue line
 * (children), with the Storyset developer illustration on the right (above the text on phones).
 * The quiet live signals sit under the continue line: reviews due today, a stats retry, and the skip link for
 * new learners.
 */
import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import developerArt from '../../assets/illustrations/developer-activity.svg?raw'

export default function HomeIntro({ name, started, reviewsDue, statsError, onRetryStats, children }: {
  name?: string
  started: boolean
  reviewsDue: number
  statsError: boolean
  onRetryStats: () => void
  /** The continue line. */
  children?: ReactNode
}) {
  return (
    <header className="relative isolate">
      <div className="ds-sky" aria-hidden><span /><span /><span /><span /></div>
      <div className="mx-auto max-w-7xl px-[var(--shell-px)] pt-10 sm:pt-16 pb-6 grid gap-6 md:gap-12 md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)] md:items-center">
        <div className="min-w-0">
          <p className="ds-home-eyebrow flex items-center gap-3">
            <span className="h-px w-8 shrink-0" style={{ background: 'var(--ds-accent)' }} aria-hidden />
            <span className="truncate">
              {started ? 'Welcome back' : 'Welcome'}
              {name ? <>, <b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{name}</b></> : null}
            </span>
          </p>
          <h1 className="ds-display mt-7 max-w-[17ch] text-[36px] sm:text-[48px] xl:text-[56px] leading-[1.03] font-[650] tracking-[-0.035em] [text-wrap:balance]">
            Learn engineering the way it was{' '}
            <span style={{ color: 'var(--ds-display-accent)' }}>meant to be understood.</span>
          </h1>
          <p className="mt-6 max-w-[48ch] text-[16px] sm:text-[18px] leading-[1.6] [text-wrap:pretty]" style={{ color: 'var(--ds-text-2)' }}>
            From first concepts to real-world systems, through real examples, working code and practice.
          </p>

          {children && <div className="mt-9">{children}</div>}

          {(!started || reviewsDue > 0 || statsError) && (
            <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
              {!started && (
                <Link to="/tracks/dsa" className="inline-flex items-center min-h-[44px] sm:min-h-[32px] font-[550] no-underline hover:underline" style={{ color: 'var(--ds-text-2)' }}>
                  Already know Python? Skip to practice →
                </Link>
              )}
              {reviewsDue > 0 && (
                <Link to="/practice?status=review_due" className="inline-flex items-center min-h-[44px] sm:min-h-[32px] font-[600] no-underline hover:underline" style={{ color: 'var(--ds-warning)' }}>
                  <span className="ds-num">{reviewsDue}</span>&nbsp;due for review today
                </Link>
              )}
              {statsError && (
                <button type="button" onClick={onRetryStats} className="inline-flex items-center gap-1 font-[500] hover:underline min-h-[44px] sm:min-h-[32px]" style={{ color: 'var(--ds-danger)' }}>
                  <RefreshCw size={13} aria-hidden /> Retry stats
                </button>
              )}
            </p>
          )}
        </div>
        <div
          className="order-first md:order-none mx-auto w-full max-w-[240px] md:max-w-[400px] [&>svg]:block [&>svg]:w-full [&>svg]:h-auto"
          aria-hidden
          dangerouslySetInnerHTML={{ __html: developerArt }}
        />
      </div>
    </header>
  )
}
