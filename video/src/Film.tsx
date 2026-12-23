import { Fragment, type ReactNode } from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'
import { Bars, type Cam as BarCam, barH, barX, project } from './Bars'
import { type Cam, Backdrop, Computer, mixCam } from './Computer'
import { Caption, Cursor, Logo } from './Kit'
import { Page } from './Page'
import { CODE, STEPS, VALUES, runAt } from './Run'
import { Dbms, GenAi, Net, Os, Stage } from './Inside'
import { LESSONS, Shop } from './Shop'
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
const LESSON_CAM: Cam = { x: 720, y: 413, z: 1.3 } // the whole page, nothing else
const SHOP = { x: 332, y: 370, width: 1026 }
/** Every track gets its own full page, on its word. It pushes the last page away. */
const TRACKS = [
  { page: 'lesson-dbms', name: 'DBMS', tab: 'DBMS & Caching', at: say(4) + 0.9, Picture: Dbms },
  { page: 'lesson-os', name: 'Operating Systems', tab: 'OS & Concurrency', at: say(4, 1) - 0.3, Picture: Os },
  { page: 'lesson-net', name: 'Networking', tab: 'Networking', at: say(4, 2) - 0.36, Picture: Net },
  { page: 'lesson-ai', name: 'GenAI', tab: 'GenAI', at: say(4, 3) - 0.1, Picture: GenAi },
]
const SWAP = 0.5
const away = (v: number) => (v > 0 ? { transform: `translateX(${-432 * v}px)`, filter: `brightness(${1 - 0.5 * v})` } : {})
// The camera path: at `at` it starts to move to `to` and needs `len` seconds.
const PATH: { at: number; len: number; to: Cam }[] = [
  { at: 0.3, len: 1.1, to: TEXT_CAM }, { at: T.run - 0.1, len: 1.15, to: CODE_CAM }, { at: T.home - 0.3, len: 0.95, to: WIDE },
  { at: T.home + 1.0, len: 1.0, to: HOME_CAM }, { at: T.shop, len: 1.0, to: SHOP_CAM }, 
{ at: TRACKS[0].at - 0.1, len: 0.7, to: LESSON_CAM }, { at: T.out, len: 1.0, to: END_CAM },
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
const CUES: Cues = { run: T.run, speed: 0.8, home: T.home, click: T.click, shop: T.shop, lessons: LESSON_AT, tracks: TRACKS.map((k) => k.at) }
const BARS: BarCam = { k: 0.93, rx: 52, rz: -14, cx: 309, cy: 540 }

const text = (d: Document, f: string, s: string) => { const e = d.querySelector(`[data-f=${f}]`); if (e && e.textContent !== s) e.textContent = s }

/** When things happen, in seconds. `speed`: 1 = the run as it was timed, smaller is faster. */
export interface Cues { run: number; speed: number; home: number; click: number; shop: number; lessons: number[]; tracks: number[] }

/** The app's pages, one after another, in screen pixels (below the browser bar). */
export function Scenes({ t, q, covered = false }: { t: number; q: Cues; covered?: boolean }) {
  const runTime = (t - q.run) / q.speed, run = runAt(Math.min(runTime, 4.8))
  const home = go(t, q.home, 0.75, INOUT), open = go(t, q.shop, 0.75, INOUT), track = q.tracks.map((at) => go(t, at, SWAP, INOUT))
  const on = Object.fromEntries(LESSONS.flatMap((keys, i) => keys.map((k, j) => [k, go(t, q.lessons[i] + j * 0.09, 0.5)])))
  const done = q.lessons.filter((a) => t >= a + 0.3).length

  return (
    <>
      <Page name="work" show={home < 1} draw={(d) => drawWork(d, run)} style={{ transform: `translateX(${-30 * home}%)`, filter: `brightness(${1 - 0.5 * home})` }} />
      {home < 1 && <On x={-432 * home} dim={0.5 * home}><Work t={runTime} run={run} /></On>}
      <Page name="home" show={home > 0 && open < 1} draw={(d) => {
        d.documentElement.scrollTop = HOME_SCROLL * go(t, q.home + 0.45, 1.05, INOUT)
        d.querySelectorAll<HTMLElement>('[data-f=card]').forEach((c, i) => {
          const v = go(t, q.home + 0.6 + (i % 4) * 0.06 + Math.floor(i / 4) * 0.1, 0.55)
          c.style.transform = `translateY(${(1 - v) * 60}px)`; c.style.opacity = String(v)
          const art = c.querySelector<HTMLElement>('.ds-track-card__art'); if (art) art.style.filter = 'brightness(1.45) saturate(1.15)'
          const on = i === 7 ? go(t, q.click - 0.35, 0.2) : 0
          c.style.boxShadow = on ? `0 0 0 ${2 * on}px #00F59B` : ''
        })
      }} style={{ transform: `translateX(${(1 - home) * 100}%)`, filter: open > 0 ? `brightness(${1 - 0.6 * open})` : undefined }} />
      {home > 0 && open < 1 && t > q.click - 1.2 && <On><Mouse t={t} q={q} /></On>}
      <Page name="shop" show={open > 0 && track[0] < 1} draw={(d) => {
        for (const [sel, html] of Object.entries(states[done] as Record<string, string | null>)) { const e = d.querySelector<HTMLElement>(sel); if (e && html && e.dataset.n !== String(done)) { e.innerHTML = html; e.dataset.n = String(done) } }
      }} style={{ clipPath: open < 1 ? inset(open) : undefined, ...away(track[0]) }} />
      {open > 0 && track[0] < 1 && <On x={-432 * track[0]} dim={0.5 * track[0]} clip={open < 1 ? inset(open) : undefined}><Shop on={on} pulse={go(t, q.lessons[8] + 0.45, 0.95, linear)} {...SHOP} /></On>}
      {open > 0 && open < 0.98 && <On><CardEdge v={open} /></On>}
      {TRACKS.map(({ page, Picture }, i) => {
        const at = q.tracks[i]
        const v = track[i], out = track[i + 1] ?? 0, show = v > 0 && out < 1 && !covered, x = (1 - v) * 1440 - 432 * out
        return (
          <Fragment key={page}>
            <Page name={page} show={show} draw={(d) => { const l = d.querySelector<HTMLElement>('[data-f=list]'); if (l) l.scrollTop = Number(l.dataset.y) }} style={{ transform: `translateX(${x}px)`, filter: out ? `brightness(${1 - 0.5 * out})` : undefined}} />
            {show && <On x={x} dim={0.5 * out}><Stage><Picture p={t - at - 0.2} /></Stage></On>}
          </Fragment>
        )
      })}
    </>
  )

  function inset(v: number) {
    const from = CARD
    const top = lerp(from.y - 44, 0, v), left = lerp(from.x, 0, v), right = lerp(1440 - from.x - from.w, 0, v), bottom = lerp(900 - from.y - from.h, 0, v)
    return `inset(${top}px ${right}px ${bottom}px ${left}px round ${16 * (1 - v)}px)`
  }
}

export function Film() {
  const t = useCurrentFrame() / useVideoConfig().fps
  const cam = camAt(t)
  const home = go(t, T.home, 0.75, INOUT), open = go(t, T.shop, 0.75, INOUT), track = TRACKS.map((k) => go(t, k.at, SWAP, INOUT)), logo = go(t, T.logo, 0.45, linear)
  const scrim = Math.min(1, Math.max(0, (cam.z - 0.95) * 3))
  const tab = logo > 0.5 ? 'ApexCaliber' : track[0] > 0.5 ? TRACKS[track.filter((v) => v > 0.5).length - 1].tab : open > 0.5 ? 'System Design' : home > 0.5 ? 'Home' : 'Container With Most Water'

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Backdrop drift={(720 - cam.x) * 0.12} />
      <Computer cam={cam} tab={tab}>
        <Scenes t={t} q={CUES} covered={logo >= 1} />
        {t >= T.logo && <On z={3}><EndCard t={t} /></On>}
      </Computer>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 226, opacity: scrim, background: `linear-gradient(transparent, rgba(7,9,8,.95) 27%, ${C.bg} 46%)` }} />
      <Caption v={1} out={go(t, T.run - 0.05, 0.2, linear)}>Reading a solution won’t make it stick.</Caption>
      <Caption v={go(t, T.run + 0.1, 0.5)} out={go(t, T.home - 0.15, 0.2, linear)}>See your code work.</Caption>
      <Caption v={go(t, T.home + 0.35, 0.5)} out={go(t, T.shop, 0.2, linear)}>Every track in one place.</Caption>
      <Caption v={go(t, T.shop + 0.6, 0.5)} out={go(t, TRACKS[0].at - 0.1, 0.2, linear)}>Build a system, part by part.</Caption>
      {TRACKS.map((k, i) => <Caption key={k.name} v={go(t, k.at + 0.12, 0.38)} out={go(t, i < 3 ? TRACKS[i + 1].at - 0.05 : T.out, 0.16, linear)}>{k.name}</Caption>)}
      <div style={{ position: 'absolute', inset: 0, background: C.bg, opacity: go(t, LENGTH - 0.22, 0.2, linear) }} />
    </AbsoluteFill>
  )

}

