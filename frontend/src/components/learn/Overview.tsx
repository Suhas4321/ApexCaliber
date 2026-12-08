import { Award } from 'lucide-react'

export interface RadarTrack {
  id: string
  /** Short label around the radar. */
  label: string
  /** Full name for the screen-reader summary. */
  name: string
  done: number
  total: number
}

/** Overall progress, a few honest stats, rank, and the "skill shape" radar of every track. */
export default function Overview({ pct, stats, rank, tracks }: {
  pct: number
  stats: [string, string][]
  rank?: { name: string; note: string }
  tracks: RadarTrack[]
}) {
  return (
    <section className="ds-panel p-5 sm:p-6" aria-labelledby="overview-h">
      <h2 id="overview-h" className="ds-display text-[20px] font-[650]">Learning overview</h2>
      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.28fr)] md:items-center">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="ds-display ds-num text-[44px] leading-none font-[650]">{pct}%</span>
            <span className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>of all tracks</span>
          </p>
          <dl className="mt-5 grid">
            {stats.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 py-2 border-t text-[14px]" style={{ borderColor: 'var(--ds-line)' }}>
                <dt style={{ color: 'var(--ds-text-2)' }}>{k}</dt>
                <dd className="ds-num font-[600] whitespace-nowrap">{v}</dd>
              </div>
            ))}
          </dl>
          {/* Rank sits in the same row rhythm as the stats above, not in a box of its own. */}
          {rank && (
            <p className="flex items-center gap-2 py-2 border-t text-[14px]" style={{ borderColor: 'var(--ds-line)' }}>
              <Award size={15} className="shrink-0" style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
              <span><span className="font-[650]" style={{ color: 'var(--ds-accent-text)' }}>{rank.name}</span><span style={{ color: 'var(--ds-text-2)' }}> · {rank.note}</span></span>
            </p>
          )}
        </div>
        <SkillShape tracks={tracks} />
      </div>
    </section>
  )
}

/** Radar of the tracks. Rings at 25/50/75/100% done. Expanded margins prevent radial label clipping at all widths. */
export function SkillShape({ tracks }: { tracks: RadarTrack[] }) {
  const cx = 240, cy = 160, R = 86
  const n = Math.max(1, tracks.length)
  const pt = (i: number, r: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  }
  const share = (t: RadarTrack) => (t.total ? t.done / t.total : 0)
  const ring = (f: number) => tracks.map((_, i) => pt(i, R * f).join(',')).join(' ')
  const shape = tracks.map((t, i) => pt(i, R * Math.max(0.04, share(t))))
  const summary = tracks.map((t) => `${t.name} ${Math.round(share(t) * 100)}%`).join(', ')
  return (
    <figure className="m-0 min-w-0">
      <svg viewBox="0 0 480 320" className="w-full h-auto max-w-[480px] mx-auto block" role="img" aria-label={`Progress by track: ${summary}`}>
        <defs>
          <radialGradient id="skill-fill" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="var(--ds-accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--ds-accent)" stopOpacity="0.12" />
          </radialGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill="none" stroke="var(--ds-line)" strokeWidth="1" />)}
        {tracks.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--ds-line)" strokeWidth="1" /> })}
        <polygon points={shape.map((p) => p.join(',')).join(' ')} fill="url(#skill-fill)" stroke="var(--ds-accent)" strokeWidth="2" strokeLinejoin="round" />
        {shape.map(([x, y], i) => {
          const t = tracks[i]
          const pct = Math.round(share(t) * 100)
          return (
            <circle key={t.id} cx={x} cy={y} r="4.5" fill="var(--ds-accent)" stroke="var(--ds-surface)" strokeWidth="2">
              <title>{`${t.name}: ${t.done}/${t.total} (${pct}%)`}</title>
            </circle>
          )
        })}
        {tracks.map((t, i) => {
          const [x, y] = pt(i, R + 18)
          const dx = x - cx
          const dy = y - cy
          const anchor = Math.abs(dx) < 10 ? 'middle' : dx > 0 ? 'start' : 'end'
          const baselineY = Math.abs(dy) < 12 ? y + 4 : dy > 0 ? y + 11 : y - 3
          return (
            <text key={t.id} x={x} y={baselineY} textAnchor={anchor} fontSize="15.5" fontWeight="500" fill="var(--ds-text-2)">
              {t.label}
              <title>{`${t.name}: ${t.done}/${t.total}`}</title>
            </text>
          )
        })}
      </svg>
    </figure>
  )
}
