import { C, F, lerp, put } from './theme'
import { INOUT, go } from './time'

/** The five boxes of the list. The train's coaches turn into them, and later "Save. Flip. Move." turns them around. */
export const NODE = { w: 190, h: 150, x: (i: number) => 400 + i * 300, y: 500, gap: 300 } // x, y = the middle of a box
const linear = (n: number) => n

export function Box({ n, x, y, w = NODE.w, h = NODE.h, edge = 0.3, dim = 0, v = 1 }: { n: number; x: number; y: number; w?: number; h?: number; edge?: number; dim?: number; v?: number }) {
  return (
    <div style={{ position: 'absolute', ...put(x - w / 2, y - h / 2), width: w, height: h, borderRadius: 24, background: '#15231D', boxShadow: `inset 0 0 0 4px rgba(0,245,155,${edge}), 0 24px 50px -18px rgba(0,0,0,.7)`, opacity: v * (1 - dim), display: 'grid', placeItems: 'center' }}>
      <span style={{ font: `800 74px/1 ${F.display}`, color: C.t1, letterSpacing: '-.03em' }}>{n}</span>
    </div>
  )
}
/** An arrow that starts at a box and points away from it at angle a (0 = right). */
export function Arrow({ x, y, a, len = 84, color = C.accent, v = 1 }: { x: number; y: number; a: number; len?: number; color?: string; v?: number }) {
  // Beside the box it starts close to the edge; on the way over the top it keeps clear of the corners.
  const s = Math.abs(Math.sin((a * Math.PI) / 180)), r = NODE.w / 2 + 13 + 24 * s
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `translate(${x}px, ${y}px) rotate(${a + 0.035}deg)`, opacity: Math.min(1, v * 3) }}>
      <svg width={len + 20} height={48} viewBox={`0 -24 ${len + 20} 48`} style={{ position: 'absolute', left: r, top: -24, overflow: 'visible' }}>
        <path d={`M0 0H${(len - 14) * v}`} stroke={color} strokeWidth={9} strokeLinecap="round" /><path d={`M${len * v - 24} -17L${len * v - 2} 0L${len * v - 24} 17`} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
const Tag = ({ x, y, name, color, v }: { x: number; y: number; name: string; color: string; v: number }) => v > 0 && (
  <div style={{ position: 'absolute', ...put(x - 90, y + (1 - v) * 26), width: 180, textAlign: 'center', opacity: v }}>
    <svg width={26} height={16} viewBox="0 0 26 16" style={{ display: 'block', margin: '0 auto -1px' }}><path d="M13 0L26 16H0z" fill={color} /></svg>
    <span style={{ display: 'inline-block', padding: '5px 20px 9px', borderRadius: 12, background: color, color: '#06130D', font: `700 36px/1.1 ${F.code}` }}>{name}</span>
  </div>
)
const LINES = [['nxt = cur.next'], ['cur.next = prev'], ['prev = cur', 'cur = nxt']]

/** at.save/flip/move = seconds of the first, slow round; the other four rounds start at at.rest. */
export function Reverse({ t, at }: { t: number; at: { save: number; flip: number; move: number; rest: number } }) {
  const ROUND = 0.29
  const rounds = [0, 1, 2, 3, 4].map((k) => k === 0
    ? { save: go(t, at.save + 0.1, 0.45), flip: go(t, at.flip + 0.08, 0.7, INOUT), move: go(t, at.move + 0.08, 0.5, INOUT) }
    : { save: go(t, at.rest + (k - 1) * ROUND, 0.1, linear), flip: go(t, at.rest + (k - 1) * ROUND + 0.04, 0.2, INOUT), move: go(t, at.rest + (k - 1) * ROUND + 0.13, 0.16, INOUT) })
  const turn = go(t, at.rest + 4 * ROUND + 0.08, 0.7, INOUT), done = turn
  // The whole row turns around its middle, so 5 stands first.
  const place = (i: number) => { const a = Math.PI * turn, dx = NODE.x(i) - 960; return { x: 960 + dx * Math.cos(a), y: NODE.y - dx * Math.sin(a) * 0.26, s: 1 - Math.sin(a) * 0.12 * Math.sign(dx || 1) } }
  const steps = rounds.reduce((n, r) => n + r.move, 0), now = Math.min(4, Math.floor(steps + 0.001)), r = rounds[now]
  const phase = t < at.flip ? 0 : t < at.move ? 1 : 2, code = 1 - go(t, at.rest + 0.1, 0.2, linear)
  const none = place(0), na = ((-180 + 180 * turn) * Math.PI) / 180, nv = Math.min(1, go(t, at.save - 0.1, 0.3))
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <span style={{ position: 'absolute', ...put(none.x + Math.cos(na) * 262 - 60, none.y + Math.sin(na) * 210 - 26), width: 120, textAlign: 'center', font: `500 40px/52px ${F.code}`, color: C.t3, opacity: nv }}>None</span>
      {[0, 1, 2, 3, 4].map((i) => { const p = place(i), f = rounds[i].flip; return (i < 4 || f > 0) && <Arrow key={`a${i}`} x={p.x} y={p.y} a={-180 * f + 180 * turn} color={f > 0.02 ? C.accent : '#7D9187'} v={i === 4 ? Math.min(1, f * 2) : 1} /> })}
      {[0, 1, 2, 3, 4].map((i) => { const p = place(i), safe = i === now + 1 ? r.save : 0; return <div key={i} style={{ position: 'absolute', inset: 0 }}><Box n={i + 1} x={p.x} y={p.y} edge={rounds[i].flip > 0.5 ? 0.95 : 0.3} /><div style={{ position: 'absolute', ...put(p.x - 107, p.y - 87), width: 214, height: 174, borderRadius: 34, border: '5px solid #F6B93B', opacity: safe * (1 - r.move) }} /></div> })}
      {turn === 0 && <>
        <Tag x={lerp(138, NODE.x(0), Math.min(1, steps)) + Math.max(0, steps - 1) * NODE.gap} y={606} name="prev" color="#8FDDB8" v={go(t, at.save - 0.05, 0.3)} />
        {steps < 4.5 && <Tag x={NODE.x(0) + steps * NODE.gap} y={606} name="cur" color="#F4F6F5" v={go(t, at.save - 0.15, 0.3)} />}
        {phase < 2 && <Tag x={NODE.x(1)} y={690} name="nxt" color="#F6B93B" v={r.save} />}
      </>}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 848, height: 110, display: 'flex', justifyContent: 'center', gap: 34, opacity: code * go(t, at.save - 0.05, 0.25) }}>
        {LINES[phase].map((s) => <span key={s} style={{ padding: '16px 34px 22px', borderRadius: 18, background: '#101A15', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.12)', font: `600 54px/1.15 ${F.code}`, color: ['#F6B93B', C.accent, '#F4F6F5'][phase], whiteSpace: 'pre' }}>{s}</span>)}
      </div>
      {done > 0.5 && <div style={{ position: 'absolute', left: 0, right: 0, top: 800, textAlign: 'center', font: `600 64px/1.2 ${F.code}`, color: C.accent, opacity: go(t, at.rest + 4 * ROUND + 0.6, 0.25) }}>[5, 4, 3, 2, 1]</div>}
    </div>
  )
}
