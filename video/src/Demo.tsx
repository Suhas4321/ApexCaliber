import type { ReactNode } from 'react'
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'
import { type Cam, Computer, mixCam } from './Computer'
import { COACH, Coach, E, Engine, Hook, Land } from './Everyday'
import { Logo } from './Kit'
import { Arrow, Box, NODE, Reverse } from './Nodes'
import { Page } from './Page'
import { Click, Line, Stations } from './Stations'
import { CARET, Opening, TODAY } from './Opening'
import { OTHER, Others, SHOP, ShopScene, Steps, Wall } from './Ending'
import { box, line, mark, word } from './mark'
import steps from './data/v2.json'
import views from './data/view.json'
import { C, F, FREE, lerp, mix, put } from './theme'
import { INOUT, go, hold } from './time'
import { at, linear } from './when'
import { Words } from './Words'
import './parts.css'

/**
 * The long film, "Watch demo", version 4. One idea: every hard thing starts with something you already know.
 * Light = the everyday thing, dark = the app. The words always have their own place above the laptop, never on top of a page.
 * The voice leads: every time comes from demo-voice.json. The script, second by second: docs/video/VIDEO_PLAN.md § 0.
 */
export const DEMO_LENGTH = at('end') + 5.1

/* When things happen */
const FLOOD = at('why') - 0.42, HOME = at('nine') - 0.3, TRAIN = at('train') - 0.35, LOOSE = at('train', 1) + 0.12, BACK = at('list') - 0.32, BOXES = at('list') + 0.2
const LESSON = at('word') - 0.42, TAP = at('word', 1) + 0.12
const BLOCKS = at('blocks') - 0.3, TWO = at('blocks', 0) - 0.05, THREE = TWO + 0.62
const TRY = at('try') - 0.3, RUN1 = at('try', 0) - 0.12, WATCH = at('line') - 0.2, HERE = at('line', 0)
const STORY = at('story') - 0.3, CARD = at('story') + 1.45, REMEMBER = at('story', 0)
const FIX = at('fix') - 0.25, RUN2 = at('fix') + 1.08, VIEW = at('view') - 0.3, PLAY = at('view') + 0.62, DIVE = at('save') - 0.85, TURN = DIVE + 0.62
const LOUD = at('loud') - 0.3, SAME = at('same') - 0.35, RIDE = at('py') - 0.4, END = at('end') - 0.4

/* Where the laptop stands: under the words, and always whole, down to its front edge */
const LOW: Cam = { x: 720, y: 401, z: 0.915 }, GONE: Cam = { ...LOW, y: -660 }
const STAND: [number, number, Cam][] = [[HOME, 0.85, LOW], [TRAIN, 0.7, GONE], [LESSON, 0.75, LOW], [LOUD, 0.75, LOW], [SAME, 0.65, GONE]]
/** The dive into the picture: the laptop grows out of the film until only its page is left. */
const CLOSE: Cam = { x: 720, y: 410, z: 1.5 }
const stand = (t: number) => { if (t > DIVE && t < TURN + 1) return mixCam(LOW, CLOSE, go(t, DIVE, 0.8, INOUT)); let c = GONE; if (t > TURN + 1) c = GONE; for (const [a, len, to] of STAND) if (t > a && (a >= LOUD || t < DIVE)) c = { ...LOW, y: lerp(c.y, to.y, go(t, a, len, INOUT)) }; return c }

