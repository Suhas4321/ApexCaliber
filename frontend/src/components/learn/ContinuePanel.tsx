/**
 * Home continue line (8 Dec 2026, owner direction): a single small pill under the intro text with the next thing to
 * do. Replaces the large continue card; the intro keeps its illustration on the right.
 */
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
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

/** One quiet line under the Home intro: where you stopped, the item, its progress, and an arrow. */
export default function ContinuePanel({ item, started }: { item: FocusItem; started: boolean }) {
  return (
    <Link
      to={item.to}
      aria-label={`${started ? 'Continue' : 'Start'}: ${item.trackName}, ${item.title}, ${item.progressText}`}
      className="ds-continue-line group inline-flex max-w-full min-w-0 items-center gap-3 min-h-[48px] pl-2 pr-4 rounded-full border no-underline"
    >
      <span
        className="grid shrink-0 place-items-center size-8 rounded-full"
        style={{ background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }}
        aria-hidden
      >
        <CitadelIcon id={item.iconId} size={15} />
      </span>
      <span className="truncate min-w-0 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
        {started ? 'Continue' : 'Start here'}: <b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{item.title}</b>
        <span className="hidden sm:inline"> · {item.trackName}</span>
      </span>
      <span className="hidden sm:inline shrink-0 text-[13px] ds-num" style={{ color: 'var(--ds-text-3)' }}>{item.progressText}</span>
      <ArrowRight size={16} className="shrink-0 transition-transform duration-150 ease-out group-hover:translate-x-[3px]" style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
    </Link>
  )
}
