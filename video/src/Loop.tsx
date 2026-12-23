import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from 'remotion'
import { type Cam, SCREEN, mixCam } from './Computer'
import { On, Work, drawWork } from './Film'
import { Dbms, GenAi, Net, Os, Stage } from './Inside'
import { Cursor } from './Kit'
import { Page } from './Page'
import { runAt } from './Run'
import { LESSONS, Shop } from './Shop'
import infra from './data/infra.json'
import voice from './data/loop-voice.json'
import states from './data/shop-states.json'
import { C, F, FREE, lerp } from './theme'
import { INOUT, go, hold } from './time'
import { Words } from './Words'
import './parts.css'

/**
 * The short film on the landing page: one flight, no cuts. It plays silently by itself; its voice (data/loop-voice.json) is there for whoever turns the sound on.
 * All pages lie on one board. The camera works close on a page,
 * lifts off, glides to the next one, and at the end steps back until the whole board is in view.
 * The page draws the window, the green frame and the line of words (frontend/src/components/landing/HeroFilm.tsx, its LINES
 * follow the times here). A phone gets its own, closer views.
 */
export const LOOP_LENGTH = 29.7
const linear = (n: number) => n
const SOFT = Easing.bezier(0.45, 0, 0.55, 1), GLIDE = Easing.bezier(0.6, 0, 0.24, 1)

/* When things happen */
const RUN = 0.9, HOME = 5.6, CLICK = 9.05, OPEN = CLICK + 0.1, SHOP = OPEN + 0.95
const TRACKS = [14.5, 16.95, 19.4, 21.85], BOARD = 24.2, WORDS = 26.35, FLY = 1.35
const LESSON_AT = [0, 0.42, 0.78, 1.08, 1.36, 1.64, 1.92, 2.2, 2.46].map((s) => SHOP + 0.15 + s * 1.2)

const LAST = voice[voice.length - 1] // the last words come with the voice

/* The board: three pages on top, three below. The camera goes right, right, down, left, left. */
const PW = SCREEN.w, PH = SCREEN.h - SCREEN.bar, GX = 190, GY = 330
const place = (c: number, r: number) => ({ x: c * (PW + GX), y: r * (PH + GY) })
const CARDS = [
  { name: 'DSA', at: -9, ...place(0, 0) }, { name: 'Nine tracks', at: HOME, ...place(1, 0) },
  { name: 'Databases', at: TRACKS[0], ...place(2, 0) }, { name: 'Operating Systems', at: TRACKS[1], ...place(2, 1) },
  { name: 'Networking', at: TRACKS[2], ...place(1, 1) }, { name: 'GenAI', at: TRACKS[3], ...place(0, 1) },
]
const LESSON_PAGES = [{ page: 'lesson-dbms', Picture: Dbms, pace: 0.62 }, { page: 'lesson-os', Picture: Os, pace: 0.62 }, { page: 'lesson-net', Picture: Net, pace: 0.56 }, { page: 'lesson-ai', Picture: GenAi, pace: 0.8 }]

/* What the camera sees: a part of card n, in page pixels. Its edges never cut through a menu or a title. */
interface View { n: number; x: number; y: number; w: number; h: number }
interface Views { start: View; code: View; then?: View; tag: number; home: View; shop: View; lesson: Omit<View, 'n'> }
const DESK: Views = {
  start: { n: 0, x: 0, y: 0, w: 1440, h: 750 }, tag: 4, code: { n: 0, x: 0, y: 131, w: 1265, h: 659 }, home: { n: 1, x: 0, y: 0, w: 1440, h: 750 },
  shop: { n: 1, x: 270, y: 212, w: 1166, h: 607 }, lesson: { x: 300, y: 46, w: 1140, h: 594 },
}
const PHONE: Views = {
  start: { n: 0, x: 0, y: 0, w: 1010, h: 711 }, tag: 334, code: { n: 0, x: 0, y: 278, w: 630, h: 443 }, then: { n: 0, x: 632, y: 100, w: 560, h: 394 }, home: { n: 1, x: 303, y: 0, w: 1090, h: 767 },
  shop: { n: 1, x: 288, y: 50, w: 1114, h: 784 }, lesson: { x: 311, y: -152, w: 1120, h: 788 },
}