/* What the page inside the screen shows: the point (x, y) of the page in the middle, z times as big */
const FULL: Cam = { x: 720, y: 383, z: 1 }, EDITOR: Cam = { x: 907, y: 284, z: 1.35 }
const LOOK: [number, number, Cam][] = [
  [HOME, 0.01, FULL], [at('nine', 1) - 0.5, 3.6, { x: 695, y: 392, z: 1.036 }], [LESSON - 0.05, 0.01, { x: 714, y: 330, z: 1.35 }], [at('word') + 1.0, 1.1, { x: 640, y: 474, z: 2.05 }],
  [BLOCKS, 0.6, { x: 960, y: 290, z: 1.5 }], [BLOCKS + 0.6, 2.6, { x: 950, y: 276, z: 1.6 }],
  [TRY, 0.6, EDITOR], [RUN1 + 0.15, 0.85, { x: 262, y: 176, z: 2.75 }], [WATCH, 0.9, { x: 610, y: 326, z: 1.2 }], [HERE - 0.4, 0.9, { x: 975, y: 300, z: 2.15 }],
  [STORY, 0.45, { x: 960, y: 480, z: 1.25 }], [STORY + 0.4, 0.8, { x: 1025, y: 632, z: 1.72 }], [CARD + 0.02, 0.5, { x: 715, y: 396, z: 1.5 }], [REMEMBER - 0.3, 0.9, { x: 715, y: 424, z: 1.6 }],
  [FIX, 0.6, { x: 960, y: 262, z: 1.5 }], [RUN2 + 0.1, 0.65, { x: 1024, y: 584, z: 1.74 }],
  [VIEW, 0.6, FULL], [DIVE, 0.8, { x: 284, y: 370.8, z: 2.673 }],
  [LOUD - 0.02, 0.01, { x: 720, y: 383, z: 1 }], [LOUD + 0.6, 1.2, { x: 842, y: 300, z: 1.28 }],
]
const look = (t: number) => { let c = FULL; for (const [a, len, to] of LOOK) if (t > a) c = mixCam(c, to, go(t, a, len, INOUT)); return { ...c, x: Math.max(720 / c.z, Math.min(c.x, 1440 - 720 / c.z)), y: Math.min(c.y, 856 - 473 / c.z) } } // never past the edges of the page

/* The pages, in order. push = the new page pushes the old one away; same = it changes in place */
interface Shot { page: string; at: number; to: number; push?: boolean; tab: string; y?: number; draw?: (d: Document, t: number) => void }
const Q = 'Reverse Linked List'
const SHOTS: Shot[] = [
  { page: 'home', at: HOME - 0.05, to: TRAIN + 0.7, tab: 'ApexCaliber', draw: nine },
  { page: 'v2-word', at: LESSON - 0.05, to: BLOCKS + 0.6, tab: 'Linked list', y: 2587, draw: tapped },
  ...[1, 2, 3].map((n) => ({ page: `v3-block${n}`, at: [BLOCKS, TWO, THREE][n - 1], to: [TWO, THREE, TRY + 0.6][n - 1] + (n < 3 ? 0.1 : 0), push: n === 1, tab: Q, draw: (d: Document, t: number) => mark(d, t, 'b', (x) => [...x.querySelectorAll('button')].find((b) => b.textContent?.trim() === `Block ${n}`)?.getBoundingClientRect() ?? null, n === 1 ? BLOCKS + 0.55 : [0, TWO, THREE][n - 1] - 0.1, { pad: [0, 0] }) })),
  { page: 'v2-bad', at: TRY, to: RUN1 + 0.35, push: true, tab: Q, draw: (d, t) => typing(d, go(t, TRY + 0.25, RUN1 - TRY - 0.75, linear), 2) },
  { page: 'v2-wrong', at: RUN1 + 0.08, to: STORY + 0.6, tab: Q, draw: trace },
  { page: 'v2-story0', at: STORY, to: CARD + 0.4, push: true, tab: Q, draw: fan },
  { page: 'v2-story1', at: CARD + 0.05, to: FIX + 0.6, tab: Q, draw: sheet },
  { page: 'v2-good', at: FIX, to: RUN2 + 0.35, push: true, tab: Q, draw: mend },
  { page: 'v2-pass', at: RUN2 + 0.1, to: VIEW + 0.6, tab: Q, draw: (d, t) => mark(d, t, 'all', word('All 7 tests passed'), at('fix', 0) + 0.1) },
  { page: 'v3-view', at: VIEW, to: TURN + 0.6, push: true, tab: Q, draw: look3 },
  { page: 'v2-guide', at: LOUD - 0.05, to: SAME + 0.7, tab: Q, draw: (d, t) => { mark(d, t, 'say', box('blockquote'), at('loud', 0) + 0.15, { to: at('loud', 0) + 1.15, pad: [4, 4] }); mark(d, t, 'next', (x) => [...x.querySelectorAll('button')].find((b) => /^Next: Build/.test(b.textContent ?? ''))?.getBoundingClientRect() ?? null, at('loud', 0) + 1.3, { pad: [6, 6] }); const e = clock(d); if (e) e.textContent = ['1:00', '0:59', '0:58'][Math.max(0, Math.min(2, Math.floor(t - at('loud') - 0.35)))] } },
]
let timer: Element | undefined
const clock = (d: Document) => (timer?.ownerDocument === d ? timer : (timer = [...d.querySelectorAll('*')].find((e) => !e.children.length && e.textContent?.trim() === '1:00')))

