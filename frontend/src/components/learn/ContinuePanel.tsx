/**
 * Home continue panel (mockup v3, approved 8 Dec 2026): one glass panel under the intro with the next thing to do,
 * a step bar built from real progress, one primary action, and up to two other items in progress.
 * The step bar shows named stages when there are a few (practice), plain segments for a module's lessons,
 * and a single bar when there are too many to draw (System Design topics).
 * New learners (nothing started) get the Storyset amico illustration beside the panel from 1280px up.
 */
import { ArrowRight, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import amicoArt from '../../assets/illustrations/developer-activity-amico.svg?raw'
import { CitadelIcon } from '../CitadelIcon'

export interface FocusStage {
  label: string
  done: boolean
}

export interface FocusItem {
  key: string
  to: string
  trackId: string
  iconId: string
  trackName: string
  where: string
  title: string
  step: number
  steps: number
  progressText: string
  /** Per-stage state when the stages are known (practice steps, a module's lessons). */
  stages?: FocusStage[]
  /** Whether the stage labels are short enough to print under the bar. */
  labelStages?: boolean
  stepCue?: string
  summary?: string
  ctaLabel: string
}

const MAX_SEGMENTS = 12

export default function ContinuePanel({ item, others, started }: { item: FocusItem; others: FocusItem[]; started: boolean }) {
  return (
    <section aria-labelledby="focus-heading" className="mx-auto max-w-[1200px] px-[var(--shell-px)]">
      <div className="ds-glass rounded-[20px] p-4 sm:p-6">
        <div className={started ? undefined : 'xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,240px)] xl:items-center xl:gap-8'}>
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[13px]" style={{ color: 'var(--ds-text-3)' }}>
              <span id="focus-heading">{started ? 'Pick up where you stopped' : 'Start here'}</span>
              {item.stepCue && <span style={{ color: 'var(--ds-text-2)' }}>{item.stepCue}</span>}
            </p>

            <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4">
              <span
                className="grid place-items-center size-11 rounded-[12px] border"
                style={{ background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)', borderColor: 'color-mix(in srgb, var(--ds-accent) 30%, transparent)' }}
                aria-hidden
              >
                <CitadelIcon id={item.iconId} size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] truncate" style={{ color: 'var(--ds-text-2)' }}>
                  {item.trackName} · {item.where}
                </p>
                <h2 className="ds-display mt-0.5 text-[21px] sm:text-[24px] leading-[1.15] font-[650]" style={{ color: 'var(--ds-text)' }}>
                  {item.title}
                </h2>
                {item.summary && (
                  <p className="mt-1 text-[14px] leading-[1.5] line-clamp-1 max-w-[70ch]" style={{ color: 'var(--ds-text-2)' }}>
                    {item.summary}
                  </p>
                )}
              </div>
              <Link to={item.to} className="ds-btn ds-btn--primary col-span-2 sm:col-span-1 min-h-[46px] px-5 rounded-[12px] no-underline">
                {item.ctaLabel} <ArrowRight size={17} aria-hidden />
              </Link>
            </div>

            <StepBar item={item} />

            {!started && (
              <Link to="/tracks/dsa" className="mt-3 inline-flex items-center min-h-[44px] text-[13.5px] font-[550] no-underline hover:underline" style={{ color: 'var(--ds-text-2)' }}>
                Already know Python? Skip to practice →
              </Link>
            )}
          </div>
          {!started && (
            <div
              className="hidden xl:block [&>svg]:block [&>svg]:w-full [&>svg]:h-auto"
              aria-hidden
              dangerouslySetInnerHTML={{ __html: amicoArt }}
            />
          )}
        </div>

        {others.length > 0 && (
          <div className="mt-5 pt-3 border-t grid gap-1 sm:grid-cols-2 sm:gap-6" style={{ borderColor: 'var(--ds-line)' }}>
            {others.map((o) => (
              <Link
                key={o.key}
                to={o.to}
                className="ds-row-link group flex items-center justify-between gap-3 px-2 -mx-2 rounded-[8px] no-underline min-h-[44px]"
                style={{ color: 'var(--ds-text)' }}
              >
                <span className="flex items-center gap-2.5 min-w-0 text-[14px]">
                  <span className="shrink-0" style={{ color: 'var(--ds-text-3)' }}><CitadelIcon id={o.iconId} size={16} /></span>
                  <span className="shrink-0" style={{ color: 'var(--ds-text-2)' }}>{o.trackName}</span>
                  <span className="truncate font-[550]">{o.title}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0 text-[13px] ds-num" style={{ color: 'var(--ds-text-3)' }}>
                  {o.progressText}
                  <ArrowRight size={14} className="transition-transform duration-150 ease-out group-hover:translate-x-[3px]" style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function StepBar({ item }: { item: FocusItem }) {
  const track = 'color-mix(in srgb, var(--ds-text) 12%, transparent)'
  const label = `${item.title}: ${item.progressText}`
  const stages = item.stages && item.stages.length <= MAX_SEGMENTS ? item.stages : null

  if (!stages) {
    const share = item.steps ? item.step / item.steps : 0
    return (
      <div className="mt-5 flex items-center gap-3">
        <span className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: track }} role="progressbar" aria-valuenow={item.step} aria-valuemin={0} aria-valuemax={item.steps} aria-label={label}>
          <span className="block h-full origin-left rounded-full" style={{ background: 'var(--ds-accent)', transform: `scaleX(${share})` }} />
        </span>
        <span className="text-[13px] ds-num shrink-0" style={{ color: 'var(--ds-text-2)' }}>{item.progressText}</span>
      </div>
    )
  }

  const current = stages.findIndex((s) => !s.done)
  return (
    <div className="mt-5" role="progressbar" aria-valuenow={item.step} aria-valuemin={0} aria-valuemax={item.steps} aria-label={label}>
      <div className="flex items-center gap-3">
        <ol className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
          {stages.map((s, i) => (
            <li key={`${s.label}-${i}`} className="grid gap-2 min-w-0">
              <span
                className="h-1 rounded-full"
                style={{
                  background: s.done
                    ? 'var(--ds-accent)'
                    : i === current
                      ? 'color-mix(in srgb, var(--ds-accent) 35%, transparent)'
                      : track,
                }}
              />
              {item.labelStages && (
                <span
                  className="inline-flex items-center gap-1 text-[12.5px] truncate"
                  style={{ color: s.done ? 'var(--ds-accent-text)' : i === current ? 'var(--ds-text)' : 'var(--ds-text-3)', fontWeight: i === current ? 600 : 450 }}
                >
                  {s.done && <Check size={13} aria-hidden />}{s.label}
                </span>
              )}
            </li>
          ))}
        </ol>
        {!item.labelStages && <span className="text-[13px] ds-num shrink-0" style={{ color: 'var(--ds-text-2)' }}>{item.progressText}</span>}
      </div>
    </div>
  )
}
