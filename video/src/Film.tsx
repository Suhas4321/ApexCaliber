import type { ReactNode } from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'
import { Attention } from './Attention'
import { Bars, type Cam as BarCam, barH, barX, project } from './Bars'
import { type Cam, Backdrop, Computer, mixCam } from './Computer'
import { Caption, Cursor, Logo } from './Kit'
import { Page } from './Page'
import { CODE, STEPS, VALUES, runAt } from './Run'
import { LESSONS, Shop } from './Shop'
import states from './data/shop-states.json'
import { C, F, lerp } from './theme'
import { INOUT, go, hold } from './time'
import './parts.css'

export const LENGTH = 25
const linear = (n: number) => n

// The film, in seconds. Every scene: the whole laptop, the camera goes in, holds, comes back.
const T = { push: 1.35, back1: 6.0, home: 6.3, click: 10.35, shop: 10.45, back2: 15.75, lesson: 15.95, back3: 20.7, logo: 21.0, loop: 24.0 }
const WIDE: Cam = { x: 720, y: 566, z: 0.855 }
const CODE_CAM: Cam = { x: 592, y: 548, z: 1.62 }
const ROW1: Cam = { x: 842, y: 372, z: 1.6 }, ROW2: Cam = { x: 868, y: 716, z: 1.6 }
const SHOP_CAM: Cam = { x: 845, y: 626, z: 1.5 }
const AI_CAM: Cam = { x: 727, y: 545, z: 1.62 }
const END_CAM: Cam = { x: 720, y: 472, z: 0.98 }
// The camera path: at `at` it starts to move to `to` and needs `len` seconds.
const PATH: { at: number; len: number; to: Cam }[] = [
  { at: T.push, len: 1.35, to: CODE_CAM }, { at: T.back1, len: 1.1, to: WIDE },
  { at: 7.35, len: 1.05, to: ROW1 }, { at: 8.75, len: 1.0, to: ROW2 },
  { at: T.shop, len: 1.15, to: SHOP_CAM }, { at: T.back2, len: 1.0, to: WIDE },
  { at: 16.75, len: 1.1, to: AI_CAM }, { at: T.back3, len: 1.1, to: END_CAM }, { at: T.loop - 0.1, len: 0.95, to: WIDE },
]
function camAt(t: number): Cam {
  let cam = WIDE
  for (const p of PATH) if (t > p.at) cam = mixCam(cam, p.to, go(t, p.at, p.len, INOUT))
  // The laptop turns a little while the page on it changes.
  const turn = (at: number, dir: number) => dir * Math.sin(go(t, at, 1.5, linear) * Math.PI) ** 2
  const deg = turn(T.back1 + 0.1, 9) + turn(T.back2, -9) + turn(T.back3, 9) + turn(T.loop - 0.55, -7) * (t < LENGTH - 0.02 ? 1 : 0)
  return { ...cam, turn: Math.abs(deg) < 0.01 ? 0 : deg }
}

const HOME_SCROLL = 612
const CARD = { x: 1123, y: 44 + 1064 - HOME_SCROLL, w: 251, h: 359 } // the System Design card, on the screen
const LESSON_AT = [0.95, 1.5, 1.95, 2.3, 2.62, 2.94, 3.26, 3.58, 3.88].map((s) => T.shop + s)
const BARS: BarCam = { k: 0.93, rx: 52, rz: -14, cx: 309, cy: 540 }

const text = (d: Document, f: string, s: string) => { const e = d.querySelector(`[data-f=${f}]`); if (e && e.textContent !== s) e.textContent = s }