/* The words: [from, to, text, light side?] */
const WORDS: [number, number, string, boolean?][] = [
  [-1, TODAY - 0.02, 'Last week, you *solved* this.', true], [TODAY + 0.12, FLOOD + 0.1, 'Today, *nothing* comes.'],
  [at('nine', 0) - 0.05, at('nine', 1) - 0.1, 'Nine engineering tracks.', true], [at('nine', 1), TRAIN + 0.15, 'Each starts with something you *already* *know.*', true],
  [at('train') + 0.05, at('train', 0) - 0.05, 'Take a train.', true], [at('train', 0), LOOSE - 0.15, 'Every coach holds the next one.', true], [LOOSE - 0.05, at('train') + 4.28, 'Let go too early…', true], [at('train') + 4.33, BACK + 0.12, '…and you *lose* *the* *rest.*', true],
  [at('list') + 0.3, LESSON + 0.25, 'That’s a *linked* *list.*'], [at('word'), at('word', 0) - 0.08, 'First, a short *lesson.*'], [at('word', 0), BLOCKS + 0.12, 'A new word? *Tap* *it.*'],
  [at('blocks'), TRY + 0.12, 'Build the answer in *small* *blocks.*'],
  [at('try') + 0.02, at('try', 0) - 0.1, 'Now turn the whole list around.'], [at('try', 0), at('try', 1) - 0.1, 'It should give back five.'], [at('try', 1), WATCH + 0.12, 'It gives back *one.*'],
  [at('line'), HERE - 0.12, 'Watch your own code, *line* *by* *line.*'], [HERE, STORY + 0.12, 'Here it let go *too* *early.*'],
  [at('story'), REMEMBER - 0.12, 'A story card: how it bites in *real* *life.*'], [REMEMBER, FIX + 0.12, 'And the one thing to *remember.*'],
  [at('sd') + 0.1, at('sd', 0) - 0.08, 'System design: *build* a shop.'], [at('sd', 0), at('sd', 1) - 0.08, 'One *server.*'], [at('sd', 1), at('sd', 2) - 0.08, 'Too many customers?'], [at('sd', 2), at('sd', 3) - 0.08, 'Add *another.*'], [at('sd', 3), at('sd', 3) + 0.86, 'Too slow?'], [at('sd', 3) + 0.94, at('sd', 4) - 0.08, 'Add a *cache.*'], [at('sd', 4), OTHER + 0.2, 'Part by part, until it all *works.*'],
  [at('fix'), at('fix', 0) - 0.1, 'Fix it. Run again.'], [at('fix', 0), VIEW + 0.12, 'All 7 tests *pass.*'],
  [at('view'), at('view', 0) - 0.08, 'Now press *play.*'], [at('view', 0), at('view', 1) - 0.08, '*Code* on the right.'], [at('view', 1), DIVE + 0.12, '*Picture* on the left.'],
  [at('save') - 0.03, at('flip') - 0.1, '*Save* the next one.'], [at('flip') - 0.03, at('move') - 0.1, '*Flip* the arrow.'], [at('move') - 0.03, at('around') - 0.1, '*Move* ahead.'], [at('around'), LOUD + 0.22, 'The whole list turns around.'],
  [at('loud'), at('loud', 0) - 0.08, 'And in the *interview?*'], [at('loud', 0), at('loud', 0) + 1.12, 'Know what to say *first…*'], [at('loud', 0) + 1.2, SAME + 0.15, '…and what to say *next.*'],
]

