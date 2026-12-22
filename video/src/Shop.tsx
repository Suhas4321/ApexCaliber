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

/** The shop picture is this large in the film; `toSvg` turns a film place into a place in the drawing. */
const VIEW = { x: 110, y: 30, k: 1700 / 930 }
/** Where the balancer drawing sits on its track card: left 712, top 90, 2.125 film pixels per unit. */
const ON_CARD = { x: (712 - VIEW.x) / VIEW.k, y: (90 - VIEW.y) / VIEW.k, k: 2.125 / VIEW.k }
export const wireEnd = (key: string, side: 1 | -1) => { const p = PARTS.find((q) => q.key === key)!; return { x: VIEW.x + (p.at[0] + side * 47) * VIEW.k, y: VIEW.y + (p.at[1] + 42) * VIEW.k } }

/**
 * on[key]: 0 a shadow, 1 on the table, between = the piece is landing. ghosts = opacity of everything not landed yet.
 * enter = 0 the balancer is still on its track card, 1 in its place. pulse = 0..1, one request running through the shop.
 */
export function Shop({ on, ghosts, enter, pulse }: { on: Record<string, number>; ghosts: number; enter: number; pulse: number }) {
  const at = Object.fromEntries(PARTS.map((p) => [p.key, p.at]))
  const v = (k: string) => (k === 'balancer' ? 1 : on[k] ?? 0)
  const route = ['phone', 'balancer', 'server2', 'database', 'copy']
  const leg = pulse * (route.length - 1), li = Math.min(route.length - 2, Math.floor(leg))
  return (
    <svg className="shop" viewBox="0 0 930 402" width={1700} style={{ position: 'absolute', left: VIEW.x, top: VIEW.y, overflow: 'visible' }}>
      <defs><linearGradient id="drum"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient></defs>
      {WIRES.map(([a, b]) => {
        const t = Math.min(v(a), v(b)), d = wirePath(at[a], at[b])
        return (
          <g key={a + b} fill="none" strokeLinecap="round">
            {t < 1 && <path d={d} stroke="#4a5851" strokeWidth={2.5} strokeDasharray="1 8" opacity={ghosts} />}
            {t > 0.02 && <path d={d} stroke={mix('#5fe0a6', '#8aa396', Math.max(0, t * 3 - 2))} strokeWidth={lerp(3.4, 2.2, t)} pathLength={1} strokeDasharray={`${t} 2`} />}
          </g>
        )
      })}
      {pulse > 0 && pulse < 1 && (
        <path d={wirePath(at[route[li]], at[route[li + 1]])} fill="none" stroke={C.accent} strokeWidth={4.5} strokeLinecap="round" pathLength={1}
          strokeDasharray={`${Math.min(0.34, leg - li, 1 - (leg - li) + 0.02)} 2`} strokeDashoffset={-Math.max(0, leg - li - 0.34)} />
      )}
      {PARTS.map((p) => {
        const t = v(p.key), [cx, cy] = p.at, card = p.key === 'balancer'
        const e = card ? enter : 1
        const flash = Math.sin(Math.min(1, t) * Math.PI) * (card ? 0 : 1)
        const seen = t > 0 ? 1 : ghosts
        return (
          <g key={p.key} data-lit={t > 0.5 || undefined}>
            <g transform={`translate(${lerp(ON_CARD.x, cx - 48, e)} ${lerp(ON_CARD.y, cy, e)}) scale(${lerp(ON_CARD.k, 1, e)})`}>
              <ellipse cx={48} cy={71} rx={46} ry={9} fill={mix('#050706', '#5fe0a6', Math.min(1, t * 1.5))} opacity={seen * (lerp(0.55, 0.32, t) + 0.5 * flash)} />
              <g opacity={lerp(0.26 * ghosts, 1, Math.min(1, t * 1.8))} transform={`translate(0 ${t > 0 ? -30 * (1 - t) : 0})`}>
                <SystemPartArt type={p.art} state="ok" fill={3} crowd={p.crowd} shade="drum" />
              </g>
            </g>
            <text x={cx} y={cy + 92} textAnchor="middle" dominantBaseline="central" style={{ font: `600 16px ${F.text}` }} opacity={card ? go01(e) : seen} fill={mix('#6d7b73', '#e6eee9', Math.min(1, t * 1.5))}>{p.label}</text>
          </g>
        )
      })}
    </svg>
  )
}
const go01 = (e: number) => Math.max(0, e * 4 - 3)
