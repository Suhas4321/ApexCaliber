import type { ReactNode } from 'react'
import { Img, staticFile } from 'remotion'
import { type Cam, Computer, mixCam } from './Computer'
import { COACH, Coach, E, Hook } from './Everyday'
import { Cursor } from './Kit'
import { Arrow, Box } from './Nodes'
import { Page } from './Page'
import { LESSONS, Shop } from './Shop'
import states from './data/v3-shop-states.json'
import { C, F, FREE, lerp, put } from './theme'
import { INOUT, go, hold } from './time'
import { at, linear } from './when'
import { Words } from './Words'

const DARK = 'linear-gradient(#13201A, #0B120F 58%, #080D0B)'
export const SHOP = at('sd') - 0.4, OTHER = at('other') - 0.4, HERE4 = at('here') - 0.45, WALL = at('real') - 0.45

/* ---------- System Design: the app's own page, a shop that grows with every lesson ---------- */
const LOW: Cam = { x: 720, y: 441, z: 0.842 } // whole, above the line with the nine stops
const ADD = [at('sd', 0) - 0.05, at('sd', 2) - 0.05, at('sd', 3) + 0.95, ...[0, 0.27, 0.54, 0.81, 1.08, 1.35].map((x) => at('sd', 4) + x)]
export function ShopScene({ t }: { t: number }) {
  if (t < SHOP - 1.2 || t > OTHER + 0.7) return null
  const up = go(t, SHOP, 0.8, INOUT), cam = { ...LOW, y: lerp(-720, LOW.y, up) }, done = ADD.filter((a) => t >= a + 0.3).length
  const on = Object.fromEntries(LESSONS.flatMap((keys, i) => keys.map((k, j) => [k, go(t, ADD[i] + j * 0.11, 0.5)])))
  const v = mixCam(mixCam({ x: 720, y: 383, z: 1 }, { x: 845, y: 497, z: 1.32 }, go(t, SHOP + 1.15, 1.2, INOUT)), { x: 845, y: 508, z: 1.36 }, go(t, ADD[1], 5, linear))
  const crowd = hold(t, at('sd', 1), ADD[1] + 0.45, 0.25), slow = hold(t, at('sd', 3), ADD[2] + 0.4, 0.25)
  return (
    <div style={{ position: 'absolute', inset: 0, visibility: t > SHOP - 0.05 ? 'visible' : 'hidden' }}>
      <Computer cam={cam} tab="System Design">
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1440, height: 856, transformOrigin: '0 0', transform: `translate(${720 - v.x * v.z}px, ${383 - v.y * v.z}px) scale(${v.z})` }}>
          <Page name="v3-shop" show={t > SHOP - 0.05} draw={(d) => { for (const [sel, html] of Object.entries(states[done] as Record<string, string | null>)) { const e = d.querySelector<HTMLElement>(sel); if (e && html && e.dataset.n !== String(done)) { e.innerHTML = html; e.dataset.n = String(done) } } }} />
          <Shop on={on} busy={{ server1: crowd, database: slow }} rush={crowd > 0.3 && t < ADD[1] + 0.12 ? t : 0} pulse={go(t, ADD[8] + 0.5, 1.1, linear)} x={332} y={326} width={1026} />
        </div>
      </Computer>
    </div>
  )
}

