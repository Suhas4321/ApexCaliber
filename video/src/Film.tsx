import type { ReactNode } from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'
import { Bars, type Cam as BarCam, barH, barX, project } from './Bars'
import { type Cam, Backdrop, Computer, mixCam } from './Computer'
import { Caption, Cursor, Logo } from './Kit'
import { Page } from './Page'
import { CODE, STEPS, VALUES, runAt } from './Run'
import { Dbms, GenAi, Inside, Net, Os, type Rect } from './Inside'
import { HELPER, LESSONS, Shop, placeOf } from './Shop'
import voice from './data/voice.json'
import states from './data/shop-states.json'
import { C, F, lerp } from './theme'
import { INOUT, go, hold } from './time'
import './parts.css'

export const LENGTH = 25
const linear = (n: number) => n

/** When line n of the voice starts, and when its words after the k-th pause start (scripts/voice.mjs writes both). */
const say = (n: number, k?: number) => voice[n].at + (k === undefined ? 0 : voice[n].pauses[k])

// The film follows the voice: every scene starts a moment before its line.
const T = { run: say(0, 0) - 0.15, home: say(2) - 0.45, click: say(3) - 0.3, shop: say(3) - 0.2, out: say(5) - 0.38, logo: say(5) - 0.05 }
const WIDE: Cam = { x: 720, y: 566, z: 0.855 }
const TEXT_CAM: Cam = { x: 1050, y: 420, z: 1.95 } // only code: the "just reading it" moment
const CODE_CAM: Cam = { x: 592, y: 548, z: 1.62 }
const HOME_CAM: Cam = { x: 845, y: 560, z: 1.19 } // both rows of tracks
const SHOP_CAM: Cam = { x: 845, y: 626, z: 1.5 }
const END_CAM: Cam = { x: 720, y: 472, z: 0.98 }
// The shop picture on the page, and a place in it as a place on the screen.
const SHOP = { x: 332, y: 370, width: 1026 }, onScreen = ([x, y]: number[]) => ({ x: SHOP.x + (x * SHOP.width) / 930, y: SHOP.y + ((y + 33) * SHOP.width) / 930 })
/** The flight through the shop: each stop opens a picture out of one part, on its word. at = the part's middle in the shop picture. */
const middle = ([x, y]: number[]) => [x, y + 45]
const STOPS = [
  { name: 'DBMS', at: middle(placeOf('database')), size: [96, 100], open: say(4) + 0.92, Picture: Dbms },
  { name: 'Operating Systems', at: middle(placeOf('server1')), size: [96, 100], open: say(4, 1) - 0.22, Picture: Os },
  { name: 'Networking', at: [155, 192], size: [60, 24], open: say(4, 2) - 0.3, Picture: Net },
  { name: 'GenAI', at: middle(HELPER), size: [96, 100], open: say(4, 3) + 0.22, Picture: GenAi },
]
const closeAt = (i: number) => (i + 1 < STOPS.length ? STOPS[i + 1].open - 0.32 : T.out)
const HELPER_AT = STOPS[3].open - 0.36
// The camera path: at `at` it starts to move to `to` and needs `len` seconds.
const PATH: { at: number; len: number; to: Cam }[] = [
  { at: 0.3, len: 1.1, to: TEXT_CAM }, { at: T.run - 0.1, len: 1.15, to: CODE_CAM }, { at: T.home - 0.3, len: 0.95, to: WIDE },
  { at: T.home + 1.0, len: 1.0, to: HOME_CAM }, { at: T.shop, len: 1.0, to: SHOP_CAM }, 
  ...STOPS.map((s, i) => ({ at: s.open - (i ? 0.38 : 0.6), len: i ? 0.5 : 0.75, to: { ...onScreen(s.at), z: 2.9 } })), { at: T.out, len: 1.0, to: END_CAM },
]
function camAt(t: number): Cam {
  let cam = WIDE
  for (const p of PATH) if (t > p.at) cam = mixCam(cam, p.to, go(t, p.at, p.len, INOUT))
  // The laptop turns a little while the page on it changes.
  const turn = (at: number, dir: number) => dir * Math.sin(go(t, at, 1.5, linear) * Math.PI) ** 2
  const deg = turn(T.home - 0.25, 9) + turn(T.out - 0.1, 7)
  return { ...cam, turn: Math.abs(deg) < 0.01 ? 0 : deg }
}