export function Film() {
  const t = useCurrentFrame() / useVideoConfig().fps
  const cam = camAt(t)
  // The end shows the first screen again, exactly as the film starts.
  const again = t >= T.loop
  const run = runAt(again ? -1 : t)
  const slide = (at: number) => go(t, at, 0.75, INOUT)
  const home = slide(T.home), open = go(t, T.shop, 0.8, INOUT), lesson = slide(T.lesson), logo = go(t, T.logo, 0.5, linear), loop = slide(T.loop)
  const scrim = Math.min(1, Math.max(0, (cam.z - 0.95) * 3))
  const on = Object.fromEntries(LESSONS.flatMap((keys, i) => keys.map((k, j) => [k, go(t, LESSON_AT[i] + j * 0.09, 0.5)])))
  const L = T.lesson + 1.05
  const words = Array.from({ length: 6 }, (_, i) => go(t, L - 0.25 + i * 0.09, 0.42))
  const lines = [0, 1, 2, 3, 4].map((i) => (i === 4 ? go(t, L + 1.75, 0.55) : go(t, L + 1.2 + (3 - i) * 0.1, 0.5)))
  const done = LESSON_AT.filter((a) => t >= a + 0.3).length
  const tab = again && loop > 0.5 ? 'Container With Most Water' : t >= T.logo + 0.3 ? 'ApexCaliber' : lesson > 0.5 ? 'Self-attention' : open > 0.5 ? 'System Design' : home > 0.5 ? 'Home' : 'Container With Most Water'

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop drift={(720 - cam.x) * 0.12} />
      <Computer cam={cam} tab={tab}>
        <Page name="work" show={home < 1 || again} draw={(d) => {
          text(d, 'step', String(run.step)); text(d, 'line', `Line ${run.line}`); text(d, 'cap', CODE[run.line - 1].trim())
          const vals = d.querySelector('[data-f=vals]')?.nextSibling
          const s = `height = [${VALUES.join(', ')}] · l = ${Math.round(run.pointers[0].at)} · r = ${Math.round(run.pointers[1].at)}`
          if (vals) vals.textContent = s
          const hl = d.querySelector<HTMLElement>('.trace-line-highlight'); if (hl) hl.style.transform = `translateY(${(run.row - 10) * 21}px)`
          const sl = d.querySelector('[data-f=slider]'), p = ((run.step - 1) / (STEPS - 1)) * 100
          if (sl) { (sl.children[0].firstElementChild as HTMLElement).style.width = `${p}%`; const knob = sl.children[2] as HTMLElement | undefined; if (knob?.style.left) knob.style.left = `${p}%` }
        }} style={again ? { transform: `translateX(${(1 - loop) * 100}%)`, zIndex: 5 } : { transform: `translateX(${-30 * home}%)`, filter: `brightness(${1 - 0.5 * home})` }} />
        {!again && home < 1 && <On x={-432 * home} dim={0.5 * home}><Work t={t} run={run} /></On>}
        <Page name="home" show={home > 0 && open < 1} draw={(d) => {
          d.documentElement.scrollTop = HOME_SCROLL * go(t, T.home + 0.55, 1.15, INOUT)
          d.querySelectorAll<HTMLElement>('[data-f=card]').forEach((c, i) => {
            const v = go(t, T.home + 0.75 + (i % 4) * 0.07 + Math.floor(i / 4) * 0.12, 0.6)
            c.style.transform = `translateY(${(1 - v) * 60}px)`; c.style.opacity = String(v)
            const art = c.querySelector<HTMLElement>('.ds-track-card__art'); if (art) art.style.filter = 'brightness(1.45) saturate(1.15)'
            const on = i === 7 ? go(t, T.click - 0.35, 0.2) : 0
            c.style.boxShadow = on ? `0 0 0 ${2 * on}px #00F59B` : ''
          })
        }} style={{ transform: `translateX(${(1 - home) * 100}%)`, filter: open > 0 ? `brightness(${1 - 0.6 * open})` : undefined }} />
        {home > 0 && open < 1 && t > T.click - 1.2 && <On><Mouse t={t} /></On>}
        <Page name="shop" show={open > 0 && lesson < 1} draw={(d) => {
          for (const [sel, html] of Object.entries(states[done] as Record<string, string | null>)) { const e = d.querySelector<HTMLElement>(sel); if (e && html && e.dataset.n !== String(done)) { e.innerHTML = html; e.dataset.n = String(done) } }
        }} style={{ clipPath: open < 1 ? inset(open) : undefined, transform: `translateX(${-30 * lesson}%)`, filter: `brightness(${1 - 0.5 * lesson})` }} />
        {open > 0 && lesson < 1 && <On x={-432 * lesson} dim={0.5 * lesson} clip={open < 1 ? inset(open) : undefined}><Shop on={on} pulse={go(t, LESSON_AT[8] + 0.45, 0.95, linear)} x={332} y={370} width={1026} /></On>}
        {open > 0 && open < 0.98 && <On><CardEdge v={open} /></On>}
        <Page name="lesson" show={lesson > 0 && t < T.logo + 0.6} draw={(d) => { d.documentElement.scrollTop = 2024 }} style={{ transform: `translateX(${(1 - lesson) * 100}%)`, zIndex: 2 }} />
        {lesson > 0 && t < T.logo + 0.6 && <On x={(1 - lesson) * 1440} z={2}><Attention words={words} ask={go(t, L + 0.65, 0.35)} meanings={go(t, L + 0.75, 0.45)} lines={lines} decide={go(t, L + 2.2, 0.45)} x={357} y={336} width={740} /></On>}
        {t >= T.logo && loop < 1 && <On x={-432 * loop} z={3}><EndCard t={t} /></On>}
        {again && <On x={(1 - loop) * 1440} z={6}><Work t={-1} run={run} /></On>}
      </Computer>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 226, opacity: scrim, background: `linear-gradient(transparent, rgba(7,9,8,.95) 27%, ${C.bg} 46%)` }} />
      <Caption v={1} out={go(t, T.back1 + 0.05, 0.22, linear)}>See your code work.</Caption>
      <Caption v={go(t, T.home + 0.45, 0.55)} out={go(t, T.shop, 0.22, linear)}>Every track in one place.</Caption>
      <Caption v={go(t, T.shop + 0.75, 0.55)} out={go(t, T.back2, 0.22, linear)}>Build a system, part by part.</Caption>
      <Caption v={go(t, T.lesson + 0.7, 0.55)} out={go(t, T.back3, 0.22, linear)}>See how AI reads a word.</Caption>
      <Caption v={go(t, T.loop + 0.4, 0.55)}>See your code work.</Caption>
    </AbsoluteFill>
  )

  function inset(v: number) {
    const top = lerp(CARD.y - 44, 0, v), left = lerp(CARD.x, 0, v), right = lerp(1440 - CARD.x - CARD.w, 0, v), bottom = lerp(900 - CARD.y - CARD.h, 0, v)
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
        <Line v={go(t, T.logo + 0.75, 0.5)}>Don’t memorize the solution.</Line><Line v={go(t, T.logo + 1.1, 0.5)} color="#6fe3b4">Watch it work.</Line>
      </div>
    </div>
  )
}

function CardEdge({ v }: { v: number }) {
  return <div style={{ position: 'absolute', left: lerp(CARD.x, 0, v), top: lerp(CARD.y, 44, v), width: lerp(CARD.w, 1440, v), height: lerp(CARD.h, 856, v), borderRadius: 16 * (1 - v), border: '2px solid #00F59B', opacity: 1 - v, boxSizing: 'border-box' }} />
}

function Mouse({ t }: { t: number }) {
  const m = go(t, T.click - 1.0, 0.85, INOUT)
  return <Cursor v={hold(t, T.click - 1.1, T.shop + 0.12, 0.2)} x={lerp(900, 1262, m)} y={lerp(860, 706, m) + Math.sin(m * Math.PI) * 26} press={Math.sin(go(t, T.click - 0.1, 0.24, linear) * Math.PI)} ring={go(t, T.click, 0.45)} />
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
