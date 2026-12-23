import type { ReactNode } from 'react'
import { F, lerp } from './theme'
import { INOUT, go } from './time'

/**
 * Everyday things, drawn for the long film: what a hard idea looks like before it has a name (each one is the comparison its lesson uses).
 * One flat style: a pale green world, few colours, one soft shadow under everything. p = seconds since the picture came in.
 */
export const E = { pale: '#DDF1E4', pale2: '#C5E6D2', ink: '#10261C', forest: '#14503A', green: '#23A06B', mint: '#8FDDB8', amber: '#F6B93B', amberD: '#DB982A', coral: '#F0705A', coralD: '#CC533E', sky: '#7CC7E8', cream: '#FFFAEF', grey: '#B9CDC2' }
const linear = (n: number) => n
export const Pic = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 760 700" width={760} height={700} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>{children}</svg>
const Shade = ({ x, y, w, o = 0.13 }: { x: number; y: number; w: number; o?: number }) => <ellipse cx={x} cy={y} rx={w / 2} ry={w * 0.055 + 5} fill={E.ink} opacity={o} />
const T = ({ x, y, size = 40, fill = E.ink, w = 700, children, o = 1, code }: { x: number; y: number; size?: number; fill?: string; w?: number; children: ReactNode; o?: number; code?: boolean }) => <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontFamily={code ? F.code : F.display} fontSize={size} fontWeight={w} fill={fill} opacity={o}>{children}</text>

