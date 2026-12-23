import type { CSSProperties, ReactNode } from 'react'
import land from './data/land.json'
import robot from './data/robot.json'
import SystemPartArt, { type SystemPartType } from './SystemParts'
import { C, F, lerp, mix } from './theme'
import { INOUT, go } from './time'

/**
 * The pictures on the four lesson pages. Each is one thing everybody knows at first look:
 * a table with a query, programs on a CPU, a globe with messages, an AI chat. Drawn for the film.
 * p = seconds since the page came in. Order 62 runs through three of them.
 */
const W = 1560, H = 800, HEAD = 84
const linear = (n: number) => n
const BLUE = C.compare, AMBER = '#f5b83d', ROSE = '#fb7185', INK = '#062417'
const box = (left: number, top: number, width: number, height: number, more: CSSProperties = {}): CSSProperties => ({ position: 'absolute', left, top, width, height, ...more })
const Panel = ({ x, y, w, h, title, children }: { x: number; y: number; w: number; h: number; title: string; children?: ReactNode }) => (
  <div style={box(x, y, w, h, { borderRadius: 22, background: '#0c110f', border: `2px solid ${C.line2}`, overflow: 'hidden', boxShadow: '0 24px 60px rgba(0,0,0,.45)' })}>
    <div style={{ height: 58, display: 'flex', alignItems: 'center', padding: '0 26px', background: '#1a221e', borderBottom: `2px solid ${C.line}`, font: `600 27px ${F.text}`, color: C.t2 }}>{title}</div>
    {children}
  </div>
)
const Part = ({ type, x, y, w }: { type: SystemPartType; x: number; y: number; w: number }) => (
  <svg className="shop" viewBox="0 0 96 82" style={box(x - w / 2, y - w * 0.4, w, w * 0.854, { overflow: 'visible' })}>
    <defs><linearGradient id="drum"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient></defs>
    <ellipse cx={48} cy={71} rx={46} ry={9} fill={C.live} opacity={0.3} /><g data-lit><SystemPartArt type={type} state="ok" fill={3} shade="drum" /></g>
  </svg>
)

/** DBMS: an SQL query on the left, the orders table on the right; the search goes down the rows and order 62 comes out. */
const ROWS = [[59, 'Green tea', 'Picked up'], [60, 'Samosa', 'Picked up'], [61, 'Filter coffee', 'Picked up'], [62, 'Masala chai', 'Ready'], [63, 'Lemon tea', 'Making'], [64, 'Veg puff', 'Making']] as const
export function Dbms({ p }: { p: number }) {
  const run = go(p, 0.12, 0.2), scan = go(p, 0.2, 0.42, INOUT) * 3, hit = go(p, 0.62, 0.26), ROW = 84, top = 196
  const word = (text: string, color: string) => <span style={{ color }}>{text}</span>
  return (
    <>
      <Panel x={44} y={124} w={520} h={330} title="Query">
        <pre style={{ margin: 0, padding: '26px 30px', font: `700 45px/1.5 ${F.code}`, color: C.t1 }}>{word('SELECT', BLUE)} *{'\n'}{word('FROM', BLUE)} orders{'\n'}{word('WHERE', BLUE)} id = {word('62', C.accent)}</pre>
      </Panel>
      <Part type="database" x={304} y={622} w={290} />
      <svg style={box(0, 0, W, H)}><path d="M430 604C520 604 540 500 612 460" fill="none" stroke={C.accent} strokeWidth={9} strokeLinecap="round" pathLength={1} strokeDasharray={`${run} 2`} /></svg>
      <Panel x={612} y={124} w={904} h={640} title="orders">
        <div style={{ display: 'flex', height: 74, alignItems: 'center', font: `700 30px ${F.code}`, color: C.t3, borderBottom: `2px solid ${C.line2}` }}><span style={{ width: 190, paddingLeft: 40 }}>id</span><span style={{ width: 400 }}>item</span><span>status</span></div>
      </Panel>
      {ROWS.map(([id, item, status], i) => {
        const me = id === 62, near = Math.max(0, 1 - Math.abs(scan - i)) * (1 - hit), on = me ? hit : 0
        return (
          <div key={id} style={box(614, top + 62 + i * ROW, 900, ROW, { display: 'flex', alignItems: 'center', zIndex: me ? 2 : 1, borderRadius: 16 * on, borderBottom: i < 5 && !on ? `2px solid ${C.line}` : undefined, background: me && hit > 0 ? mix('#12211a', C.accent, hit) : `rgba(0,245,155,${0.24 * near})`, color: mix(C.t1, on ? INK : '#5d6963', me ? on : hit), font: `600 38px ${F.text}`, transform: `scale(${1 + 0.045 * on})`, boxShadow: on ? `0 18px 50px rgba(0,245,155,${0.35 * on})` : undefined })}>
            <span style={{ width: 188, paddingLeft: 38, font: `700 40px ${F.code}` }}>{id}</span><span style={{ width: 400 }}>{item}</span><span>{status}</span>
          </div>
        )
      })}
    </>
  )
}

