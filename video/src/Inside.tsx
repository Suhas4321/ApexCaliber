import type { ReactNode } from 'react'
import SystemPartArt, { type SystemPartType } from './SystemParts'
import { C, F, lerp, mix } from './theme'
import { INOUT, go } from './time'

/** The four pictures behind the shop's parts, 1240 x 720 each. p = seconds since the picture opened. Order 62 runs through them. */
const linear = (n: number) => n
const BOX = '#1d2622', EDGE = '#46544d', LIVE = C.live
const T = ({ x, y, size = 38, children, fill = C.t1, code = false, weight = 650 }: { x: number; y: number; size?: number; children: ReactNode; fill?: string; code?: boolean; weight?: number }) => (
  <text x={x} y={y} textAnchor="middle" dominantBaseline="central" style={{ font: `${weight} ${size}px ${code ? F.code : F.text}` }} fill={fill}>{children}</text>
)
const Part = ({ type, x, y, k }: { type: SystemPartType; x: number; y: number; k: number }) => (
  <g transform={`translate(${x - 48 * k} ${y - 38 * k}) scale(${k})`}><ellipse cx={48} cy={71} rx={46} ry={9} fill={LIVE} opacity={0.3} /><SystemPartArt type={type} state="ok" fill={3} shade="drum" /></g>
)
const pop = (v: number, x: number, y: number) => ({ opacity: Math.min(1, v * 2), transform: `translate(${x}px, ${y}px) scale(${lerp(0.84, 1, v)}) translate(${-x}px, ${-y}px)` })

/** DBMS: a search walks down an index (a B-tree): 62 is between 40 and 80, then between 60 and 70, then it is there. */
export function Dbms({ p }: { p: number }) {
  const at = [0.05, 0.34, 0.64, 0.8].map((s) => go(p, s, 0.16)), edge = [0.14, 0.44].map((s) => go(p, s, 0.22, INOUT))
  const node = (x: number, y: number, keys: number[], w: number, lit: number, dim = 1, hot = -1, hotV = 0) => (
    <g key={`${x}-${y}`} opacity={dim}>
      <rect x={x - w / 2} y={y - 46} width={w} height={92} rx={14} fill={mix(BOX, '#0f3b2a', lit)} stroke={mix(EDGE, LIVE, lit)} strokeWidth={lerp(2.5, 5, lit)} />
      {keys.map((n, i) => {
        const cx = x - w / 2 + (w / keys.length) * (i + 0.5), h = n === hot ? hotV : 0
        return <g key={n}>{h > 0 && <rect x={cx - w / keys.length / 2 + 5} y={y - 40} width={w / keys.length - 10} height={80} rx={10} fill={C.accent} opacity={h} />}<T x={cx} y={y} size={lerp(36, 42, h)} code fill={h > 0.5 ? '#062417' : lit > 0.5 ? C.t1 : C.t2}>{n}</T></g>
      })}
    </g>
  )
  const line = (x1: number, y1: number, x2: number, y2: number, v: number, dim = 1) => (
    <g key={`${x1}-${x2}-${y1}`} fill="none" strokeLinecap="round" opacity={dim}>
      <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={EDGE} strokeWidth={3} />{v > 0 && <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={C.accent} strokeWidth={7} pathLength={1} strokeDasharray={`${v} 2`} />}
    </g>
  )
  return (
    <>
      <g><rect x={44} y={44} width={326} height={80} rx={40} fill="#26302b" stroke="rgba(255,255,255,.16)" /><circle cx={92} cy={80} r={15} fill="none" stroke={C.accent} strokeWidth={5} /><path d="M103 91l12 12" stroke={C.accent} strokeWidth={6} strokeLinecap="round" /><T x={236} y={85} size={34}>Find order 62</T></g>
      {line(620, 176, 230, 324, 0, 0.5)}{line(620, 176, 1010, 324, 0, 0.5)}{line(620, 176, 620, 324, edge[0])}
      {[176, 472, 768, 1064].map((x, i) => line(620, 416, x, 566, i === 2 ? edge[1] : 0, i === 2 ? 1 : 0.6))}
      {node(620, 130, [40, 80], 280, at[0])}{node(230, 370, [10, 20, 30], 300, 0, 0.5)}{node(620, 370, [50, 60, 70], 330, at[1])}{node(1010, 370, [85, 90, 95], 300, 0, 0.5)}
      {node(176, 612, [42, 45, 48], 266, 0, 0.6)}{node(472, 612, [51, 54, 58], 266, 0, 0.6)}{node(768, 612, [60, 62, 67], 266, at[2], 1, 62, at[3])}{node(1064, 612, [71, 75, 79], 266, 0, 0.6)}
    </>
  )
}