export function Demo() {
  const t = useCurrentFrame() / useVideoConfig().fps, cam = stand(t), view = look(t)
  const light = t < HOME ? 0 : 1 - go(t, BOXES - 0.1, 0.55, INOUT), bg = mix('#0B120F', E.pale, light)
  const now = SHOTS.filter((x) => t >= x.at + (x.push ? 0.3 : 0)).at(-1) ?? SHOTS[0]
  return (
    <AbsoluteFill style={{ background: bg, overflow: 'hidden' }}>
      {light === 0 && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(#13201A, #0B120F 58%, #080D0B)' }} />}
      {t > HOME - 1.4 && t < SAME + 0.8 && !(t > TURN + 0.32 && t < LOUD - 0.02) && (
        <Computer cam={cam} tab={now.tab}>
          {SHOTS.map((x, i) => {
            if (t < x.at - 1.3 || t > x.to + 0.1) return null
            const next = SHOTS[i + 1], v = x.push ? go(t, x.at, 0.6, INOUT) : t >= x.at ? 1 : 0, out = next?.push && next.at < x.to ? go(t, next.at, 0.6, INOUT) : 0, show = v > 0 && t < x.to
            return (
              <div key={x.page} style={{ position: 'absolute', inset: 0, transform: `translateX(${(x.push ? (1 - v) * 1440 : 0) - 460 * out}px)`, visibility: show ? 'visible' : 'hidden' }}>
                <div style={{ position: 'absolute', left: 0, top: 0, width: 1440, height: 856, transformOrigin: '0 0', transform: `translate(${720 - view.x * view.z}px, ${383 - view.y * view.z}px) scale(${view.z})` }}>
                  <Page name={x.page} show={show} draw={(d) => { d.documentElement.scrollTop = x.y ?? 0; x.draw?.(d, t) }} style={{ opacity: x.push ? 1 : v, transform: x.page === 'v2-word' ? `translateY(${-(scrolled(t) % 1)}px)` : undefined }} />
                  {show && over(x.page, t)}
                </div>
                {out > 0 && <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0.5 * out }} />}
              </div>
            )
          })}
        </Computer>
      )}
      <Opening t={t} to={HOME} />
      {t > FLOOD - 0.1 && t < HOME + 1 && <Why t={t} />}
      {t > TRAIN - 0.1 && t < LESSON + 0.8 && <Train t={t} light={light} />}
      {t > TURN && t < LOUD + 0.7 && <div style={{ position: 'absolute', inset: 0, opacity: go(t, TURN, 0.3, linear), background: t < LOUD ? 'linear-gradient(#13201A, #0B120F 58%, #080D0B)' : undefined, transform: `translateY(${-go(t, LOUD, 0.6, INOUT) * 1000}px)` }}><Reverse t={t} at={{ save: at('save'), flip: at('flip'), move: at('move'), rest: at('around') }} /></div>}
      {WORDS.map(([a, b, text, lit], i) => <Words key={text} t={t} from={a} to={b} text={text} first={i === 0} ink={lit ? E.ink : C.t1} hot={lit ? '#0C8552' : C.accent} />)}
      {t > at('nine') - 0.2 && t < at('nine', 0) && <div style={{ position: 'absolute', left: 0, right: 0, top: 20, display: 'flex', justifyContent: 'center', opacity: 1 - go(t, at('nine', 0) - 0.2, 0.16, linear), filter: 'none' }}><Name v={go(t, at('nine') - 0.1, 0.45)} /></div>}
      <Words t={t} from={at('same') - 0.05} to={RIDE + 0.25} text="Every track teaches *this* *way.*" y={420} size={104} ink={C.t1} hot={C.accent} />
      <ShopScene t={t} />
      <Stations t={t} from={RIDE} to={SHOP - 0.05} />
      <Line t={t} draw={SAME + 0.42} down={RIDE} out={OTHER} />
      <Others t={t} /><Steps t={t} /><Wall t={t} end={END} />
      {t > END && <End t={t} />}
    </AbsoluteFill>
  )
}