/* ---------- Other places: a wall of text, and an answer to copy. No names, no logos. ---------- */
const GREY = '#E4E7E5', LINE = '#C6CDC9'
export function Others({ t }: { t: number }) {
  if (t < OTHER - 0.05 || t > HERE4 + 0.7) return null
  const v = go(t, OTHER, 0.65, INOUT), second = at('other', 0), copy = second + 0.72, out = go(t, HERE4, 0.65, INOUT)
  const sheet = (x: number, from: number, children: ReactNode, dim = 0) => { const s = go(t, from, 0.6); return <div style={{ position: 'absolute', ...put(x, 262 + (1 - s) * 900), width: 800, height: 900, borderRadius: 30, background: '#fff', overflow: 'hidden', boxShadow: '0 40px 80px -30px rgba(20,35,28,.35)', opacity: 1 - 0.45 * dim }}>{children}</div> }
  const bar = (key: string | number, w: number, h = 16, color = LINE, l = 0) => <div key={key} style={{ width: w, height: h, marginLeft: l, borderRadius: 9, background: color }} />
  const code: [number, number][][] = [[[0, 90], [0, 220]], [[50, 70], [0, 300]], [[100, 120], [0, 90]], [[100, 80], [0, 160]], [[100, 100], [0, 70]], [[150, 200], [0, 120]], [[150, 90], [0, 250]], [[150, 160], [0, 60]], [[150, 130], [0, 90]], [[100, 110], [0, 80]]]
  return (
    <div style={{ position: 'absolute', inset: 0, background: GREY, transform: `translateY(${(1 - v) * 1080 - out * 320}px)`, overflow: 'hidden' }}>
      {sheet(lerp(560, 120, go(t, second - 0.35, 0.6, INOUT)), OTHER + 0.3, (
        <div style={{ padding: '54px 60px', display: 'grid', gap: 22, transform: `translateY(${-150 * go(t, OTHER + 0.9, 3.4, linear)}px)` }}>
          {bar('h', 430, 40, '#5D6964')}{bar('d', 250, 14, '#D9DEDB')}<div style={{ height: 6 }} />
          {Array.from({ length: 34 }, (_, i) => i % 9 === 8 ? bar(i, 300, 26, '#7D8983') : bar(i, i % 9 === 7 ? 390 : 680 - ((i * 37) % 50)))}
        </div>), go(t, second - 0.1, 0.35))}
      {sheet(1000, second - 0.25, (
        <>
          <div style={{ height: 104, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 36px 0 60px', borderBottom: `3px solid ${GREY}` }}>
            <span style={{ font: `700 40px ${F.display}`, color: '#3C4743' }}>Answer</span>
            <span style={{ padding: '13px 28px 15px', borderRadius: 14, background: t > copy ? '#3C4743' : '#EDF0EE', color: t > copy ? '#fff' : '#3C4743', font: `600 30px/1 ${F.text}` }}>{t > copy ? 'Copied' : 'Copy'}</span>
          </div>
          <div style={{ padding: '46px 60px', display: 'grid', gap: 30 }}>{code.map((r, i) => <div key={i} style={{ display: 'flex', gap: 18 }}>{r.map(([l, w], k) => bar(k, w, 20, t > copy ? '#9FC6F2' : k ? LINE : '#8E9A94', l))}</div>)}</div>
        </>))}
      <div style={{ position: 'absolute', left: 0, top: 0, transform: 'scale(1.5)', transformOrigin: '0 0' }}><Cursor v={hold(t, copy - 0.6, copy + 1.6, 0.2)} x={lerp(1010, 1140, go(t, copy - 0.6, 0.5, INOUT))} y={lerp(330, 214, go(t, copy - 0.6, 0.5, INOUT))} press={Math.sin(go(t, copy - 0.1, 0.24, linear) * Math.PI)} ring={go(t, copy, 0.4)} /></div>
      <Words t={t} from={at('other')} to={second - 0.08} text="Other places give you pages to *read…*" y={142} size={84} ink="#1D2623" hot="#8A5A12" />
      <Words t={t} from={second} to={HERE4 + 0.3} text="…or an answer to *copy.*" y={142} size={84} ink="#1D2623" hot="#8A5A12" />
      <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0.4 * out }} />
    </div>
  )
}

