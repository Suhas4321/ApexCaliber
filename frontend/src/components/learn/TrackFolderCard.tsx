/**
 * Home track card (mockup v3, approved 8 Dec 2026): a folder whose tab names the stage, a dark code strip that peeks
 * out with the track's next step, and a glass front with icon, counts, title, blurb, progress bar and a round arrow.
 * The front links to the track; the strip links straight to the next step. Styles live in design/tokens.css (.ds-folder).
 */
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CitadelIcon } from '../CitadelIcon'

export interface TrackNextAction {
  verb: 'Start' | 'Continue' | 'Practice'
  label: string
  to: string
  note?: string
}

export interface TrackCellData {
  id: string
  iconId: string
  name: string
  tag: string
  blurb: string
  to: string
  lessonsDone: number
  lessonsTotal: number
  practiceDone: number
  practiceTotal: number
  unitLabel: 'practice' | 'topics'
  nextAction: TrackNextAction | null
}

export default function TrackFolderCard({ track, stage }: { track: TrackCellData; stage: string }) {
  const total = track.lessonsTotal + track.practiceTotal
  const done = track.lessonsDone + track.practiceDone
  const share = total > 0 ? Math.min(1, done / total) : 0
  const allDone = total > 0 && done >= total
  const next = track.nextAction

  return (
    <li className="ds-folder">
      <span className="ds-folder__tab" aria-hidden>
        {stage}
      </span>
      <span className="ds-folder__back" aria-hidden />

      {allDone ? (
        <span className="ds-folder__strip" data-zone="night">
          all done: <b>{track.lessonsTotal > 0 ? `${track.lessonsTotal} lessons` : `${track.practiceTotal} topics`}</b>
        </span>
      ) : next ? (
        <Link to={next.to} className="ds-folder__strip" data-zone="night" aria-label={`${next.verb}: ${next.label}`}>
          {next.verb.toLowerCase()}: <b>{next.label}</b>
          {next.note ? ` · ${next.note}` : null}
        </Link>
      ) : null}

      <div className="ds-folder__front ds-glass">
        <div className="flex items-start justify-between gap-3">
          <span className="ds-folder__icon" aria-hidden>
            <CitadelIcon id={track.iconId} size={20} />
          </span>
          <span className="ds-num text-[12.5px] leading-[1.4] text-right" style={{ color: 'var(--ds-text-2)' }}>
            {track.lessonsTotal > 0 && (
              <span className="block">
                {track.lessonsDone}/{track.lessonsTotal} lessons
              </span>
            )}
            {track.practiceTotal > 0 && (
              <span className="block">
                {track.practiceDone}/{track.practiceTotal} {track.unitLabel}
              </span>
            )}
          </span>
        </div>

        <h3 className="ds-display mt-3.5 text-[17px] leading-[1.2] font-[650]">
          <Link to={track.to} className="ds-folder__link no-underline" style={{ color: 'var(--ds-text)' }}>
            {track.name}
          </Link>
        </h3>
        <p className="mt-1.5 flex-1 text-[13.5px] leading-[1.5]" style={{ color: 'var(--ds-text-2)' }}>
          {track.blurb}
        </p>

        <div className="mt-3.5 flex items-center gap-3">
          <span
            className="flex-1 h-1 rounded-full overflow-hidden"
            style={{ background: 'color-mix(in srgb, var(--ds-text) 10%, transparent)' }}
            role="progressbar"
            aria-valuenow={done}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label={`${track.name}: ${done} of ${total} completed`}
          >
            <span className="block h-full origin-left rounded-full" style={{ background: 'var(--ds-accent)', transform: `scaleX(${share})` }} />
          </span>
          <span className="ds-folder__go" aria-hidden>
            <ArrowUpRight size={16} />
          </span>
        </div>
      </div>
    </li>
  )
}