/* ---------- The train ---------- */
export const COACH = { w: 210, h: 152, x: (i: number) => 425 + i * 300, y: 640 }
function Wheel({ x, y, turn, r = 25 }: { x: number; y: number; turn: number; r?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}><circle r={r} fill={E.ink} /><circle r={r * 0.62} fill="#40594C" /><path d={`M${-r * 0.55} 0H${r * 0.55}M0 ${-r * 0.55}V${r * 0.55}`} stroke={E.ink} strokeWidth={5} /><circle r={5} fill={E.grey} /></g>
}
/** One coach, 210 x 152. body = how much of the train look is left (it becomes a plain box when the list appears). */
export function Coach({ n, body, turn }: { n: number; body: number; turn: number }) {
  return (
    <svg width={260} height={240} viewBox="-25 -20 260 240" style={{ position: 'absolute', left: -25, top: -20, overflow: 'visible' }}>
      <g opacity={body}>
        <ellipse cx={105} cy={188} rx={112} ry={9} fill={E.ink} opacity={0.16} />
        <rect x={14} y={-13} width={182} height={22} rx={10} fill={E.forest} />
        <rect x={8} y={144} width={194} height={16} rx={6} fill={E.ink} />
        <Wheel x={50} y={164} turn={turn} /><Wheel x={160} y={164} turn={turn} />
      </g>
      <rect width={210} height={152} rx={22} fill={E.green} opacity={body} />
      <g opacity={body}><rect y={112} width={210} height={14} fill={E.amber} />
        <rect x={16} y={22} width={34} height={46} rx={9} fill={E.cream} /><rect x={160} y={22} width={34} height={46} rx={9} fill={E.cream} /></g>
      <circle cx={105} cy={62} r={43} fill={E.cream} opacity={body} />
      <text x={105} y={64} textAnchor="middle" dominantBaseline="central" fontFamily={F.display} fontWeight={800} fontSize={58} fill={E.forest} opacity={body}>{n}</text>
    </svg>
  )
}
export function Engine({ turn, p }: { turn: number; p: number }) {
  return (
    <svg width={330} height={330} viewBox="-20 -110 330 330" style={{ position: 'absolute', left: -20, top: -110, overflow: 'visible' }}>
      {[0, 1, 2, 3].map((i) => { const q = (p * 0.75 + i * 0.25) % 1; return <circle key={i} cx={62 + q * 120} cy={-42 - q * 74} r={12 + q * 24} fill="#fff" opacity={0.9 * (1 - q) * Math.min(1, q * 6)} /> })}
      <ellipse cx={130} cy={188} rx={136} ry={9} fill={E.ink} opacity={0.16} />
      <rect x={4} y={144} width={252} height={16} rx={6} fill={E.ink} /><path d="M4 146L-14 172H40V146z" fill={E.coralD} />
      <rect x={44} y={-34} width={38} height={62} rx={6} fill={E.ink} /><rect x={36} y={-44} width={54} height={16} rx={7} fill={E.coral} />
      <rect x={10} y={22} width={170} height={126} rx={34} fill={E.coral} /><rect x={10} y={76} width={170} height={12} fill={E.coralD} /><rect x={104} y={4} width={36} height={28} rx={12} fill={E.amber} />
      <rect x={150} y={-24} width={104} height={172} rx={14} fill={E.forest} /><rect x={140} y={-38} width={124} height={22} rx={10} fill={E.ink} /><rect x={172} y={6} width={60} height={54} rx={10} fill={E.cream} />
      <circle cx={22} cy={58} r={13} fill={E.amber} />
      <Wheel x={52} y={164} turn={turn} /><Wheel x={116} y={164} turn={turn} /><Wheel x={204} y={160} turn={turn} r={31} />
    </svg>
  )
}
/** Sky, hills, trees, the rail and bushes close to us. shift = how far the land has gone by; near things go by faster. */
export function Land({ shift, t, v, rise }: { shift: number; t: number; v: number; rise: number }) {
  // The land comes up solid, so the laptop sinks behind it and nothing shows through.
  const up = (1 - rise) * 640
  const tree = (x: number, s: number, i: number) => <g key={x} transform={`translate(${x} 764) scale(${s})`}><rect x={-6} y={-34} width={12} height={38} fill="#5C7A68" /><ellipse cy={-86} rx={40} ry={60} fill={i % 2 ? '#7FBE9C' : '#6DB28D'} /><ellipse cx={-10} cy={-98} rx={18} ry={30} fill="#fff" opacity={0.14} /></g>
  const cloud = (x: number, y: number, s: number) => <g key={x} transform={`translate(${x + t * 9 * s + shift * 0.05} ${y}) scale(${s})`} fill="#fff" opacity={0.85}><rect x={-120} y={-10} width={250} height={56} rx={28} /><circle cx={-40} cy={-12} r={46} /><circle cx={36} cy={-24} r={60} /></g>
  const bush = (x: number, s: number) => <g key={x} transform={`translate(${x} 1090) scale(${s})`}><circle cx={-80} r={70} fill="#3E8F68" /><circle cx={80} r={64} fill="#3E8F68" /><circle cy={-34} r={92} fill="#4C9F77" /><circle cx={-30} cy={-62} r={26} fill="#fff" opacity={0.1} /></g>
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: v, overflow: 'visible' }}>
      <g opacity={rise}>{cloud(180, 330, 1)}{cloud(1010, 270, 0.72)}{cloud(1560, 380, 1.15)}</g>
      <g transform={`translate(0 ${up})`}>
      <g transform={`translate(${shift * 0.08} 0)`}>{[[-300, 900], [420, 1000], [1240, 1100]].map(([x, w]) => <ellipse key={x} cx={x + w / 2} cy={800} rx={w * 0.62} ry={w * 0.3} fill="#CBE8D7" />)}</g>
      <g transform={`translate(${shift * 0.14} 0)`}>{[[-260, 620], [240, 700], [820, 640], [1380, 760], [1980, 640]].map(([x, w]) => <ellipse key={x} cx={x + w / 2} cy={800} rx={w * 0.62} ry={w * 0.21} fill="#B7DFC8" />)}</g>
      <g transform={`translate(${shift * 0.28} 0)`}>{[-420, -120, 180, 372, 940, 1130, 1580, 1840].map((x, i) => tree(x, [0.9, 1.15, 1, 0.75][i % 4], i))}</g>
      <rect x={-600} y={760} width={3200} height={500} fill="#A9D6BC" /><rect x={-600} y={848} width={3200} height={500} fill="#8FC5A6" />
      {Array.from({ length: 64 }, (_, i) => <rect key={i} x={((((i * 50 + shift) % 3200) + 3200) % 3200) - 600} y={835} width={26} height={17} rx={3} fill="#66877A" />)}
      <rect x={-600} y={826} width={3200} height={9} fill={E.ink} />
      <g transform={`translate(${shift * 1.5} 0)`}>{bush(250, 1)}{bush(1500, 1.25)}{bush(2600, 1.1)}{bush(-900, 1.2)}</g>
      </g>
    </svg>
  )
}
/** The hook between two coaches. open = 0 closed … 1 let go. */
export function Hook({ open, hot }: { open: number; hot: number }) {
  const c = open > 0.02 ? E.coral : E.ink
  return (
    <svg width={90} height={60} viewBox="0 -30 90 60" style={{ position: 'absolute', left: 0, top: -30, overflow: 'visible' }}>
      <circle cx={45} cy={0} r={20 + 40 * hot} fill="none" stroke={E.amber} strokeWidth={9} opacity={hot > 0 ? (1 - hot) * 1.4 : 0} />
      <path d={`M-2 0H36`} stroke={c} strokeWidth={13} strokeLinecap="round" transform={`rotate(${26 * open} 0 0)`} />
      {open < 0.5 && <g opacity={1 - open * 2}><path d="M54 0H92" stroke={c} strokeWidth={13} strokeLinecap="round" /><circle cx={45} cy={0} r={13} fill={E.amber} stroke={c} strokeWidth={8} /></g>}
    </svg>
  )
}