/* ---------- Here: the same four steps, in every track ---------- */
const STEP = [0, 1, 2, 3].map((k) => at('here', k)), W = 424, GAP = 32, X0 = (1920 - 4 * W - 3 * GAP) / 2
export function Steps({ t }: { t: number }) {
  if (t < HERE4 - 0.05 || t > WALL + 0.8) return null
  const v = go(t, HERE4, 0.65, INOUT), out = go(t, WALL, 0.7, INOUT)
  const names = ['Something you know', 'Watch it move', 'Try it yourself', 'Say it in the interview']
  const p = Math.max(0, t - STEP[1]), flip = (i: number) => go(p, 0.15 + i * 0.28, 0.3, INOUT), run = STEP[2] + 0.45, tick = go(t, run + 0.2, 0.3)
  const inside: ReactNode[] = [
    <div key="a" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#E6F5EB 0 70%, #A9D6BC 70%)' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 262, height: 7, background: E.ink }} />
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${lerp(420, -52, go(t, STEP[0] - 0.15, 0.9))}px, 116px) scale(.8)`, transformOrigin: '0 0' }}>{[0, 1, 2].map((i) => <div key={i} style={{ position: 'absolute', left: i * 300 - 40, top: 0 }}><Coach n={i + 1} body={1} turn={(1 - go(t, STEP[0] - 0.15, 0.9)) * 900} /><div style={{ position: 'absolute', left: COACH.w, top: 136 }}><Hook open={0} hot={0} /></div></div>)}</div>
    </div>,
    <div key="b" style={{ position: 'absolute', inset: 0, background: '#0A110E' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transform: 'scale(.47)', transformOrigin: '0 0' }}>{[0, 1, 2].map((i) => <div key={i}><Box n={i + 1} x={160 + i * 292} y={350} edge={flip(i) > 0.5 ? 0.95 : 0.3} />{i < 2 && <Arrow x={160 + (flip(i) > 0.5 ? i + 1 : i) * 292} y={350} len={76} a={flip(i) > 0.5 ? 180 : 0} color={flip(i) > 0.5 ? C.accent : '#7D9187'} v={Math.abs(flip(i) - 0.5) * 2} />}</div>)}</div>
    </div>,
    <div key="c" style={{ position: 'absolute', inset: 0, background: '#0A110E', padding: '42px 34px', font: `500 27px/46px ${F.code}`, color: '#DCE6E0', whiteSpace: 'pre' }}>
      {['nxt = cur.next', 'cur.next = prev', 'prev = cur', 'cur = nxt'].map((l, i) => <div key={l}><span style={{ color: '#5E7268' }}>{i + 6}  </span>{l.slice(0, Math.max(0, Math.floor((t - STEP[2] + 0.35 - i * 0.16) * 60)))}</div>)}
      <div style={{ position: 'absolute', left: 34, top: 252, padding: '9px 20px 11px', borderRadius: 12, background: 'rgba(0,245,155,.14)', color: C.accent, font: `600 27px/1.2 ${F.text}`, opacity: tick, transform: `scale(${1.3 - 0.3 * tick})`, transformOrigin: '0 50%' }}>All 7 tests passed</div>
    </div>,
    <div key="d" style={{ position: 'absolute', inset: 0, background: '#0A110E' }}>
      <div style={{ position: 'absolute', left: 30, top: 44, width: 364, padding: '24px 26px 28px', boxSizing: 'border-box', borderRadius: '26px 26px 26px 6px', background: '#F4F6F5', color: '#10261C', font: `600 28px/1.32 ${F.text}`, transform: `scale(${go(t, STEP[3] - 0.05, 0.4)})`, transformOrigin: '0 100%' }}>“It’s a singly linked list, so each node only has a next pointer…”</div>
      <div style={{ position: 'absolute', right: 32, top: 262, font: `600 34px/1.2 ${F.code}`, color: C.accent, opacity: go(t, STEP[3] + 0.1, 0.3) }}>{['1:00', '0:59', '0:58'][Math.max(0, Math.min(2, Math.floor(t - STEP[3])))]}</div>
    </div>,
  ]
  return (
    <div style={{ position: 'absolute', inset: 0, background: DARK, transform: `translate(${-out * 1920}px, ${(1 - v) * 1080}px)`, overflow: 'hidden' }}>
      <Words t={t} from={at('here')} to={999} text="Here, always the same *four* *steps.*" y={158} size={92} ink={C.t1} hot={C.accent} />
      {names.map((n, i) => {
        const rise = go(t, HERE4 + 0.45 + i * 0.07, 0.6), on = go(t, STEP[i] - 0.1, 0.35), now = on * (i < 3 ? 1 - go(t, STEP[i + 1] - 0.1, 0.35) : 1), count = hold(t, at('here') + 0.85 + i * 0.29, at('here') + 1.16 + i * 0.29, 0.16) // it counts the four cards first
        return (
          <div key={n} style={{ position: 'absolute', ...put(X0 + i * (W + GAP), 318 + (1 - rise) * 800 - now * 16 - count * 12), width: W, height: 560, borderRadius: 32, background: '#15201B', overflow: 'hidden', boxShadow: `0 0 0 ${lerp(2, 5, Math.max(now, count))}px ${on > 0.5 || count > 0.3 ? `rgba(0,245,155,${lerp(0.35, 1, Math.max(now, count))})` : 'rgba(255,255,255,.12)'}, 0 40px 80px -30px #000`, opacity: rise }}>
            <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 330, overflow: 'hidden', filter: `brightness(${lerp(0.5, 1, on)}) saturate(${lerp(0.3, 1, on)})` }}>{inside[i]}</div>
            <div style={{ position: 'absolute', left: 32, top: 362, width: 50, height: 50, borderRadius: 99, background: on > 0.5 ? C.accent : '#2C3B34', color: on > 0.5 ? '#06130D' : '#9FB3A9', font: `800 30px/48px ${F.display}`, textAlign: 'center' }}>{i + 1}</div>
            <div style={{ position: 'absolute', left: 32, top: 430, width: 372, font: `700 42px/1.14 ${F.display}`, letterSpacing: '-.02em', color: on > 0.5 ? C.t1 : '#9FB3A9' }}>{n}</div>
          </div>
        )
      })}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 946, textAlign: 'center', font: `600 34px/1.3 ${F.text}`, color: '#A9BDB3', opacity: go(t, STEP[3] + 0.5, 0.4) }}>In all nine tracks</div>
    </div>
  )
}

