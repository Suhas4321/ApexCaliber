/**
 * Home intro (owner-approved copy, 8 Dec 2026): a two-line heading, one paragraph on what ApexCaliber is for,
 * and the Storyset developer illustration on the right (above the text on phones).
 * The welcome line keeps the two live signals the old header carried: reviews due today and a stats retry.
 */
import { RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import developerArt from '../../assets/illustrations/developer-activity.svg?raw'

export default function HomeIntro({ name, started, reviewsDue, statsError, onRetryStats }: {
  name?: string
  started: boolean
  reviewsDue: number
  statsError: boolean
  onRetryStats: () => void
}) {
  return (
    <header className="relative isolate">
      <div className="ds-sky" aria-hidden><span /><span /><span /><span /></div>
      <div className="mx-auto max-w-[1200px] px-[var(--shell-px)] pt-6 sm:pt-12 pb-8 grid gap-2 md:gap-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:items-center">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>
            <span>
              {started ? 'Welcome back' : 'Welcome'}
              {name ? <>, <b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{name}</b></> : null}.
            </span>
            {reviewsDue > 0 && (
              <Link to="/practice?status=review_due" className="font-[600] no-underline hover:underline" style={{ color: 'var(--ds-warning)' }}>
                <span className="ds-num">{reviewsDue}</span> due for review today
              </Link>
            )}
            {statsError && (
              <button type="button" onClick={onRetryStats} className="inline-flex items-center gap-1 font-[500] hover:underline min-h-[44px] sm:min-h-0" style={{ color: 'var(--ds-danger)' }}>
                <RefreshCw size={13} aria-hidden /> Retry stats
              </button>
            )}
          </p>
          <h1 className="ds-display mt-4 text-[32px] md:text-[40px] xl:text-[46px] leading-[1.08] font-[650] tracking-[-0.028em] [text-wrap:balance]">
            Learn engineering the way it was meant to be understood.
            <span className="block mt-1.5" style={{ color: 'var(--ds-display-accent)' }}>From first concepts to real-world systems.</span>
          </h1>
          <p className="mt-5 max-w-[58ch] text-[16px] sm:text-[17px] leading-[1.65] [text-wrap:pretty]" style={{ color: 'var(--ds-text-2)' }}>
            Move past exam definitions and blind coding questions. Learn each idea through real examples, working code and
            practice, whether you&rsquo;re starting from scratch or upskilling in design patterns and system design. Every step
            brings you closer to your highest caliber.
          </p>
        </div>
        <div
          className="order-first md:order-none mx-auto w-full max-w-[260px] md:max-w-[400px] [&>svg]:block [&>svg]:w-full [&>svg]:h-auto"
          aria-hidden
          dangerouslySetInnerHTML={{ __html: developerArt }}
        />
      </div>
    </header>
  )
}