/** Operating Systems: two tasks, one CPU; they take turns so quickly that both seem to run. */
export function Os({ p }: { p: number }) {
  const SLOT = 0.15, q = Math.max(0, p - 0.04), turn = Math.floor(q / SLOT) % 2, A = C.compare, B = LIVE, now = turn ? B : A
  const task = (x: number, name: string, color: string, on: boolean) => (
    <g>
      <rect x={x - 135} y={190} width={270} height={130} rx={20} fill={on ? mix(BOX, color, 0.34) : BOX} stroke={on ? color : EDGE} strokeWidth={on ? 6 : 2.5} />
      <T x={x} y={255} size={42} fill={on ? C.t1 : C.t2}>{name}</T>
    </g>
  )
  return (
    <>
      <path d="M306 255H480" stroke={turn ? EDGE : A} strokeWidth={turn ? 4 : 9} strokeLinecap="round" /><path d="M934 255H760" stroke={turn ? B : EDGE} strokeWidth={turn ? 9 : 4} strokeLinecap="round" />
      {task(165, 'Task A', A, !turn)}{task(1075, 'Task B', B, !!turn)}
      {[0, 1, 2, 3, 4].map((i) => <g key={i} fill="#8d9a93"><rect x={528 + i * 42} y={86} width={16} height={338} rx={6} /><rect x={451} y={163 + i * 42} width={338} height={16} rx={6} /></g>)}
      <rect x={480} y={115} width={280} height={280} rx={28} fill="#e4e9e6" /><rect x={520} y={155} width={200} height={200} rx={20} fill={mix('#12211a', now, 0.3)} stroke={now} strokeWidth={6} />
      <T x={620} y={255} size={56}>CPU</T>
      {Array.from({ length: 8 }, (_, i) => {
        const v = Math.min(1, Math.max(0, q / SLOT - i)), x = 60 + i * 141
        return <g key={i}><rect x={x} y={530} width={131} height={100} rx={14} fill={BOX} />{v > 0 && <><rect x={x} y={530} width={131 * v} height={100} rx={14} fill={i % 2 ? B : A} />{v > 0.6 && <T x={x + 65} y={580} size={44} fill="#07130e">{i % 2 ? 'B' : 'A'}</T>}</>}</g>
      })}
    </>
  )
}

/** Networking: one request goes to the server, the reply comes back in packets. */
export function Net({ p }: { p: number }) {
  const x0 = 300, x1 = 930, y = 330, ask = go(p, 0, 0.3, INOUT), back = [0, 1, 2].map((i) => go(p, 0.31 + i * 0.07, 0.34, INOUT)), hit = Math.sin(go(p, 0.24, 0.26, linear) * Math.PI)
  const packet = (x: number, cy: number, color: string, label: string, on: boolean) => on && (
    <g key={label}><rect x={x - 44} y={cy - 32} width={88} height={64} rx={12} fill={color} /><T x={x} y={cy} size={36} fill="#07130e">{label}</T></g>
  )
  return (
    <>
      <path d={`M${x0} ${y - 60}H${x1}`} stroke={EDGE} strokeWidth={5} strokeDasharray="2 16" strokeLinecap="round" /><path d={`M${x0} ${y + 60}H${x1}`} stroke={EDGE} strokeWidth={5} strokeDasharray="2 16" strokeLinecap="round" />
      <path d={`M${x0} ${y - 60}H${x1}`} stroke={C.compare} strokeWidth={7} pathLength={1} strokeDasharray={`${ask} 2`} opacity={0.8} />
      <path d={`M${x1} ${y + 60}H${x0}`} stroke={LIVE} strokeWidth={7} pathLength={1} strokeDasharray={`${back[0]} 2`} opacity={0.8} />
      <Part type="phone" x={165} y={y} k={3} /><circle cx={1075} cy={y} r={150 + 20 * hit} fill={LIVE} opacity={0.22 * hit} /><Part type="server" x={1075} y={y} k={3} />
      {packet(lerp(x0, x1, ask), y - 60, C.compare, '?', ask > 0 && ask < 1)}
      {back.map((b, i) => packet(lerp(x1, x0, b), y + 60, LIVE, String(i + 1), b > 0 && b < 1))}
      <T x={615} y={150} size={44} fill={mix('#66736c', C.compare, Math.min(1, ask * 3))}>Request</T><T x={615} y={512} size={44} fill={mix('#66736c', LIVE, Math.min(1, back[0] * 3))}>Reply</T>
      <T x={165} y={530} size={36} fill={C.t2}>Customer</T><T x={1075} y={530} size={36} fill={C.t2}>Server</T>
    </>
  )
}