/* ---------- Eight things you already know ---------- */
/** Coins into piles. */
function Coins({ p }: { p: number }) {
  const kinds = [{ top: E.amber, side: E.amberD, n: '5' }, { top: '#E4EBE7', side: '#AAB9B1', n: '2' }, { top: '#EE9A6C', side: '#C06C42', n: '1' }]
  const from = [[90, 420, 0], [250, 520, 1], [400, 400, 2], [560, 540, 0], [690, 430, 1], [170, 600, 2], [330, 620, 0], [500, 640, 1], [640, 610, 0], [420, 520, 1], [250, 400, 0]]
  const count = [0, 0, 0]
  const coins = from.map(([x, y, k], i) => { const h = count[k]++, v = go(p, 0.25 + i * 0.07, 0.6, INOUT); return { k, h, x: lerp(x, 140 + k * 240, v), y: lerp(y, 520 - h * 34, v) - Math.sin(v * Math.PI) * 130, v, i } })
  return (
    <Pic>
      <rect x={20} y={566} width={720} height={20} rx={10} fill={E.forest} opacity={0.9 * go(p, 0.1, 0.4)} />
      {coins.sort((a, b) => (a.v < 1 ? 1 : 0) - (b.v < 1 ? 1 : 0) || a.h - b.h).map(({ k, x, y, i }) => { const c = kinds[k], s = go(p, i * 0.02 - 0.2, 0.3); return (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-84 0v28a84 28 0 0 0 168 0v-28z" fill={c.side} /><ellipse rx={84} ry={28} fill={c.top} /><ellipse rx={62} ry={19} fill="none" stroke={c.side} strokeWidth={4} /><text textAnchor="middle" dominantBaseline="central" fontFamily={F.display} fontWeight={800} fontSize={34} fill={c.side} transform="scale(1.25 .7)">{c.n}</text></g>) })}
      {[0, 1, 2].map((k) => <T key={k} x={140 + k * 240} y={636} size={52} fill={E.forest} o={go(p, 1.1 + k * 0.1, 0.3)}>{`× ${[5, 4, 2][k]}`}</T>)}
    </Pic>
  )
}
/** A cabinet of sorted cards: one drawer, one card. */
function Drawers({ p }: { p: number }) {
  const names = ['A–C', 'D–F', 'G–I', 'J–L', 'M–O', 'P–R', 'S–U', 'V–X', 'Y–Z'], out = go(p, 0.45, 0.55, INOUT), up = go(p, 1.0, 0.5)
  const face = (x: number, y: number, name: string, hot = 0) => <g transform={`translate(${x} ${y})`}><rect width={204} height={150} rx={14} fill={hot ? E.amber : '#2E8B63'} /><rect x={38} y={30} width={128} height={48} rx={8} fill={E.cream} /><T x={102} y={55} size={32}>{name}</T><rect x={72} y={100} width={60} height={15} rx={7.500} fill={hot ? E.amberD : E.forest} /></g>
  return (
    <Pic>
      <Shade x={380} y={618} w={740} /><rect x={24} y={62} width={712} height={548} rx={26} fill={E.forest} />
      {names.map((n, i) => i !== 4 && <g key={n}>{face(56 + (i % 3) * 222, 94 + Math.floor(i / 3) * 166, n)}</g>)}
      <rect x={278} y={260} width={204} height={150} rx={14} fill="#0B3123" />
      <g transform={`translate(380 ${335 + out * 66}) scale(${1 + out * 0.3}) translate(-102 -75)`}>
        {out > 0.05 && <g opacity={Math.min(1, out * 2)}><rect x={4} y={-46 * out} width={196} height={90} rx={8} fill="#0B3123" />{[0, 1, 2, 3].map((i) => <g key={i}><rect x={16} y={(-52 + i * 13) * out - (i === 2 ? 118 * up : 0)} width={172} height={104} rx={7} fill={i === 2 ? '#fff' : E.cream} stroke={E.grey} strokeWidth={2} />{i === 2 && up > 0 && <g opacity={up}><rect x={30} y={-26 * out - 104 * up} width={62} height={14} rx={7} fill={E.coral} /><rect x={30} y={-26 * out - 78 * up} width={120} height={10} rx={5} fill={E.grey} /></g>}</g>)}</g>}
        {face(0, 0, 'M–O', 1)}
      </g>
    </Pic>
  )
}
/** Four cars on one junction, each waiting for the next (they drive on the left). */
function Junction({ p }: { p: number }) {
  const car = (x: number, y: number, turn: number, color: string, at: number) => {
    const v = go(p, at, 0.75), a = (turn * Math.PI) / 180, far = (1 - v) * 460, stop = go(p, at + 0.6, 0.15), nudge = Math.sin(go(p, 1.25 + at, 0.35, linear) * Math.PI) * 7
    return (
      <g key={turn} transform={`translate(${380 + x - Math.cos(a) * (far - nudge)} ${350 + y - Math.sin(a) * (far - nudge)}) rotate(${turn})`}>
        <rect x={-84} y={-42} width={172} height={92} rx={26} fill={E.ink} opacity={0.18} />
        {[-52, 48].map((w) => [-46, 34].map((h) => <rect key={w + h} x={w - 16} y={h} width={34} height={12} rx={5} fill={E.ink} />))}
        <rect x={-86} y={-42} width={172} height={84} rx={26} fill={color} />
        <path d="M22 -32Q46 0 22 32H4Q14 0 4 -32zM-58 -30H-46Q-54 0 -46 30H-58Q-68 0 -58 -30z" fill="#17382A" opacity={0.85} /><rect x={-42} y={-30} width={42} height={60} rx={10} fill="#fff" opacity={0.22} />
        <rect x={76} y={-34} width={10} height={16} rx={4} fill={E.cream} /><rect x={76} y={18} width={10} height={16} rx={4} fill={E.cream} />
        <rect x={-88} y={-34} width={10} height={18} rx={4} fill="#FF4B3A" opacity={0.35 + 0.65 * stop} /><rect x={-88} y={16} width={10} height={18} rx={4} fill="#FF4B3A" opacity={0.35 + 0.65 * stop} />
      </g>
    )
  }
  const dash = (x1: number, y1: number, x2: number, y2: number) => <path key={`${x1}${y1}${x2}`} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={E.cream} strokeWidth={6} strokeDasharray="28 24" opacity={0.75} />
  return (
    <Pic>
      <clipPath id="jn"><rect width={760} height={700} rx={34} /></clipPath>
      <g clipPath="url(#jn)">
        <rect width={760} height={700} fill="#A9D6BC" /><path d="M210 0H550V180H760V520H550V700H210V520H0V180H210z" fill="#4B6156" />
        {dash(380, 0, 380, 170)}{dash(380, 530, 380, 700)}{dash(0, 350, 200, 350)}{dash(560, 350, 760, 350)}
        {[[105, 90], [655, 90], [105, 610], [655, 610]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x + 5} cy={y + 8} r={52} fill={E.ink} opacity={0.12} /><circle cx={x} cy={y} r={52} fill="#5FB487" /><circle cx={x - 14} cy={y - 14} r={24} fill="#86CDA6" /></g>)}
        {car(-52, -91, 0, E.coral, 0)}{car(91, -52, 90, E.amber, 0.12)}{car(52, 91, 180, E.sky, 0.24)}{car(-91, 52, 270, E.cream, 0.36)}
      </g>
    </Pic>
  )
}
/** How far the letter is: 0 the sender, 1 and 2 the post offices, 3 the house. It rests a moment at every stop. */
export const hops = (p: number) => go(p, 0.45, 0.62, INOUT) + go(p, 1.4, 0.62, INOUT) + go(p, 2.35, 0.62, INOUT)
/** A letter goes from one post office to the next, then to the house. Every stop only looks at the outside and puts its stamp on it. */
function Letter({ p }: { p: number }) {
  const at: [number, number][] = [[110, 170], [610, 235], [150, 455], [610, 560]], h = hops(p), leg = Math.min(2, Math.floor(h)), f = h - leg
  const bend = [[380, 60], [420, 330], [360, 640]], u = 1 - f, [a, b, c] = [at[leg], bend[leg], at[leg + 1]]
  const x = u * u * a[0] + 2 * u * f * b[0] + f * f * c[0], y = u * u * a[1] + 2 * u * f * b[1] + f * f * c[1], here = (i: number) => Math.max(0, 1 - Math.abs(h - i) * 5)
  const road = at.slice(0, 3).map(([px, py], i) => `M${px} ${py}Q${bend[i][0]} ${bend[i][1]} ${at[i + 1][0]} ${at[i + 1][1]}`).join('')
  const post = (i: number) => { const [px, py] = at[i], k = go(p, 0.05 + i * 0.08, 0.4), s = k * (1 + 0.07 * here(i)); return <g key={i} transform={`translate(${px} ${py + 46}) scale(${s})`}><Shade x={0} y={2} w={250} /><rect x={-104} y={-112} width={208} height={112} rx={10} fill={i === 1 ? E.green : E.forest} /><path d="M-120 -112L-96 -158H96L120 -112z" fill={E.coral} />{[-96, -48, 0, 48].map((q, n) => <path key={q} d={`M${q - (n < 2 ? 6 : -6)} -112L${q * 0.8} -158h38L${q + 48} -112z`} fill={n % 2 ? E.cream : E.coral} opacity={n % 2 ? 0.95 : 0} />)}<rect x={-34} y={-66} width={68} height={66} rx={8} fill="#0B3123" /><rect x={-90} y={-82} width={40} height={40} rx={6} fill={E.cream} /><rect x={50} y={-82} width={40} height={40} rx={6} fill={E.cream} /><rect x={-66} y={-200} width={132} height={40} rx={12} fill={E.ink} /><T x={0} y={-179} size={26} fill="#fff">POST {i}</T></g> }
  const house = (i: number, roof: string, wall: string) => { const [px, py] = at[i], s = go(p, 0.05 + i * 0.08, 0.4) * (1 + 0.07 * here(i)); return <g key={i} transform={`translate(${px} ${py + 46}) scale(${s})`}><Shade x={0} y={2} w={200} /><rect x={-74} y={-96} width={148} height={96} rx={10} fill={wall} /><path d="M-98 -92L0 -172L98 -92z" fill={roof} stroke={roof} strokeWidth={10} strokeLinejoin="round" /><rect x={-22} y={-62} width={44} height={62} rx={7} fill={E.forest} /><rect x={34} y={-74} width={28} height={28} rx={5} fill={E.sky} /><rect x={-62} y={-74} width={28} height={28} rx={5} fill={E.sky} /></g> }
  return (
    <Pic>
      <path d={road} fill="none" stroke="#fff" strokeWidth={30} strokeLinecap="round" opacity={go(p, 0, 0.4)} /><path d={road} fill="none" stroke={E.mint} strokeWidth={6} strokeLinecap="round" strokeDasharray="2 20" opacity={go(p, 0, 0.4)} />
      {house(0, E.amberD, E.cream)}{post(1)}{post(2)}{house(3, E.coralD, E.cream)}
      <g transform={`translate(${x} ${y - 24 - Math.sin(f * Math.PI) * 34}) rotate(${Math.sin(f * Math.PI) * (leg === 1 ? -7 : 7)}) scale(${go(p, 0.15, 0.35)})`}>
        <rect x={-70} y={-42} width={140} height={92} rx={12} fill={E.ink} opacity={0.18} /><rect x={-70} y={-50} width={140} height={92} rx={12} fill={E.amber} /><path d="M-62 -40L0 6L62 -40" fill="none" stroke={E.amberD} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        {[1, 2].map((i) => { const v = go(h, i - 0.02, 0.04, linear) * 1; return v > 0 && <g key={i} transform={`translate(${i === 1 ? -40 : 40} 20) rotate(${i === 1 ? -12 : 10})`}><circle r={16} fill="none" stroke={i === 1 ? E.green : E.coralD} strokeWidth={5} /><T x={0} y={1} size={18} fill={i === 1 ? E.forest : E.coralD}>{i}</T></g> })}
      </g>
    </Pic>
  )
}
/** A gate that wants a token. Three cars have one; the fourth has to wait. */
function Gate({ p }: { p: number }) {
  const starts = [-0.35, 0.12, 0.59], colors = [E.sky, E.cream, E.mint, E.coral], stop = go(p, 0.75, 0.7), shut = go(p, 1.3, 0.25), left = 3 - starts.filter((s) => p > s + 0.45).length
  const car = (x: number, color: string, k: number) => <g key={k} transform={`translate(${x} 520)`}><Shade x={0} y={58} w={210} /><path d="M-100 40V8q0-16 18-18l26-4 28-36q8-10 20-10h34q12 0 20 10l22 34 18 4q18 4 18 20v32q0 8-8 8h-188q-8 0-8-8z" fill={color} /><path d="M-40-14l18-24q4-5 10-5h10v29zM10-43h20q7 0 11 6l14 23H10z" fill="#17382A" /><circle cx={-54} cy={48} r={21} fill={E.ink} /><circle cx={-54} cy={48} r={8} fill={E.grey} /><circle cx={56} cy={48} r={21} fill={E.ink} /><circle cx={56} cy={48} r={8} fill={E.grey} /></g>
  return (
    <Pic>
      <rect x={-60} y={574} width={880} height={22} rx={11} fill="#4B6156" />
      <rect x={414} y={60} width={300} height={136} rx={22} fill={E.forest} /><T x={564} y={92} size={26} fill={E.mint} w={600}>Tokens</T>
      {[0, 1, 2].map((i) => { const has = i < left; return <g key={i} transform={`translate(${486 + i * 78} 146)`}><circle r={29} fill="none" stroke={E.mint} strokeWidth={4} strokeDasharray="7 7" opacity={0.6} />{has && <><circle r={30} fill={E.amber} /><circle r={19} fill="none" stroke={E.amberD} strokeWidth={5} /></>}</g> })}
      {starts.map((s, i) => { const v = go(p, s, 1.15, linear); return v > 0 && v < 1 && car(lerp(-160, 980, v), colors[i], i) })}
      {car(lerp(-180, 236, stop), colors[3], 3)}
      <g transform={`translate(520 470) rotate(${78 * (1 - shut)})`}><rect x={-196} y={-13} width={210} height={26} rx={13} fill="#fff" />{[0, 1, 2].map((i) => <rect key={i} x={-176 + i * 62} y={-13} width={30} height={26} fill={E.coral} />)}</g>
      <rect x={500} y={420} width={104} height={160} rx={16} fill={E.forest} /><circle cx={552} cy={468} r={21} fill={shut > 0.5 ? '#FF5A47' : '#5BE39F'} />
    </Pic>
  )
}
/** A water tank: the float falls, the valve opens, the level comes back. */
function Tank({ p }: { p: number }) {
  const low = go(p, 0.3, 0.55, INOUT) - go(p, 1.0, 1.0, INOUT), y = lerp(260, 420, low), fill = p > 0.8 && low > 0.04, wave = Array.from({ length: 15 }, (_, i) => `${i ? 'L' : 'M'}${122 + i * 37} ${y + Math.sin(i * 0.9 + p * 7) * 5}`).join('')
  const ang = Math.atan2(y - 178, 210)
  return (
    <Pic>
      <Shade x={380} y={634} w={620} /><rect x={150} y={596} width={36} height={36} fill={E.forest} /><rect x={574} y={596} width={36} height={36} fill={E.forest} />
      <rect x={106} y={110} width={548} height={492} rx={34} fill="#F2FBF5" />
      <clipPath id="tk"><rect x={122} y={126} width={516} height={460} rx={22} /></clipPath>
      <g clipPath="url(#tk)">{fill && <rect x={196} y={196} width={26} height={y - 190} rx={10} fill={E.sky} />}<path d={`${wave}V600H122z`} fill={E.sky} /><path d={`${wave}V${y + 40}H122z`} fill="#A5DBF2" opacity={0.7} /></g>
      <rect x={106} y={110} width={548} height={492} rx={34} fill="none" stroke={E.forest} strokeWidth={18} />
      <path d="M0 158H200a14 14 0 0 1 14 14v20" fill="none" stroke={E.forest} strokeWidth={34} /><rect x={226} y={158} width={40} height={40} rx={10} fill={E.amber} />
      <g transform={`translate(246 178) rotate(${(ang * 180) / Math.PI})`}><rect y={-8} width={Math.hypot(210, y - 178)} height={16} rx={8} fill={E.ink} /></g><circle cx={456} cy={y - 6} r={48} fill={E.coral} /><path d={`M418 ${y - 26}a48 48 0 0 1 40-26`} stroke="#fff" strokeWidth={8} strokeLinecap="round" fill="none" opacity={0.6} />
      <path d="M654 536h70a18 18 0 0 1 18 18v22" fill="none" stroke={E.forest} strokeWidth={30} />{p > 0.2 && p < 1.0 && <rect x={729} y={584} width={26} height={62} rx={10} fill={E.sky} />}
    </Pic>
  )
}
const Person = ({ x, y, s = 1, color, hair = E.ink, children }: { x: number; y: number; s?: number; color: string; hair?: string; children?: ReactNode }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-62 120V92q0-56 62-56t62 56v28z" fill={color} /><circle r={38} fill="#E9B48C" /><path d="M-40 0a40 40 0 0 1 80 0q-14-22-40-22T-40 0z" fill={hair} />{children}</g>
/** Many voices, and the one you listen for. */
function Party({ p }: { p: number }) {
  const hear = go(p, 1.05, 0.4), talk = [{ x: 130, y: 190, c: E.sky, word: 'lunch', bx: 130, by: 82 }, { x: 380, y: 150, c: E.amber, word: 'cricket', bx: 380, by: 42 }, { x: 630, y: 190, c: E.green, word: 'river', bx: 630, by: 82 }]
  return (
    <Pic>
      {hear > 0 && <path d="M604 330Q560 440 452 470" fill="none" stroke={E.green} strokeWidth={9} strokeLinecap="round" strokeDasharray="4 22" strokeDashoffset={-p * 40} opacity={hear} />}
      {talk.map((k, i) => { const on = i === 2, v = go(p, i * 0.12 - 0.05, 0.35), dim = on ? 1 : 1 - 0.68 * hear, w = k.word.length * 23 + 58, bob = Math.sin(p * 7 + i * 2) * (on ? 4 : 4 * (1 - hear)); return (
        <g key={k.word} opacity={dim}><Person x={k.x} y={k.y + 60} color={k.c} hair={['#3A2A20', '#10261C', '#6B4024'][i]} />
          <g transform={`translate(${k.bx} ${k.by + bob}) scale(${v * (on ? 1 + 0.18 * hear : 1)})`}><rect x={-w / 2} y={-38} width={w} height={76} rx={26} fill={on && hear > 0.4 ? E.green : '#fff'} /><path d="M-12 34L4 62L18 34z" fill={on && hear > 0.4 ? E.green : '#fff'} /><T x={0} y={0} size={38} fill={on && hear > 0.4 ? '#fff' : E.ink}>{k.word}</T></g></g>) })}
      <Shade x={380} y={664} w={330} /><Person x={380} y={480} s={1.5} color={E.coral} hair={E.ink} /><circle cx={440} cy={484} r={13} fill="#D99C74" />
      <g transform="translate(166 520)" opacity={go(p, 0.45, 0.3)}><rect x={-96} y={-44} width={192} height={88} rx={30} fill="#fff" /><circle cx={112} cy={16} r={11} fill="#fff" /><circle cx={136} cy={6} r={7} fill="#fff" /><T x={0} y={0} size={42}>bank?</T></g>
    </Pic>
  )
}
export const EVERYDAY = { py: Coins, db: Drawers, os: Junction, net: Letter, api: Gate, infra: Tank, ai: Party }
