/**
 * Home track card (cards v4, option B, approved 8 Dec 2026; reference: 21st.dev glass-blog-card by moumensoliman,
 * colours dropped). A quiet thumbnail (icon tile, large cropped outline icon, stage chip) above the title, blurb,
 * counts with a progress bar, and the track's next step. The title links to the track; the footer links to the next step.
 * Styles live in design/tokens.css (.ds-track-card).
 */
import { ArrowRight, Check } from 'lucide-react'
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

export default function TrackCard({ track, stage }: { track: TrackCellData; stage: string }) {
  const total = track.lessonsTotal + track.practiceTotal
  const done = track.lessonsDone + track.practiceDone
  const share = total > 0 ? Math.min(1, done / total) : 0
  const allDone = total > 0 && done >= total
  const next = track.nextAction
  const counts = [
    track.lessonsTotal > 0 ? `${track.lessonsDone}/${track.lessonsTotal} lessons` : '',
    track.practiceTotal > 0 ? `${track.practiceDone}/${track.practiceTotal} ${track.unitLabel}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="ds-track-card">
      <div className="ds-track-card__thumb" aria-hidden>
        <span className="ds-track-card__tile">
          <CitadelIcon id={track.iconId} size={22} />
        </span>
        <span className="ds-track-card__art">
          <CitadelIcon id={track.iconId} size={190} strokeWidth={1} />
        </span>
        <span className="ds-track-card__chip">{stage}</span>
      </div>

      <div className="flex flex-1 flex-col px-[22px] pt-5 pb-2">
        <h3 className="ds-display text-[21px] leading-[1.2] font-[650] tracking-[-0.01em]">
          <Link to={track.to} className="ds-track-card__link no-underline" style={{ color: 'var(--ds-text)' }}>
            {track.name}
          </Link>
        </h3>
        <p className="mt-1.5 flex-1 text-[15px] leading-[1.55]" style={{ color: 'var(--ds-text-2)' }}>
          {track.blurb}
        </p>

        <div className="mt-4 flex items-center gap-3.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
          <span className="ds-num shrink-0">{counts}</span>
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
        </div>

        <div className="mt-3.5 border-t" style={{ borderColor: 'var(--ds-line)' }}>
          {allDone ? (
            <span className="flex items-center gap-1.5 min-h-[48px] text-[14px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>
              <Check size={15} aria-hidden /> All done
            </span>
          ) : (
            <Link
              to={next?.to ?? track.to}
              className="ds-track-card__next relative z-[1] flex items-center justify-between gap-3 min-h-[48px] text-[14px] font-[550] no-underline"
              style={{ color: 'var(--ds-text)' }}
            >
              <span className="truncate min-w-0">
                {next ? (
                  <>
                    <span style={{ color: 'var(--ds-text-2)', fontWeight: 500 }}>{next.verb}: </span>
                    {next.label}
                    {next.note ? (
                      <span className="ml-2 text-[12.5px] font-normal" style={{ color: 'var(--ds-text-3)' }}>
                        ({next.note})
                      </span>
                    ) : null}
                  </>
                ) : (
                  'Explore track'
                )}
              </span>
              <ArrowRight size={16} className="ds-track-card__arrow shrink-0" style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </li>
  )
}