function camera(t: number, v: Views, width: number, height: number): Cam {
  const see = (q: View, near = 1): Cam => ({ x: CARDS[q.n].x + q.x + q.w / 2, y: CARDS[q.n].y + q.y + q.h / 2, z: Math.min(width / q.w, height / q.h) * near })
  const whole = Math.min(width / (3 * PW + 2 * GX + 260), height / (2 * PH + GY + 420))
  const lessons = TRACKS.map((at, i) => ({ at, q: { n: i + 2, ...v.lesson } }))
  // Every hold keeps drifting in a little, so the picture never stands still.
  const path: { at: number; len: number; to: Cam; ease?: (n: number) => number; lift?: number }[] = [
    { at: 0.35, len: 1.7, to: see(v.code), ease: GLIDE }, ...(v.then ? [{ at: 3.3, len: 1, to: see(v.then) }] : [{ at: 2, len: 3.9, to: see(v.code, 1.02), ease: SOFT }]),
    { at: HOME, len: FLY, to: see(v.home), lift: 0.5 }, { at: HOME + FLY - 0.1, len: 2.6, to: see(v.home, 1.012), ease: SOFT },
    { at: OPEN + 0.25, len: 1.5, to: see(v.shop), ease: GLIDE }, { at: OPEN + 1.75, len: 3.8, to: see(v.shop, 1.025), ease: SOFT },
    ...lessons.flatMap(({ at, q }) => [{ at, len: FLY, to: see(q), lift: 0.58 }, { at: at + FLY - 0.15, len: 1.5, to: see(q, 1.02), ease: SOFT }]),
    { at: BOARD, len: 1.6, to: { x: CARDS[1].x + PW / 2, y: PH + GY / 2 - 60, z: whole }, ease: GLIDE },
  ]
  let cam = see(v.start), lift = 1
  for (const p of path) if (t > p.at) {
    cam = mixCam(cam, p.to, go(t, p.at, p.len, p.ease ?? GLIDE))
    if (p.lift) lift *= 1 - p.lift * Math.sin(go(t, p.at, p.len, SOFT) * Math.PI) ** 2
  }
  return { ...cam, z: cam.z * lift }
}

