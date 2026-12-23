import { Robot } from './Inside'
import SystemPartArt, { type SystemPartType } from './SystemParts'
import { C, F, lerp, mix } from './theme'

// Pieces, places and wires of the app's "Building blocks" picture (lib/systemDesignCourse.ts).
const X = [80, 230, 385, 540, 695, 850]
const Y = [15, 150, 285]
type P = { key: string; label: string; art: SystemPartType; at: [number, number]; crowd?: boolean }
const part = (key: string, label: string, art: SystemPartType, c: number, r: number, crowd = false): P => ({ key, label, art, at: [X[c], Y[r]], crowd })
export const PARTS: P[] = [
  part('phone', 'Customers', 'phone', 0, 1, true), part('server1', 'Server 1', 'server', 2, 1), part('database', 'Database', 'database', 4, 1),
  part('balancer', 'Load balancer', 'balancer', 1, 1), part('server2', 'Server 2', 'server', 2, 2), part('cache', 'Cache', 'cache', 3, 0),
  part('copy', 'Copy', 'database', 5, 1), part('split', 'Second part', 'database', 4, 0), part('queue', 'Queue', 'queue', 3, 2),
  part('worker', 'Worker', 'worker', 4, 2), part('cdn', 'CDN', 'edge', 1, 0), part('storage', 'Photos', 'storage', 2, 0),
  part('kitchen', 'Kitchen screen', 'laptop', 0, 2), part('others', 'Other companies', 'service', 5, 2),
]
const WIRES = [['phone', 'balancer'], ['balancer', 'server1'], ['balancer', 'server2'], ['server1', 'database'], ['server2', 'database'], ['server1', 'cache'], ['database', 'copy'],
  ['database', 'split'], ['server2', 'queue'], ['queue', 'worker'], ['phone', 'cdn'], ['cdn', 'storage'], ['kitchen', 'balancer'], ['worker', 'others']]

function wirePath([ax, ay]: [number, number], [bx, by]: [number, number]) {
  const y1 = ay + 42, y2 = by + 42
  if (ax === bx) return ay < by ? `M${ax} ${ay + 102}V${by + 8}` : `M${ax} ${ay + 6}V${by + 102}`
  const side = bx > ax ? 1 : -1, x1 = ax + side * 47, x2 = bx - side * 47
  if (ay === by) return `M${x1} ${y1}H${x2}`
  const mid = (x1 + x2) / 2, lean = by > ay ? 9 : -9
  return `M${x1} ${y1 + lean}C${mid} ${y1 + lean} ${mid} ${y2} ${x2} ${y2}`
}

/** The nine lessons of this part; each one puts its pieces on the table (same order as in the app). */
export const LESSONS = [['phone', 'server1', 'database'], ['balancer', 'server2'], ['cache'], ['copy'], ['split'], ['queue', 'worker'], ['cdn', 'storage'], ['kitchen'], ['others']]

/** The AI helper is the film's own piece, above the customers; it is not in the app's picture. */
export const HELPER: [number, number] = [80, 15]
export const placeOf = (key: string) => PARTS.find((q) => q.key === key)!.at

/** on[key]: 0 a shadow, 1 on the table, between = the piece is landing. pulse = 0..1, one request running through the shop. */
export function Shop({ on, pulse, helper, x, y, width }: { on: Record<string, number>; pulse: number; helper: number; x: number; y: number; width: number }) {
  const at = Object.fromEntries(PARTS.map((p) => [p.key, p.at]))
  const v = (k: string) => on[k] ?? 0
  const route = ['phone', 'balancer', 'server2', 'database', 'copy']
  const leg = pulse * (route.length - 1), li = Math.min(route.length - 2, Math.floor(leg))
  // Before the load balancer the customers talk to Server 1 directly.
  const direct = Math.min(v('phone'), v('server1')) * (1 - Math.min(1, v('balancer') * 2))
  return (
    <svg className="shop" viewBox="0 -33 930 434" width={width} style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }}>
      <defs><linearGradient id="drum"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient></defs>
      {direct > 0 && <path d="M124 180Q232.500 104 351 174" fill="none" stroke="#8aa396" strokeWidth={2.2} strokeLinecap="round" pathLength={1} strokeDasharray={`${direct} 2`} />}
      {WIRES.map(([a, b]) => {
        const t = Math.min(v(a), v(b)), d = wirePath(at[a], at[b])
        return (
          <g key={a + b} fill="none" strokeLinecap="round">
            {t < 1 && <path d={d} stroke="#4a5851" strokeWidth={2.5} strokeDasharray="1 8" />}
            {t > 0.02 && <path d={d} stroke={mix('#5fe0a6', '#8aa396', Math.max(0, t * 3 - 2))} strokeWidth={lerp(3.4, 2.2, t)} pathLength={1} strokeDasharray={`${t} 2`} />}
          </g>
        )
      })}
      {pulse > 0 && pulse < 1 && (
        <path d={wirePath(at[route[li]], at[route[li + 1]])} fill="none" stroke={C.accent} strokeWidth={4.5} strokeLinecap="round" pathLength={1}
          strokeDasharray={`${Math.min(0.34, leg - li, 1 - (leg - li) + 0.02)} 2`} strokeDashoffset={-Math.max(0, leg - li - 0.34)} />
      )}
      {helper > 0 && (
        <g data-lit>
          <path d={`M80 ${HELPER[1] + 102}V158`} stroke="#5fe0a6" strokeWidth={2.4} strokeLinecap="round" pathLength={1} strokeDasharray={`${helper} 2`} />
          <ellipse cx={80} cy={86} rx={46} ry={9} fill="#5fe0a6" opacity={0.32 * helper + 0.5 * Math.sin(helper * Math.PI)} />
          <g opacity={Math.min(1, helper * 2)} transform={`translate(0 ${-34 * (1 - helper)})`}><Robot x={80} y={54} k={0.6} /></g>
          <text x={80} y={HELPER[1] + 91} textAnchor="middle" dominantBaseline="central" style={{ font: `600 15.5px ${F.text}` }} fill="#e6eee9" opacity={helper}>AI helper</text>
        </g>
      )}
      {PARTS.map((p) => {
        const t = v(p.key), [cx, cy] = p.at, flash = Math.sin(Math.min(1, t) * Math.PI)
        return (
          <g key={p.key} data-lit={t > 0.5 || undefined}>
            <g transform={`translate(${cx - 48} ${cy})`}>
              <ellipse cx={48} cy={71} rx={46} ry={9} fill={mix('#050706', '#5fe0a6', Math.min(1, t * 1.5))} opacity={lerp(0.55, 0.32, t) + 0.5 * flash} />
              <g opacity={lerp(0.26, 1, Math.min(1, t * 1.8))} transform={`translate(0 ${t > 0 ? -30 * (1 - t) : 0})`}>
                <SystemPartArt type={p.art} state="ok" fill={3} crowd={p.crowd} shade="drum" />
              </g>
            </g>
            <text x={cx} y={cy + 91} textAnchor="middle" dominantBaseline="central" style={{ font: `600 15.5px ${F.text}` }} fill={mix('#93a39a', '#e6eee9', Math.min(1, t * 1.5))}>{p.label}</text>
          </g>
        )
      })}
    </svg>
  )
}