const HOME_SCROLL = 612
const CARD = { x: 1123, y: 44 + 1064 - HOME_SCROLL, w: 251, h: 359 } // the System Design card, on the screen
const LESSON_AT = [0, 0.42, 0.78, 1.08, 1.36, 1.64, 1.92, 2.2, 2.46].map((s) => say(3, 0) - 0.15 + s)
// The recorded run was timed for a 5 s scene; here it starts when the voice says "seeing it work" and goes a little faster.
const runTime = (t: number) => (t - T.run) / 0.8
const BARS: BarCam = { k: 0.93, rx: 52, rz: -14, cx: 309, cy: 540 }

const text = (d: Document, f: string, s: string) => { const e = d.querySelector(`[data-f=${f}]`); if (e && e.textContent !== s) e.textContent = s }

export function Film() {
  const t = useCurrentFrame() / useVideoConfig().fps
  const cam = camAt(t)
  const run = runAt(Math.min(runTime(t), 4.8))
  const slide = (at: number) => go(t, at, 0.75, INOUT)
  const home = slide(T.home), open = go(t, T.shop, 0.75, INOUT), logo = go(t, T.logo, 0.45, linear)
  const scrim = Math.min(1, Math.max(0, (cam.z - 0.95) * 3))
  const on = Object.fromEntries(LESSONS.flatMap((keys, i) => keys.map((k, j) => [k, go(t, LESSON_AT[i] + j * 0.09, 0.5)])))
  const done = LESSON_AT.filter((a) => t >= a + 0.3).length
  const tab = logo > 0.5 ? 'ApexCaliber' : open > 0.5 ? 'System Design' : home > 0.5 ? 'Home' : 'Container With Most Water'

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop drift={(720 - cam.x) * 0.12} />
      <Computer cam={cam} tab={tab}>
        <Page name="work" show={home < 1} draw={(d) => {
          text(d, 'step', String(run.step)); text(d, 'line', `Line ${run.line}`); text(d, 'cap', CODE[run.line - 1].trim())
          const vals = d.querySelector('[data-f=vals]')?.nextSibling
          const s = `height = [${VALUES.join(', ')}] · l = ${Math.round(run.pointers[0].at)} · r = ${Math.round(run.pointers[1].at)}`
          if (vals) vals.textContent = s
          const hl = d.querySelector<HTMLElement>('.trace-line-highlight'); if (hl) hl.style.transform = `translateY(${(run.row - 10) * 21}px)`
          const sl = d.querySelector('[data-f=slider]'), p = ((run.step - 1) / (STEPS - 1)) * 100
          if (sl) { (sl.children[0].firstElementChild as HTMLElement).style.width = `${p}%`; const knob = sl.children[2] as HTMLElement | undefined; if (knob?.style.left) knob.style.left = `${p}%` }
        }} style={{ transform: `translateX(${-30 * home}%)`, filter: `brightness(${1 - 0.5 * home})` }} />
        {home < 1 && <On x={-432 * home} dim={0.5 * home}><Work t={runTime(t)} run={run} /></On>}
        <Page name="home" show={home > 0 && open < 1} draw={(d) => {
          d.documentElement.scrollTop = HOME_SCROLL * go(t, T.home + 0.45, 1.05, INOUT)
          d.querySelectorAll<HTMLElement>('[data-f=card]').forEach((c, i) => {
            const v = go(t, T.home + 0.6 + (i % 4) * 0.06 + Math.floor(i / 4) * 0.1, 0.55)
            c.style.transform = `translateY(${(1 - v) * 60}px)`; c.style.opacity = String(v)
            const art = c.querySelector<HTMLElement>('.ds-track-card__art'); if (art) art.style.filter = 'brightness(1.45) saturate(1.15)'
            const on = i === 7 ? go(t, T.click - 0.35, 0.2) : 0
            c.style.boxShadow = on ? `0 0 0 ${2 * on}px #00F59B` : ''
          })
        }} style={{ transform: `translateX(${(1 - home) * 100}%)`, filter: open > 0 ? `brightness(${1 - 0.6 * open})` : undefined }} />
        {home > 0 && open < 1 && t > T.click - 1.2 && <On><Mouse t={t} /></On>}
        <Page name="shop" show={open > 0 && logo < 1} draw={(d) => {
          for (const [sel, html] of Object.entries(states[done] as Record<string, string | null>)) { const e = d.querySelector<HTMLElement>(sel); if (e && html && e.dataset.n !== String(done)) { e.innerHTML = html; e.dataset.n = String(done) } }
        }} style={{ clipPath: open < 1 ? inset(open) : undefined }} />
        {open > 0 && logo < 1 && <On clip={open < 1 ? inset(open) : undefined}><Shop on={on} pulse={t < STOPS[0].open ? go(t, LESSON_AT[8] + 0.45, 0.95, linear) : go(t, T.out + 0.1, 0.9, linear)} helper={go(t, HELPER_AT, 0.42)} {...SHOP} /></On>}
        {open > 0 && open < 0.98 && <On><CardEdge v={open} /></On>}
        {t >= T.logo && <On z={3}><EndCard t={t} /></On>}
      </Computer>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 226, opacity: scrim, background: `linear-gradient(transparent, rgba(7,9,8,.95) 27%, ${C.bg} 46%)` }} />
      {STOPS.map(({ name, at, size, open: o, Picture }, i) => {
        const c = onScreen(at), k = (SHOP.width / 930) * cam.z, w = size[0] * k, h = size[1] * k
        const from: Rect = { x: 960 + (c.x - cam.x) * cam.z - w / 2, y: 540 + (c.y - cam.y) * cam.z - h / 2, w, h }
        return <Inside key={name} v={go(t, o, 0.38, INOUT) * (1 - go(t, closeAt(i), 0.26, INOUT))} from={from}><Picture p={t - o - 0.16} /></Inside>
      })}
      <Caption v={1} out={go(t, T.run - 0.05, 0.2, linear)}>Reading a solution won’t make it stick.</Caption>
      <Caption v={go(t, T.run + 0.1, 0.5)} out={go(t, T.home - 0.15, 0.2, linear)}>See your code work.</Caption>
      <Caption v={go(t, T.home + 0.35, 0.5)} out={go(t, T.shop, 0.2, linear)}>Every track in one place.</Caption>
      <Caption v={go(t, T.shop + 0.6, 0.5)} out={go(t, STOPS[0].open - 0.45, 0.2, linear)}>Build a system, part by part.</Caption>
      {STOPS.map((s, i) => <Caption key={s.name} v={go(t, s.open - 0.05, 0.38)} out={go(t, closeAt(i), 0.16, linear)}>{s.name}</Caption>)}
      <div style={{ position: 'absolute', inset: 0, background: C.bg, opacity: go(t, LENGTH - 0.22, 0.2, linear) }} />
    </AbsoluteFill>
  )

  function inset(v: number, from = CARD) {
    const top = lerp(from.y - 44, 0, v), left = lerp(from.x, 0, v), right = lerp(1440 - from.x - from.w, 0, v), bottom = lerp(900 - from.y - from.h, 0, v)
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${16 * (1 - v)}px)`
  }
}

/** A moving part drawn on its page, in screen pixels; it slides and dims together with the page. */
function On({ x = 0, dim = 0, clip, z, children }: { x?: number; dim?: number; clip?: string; z?: number; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateX(${x}px)`, filter: dim ? `brightness(${1 - dim})` : undefined, clipPath: clip, zIndex: z }}>
      <div style={{ position: 'absolute', left: 0, top: -44, width: 1440, height: 900 }}>{children}</div>
    </div>
  )
}

