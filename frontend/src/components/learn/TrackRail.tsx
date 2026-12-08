import type { CSSProperties } from 'react'

/** Progress through a whole track: a 1px hairline that fills once on load. */
export default function TrackRail({ fill }: { fill: number }) {
  const pct = Math.round(fill * 100)
  return (
    <div className="ds-rail mt-6" role="progressbar" aria-label="Progress through the track"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct}% of the track done`}>
      <span style={{ '--fill': fill } as CSSProperties} />
    </div>
  )
}
