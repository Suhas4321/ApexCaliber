import { CitadelIcon } from '../CitadelIcon'

export type CoverKind = 'split' | 'btree' | 'threads'

/**
 * Lesson covers: one bold, simple motif per topic on a soft tint of the accent (decision #21: one colour).
 * Same height on every card, few shapes, almost no text: recognisable at a glance in both themes.
 */
export default function Cover({ kind, trackId }: { kind?: CoverKind; trackId?: string }) {
  const c = 'var(--ds-accent)'
  const soft = `color-mix(in srgb, ${c} 22%, var(--ds-surface))`
  const paper = 'var(--ds-surface)'
  return (
    <div className="h-[168px] rounded-[var(--ds-radius-m)] grid place-items-center overflow-hidden" aria-hidden
      style={{ background: `color-mix(in srgb, ${c} 11%, var(--ds-surface))` }}>
      {!kind && trackId && <span style={{ color: c }}><CitadelIcon id={trackId} size={56} /></span>}
      {kind && <svg viewBox="0 0 240 120" className="h-[120px] w-auto">
        {kind === 'split' && (
          <g>
            {/* One string, cut into three pieces. */}
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${18 + i * 72} 34)`}>
                <rect width="60" height="52" rx="14" fill={c} />
                <text x="30" y="34" textAnchor="middle" fontSize="22" fontWeight="650" fill={paper} style={{ fontFamily: 'var(--ds-font-mono)' }}>
                  {['a', 'b', 'c'][i]}
                </text>
              </g>
            ))}
            {[0, 1].map((i) => <rect key={i} x={84 + i * 72} y="28" width="2" height="64" rx="1" fill={c} opacity="0.45" />)}
          </g>
        )}
        {kind === 'btree' && (
          <g strokeLinecap="round">
            {/* Root and three children; the highlighted path is the lookup. */}
            <path d="M120 34 L52 86 M120 34 L188 86" stroke={soft} strokeWidth="5" />
            <path d="M120 34 L120 86" stroke={c} strokeWidth="5" />
            <rect x="92" y="14" width="56" height="34" rx="11" fill={c} />
            <rect x="24" y="72" width="56" height="34" rx="11" fill={soft} />
            <rect x="92" y="72" width="56" height="34" rx="11" fill={c} />
            <rect x="160" y="72" width="56" height="34" rx="11" fill={soft} />
          </g>
        )}
        {kind === 'threads' && (
          <g>
            {/* One process, three threads taking turns. */}
            <rect x="14" y="10" width="212" height="100" rx="18" fill="none" stroke={c} strokeWidth="3" opacity="0.5" />
            {[[30, 70, 130, 60], [72, 54, 190, 22], [40, 26, 150, 56]].map(([x1, w1, x2, w2], i) => (
              <g key={i}>
                <rect x="30" y={30 + i * 26} width="180" height="10" rx="5" fill={soft} />
                <rect x={x1} y={30 + i * 26} width={w1} height="10" rx="5" fill={c} />
                <rect x={x2} y={30 + i * 26} width={w2} height="10" rx="5" fill={c} />
              </g>
            ))}
          </g>
        )}
      </svg>}
    </div>
  )
}