/** A moving part drawn on its page, in screen pixels; it slides and dims together with the page. */
export function On({ x = 0, dim = 0, clip, z, children }: { x?: number; dim?: number; clip?: string; z?: number; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translateX(${x}px)`, filter: dim ? `brightness(${1 - dim})` : undefined, clipPath: clip, zIndex: z }}>
      <div style={{ position: 'absolute', left: 0, top: -44, width: 1440, height: 900 }}>{children}</div>
    </div>
  )
}

/** The step number, the lit line and the values on the page with the code. */
export function drawWork(d: Document, run: ReturnType<typeof runAt>) {
  text(d, 'step', String(run.step)); text(d, 'line', `Line ${run.line}`); text(d, 'cap', CODE[run.line - 1].trim())
  const vals = d.querySelector('[data-f=vals]')?.nextSibling
  const s = `height = [${VALUES.join(', ')}] · l = ${Math.round(run.pointers[0].at)} · r = ${Math.round(run.pointers[1].at)}`
  if (vals) vals.textContent = s
  const hl = d.querySelector<HTMLElement>('.trace-line-highlight'); if (hl) hl.style.transform = `translateY(${(run.row - 10) * 21}px)`
  const sl = d.querySelector('[data-f=slider]'), p = ((run.step - 1) / (STEPS - 1)) * 100
  if (sl) { (sl.children[0].firstElementChild as HTMLElement).style.width = `${p}%`; const knob = sl.children[2] as HTMLElement | undefined; if (knob?.style.left) knob.style.left = `${p}%` }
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

function Mouse({ t, q }: { t: number; q: Cues }) {
  const m = go(t, q.click - 1.0, 0.85, INOUT)
  return <Cursor v={hold(t, q.click - 1.1, q.shop + 0.12, 0.2)} x={lerp(985, 1262, m)} y={lerp(560, 706, m) + Math.sin(m * Math.PI) * 26} press={Math.sin(go(t, q.click - 0.1, 0.24, linear) * Math.PI)} ring={go(t, q.click, 0.45)} />
}

/** Bars, values and the thread of light between the lit line and the bar it moves. */
export function Work({ t, run }: { t: number; run: ReturnType<typeof runAt> }) {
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