/* ---------- The wall: pictures of the app's real pages ---------- */
const TILES = ['home', 'v2-word', 'v3-block2', 'v2-wrong', 'v2-story1', 'v3-view', 'v2-pass', 'v2-guide', 'v2-db1', 'v2-os4', 'demo-server-4', 'v2-ai0'], TW = 446, TH = 265, TG = 24, TX = 32, TY = 214
export function Wall({ t, end }: { t: number; end: number }) {
  if (t < WALL - 0.8 || t > end + 0.6) return null
  const come = go(t, WALL, 0.7, INOUT), back = go(t, WALL + 0.75, 1.35, INOUT), z = lerp(1920 / TW, 1, 0) * (1 / (1920 / TW)) ** back * (1 - 0.005 * Math.max(0, t - WALL - 2.1))
  // It starts on one page, the picture view, and steps back until all of them stand there.
  const fx = TX + TW + TG + TW / 2, fy = TY + TH + TG + TH / 2, k = (1 / z - 1 / (1920 / TW)) / (1 - 1 / (1920 / TW)), cx = lerp(fx, 960, k), cy = lerp(fy, 540, k), out = go(t, end, 0.5, INOUT)
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: DARK, transform: `translateX(${(1 - come) * 1920}px)`, opacity: 1 - out }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${960 - cx * z}px, ${540 - cy * z}px) scale(${z}) ${FREE}` }}>
        {TILES.map((n, i) => <Img key={n} src={staticFile(`wall/${n}.jpg`)} style={{ position: 'absolute', left: TX + (i % 4) * (TW + TG), top: TY + Math.floor(i / 4) * (TH + TG), width: TW, height: TH, borderRadius: 14 * back, boxShadow: '0 0 0 1.5px rgba(255,255,255,.3), 0 20px 40px -16px #000' }} />)}
      </div>
      <Words t={t} from={at('real') + 1.05} to={at('real', 0) - 0.02} text="More than a *video.*" y={104} size={88} ink={C.t1} hot={C.accent} />
      <Words t={t} from={at('real', 0) + 0.05} to={at('real', 1) - 0.1} text="Every screen is a *real* *page.*" y={104} size={88} ink={C.t1} hot={C.accent} />
      <Words t={t} from={at('real', 1)} to={end + 0.2} text="436 lessons, waiting for *you.*" y={104} size={88} ink={C.t1} hot={C.accent} />
    </div>
  )
}