/** Operating Systems: four programs are open, one CPU; it runs each for a moment, in turn. */
const ICON: Record<string, ReactNode> = {
  Browser: <><circle cx={24} cy={24} r={16} /><path d="M8 24h32M24 8c-10 9-10 23 0 32M24 8c10 9 10 23 0 32" /></>,
  Music: <><path d="M18 34V12l20-4v22" /><circle cx={13} cy={34} r={5} /><circle cx={33} cy={30} r={5} /></>,
  Editor: <path d="M16 14 6 24l10 10M32 14l10 10-10 10M27 10l-6 28" />,
  Camera: <><path d="M6 15h9l4-6h10l4 6h9v24H6z" /><circle cx={24} cy={26} r={8} /></>,
}
const APPS = [['Browser', BLUE], ['Music', C.live], ['Editor', AMBER], ['Camera', ROSE]] as const
const AppIcon = ({ name, color, size }: { name: string; color: string; size: number }) => (
  <span style={{ display: 'grid', placeItems: 'center', flex: 'none', width: size, height: size, borderRadius: size * 0.26, background: color }}><svg viewBox="0 0 48 48" width={size * 0.68} height={size * 0.68} fill="none" stroke="#07130e" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">{ICON[name]}</svg></span>
)
export function Os({ p }: { p: number }) {
  const SLOT = 0.145, q = Math.max(0, p + 0.04) / SLOT, now = Math.floor(q) % 4, [name, color] = APPS[now], N = 9
  return (
    <>
      <Panel x={44} y={124} w={690} h={474} title="Open programs" />
      {APPS.map(([n, c], i) => (
        <div key={n} style={box(58, 192 + i * 99, 662, 90, { display: 'flex', alignItems: 'center', gap: 24, padding: '0 22px', borderRadius: 18, background: i === now ? mix('#0c110f', c, 0.24) : 'transparent', border: `3px solid ${i === now ? c : 'transparent'}`, font: `600 38px ${F.text}`, color: i === now ? C.t1 : C.t2 })}>
          <AppIcon name={n} color={i === now ? c : mix('#2a332e', c, 0.45)} size={62} />{n}<span style={{ marginLeft: 'auto', color: i === now ? c : '#6d7972', fontSize: 33 }}>{i === now ? 'Running' : 'Waiting'}</span>
        </div>
      ))}
      <svg style={box(0, 0, W, H)}>
        <path d={`M734 ${237 + now * 99}H800Q850 ${237 + now * 99} 850 361H940`} fill="none" stroke={color} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
        {[0, 1, 2, 3, 4, 5].map((i) => <g key={i} fill="#c9a94e"><rect x={1002 + i * 56} y={130} width={26} height={462} rx={7} /><rect x={940} y={212 + i * 56} width={462} height={26} rx={7} /></g>)}
        <defs><linearGradient id="chip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3f6f4" /><stop offset="1" stopColor="#a9b5af" /></linearGradient></defs>
        <rect x={966} y={156} width={410} height={410} rx={34} fill="url(#chip)" /><rect x={1018} y={208} width={306} height={306} rx={24} fill={mix('#0d1512', color, 0.2)} stroke={color} strokeWidth={8} />
      </svg>
      <div style={box(1018, 238, 306, 250, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between' })}><AppIcon name={name} color={color} size={140} /><span style={{ font: `700 62px ${F.display}`, color: C.t1 }}>CPU</span></div>
      <div style={box(44, 636, 1472, 118, { display: 'flex', gap: 10, padding: 12, borderRadius: 22, background: '#0c110f', border: `2px solid ${C.line2}` })}>
        {Array.from({ length: N }, (_, i) => { const v = Math.min(1, Math.max(0, q - i)), [n, c] = APPS[i % 4]; return <span key={i} style={{ flex: 1, borderRadius: 12, background: '#1a221e', overflow: 'hidden', position: 'relative' }}><span style={{ position: 'absolute', inset: 0, width: `${v * 100}%`, background: c }} />{v > 0.5 && <svg viewBox="0 0 48 48" width={54} height={54} style={{ position: 'absolute', left: '50%', top: '50%', margin: -27 }} fill="none" stroke="#07130e" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">{ICON[n]}</svg>}</span> })}
      </div>
    </>
  )
}

/** Networking: a message flies round the world to a server, and the answer comes back. */
const R = 500, GX = 780, GY = 640
function onGlobe(lon: number, lat: number, spin: number, r = R) {
  const a = ((lon - 52 - spin) * Math.PI) / 180, b = (lat * Math.PI) / 180, tilt = -0.22
  const x = Math.cos(b) * Math.sin(a), y0 = Math.sin(b), z0 = Math.cos(b) * Math.cos(a)
  return { x: GX + r * x, y: GY - r * (y0 * Math.cos(tilt) + z0 * Math.sin(tilt)), z: z0 * Math.cos(tilt) - y0 * Math.sin(tilt) }
}
export function Net({ p }: { p: number }) {
  const spin = -4 + p * 6, ask = go(p, 0, 0.32, INOUT), back = [0, 1, 2].map((i) => go(p, 0.36 + i * 0.07, 0.34, INOUT))
  const a = { x: 330, y: 500 }, b = { x: 1230, y: 500 }
  const arc = (k: number, lift: number) => { const m = { x: 780, y: 500 - lift * 2 }, u = 1 - k; return { x: u * u * a.x + 2 * u * k * m.x + k * k * b.x, y: u * u * a.y + 2 * u * k * m.y + k * k * b.y } }
  const path = (lift: number, rev = false) => rev ? `M${b.x} ${b.y}Q780 ${500 - lift * 2} ${a.x} ${a.y}` : `M${a.x} ${a.y}Q780 ${500 - lift * 2} ${b.x} ${b.y}`
  const tag = (x: number, y: number, text: string, bg: string, v: number) => v > 0 && <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${lerp(0.8, 1, v)})`, opacity: Math.min(1, v * 2), padding: '12px 30px', borderRadius: 40, background: bg, color: INK, font: `700 38px ${F.code}`, whiteSpace: 'nowrap' }}>{text}</div>
  const q = arc(ask, 230)
  return (
    <>
      <svg style={box(0, HEAD, W, H - HEAD)} viewBox={`0 ${HEAD} ${W} ${H - HEAD}`}>
        <defs><radialGradient id="sea" cx=".5" cy=".2" r=".8"><stop offset="0" stopColor="#1d4a3a" /><stop offset=".55" stopColor="#0f241d" /><stop offset="1" stopColor="#0a1310" /></radialGradient><radialGradient id="air"><stop offset=".86" stopColor={C.live} stopOpacity=".34" /><stop offset="1" stopColor={C.live} stopOpacity="0" /></radialGradient></defs>
        <circle cx={GX} cy={GY} r={R * 1.12} fill="url(#air)" /><circle cx={GX} cy={GY} r={R} fill="url(#sea)" stroke={C.live} strokeOpacity={0.5} strokeWidth={2.5} />
        {(land as number[][]).map(([lon, lat], i) => { const d = onGlobe(lon, lat, spin); return d.z > 0.04 && d.y < H + 8 ? <circle key={i} cx={d.x} cy={d.y} r={2.6 + 4 * d.z} fill="#7fe9b8" opacity={0.25 + 0.6 * d.z} /> : null })}
        <path d={path(230)} fill="none" stroke={BLUE} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray={`${ask} 2`} />
        <path d={path(60, true)} fill="none" stroke={C.accent} strokeWidth={10} strokeLinecap="round" pathLength={1} strokeDasharray={`${back[0]} 2`} />
        {ask > 0 && ask < 1 && <circle cx={q.x} cy={q.y} r={24} fill="#fff" stroke={BLUE} strokeWidth={10} />}
        {back.map((k, i) => { const d = arc(1 - k, 60); return k > 0 && k < 1 && <rect key={i} x={d.x - 25} y={d.y - 19} width={50} height={38} rx={9} fill="#fff" stroke={C.accent} strokeWidth={8} /> })}
      </svg>
      <Part type="phone" x={196} y={540} w={310} /><Part type="server" x={1364} y={540} w={310} />
      {tag(780, 212, 'GET /orders/62', BLUE, go(p, 0.02, 0.2))}{tag(780, 512, '200 OK', C.accent, go(p, 0.42, 0.2))}
    </>
  )
}

/** GenAI: an AI chat. It looks up the order and types its answer, word by word. */
const WORDS = 'Yes! Your masala chai is ready.'.split(' ')
/** The illustration's colours (the app's --ds-ill-* names). */
const ART = { ['--ds-ill-accent' as string]: '#3fcf8e', ['--ds-ill-fill' as string]: '#f4f7f5', ['--ds-ill-ink' as string]: '#12201a', ['--ds-ill-soft' as string]: '#dfe8e3' } as CSSProperties
const Spark = ({ size, color }: { size: number; color: string }) => <svg viewBox="0 0 48 48" width={size} height={size} style={{ flex: 'none' }}><path d="M20 6c2 12 5 15 17 18-12 3-15 6-17 18-2-12-5-15-17-18 12-3 15-6 17-18zM39 3c.8 5 2 6.200 7 7-5 .8-6.200 2-7 7-.8-5-2-6.200-7-7 5-.8 6.200-2 7-7z" fill={color} /></svg>
export function GenAi({ p }: { p: number }) {
  const ask = go(p, -0.06, 0.24), look = go(p, 0.2, 0.22), done = go(p, 0.42, 0.14), said = Math.max(0, (p - 0.5) / 0.085)
  const rise = (v: number): CSSProperties => ({ opacity: Math.min(1, v * 2), transform: `translateY(${(1 - v) * 26}px)` })
  return (
    <>
      <div style={box(44, 124, 480, 640, { borderRadius: 30, background: 'radial-gradient(80% 70% at 50% 40%, #1f6b4d, #10261e 75%)' })} />
      <div style={{ ...box(62, 238, 444, 498), ...ART }} dangerouslySetInnerHTML={{ __html: robot.svg }} />
      <Panel x={564} y={124} w={952} h={640} title="AI assistant" />
      <div style={{ ...box(0, 212, 1480, 96), ...rise(ask), display: 'flex', justifyContent: 'flex-end' }}><span style={{ padding: '0 40px', borderRadius: '30px 30px 8px 30px', background: '#2b3a5a', color: '#eaf2ff', font: `600 46px/96px ${F.text}` }}>Is order 62 ready?</span></div>
      {look > 0 && <div style={{ ...box(604, 342, 860, 66), ...rise(look), display: 'flex', alignItems: 'center', gap: 18, font: `600 34px ${F.text}`, color: C.t2 }}>
        <svg viewBox="0 0 48 48" width={48} height={48} fill="none" stroke={C.accent} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">{done > 0.5 ? <path d="M9 25l10 10 20-22" /> : <><circle cx={21} cy={21} r={13} /><path d="M31 31l10 10" /></>}</svg>{done > 0.5 ? 'Looked up' : 'Looking up'} order 62</div>}
      {said > 0 && <div style={box(604, 428, 872, 200, { borderRadius: '8px 30px 30px 30px', background: '#123a2a', border: `3px solid ${C.live}`, display: 'flex', gap: 22, padding: '24px 28px', font: `600 60px/1.24 ${F.text}`, color: C.t1 })}>
        <Spark size={58} color={C.accent} /><span>{WORDS.map((w, i) => said > i && <span key={i} style={{ color: mix(C.accent, C.t1, Math.min(1, Math.max(0, (said - i - 1) / 2))) }}>{w}{i === 3 ? <br /> : ' '}</span>)}{said < WORDS.length + 1 && <span style={{ display: 'inline-block', width: 22, height: 46, borderRadius: 4, background: C.accent, verticalAlign: -6 }} />}</span></div>}
      <div style={box(604, 652, 872, 80, { borderRadius: 40, border: `2px solid ${C.line2}`, background: '#151c19', display: 'flex', alignItems: 'center', padding: '0 12px 0 34px', font: `500 32px ${F.text}`, color: C.t3 })}>Ask anything<span style={{ marginLeft: 'auto', width: 58, height: 58, borderRadius: 58, background: C.accent, display: 'grid', placeItems: 'center' }}><svg viewBox="0 0 48 48" width={36} height={36} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"><path d="M24 40V9M11 21 24 8l13 13" /></svg></span></div>
    </>
  )
}

/** The empty box on the frozen lesson pages (scripts/capture/pages.mjs), in screen pixels. */
const STAGE = { x: 345, y: 189, w: 1052, h: 490 }
/** One picture in its lesson page. The pictures are drawn 1560 wide, from y = 84 to 800. */
export function Stage({ children }: { children: ReactNode }) {
  const k = STAGE.w / W
  return (
    <div style={{ position: 'absolute', left: STAGE.x, top: STAGE.y, width: STAGE.w, height: STAGE.h, borderRadius: 18, overflow: 'hidden', background: 'radial-gradient(90% 80% at 50% 0%, #1d2a24, #121916 60%, #0e1411)', boxShadow: `inset 0 0 0 1px ${C.line2}` }}>
      <div style={{ position: 'absolute', left: 0, top: -HEAD * k + 1, width: W, height: H, transformOrigin: '0 0', transform: `scale(${k})` }}>{children}</div>
    </div>
  )
}