/* ---------- Scenes outside the laptop ---------- */
/** The blinking caret grows into a line of light and opens like a curtain: from the empty editor to the reason. */
function Why({ t }: { t: number }) {
  const v = go(t, FLOOD + 0.22, 0.5, INOUT), tall = go(t, FLOOD, 0.3, INOUT), second = at('why', 0), dim = go(t, second - 0.1, 0.3), c = CARET
  if (t > HOME + 0.9) return null
  return (
    <div style={{ position: 'absolute', inset: 0, background: E.pale, clipPath: v < 1 ? `inset(${lerp(c.y, 0, tall)}px ${lerp(1920 - c.x - c.w - 8 * tall, 0, v)}px ${lerp(1080 - c.y - c.h, 0, tall)}px ${lerp(c.x, 0, v)}px)` : undefined, opacity: t > HOME ? 0 : 1 }}>
      <div style={{ opacity: 1 - 0.62 * dim }}><Words t={t} from={at('why') + 0.02} to={HOME + 0.02} text="You learned the answer." y={430} size={148} ink={E.ink} hot={E.green} /></div>
      <Words t={t} from={second} to={HOME + 0.02} text="Not the *idea.*" y={628} size={148} ink={E.ink} hot="#0C8552" />
    </div>
  )
}
const Name = ({ v }: { v: number }) => (
  <span style={{ overflow: 'hidden', paddingBottom: 14 }}><span style={{ display: 'inline-block', font: `800 96px/1.12 ${F.display}`, letterSpacing: '-.035em', color: E.ink, transform: `translateY(${(1 - v) * 112}%)` }}>Apex<span style={{ fontWeight: 500, color: '#2C6A50' }}>Caliber</span></span></span>
)
function Train({ t, light }: { t: number; light: number }) {
  const come = go(t, TRAIN + 0.15, 1.5), roll = (1 - come) * 2100, rise = go(t, TRAIN, 0.7, INOUT), lost = Math.max(0, t - LOOSE - 0.12), away = 430 * lost * lost + 60 * lost
  const back = go(t, BACK, 0.62, INOUT), gone = (t < BACK ? away : (430 * (BACK - LOOSE - 0.12) ** 2 + 60 * (BACK - LOOSE - 0.12)) * (1 - back))
  const box = go(t, BOXES, 0.6, INOUT), leave = go(t, LESSON, 0.7, INOUT), hop = Math.sin(t * 22) * 1.3 * (1 - come)
  const x = (i: number) => lerp(COACH.x(i) + roll + (i ? Math.min(2400, gone) : 0), NODE.x(i) - NODE.w / 2, box), y = lerp(COACH.y, NODE.y - NODE.h / 2 + 40, box) + hop - leave * 900 + (1 - rise) * 640
  const open = t < BACK ? go(t, LOOSE, 0.18) : 1 - go(t, BACK + 0.5, 0.1, linear)
  // The camera goes close to the hook that opens, then steps back to show the rest rolling away.
  const near = go(t, LOOSE - 0.85, 0.8, INOUT) - go(t, LOOSE + 0.42, 0.75, INOUT), z = 1 + 0.8 * near, fx = 680, fy = COACH.y + 136, cx = lerp(fx, 900, near), cy = lerp(fy, 640, near)
  return (
    <div style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', transform: `translate(${near > 0 ? cx - fx * z : 0}px, ${near > 0 ? cy - fy * z : 0}px) scale(${near > 0 ? z : 1}) ${FREE}` }}>
      <Land shift={-roll} t={t - TRAIN} v={light} rise={rise} />
      <div style={{ position: 'absolute', ...put(85 + roll - box * 500, COACH.y + hop + (1 - rise) * 640), opacity: 1 - box * 1.4 }}><Engine turn={roll * 2} p={t - TRAIN} /></div>
      {[0, 1, 2, 3, 4].map((i) => {
        const hot = go(t, at('train', 0) + 0.28 + i * 0.3, 0.5, linear), a = i === 0 ? 85 + 250 + roll : x(i - 1) + 210
        return box < 0.5 && <div key={`h${i}`} style={{ position: 'absolute', ...put(a, y + 136), opacity: 1 - box * 2 }}><Hook open={i === 1 ? open : 0} hot={hot < 1 ? hot : 0} /></div>
      })}
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i}>
          {box < 1 && <div style={{ position: 'absolute', ...put(x(i), y) }}><Coach n={i + 1} body={1 - go(box, 0.25, 0.5, linear)} turn={(roll + (i ? gone : 0)) * 2.2} /></div>}
          {box > 0.2 && <Box n={i + 1} x={x(i) + 105 - 10 * box} y={y + 76} v={go(box, 0.2, 0.4, linear)} w={lerp(210, NODE.w, box)} edge={0.75} />}
          {i < 4 && box > 0.6 && <Arrow x={x(i) + 95} y={y + 76} a={0} v={go(t, BOXES + 0.42 + i * 0.07, 0.3)} />}
        </div>
      ))}
    </div>
  )
}
function End({ t }: { t: number }) {
  const a = at('end'), b = at('end', 0), logo = a + 2.75, up = go(t, logo - 0.1, 0.6, INOUT), blink = t < logo && Math.floor((t - b) * 2.2) % 2 === 0
  const v = (s: number) => go(t, s, 0.45)
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: 1 - go(t, DEMO_LENGTH - 0.25, 0.22, linear), transform: `scale(${1 + 0.007 * (t - a)}) ${FREE}` }}>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${-up * 120}px) scale(${1 - up * 0.3})`, transformOrigin: '960px 470px' }}>
        <div style={{ opacity: 1 - 0.5 * go(t, b - 0.1, 0.3) }}><Words t={t} from={a} to={999} text="Don’t memorize the solution." y={430} size={124} ink={C.t1} hot={C.accent} /></div>
        <Words t={t} from={b} to={999} text="*Watch* *it* *work.*" y={602} size={148} ink={C.t1} hot={C.accent} />
        {t > b + 0.5 && blink && <div style={{ position: 'absolute', left: 1492, top: 540, width: 10, height: 118, background: C.accent }} />}
      </div>
      {t > logo && <div style={{ position: 'absolute', left: 0, right: 0, top: 656, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 46 }}>
        <Logo size={112} pop={go(t, logo, 0.45)} draw={go(t, logo + 0.1, 0.6, INOUT)} name={go(t, logo + 0.25, 0.5)} />
        <div style={{ padding: '24px 52px 28px', borderRadius: 18, background: C.accent, color: '#06130D', font: `700 42px/1 ${F.display}`, letterSpacing: '-.01em', opacity: v(logo + 0.6), transform: `translateY(${(1 - v(logo + 0.6)) * 26}px)` }}>Start learning</div>
      </div>}
    </div>
  )
}

/* ---------- Things drawn on a page, in page pixels ---------- */
function over(page: string, t: number): ReactNode {
  if (page === 'v3-view') { const right = hold(t, at('view', 0) - 0.05, at('view', 1) - 0.05, 0.3), left = hold(t, at('view', 1), DIVE, 0.3); return <><div style={{ position: 'absolute', left: 0, top: 56, width: 624, bottom: 0, background: '#050807', opacity: 0.66 * right }} /><div style={{ position: 'absolute', left: 624, top: 56, right: 0, bottom: 0, background: '#050807', opacity: 0.66 * left }} /><Click t={t} at={PLAY} x={152} y={730} /></> }
  if (page === 'v2-word') return <Click t={t} at={TAP - 0.35} x={606} y={620} />
  if (page === 'v2-bad') return <Click t={t} at={RUN1} x={1262} y={30} />
  if (page === 'v2-story0') return <Click t={t} at={CARD} x={1032} y={668} />
  if (page === 'v2-good') return <Click t={t} at={RUN2} x={1262} y={30} />
  return null
}

/* ---------- Changes inside a frozen page, frame by frame ---------- */
const byTop = (d: Document, sel: string) => [...d.querySelectorAll<HTMLElement>(sel)].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))
const numbers = (d: Document) => byTop(d, '.margin-view-overlays > div')
const reveal = (l: HTMLElement, n: number) => { const s = l.textContent ?? '', pad = s.length - s.trimStart().length; l.style.clipPath = n >= s.trim().length ? '' : `inset(0 calc(100% - ${n > 0 ? (pad + Math.floor(n)) * 8.43 : 0}px) 0 0)` }
/** The app's picture view, step by step, as recorded. */
function look3(d: Document, t: number) {
  const i = Math.max(0, Math.min(4, Math.floor((t - PLAY) / 0.62) + 1)), s = views[t < PLAY ? 0 : i]
  for (const [k, html] of [['stage', s.stage], ['vals', s.vals]]) { const e = d.querySelector<HTMLElement>(`[data-f=${k}]`); if (e && e.dataset.n !== s.step) { e.innerHTML = html; e.dataset.n = s.step; e.querySelectorAll('svg').forEach((x) => { x.style.overflow = 'visible' }) } }
  const l = d.querySelector('[data-f=line]'); if (l) l.textContent = s.line
  const h = d.querySelector<HTMLElement>('[data-f=hl]'); if (h) h.style.transform = `translateY(${s.y - views[views.length - 1].y}px)`
}
/** Only the first two lines of the starter code stand there; the rest is empty. */
function blank(d: Document) { byTop(d, '.view-line').forEach((l, i) => { l.style.visibility = i > 1 ? 'hidden' : '' }); numbers(d).forEach((l, i) => { l.style.visibility = i > 2 ? 'hidden' : '' }) }
/** The code is typed line by line, from line `first` on. */
function typing(d: Document, v: number, first: number) {
  const lines = byTop(d, '.view-line'), size = (l: HTMLElement) => (l.textContent ?? '').trim().length, n = v * lines.slice(first).reduce((k, l) => k + size(l), 0); let before = 0
  lines.forEach((l, i) => { if (i >= first) { reveal(l, n - before); before += size(l) } })
}
/** The missing line is put in, and the last one is changed. */
function mend(d: Document, t: number) {
  mark(d, t, 'new', line(6), FIX + 0.95, { to: RUN2 + 0.1, pad: [8, 1] })
  const lines = byTop(d, '.view-line'), room = go(t, FIX + 0.3, 0.18), typed = go(t, FIX + 0.42, 0.42, linear), last = go(t, FIX + 0.92, 0.16, linear)
  lines.forEach((l, i) => { l.style.transform = i > 5 ? `translateY(${(room - 1) * 21}px)` : '' })
  if (lines[5]) reveal(lines[5], typed >= 1 ? 99 : typed * 14)
  if (lines[8]) reveal(lines[8], last >= 1 ? 99 : 6 + last * 3)
}
const crate = (x: number, y: number, a: string, b: string) => `<g transform="translate(${x} ${y})"><rect width="74" height="42" rx="4" fill="${a}"/>${[12, 24, 36, 48, 60].map((k) => `<rect x="${k}" y="7" width="3.5" height="28" rx="1.7" fill="${b}"/>`).join('')}</g>`
const CRATES = `<svg viewBox="0 0 200 130" style="width:100%;height:100%">${crate(24, 72, '#3f8f6b', '#2a6a4e')}${crate(102, 72, '#d7e2dc', '#a9bab1')}${crate(63, 27, '#57b88a', '#3a8a65')}<rect x="14" y="116" width="172" height="3" rx="1.5" fill="#41544b"/></svg>`
/** All nine tracks at once: five cards on top, four below. */
function nine(d: Document, t: number) {
  const cards = [...d.querySelectorAll<HTMLElement>('[data-f=card]')], grid = cards[0]?.parentElement
  if (grid) { grid.style.gridTemplateColumns = 'repeat(5, minmax(0, 1fr))'; grid.style.gap = '12px' }
  d.documentElement.scrollTop = 617
  cards.forEach((c, i) => { const v = go(t, HOME + 0.55 + i * 0.05, 0.55), w = Math.sin(go(t, at('nine', 0) + 0.1 + i * 0.13, 0.55, linear) * Math.PI); c.style.height = '336px'; c.style.opacity = String(v); c.style.transform = `translateY(${(1 - v) * 60 - w * 9}px)`; c.style.boxShadow = w > 0.02 ? `0 0 0 ${2.5 * w}px #00F59B` : ''; const p = c.querySelector<HTMLElement>('p'); if (p) { p.style.flex = 'none'; p.style.height = '40px'; p.style.overflow = 'hidden' }
    const art = c.querySelector<HTMLElement>('.ds-track-card__art'); if (art) art.style.filter = 'brightness(1.4) saturate(1.1)'
    // The app has no picture for Infra yet: three containers stand in for it.
    const thumb = c.querySelector<HTMLElement>('.ds-track-card__thumb'); if (thumb && !thumb.children.length) thumb.innerHTML = CRATES })
}
/** How far the lesson is scrolled. A page scrolls in whole pixels, so the page itself moves by the rest. */
const scrolled = (t: number) => 2587 * go(t, at('word') + 0.75, 1.0, INOUT)
function tapped(d: Document, t: number) { d.documentElement.scrollTop = Math.floor(scrolled(t)); const p = d.querySelector<HTMLElement>('[data-radix-popper-content-wrapper]'), v = go(t, TAP - 0.3, 0.22); if (p) { p.style.opacity = String(v); p.style.translate = `0 ${(1 - v) * 10}px` } }
/** The app's own step-by-step view of the wrong run, as recorded: it stops where the first arrow is flipped too early. */
function trace(d: Document, t: number) {
  const red = '#FF7A8E'; mark(d, t, 'five', word('[5,4,3,2,1]'), at('try', 0) + 0.45, { to: WATCH, pad: [3, 3] }); mark(d, t, 'one', word('[1]'), at('try', 1), { to: WATCH, color: red, pad: [3, 3] }); mark(d, t, 'early', line(6), HERE + 0.35, { color: red, pad: [8, 1] })
  d.querySelectorAll<HTMLElement>('button').forEach((b) => { if (/^Hide Console/.test(b.textContent?.trim() ?? '')) b.style.visibility = 'hidden' })
  const i = t < WATCH ? 0 : Math.max(0, Math.min(4, Math.floor((t - WATCH - 0.55) / 0.36))), s = steps[i]
  for (const [k, html] of [['panel', s.panel], ['vals', s.vals]]) { const e = d.querySelector<HTMLElement>(`[data-f=${k}]`); if (e && e.dataset.n !== String(i)) { e.innerHTML = html; e.dataset.n = String(i) } }
  const l = d.querySelector('[data-f=line]'); if (l) l.textContent = s.line
  const h = d.querySelector<HTMLElement>('[data-f=hl]'); if (h) h.style.transform = `translateY(${s.y - steps[steps.length - 1].y}px)`
}
/** The three cards are dealt one after another. */
function fan(d: Document, t: number) { d.querySelectorAll<HTMLElement>('.ds-hand__card').forEach((c, i) => { const v = go(t, STORY + 0.4 + i * 0.1, 0.5), up = i === 1 ? go(t, CARD - 0.35, 0.3) : 0; c.style.opacity = String(Math.min(1, v * 2)); c.style.translate = `0 ${(1 - v) * 120 - up * 14}px` }) }
function sheet(d: Document, t: number) {
  mark(d, t, 'keep', (x) => word('Remember')(x) && [...x.querySelectorAll('*')].filter((e) => /^Remember/.test(e.textContent ?? '') && e.getBoundingClientRect().width > 600).at(-1)!.getBoundingClientRect(), REMEMBER + 0.05, { pad: [3, 3] })
  // The app dims the page behind the card. Here it goes nearly black, so nothing shows behind the words.
  const back = d.querySelector<HTMLElement>('.ds-overlay'); if (back) { back.style.backdropFilter = 'none'; back.style.background = `rgba(6,10,8,${0.985 * go(t, CARD + 0.05, 0.2, linear)})` }
  const e = d.querySelector<HTMLElement>('[role=dialog]'), v = go(t, CARD + 0.24, 0.42); if (e) { e.style.scale = String(0.88 + 0.12 * v); e.style.opacity = String(Math.min(1, v * 1.6)) } }