function EndCard({ t }: { t: number }) {
  const beam = (left: number, w: number, a: number) => <div key={left} style={{ position: 'absolute', left: left + (t - T.logo) * 14, top: -60, width: w, height: 760, background: `linear-gradient(rgba(0,196,124,${a}), rgba(0,120,78,${a * 0.45}) 50%, transparent)`, filter: 'blur(46px)' }} />
  return (
    <div style={{ position: 'absolute', inset: '44px 0 0', background: C.bg, opacity: go(t, T.logo, 0.45, linear), overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      {beam(40, 150, 0.34)}{beam(330, 90, 0.2)}{beam(640, 190, 0.22)}{beam(990, 100, 0.2)}{beam(1190, 170, 0.36)}
      <div style={{ position: 'relative' }}><Logo size={138} pop={go(t, T.logo + 0.3, 0.45)} draw={go(t, T.logo + 0.42, 0.6, INOUT)} name={go(t, T.logo + 0.6, 0.5)} /></div>
      <div style={{ position: 'relative', marginTop: 54, font: `700 96px/1.12 ${F.display}`, letterSpacing: '-.028em', color: C.t1, textAlign: 'center' }}>
        <Line v={go(t, say(5, 0) - 0.15, 0.5)}>Learn software engineering</Line><Line v={go(t, say(5, 0) + 0.95, 0.5)} color="#6fe3b4">by seeing it work.</Line>
      </div>
    </div>
  )
}

function CardEdge({ v, from = CARD }: { v: number; from?: typeof CARD }) {
  return <div style={{ position: 'absolute', left: lerp(from.x, 0, v), top: lerp(from.y, 44, v), width: lerp(from.w, 1440, v), height: lerp(from.h, 856, v), borderRadius: 16 * (1 - v), border: '2px solid #00F59B', opacity: 1 - v, boxSizing: 'border-box' }} />
}

function Mouse({ t }: { t: number }) {
  const m = go(t, T.click - 1.0, 0.85, INOUT)
  return <Cursor v={hold(t, T.click - 1.1, T.shop + 0.12, 0.2)} x={lerp(985, 1262, m)} y={lerp(560, 706, m) + Math.sin(m * Math.PI) * 26} press={Math.sin(go(t, T.click - 0.1, 0.24, linear) * Math.PI)} ring={go(t, T.click, 0.45)} />
}

/** Bars, values and the thread of light between the lit line and the bar it moves. */
function Work({ t, run }: { t: number; run: ReturnType<typeof runAt> }) {
  const draw = go(t, 0.12, 0.62, INOUT), drain = go(t, 0.84, 0.4, INOUT)
  const a = { x: 693, y: 44 + 191 + 8 * 21 + 10.5 }
  const b = project(BARS, barX(0, VALUES.length), 24, barH(VALUES[0], VALUES) * 0.42)
  const hit = Math.sin(go(t, 0.7, 0.3, linear) * Math.PI)
  const value = (name: string, v: number, hot = false) => (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 10, padding: '7px 16px 8px', borderRadius: 10, background: 'rgba(7,9,8,.78)', border: `1px solid ${hot ? 'rgba(0,245,155,.4)' : 'rgba(255,255,255,.12)'}`, font: `500 19px/1 ${F.code}`, color: C.t2 }}>
      {name}<b style={{ display: 'inline-block', minWidth: 34, fontWeight: 700, fontSize: 28, color: hot ? C.accent : C.t1, transformOrigin: '20% 70%', transform: hot ? `scale(${1 + 0.16 * run.bestPop})` : undefined }}>{v}</b></span>
  )
  return (
    <>
      <Bars cam={BARS} values={VALUES} pointers={run.pointers} hit={[hit]} />
      <div style={{ position: 'absolute', left: 44, top: 706, display: 'flex', gap: 10 }}>{value('area', run.area)}{value('best', run.best, true)}</div>
      {t > 0 && draw > 0 && drain < 1 && (
        <svg style={{ position: 'absolute', inset: 0 }} width={1440} height={900}>
          <path d={`M${a.x} ${a.y}C${a.x - 130} ${a.y} ${b.x + 250} ${b.y + 170} ${b.x} ${b.y}`} fill="none" stroke={C.accent} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw - drain} 2`} strokeDashoffset={-drain} />
          {draw > 0.97 && <circle cx={b.x} cy={b.y} r={9 + 24 * go(t, 0.72, 0.5)} fill="none" stroke={C.accent} strokeWidth={4} opacity={1 - go(t, 0.72, 0.5)} />}
        </svg>
      )}
    </>
  )
}

const Line = ({ v, color, children }: { v: number; color?: string; children: string }) => (
  <div style={{ overflow: 'hidden', padding: '0 12px 14px', marginBottom: -14, opacity: v > 0 ? 1 : 0 }}><div style={{ color, transform: `translateY(${(1 - v) * 115}%)` }}>{children}</div></div>
)