export function Loop() {
  const { fps, width, height } = useVideoConfig(), t = useCurrentFrame() / fps
  const views = width > 1200 ? DESK : PHONE, cam = camera(t, views, width, height)
  const seen = ({ x, y }: { x: number; y: number }) => Math.abs(x + PW / 2 - cam.x) < PW / 2 + width / 2 / cam.z + 40 && Math.abs(y + PH / 2 - cam.y) < PH / 2 + height / 2 / cam.z + 40
  // Close up, a page fills the window and has straight corners.
  const round = 26 * Math.min(1, Math.max(0, (1.28 - (cam.z * 1440) / width) * 6)), end = go(t, WORDS - 0.35, 0.7, INOUT)
  const open = go(t, OPEN, 0.95, INOUT), run = runAt(Math.min((t - RUN) / 0.94, 4.8))
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#14231C, #0B120F 60%, #080D0B)', overflow: 'hidden' }}>
      {/* The last ground fades in over the board. Fading the board itself makes the browser draw every page again, a little softer: a small jump. */}
      {end < 1 && <div style={{ position: 'absolute', left: width / 2, top: height / 2, transformOrigin: '0 0', transform: `${FREE} scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        {CARDS.map((c, i) => {
          // A page is loaded a moment before it is needed and dropped after it: too many at once and the browser leaves parts empty.
          if (t < BOARD - 1.4 && (t < c.at - 1.4 || t > (CARDS[i + 1]?.at ?? 99) + FLY + 0.1)) return null
          const show = seen(c)
          return (
            <div key={c.name} style={{ position: 'absolute', left: c.x, top: c.y, width: PW, height: PH }}>
              <div style={{ position: 'absolute', inset: -190, background: 'radial-gradient(50% 50% at 50% 50%, rgba(0,245,155,.17), transparent)', visibility: show ? 'visible' : 'hidden' }} />
              <Title t={t} at={c.at + 0.22} left={i > 1 ? lerp(views.tag, 4, go(t, BOARD + 0.2, 0.9, INOUT)) : 4} low={i > 1 && views.tag > 4} text={c.name} change={i === 1 ? 'System Design' : undefined} />
              <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: round, background: C.bg, isolation: 'isolate' }}>
                {i === 0 && <><Page name="work" show={show} draw={(d) => drawWork(d, run)} />{show && <On><Work t={(t - RUN) / 0.94} run={run} /></On>}</>}
                {i === 1 && <Home t={t} show={show} open={open} />}
                {i > 1 && <Lesson t={t - c.at} show={show} {...LESSON_PAGES[i - 2]} />}
              </div>
              <div style={{ position: 'absolute', inset: 0, borderRadius: round, boxShadow: `inset 0 0 0 2px rgba(255,255,255,${round ? 0.13 : 0})` }} />
            </div>
          )
        })}
      </div>}
      {t > WORDS - 0.35 && <End t={t} width={width} height={height} />}
    </AbsoluteFill>
  )
}

/** The name of a page stands above it on the board, never on the page. */
function Title({ t, at, left, low, text, change }: { t: number; at: number; left: number; low: boolean; text: string; change?: string }) {
  const v = go(t, at, 0.55), swap = change && t > SHOP
  return (
    <div style={{ position: 'absolute', left: 0, top: low ? -132 : -168, transform: `translateX(${left}px)`, height: 140, overflow: 'hidden', whiteSpace: 'nowrap', font: `700 ${low ? 96 : 112}px/1.16 ${F.display}`, letterSpacing: '-.032em', color: C.t1 }}>
      <div style={{ transform: `translateY(${(1 - v) * 112}%)` }}>{swap ? change : text}</div>
    </div>
  )
}

/** The home page with all nine tracks. A click on System Design: the card itself grows into its page. */
const TILE = { w: 200.8, h: 322, x: 322, y: 72, gap: 12 }, CARD = { x: TILE.x + 2 * (TILE.w + TILE.gap), y: TILE.y + TILE.h + TILE.gap, w: TILE.w, h: TILE.h }
const PIC = { x: 332, y: 370, width: 1026 }, MID = { x: 845, y: 522 } // the shop's picture, and its middle on the page
function Home({ t, show, open }: { t: number; show: boolean; open: number }) {
  const on = Object.fromEntries(LESSONS.flatMap((keys, i) => keys.map((k, j) => [k, go(t, LESSON_AT[i] + j * 0.09, 0.55)])))
  const done = LESSON_AT.filter((a) => t >= a + 0.3).length
  const scale = lerp(0.52, 1, open), cx = lerp(CARD.x + CARD.w / 2, MID.x, open), cy = lerp(CARD.y + CARD.h / 2, MID.y, open)
  const left = CARD.x * (1 - open), top = CARD.y * (1 - open), w = lerp(CARD.w, PW, open), h = lerp(CARD.h, PH, open), m = go(t, CLICK - 1, 0.85, INOUT)
  return (
    <>
      <Page name="home" show={show && open < 1} draw={(d) => tracks(d, t)} />
      {open < 1 && <div style={{ position: 'absolute', inset: 0, background: '#050807', opacity: 0.7 * open }} />}
      {/* The clip and the page inside it move together: the middle of the picture grows out of the middle of the card. */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `translate(${left}px, ${top}px)`, overflow: 'hidden', borderRadius: 16 * (1 - open), opacity: go(t, OPEN, 0.22, linear), visibility: open > 0 ? 'visible' : 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: PW, height: PH, transformOrigin: '0 0', transform: `translate(${cx - left - MID.x * scale}px, ${cy - top - MID.y * scale}px) scale(${scale})` }}>
          <Page name="shop" show={show && open > 0} draw={(d) => {
            for (const [sel, html] of Object.entries(states[done] as Record<string, string | null>)) { const e = d.querySelector<HTMLElement>(sel); if (e && html && e.dataset.n !== String(done)) { e.innerHTML = html; e.dataset.n = String(done) } }
          }} />
          {show && open > 0 && <On><Shop on={on} pulse={go(t, LESSON_AT[8] + 0.35, 0.95, linear)} {...PIC} /></On>}
        </div>
        <div style={{ position: 'absolute', inset: 0, borderRadius: 16 * (1 - open), border: `2px solid ${C.accent}`, opacity: 1 - open }} />
      </div>
      {t > CLICK - 1.1 && t < OPEN + 0.5 && <On><Cursor v={hold(t, CLICK - 1.05, OPEN + 0.12, 0.2)} x={lerp(1120, CARD.x + 128, m)} y={lerp(830, 44 + CARD.y + 196, m) + Math.sin(m * Math.PI) * 26} press={Math.sin(go(t, CLICK - 0.1, 0.24, linear) * Math.PI)} ring={go(t, CLICK, 0.45)} /></On>}
    </>
  )
}
/** Five cards on top, four below. They are dealt while the camera flies in; then a light runs over all nine. */
function tracks(d: Document, t: number) {
  const cards = [...d.querySelectorAll<HTMLElement>('[data-f=card]')], grid = cards[0]?.parentElement
  if (grid) { grid.style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))'; grid.style.gap = `${TILE.gap}px` }
  d.documentElement.scrollTop = 617
  cards.forEach((c, i) => {
    const v = go(t, HOME + 0.5 + i * 0.055, 0.6), run = Math.sin(go(t, HOME + 1.5 + i * 0.1, 0.5, linear) * Math.PI), pick = i === 7 ? go(t, CLICK - 0.35, 0.2) : 0, ring = Math.max(run, pick)
    c.style.height = `${TILE.h}px`; c.style.opacity = String(v); c.style.transform = `translateY(${(1 - v) * 70 - run * 8}px)`; c.style.boxShadow = ring > 0.02 ? `0 0 0 ${2.5 * ring}px #00F59B` : ''
    const p = c.querySelector<HTMLElement>('p'); if (p) { p.style.flex = 'none'; p.style.height = '40px'; p.style.overflow = 'hidden' }
    const art = c.querySelector<HTMLElement>('.ds-track-card__art'); if (art) art.style.filter = 'brightness(1.4) saturate(1.1)'
    // The page was frozen before the app had its picture for Infra.
    const thumb = c.querySelector<HTMLElement>('.ds-track-card__thumb'); if (thumb && !thumb.children.length) thumb.innerHTML = infra.svg
  })
}

function Lesson({ t, show, page, Picture, pace }: { t: number; show: boolean; page: string; Picture: (q: { p: number }) => React.ReactNode; pace: number }) {
  return (
    <>
      <Page name={page} show={show} draw={(d) => { const l = d.querySelector<HTMLElement>('[data-f=list]'); if (l) l.scrollTop = Number(l.dataset.y) }} />
      {show && <On><Stage><Picture p={(t - FLY * 0.62) * pace} /></Stage></On>}
    </>
  )
}

/** The last words, on the same ground as the page's question that follows them (.hero-film__card). */
function End({ t, width, height }: { t: number; width: number; height: number }) {
  const wide = width > 1200, size = wide ? 104 : 66, y = height / 2
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(70% 80% at 50% 0%, #0f2a20, #070908 75%)', opacity: go(t, WORDS - 0.35, 0.7, INOUT) }} />
      <Words t={t} from={WORDS} to={99} text="Don’t memorize the solution." y={y - size * 0.66} width={width} size={size} ink={C.t1} hot={C.accent} />
      <Words t={t} from={LAST.at + LAST.pauses[0] - 0.08} to={99} text="*Watch* *it* *work.*" y={y + size * 0.66} width={width} size={size * 1.14} ink={C.t1} hot={C.accent} />
    </>
  )
}
