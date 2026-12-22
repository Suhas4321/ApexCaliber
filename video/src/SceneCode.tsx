import type { CSSProperties, ReactNode } from 'react'
import { Bars, type Cam, barH, barX, camAt, project } from './Bars'
import { Code } from './Code'
import { Laptop, SCREEN } from './Kit'
import { CODE, STEPS, VALUES, runAt } from './Run'
import { C, F, lerp } from './theme'
import { INOUT, go } from './time'

// Places inside the laptop screen (1600 x 1000)
const BARS = { k: 1.2, cx: 368, cy: 470 }
const TEXT = { x: 746, y: 172, size: 24.5, lead: 1.76 }
const B = SCREEN.bezel
export interface Place { x: number; y: number; scale: number }
export const NEAR: Place = { x: 26, y: 30, scale: 1.13 }

const camIn = (p: Place): Cam => ({ k: BARS.k * p.scale, rx: 52, rz: -14, cx: p.x + (B + BARS.cx) * p.scale, cy: p.y + (B + BARS.cy) * p.scale })
const CLOSE: Cam = { k: 2.3, rx: 52, rz: -14, cx: 730, cy: 600 }
const CARD: Cam = { k: 0.43, rx: 52, rz: -14, cx: 248, cy: 192 }

export const grid: CSSProperties = { backgroundImage: 'linear-gradient(to right, rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px)', backgroundSize: '48px 48px' }
const Pill = ({ children, on }: { children: ReactNode; on?: boolean }) => (
  <span style={{ padding: '9px 18px', borderRadius: 10, border: `1px solid ${on ? 'rgba(0,245,155,.5)' : C.line}`, background: on ? 'rgba(0,245,155,.12)' : 'transparent', color: on ? C.t1 : C.t3, font: `600 21px ${F.text}` }}>{children}</span>
)
const Value = ({ name, v, hot }: { name: string; v: number; hot?: boolean }) => (
  <span style={{ font: `500 26px/1 ${F.code}`, color: C.t2 }}>{name} <b style={{ fontWeight: 700, color: hot ? C.accent : C.t1, marginLeft: 8 }}>{v}</b></span>
)

/** The question screen of the app without its bars and code, which are drawn on top so they can move on their own. */
function Chrome({ run }: { run: ReturnType<typeof runAt> }) {
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.s1 }}>
      <div style={{ height: 78, display: 'flex', alignItems: 'center', gap: 18, padding: '0 28px', borderBottom: `1px solid ${C.line}` }}>
        <span style={{ font: `500 23px ${F.text}`, color: C.t2 }}>Python &amp; DSA&ensp;›&ensp;Two Pointers&ensp;›</span>
        <span style={{ font: `600 25px ${F.text}`, color: C.t1 }}>Container With Most Water</span>
        <span style={{ marginLeft: 'auto', padding: '11px 26px', borderRadius: 9, background: C.accent, color: '#04140d', font: `600 23px ${F.text}` }}>▷&ensp;Run</span>
      </div>
      <div style={{ position: 'absolute', left: 0, top: 78, bottom: 0, width: 744, borderRight: `1px solid ${C.line2}`, overflow: 'hidden' }}>
        <div style={{ display: 'flex', gap: 12, padding: '18px 24px', borderBottom: `1px solid ${C.line}` }}><Pill>Your Execution</Pill><Pill on>Reference Walkthrough</Pill>
          <span style={{ marginLeft: 'auto', alignSelf: 'center', font: `500 21px ${F.code}`, color: C.t3, whiteSpace: 'pre' }}>Step <b style={{ color: C.t1 }}>{String(run.step).padStart(2)}</b> / {STEPS}</span></div>
        <div style={{ position: 'absolute', inset: '82px 0 0', ...grid }} />
        <div style={{ position: 'absolute', left: 30, top: 108, display: 'flex', gap: 34 }}><Value name="area" v={run.area} /><Value name="best" v={run.best} hot /></div>
      </div>
      <div style={{ position: 'absolute', left: 745, right: 0, top: 78, bottom: 0, background: '#0b0e0d' }}>
        <div style={{ display: 'flex', alignItems: 'center', height: 82, padding: '0 28px', borderBottom: `1px solid ${C.line}`, font: `700 22px ${F.code}`, color: C.accent }}>Python 3
          <span style={{ marginLeft: 'auto', padding: '7px 16px', borderRadius: 99, border: '1px solid rgba(0,245,155,.4)', background: 'rgba(0,245,155,.1)', fontSize: 20 }}>Line {run.line}</span></div>
      </div>
    </div>
  )
}

