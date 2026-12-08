/**
 * Home track card (cards v6, option B, approved 8 Dec 2026). A muted Storyset illustration of the track's subject
 * sits in a quiet thumbnail above the title, a two-line blurb, one progress line, and the track's next step.
 * The title links to the track; the footer links to the next step. Phones lay the card out sideways.
 * Art loads lazily per card (one SVG per track, recoloured through --ds-ill-* tokens).
 * Styles live in design/tokens.css (.ds-track-card).
 */
import { useEffect, useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { Link } from 'react-router-dom'

const ART = import.meta.glob<string>('../../assets/illustrations/tracks/*.svg', { query: '?raw', import: 'default' })

function useTrackArt(id: string): string | null {
  const [svg, setSvg] = useState<string | null>(null)
  useEffect(() => {
    const load = ART[`../../assets/illustrations/tracks/${id}.svg`]
    if (!load) return
    let alive = true
    load().then((raw) => {
      if (alive) setSvg(raw)
    }, () => {})
    return () => {
      alive = false
    }
  }, [id])
  return svg
}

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

export default function TrackCard({ track }: { track: TrackCellData }) {
  const art = useTrackArt(track.id)
  const total = track.lessonsTotal + track.practiceTotal
  const done = track.lessonsDone + track.practiceDone
  const share = total > 0 ? Math.min(1, done / total) : 0
  const allDone = total > 0 && done >= total
  const next = track.nextAction
  const progressLabel = done === 0 ? 'Not started' : `${Math.round(share * 100)}% · ${done} of ${total} done`

  return (
    <li className="ds-track-card">
      <div className="ds-track-card__thumb" aria-hidden>
        {art ? <span className="ds-track-card__art" dangerouslySetInnerHTML={{ __html: art }} /> : null}
      </div>

      <div className="ds-track-card__body flex flex-1 flex-col min-w-0 px-4 pt-3.5 pb-1">
        <h3 className="ds-display text-[17px] leading-[1.25] font-[650] tracking-[-0.01em]">
          <Link to={track.to} className="ds-track-card__link no-underline" style={{ color: 'var(--ds-text)' }}>
            {track.name}
          </Link>
        </h3>
        <p className="mt-1 flex-1 line-clamp-2 text-[13.5px] leading-[1.5]" style={{ color: 'var(--ds-text-2)' }}>
          {track.blurb}
        </p>

        <div className="mt-3 flex items-center gap-2.5 text-[12.5px]" style={{ color: 'var(--ds-text-2)' }}>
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
          <span className="ds-num shrink-0">{progressLabel}</span>
        </div>

        <div className="mt-2.5 border-t" style={{ borderColor: 'var(--ds-line)' }}>
          {allDone ? (
            <span className="flex items-center gap-1.5 min-h-[44px] text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>
              <Check size={15} aria-hidden /> All done
            </span>
          ) : (
            <Link
              to={next?.to ?? track.to}
              className="ds-track-card__next relative z-[1] flex items-center justify-between gap-3 min-h-[44px] text-[13px] font-[550] no-underline"
              style={{ color: 'var(--ds-text)' }}
            >
              <span className="truncate min-w-0">
                {next ? (
                  <>
                    <span style={{ color: 'var(--ds-text-2)', fontWeight: 500 }}>{next.verb}: </span>
                    {next.label}
                    {next.note ? (
                      <span className="ml-2 text-[12px] font-normal" style={{ color: 'var(--ds-text-3)' }}>
                        ({next.note})
                      </span>
                    ) : null}
                  </>
                ) : (
                  'Explore track'
                )}
              </span>
              <ArrowRight size={15} className="ds-track-card__arrow shrink-0" style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </li>
  )
}