export function Robot({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M0-49v-14" stroke="#dfe6e2" strokeWidth={4} /><circle cy={-67} r={6} fill={C.accent} />
      <rect x={-38} y={-49} width={76} height={60} rx={18} fill="#eef3f0" /><rect x={-28} y={-35} width={56} height={30} rx={13} fill="#12211a" />
      <circle cx={-11} cy={-20} r={5.5} fill={C.accent} /><circle cx={11} cy={-20} r={5.5} fill={C.accent} /><path d="M-32 56c0-26 14-38 32-38s32 12 32 38z" fill={LIVE} />
    </g>
  )
}

/** GenAI: the helper looks up the order in the shop's own database, then answers. */
export function GenAi({ p }: { p: number }) {
  const ask = go(p, -0.04, 0.26), look = go(p, 0.26, 0.32, INOUT), found = go(p, 0.52, 0.22), say = go(p, 0.66, 0.28)
  return (
    <>
      <g style={pop(ask, 150, 110)}>
        <circle cx={120} cy={82} r={27} fill="#dfe6e2" /><path d="M68 172c0-34 23-52 52-52s52 18 52 52z" fill="#dfe6e2" />
        <path d="M250 46h560a28 28 0 0 1 28 28v74a28 28 0 0 1-28 28H250a28 28 0 0 1-28-28v-20l-24-18 24-18V74a28 28 0 0 1 28-28z" fill="#26302b" stroke="rgba(255,255,255,.16)" strokeWidth={2} />
        <T x={530} y={113} size={54}>Is order 62 ready?</T>
      </g>
      <Robot x={120} y={552} k={1.5} />
      {look > 0 && <path d="M190 500C300 380 700 350 950 352" fill="none" stroke={C.accent} strokeWidth={7} strokeLinecap="round" pathLength={1} strokeDasharray={`${look} 2`} />}
      <Part type="database" x={1060} y={330} k={2.3} />
      <g style={pop(found, 1060, 210)}><rect x={962} y={176} width={196} height={70} rx={35} fill={C.accent} /><T x={1060} y={212} size={36} fill="#062417">Order 62</T></g>
      <g style={pop(say, 210, 560)}>
        <path d="M262 478h800a28 28 0 0 1 28 28v106a28 28 0 0 1-28 28H262a28 28 0 0 1-28-28v-36l-24-18 24-18v-34a28 28 0 0 1 28-28z" fill="#0f3b2a" stroke={LIVE} strokeWidth={3} />
        <T x={662} y={561} size={60}>Yes. Pick it up at 6.</T>
      </g>
    </>
  )
}

export interface Rect { x: number; y: number; w: number; h: number }
export const FULL: Rect = { x: 340, y: 118, w: 1240, h: 720 }
/** The picture opens out of its part (from, in film pixels) and closes back into it. */
export function Inside({ v, from, children }: { v: number; from: Rect; children: ReactNode }) {
  if (v <= 0) return null
  const m = (k: keyof Rect) => lerp(from[k], FULL[k], v)
  return (
    <div style={{ position: 'absolute', left: m('x'), top: m('y'), width: m('w'), height: m('h'), borderRadius: 34, overflow: 'hidden', opacity: Math.min(1, v * 3), background: 'radial-gradient(110% 90% at 50% 0%, #1c2823, #111814 60%, #0c110f)', border: `3px solid rgba(95,224,166,${lerp(1, 0.45, v)})`, boxShadow: '0 30px 90px rgba(0,0,0,.65)', boxSizing: 'border-box' }}>
      <svg className="shop" viewBox="0 0 1240 720" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block' }}>
        <defs><linearGradient id="drum"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient></defs>
        {children}
      </svg>
    </div>
  )
}