const clip = (r: { x: number; y: number; w: number; h: number }): CSSProperties => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden' })

interface Props {
  t: number
  place: Place
  /** 0 the whole laptop, 1 close to the bars */
  push: number
  /** 0 full picture, 1 shrunk into the first track card */
  shrink: number
  /** Opacity of the app screen on the laptop (it fades in at the end of the loop). */
  show?: number
  under?: ReactNode
}
export function SceneCode({ t, place, push, shrink, show = 1, under }: Props) {
  const run = runAt(t)
  const from = camIn(place)
  const near = camAt(from, CLOSE, push)
  const cam = shrink > 0 ? camAt(near, CARD, shrink) : near
  // The laptop moves with the bars, so the push reads as one camera.
  const scale = near.k / BARS.k
  const lap: Place = { scale, x: near.cx - scale * (B + BARS.cx), y: near.cy - scale * (B + BARS.cy) }
  const bare = go(push, 0.12, 0.6, (n) => n)
  const gone = go(shrink, 0, 0.28, (n) => n)

  // Code: from its place on the screen to a small card with only the loop's last lines.
  const s = place.scale, h = TEXT.size * TEXT.lead
  const box = {
    x: lerp(place.x + (B + TEXT.x) * s, 1350, push), y: lerp(place.y + (B + TEXT.y) * s, 96, push),
    w: lerp((SCREEN.w - TEXT.x) * s, 580, push), h: lerp(h * 12.2 * s, 298, push),
  }
  const size = lerp(TEXT.size * s, 25, push), lead = lerp(TEXT.lead, 2, push), inset = lerp(0, 24, push)

  // Thread of light, line 9 to the bar it moves
  const draw = go(t, 0.12, 0.62, INOUT), drain = go(t, 0.84, 0.4, INOUT)
  const a = { x: box.x, y: box.y + 8.5 * h * s }
  const b = project(from, barX(0, VALUES.length), 24, barH(VALUES[0], VALUES) * 0.42)
  const hit = Math.sin(go(t, 0.7, 0.3, (n) => n) * Math.PI)
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - bare }}>
        <Laptop scale={lap.scale} x={lap.x} y={lap.y}>{under}<div style={{ position: 'absolute', inset: 0, opacity: show }}><Chrome run={run} /></div></Laptop>
      </div>
      <div style={{ position: 'absolute', inset: 0, opacity: show }}>
        <div style={{ filter: shrink > 0 ? `brightness(${1 + 0.4 * shrink})` : undefined }}>
          <Bars cam={cam} values={VALUES} pointers={run.pointers} hit={[hit]} tags={1 - go(shrink, 0.45, 0.4)} />
        </div>
        {gone < 1 && (
          <div style={{ position: 'absolute', inset: 0, opacity: 1 - gone }}>
            <div style={{ ...clip({ ...box, h: box.h }), borderRadius: 20 * push, background: `rgba(11,14,13,${bare})`, border: `1px solid rgba(255,255,255,${0.16 * bare})` }}>
              <div style={{ position: 'absolute', left: 14 * push, right: 0, top: inset, bottom: inset, overflow: 'hidden' }}>
                <Code lines={CODE} first={6 * push} dedent={12 * push} row={run.row} size={size} lead={lead} />
              </div>
            </div>
            <div style={{ position: 'absolute', left: 1500, top: 500, opacity: go(push, 0.86, 0.14, (n) => n) }}>
              <div style={{ font: `500 34px/1 ${F.code}`, color: C.t2 }}>best</div>
              <div style={{ font: `700 150px/1 ${F.code}`, color: C.accent, letterSpacing: '-.05em', marginTop: 12, transformOrigin: '0 70%', transform: `scale(${1 + 0.12 * run.bestPop})` }}>{run.best}</div>
            </div>
          </div>
        )}
      </div>
      {t > 0 && draw > 0 && drain < 1 && (
        <svg style={{ position: 'absolute', inset: 0 }} width={1920} height={1080}>
          <path d={`M${a.x} ${a.y}C${a.x - 215} ${a.y} ${b.x + 370} ${b.y + 232} ${b.x} ${b.y}`} fill="none" stroke={C.accent} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={`${draw - drain} 2`} strokeDashoffset={-drain} />
          {draw > 0.97 && <circle cx={b.x} cy={b.y} r={12 + 30 * go(t, 0.72, 0.5)} fill="none" stroke={C.accent} strokeWidth={5} opacity={1 - go(t, 0.72, 0.5)} />}
        </svg>
      )}
    </>
  )
}
