import type { ReactNode } from 'react'
import { type Cam, Computer, mixCam } from './Computer'
import { E, EVERYDAY, hops } from './Everyday'
import { Cursor } from './Kit'
import { Page } from './Page'
import { C, F, lerp, put } from './theme'
import { INOUT, go, hold } from './time'
import { at, linear } from './when'
import { Words } from './Words'
import { mark, tail, words } from './mark'

/** The eight other tracks, one stop each: on the left something you already know, on the right the app's own picture of it. */
export interface Shot { page: string; from: number; y: number }
interface Stop { id: keyof typeof EVERYDAY; name: string; ink: string; know: string; idea: string; so: string; k: number; tab: string; shots: Shot[]; a: Cam; b: Cam; over?: (t: number) => ReactNode; draw?: (d: Document, t: number, page: string) => void }
const s = (id: string) => at(id) - 0.25
/** The page was recorded with "Token bucket" chosen; a frozen dropdown forgets its choice. */
function bucket(d: Document) { const l = [...d.querySelectorAll<HTMLSelectElement>('.cv-rl select')].at(-1), o = l && [...l.options].findIndex((x) => /Token bucket/.test(x.text)); if (l && o !== undefined && o >= 0) l.selectedIndex = o }
const STOPS: Stop[] = [
  { id: 'py', name: 'Python', ink: '#F5B83D', know: 'Coins in piles', idea: 'Grouping data', so: 'One pile is one group', k: 0, tab: 'Python & Data', shots: [{ page: 'v2-py0', from: 0, y: 2663 }], a: { x: 715, y: 410, z: 1.72 }, b: { x: 715, y: 452, z: 2.05 }, draw: (d, t) => mark(d, t, 'py', tail('#    shop'), at('py', 0) + 0.15, { pad: [9, 7] }) },
  { id: 'db', name: 'Databases', ink: '#5CC4FA', know: 'Cards in sorted drawers', idea: 'A database index', so: 'Sorted, so one look is enough', k: 0, tab: 'DBMS & Caching', shots: [{ page: 'v2-db0', from: 0, y: 2589 }, { page: 'v2-db1', from: 1.35, y: 2589 }], a: { x: 715, y: 372, z: 1.75 }, b: { x: 715, y: 405, z: 2.08 } },
  { id: 'os', name: 'Operating systems', ink: '#FF8FA3', know: 'Four cars, all waiting', idea: 'A deadlock', so: 'Each one waits, so nobody moves', k: 0, tab: 'OS & Concurrency', shots: [0, 1, 2, 3, 4].map((i) => ({ page: `v2-os${i}`, from: [0, 0.75, 1.15, 1.6, 2.05][i], y: 2152 })), a: { x: 715, y: 400, z: 1.7 }, b: { x: 715, y: 366, z: 2.08 } },
  { id: 'net', name: 'Networking', ink: '#4FD6D2', know: 'Post office to post office', idea: 'A network packet', so: 'Every stop reads only the outside', k: 0, tab: 'Networking', shots: [{ page: 'v2-net0', from: 0, y: 2328 }], a: { x: 715, y: 330, z: 1.72 }, b: { x: 715, y: 275, z: 1.9 }, over: (t) => <Packet t={t - s('net')} /> },
  { id: 'api', name: 'Backend', ink: '#F5B83D', know: 'No token, no entry', idea: 'A rate limiter', so: 'Tokens gone, request blocked', k: 0, tab: 'FastAPI & Backend', shots: [{ page: 'v2-api0', from: 0, y: 4362 }, { page: 'v2-api1', from: 0.95, y: 4362 }], a: { x: 715, y: 430, z: 1.72 }, b: { x: 715, y: 515, z: 1.95 }, draw: (d, t, page) => { bucket(d); if (page === 'v2-api1') mark(d, t, 'api', words('Blocked: 429, Retry-After 2'), at('api', 0) + 0.25, { color: '#FF7A8E', pad: [9, 6] }) } },
  { id: 'infra', name: 'Infra', ink: '#5CC4FA', know: 'A tank that refills itself', idea: 'Three copies, always running', so: 'One stops, a new one starts', k: 0, tab: 'Infra', shots: [{ page: 'v2-infra0', from: 0, y: 2351 }], a: { x: 715, y: 360, z: 1.72 }, b: { x: 715, y: 312, z: 2.0 }, draw: (d, t) => mark(d, t, 'infra', words('chai-6b9f7c5d4-m4tzc', '4s'), at('infra', 0) + 0.45, { pad: [7, 1] }) },
  { id: 'ai', name: 'GenAI', ink: '#5FE0A6', know: 'One voice in a noisy room', idea: 'How AI reads a word', so: '“bank” listens most to “river”', k: 1, tab: 'GenAI', shots: [{ page: 'v2-ai0', from: 0, y: 2470 }], a: { x: 715, y: 432, z: 1.62 }, b: { x: 715, y: 330, z: 2.05 } },
]
/** A letter on the lesson's own line. It stops at every box, at the same moment as the letter on the left. */
function Packet({ t }: { t: number }) {
  const x = lerp(478, 948, hops(t) / 3)
  return t > 0.2 && <svg width={44} height={30} viewBox="0 0 44 30" style={{ position: 'absolute', ...put(x - 22, 264 + 44 - 15 - 34), overflow: 'visible' }}><rect width={44} height={30} rx={5} fill="#F6B93B" /><path d="M3 5L22 18L41 5" fill="none" stroke="#10261C" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
}
const LEFT = 700, STRIP = 984
const SIDE: Cam = { x: 240, y: 374, z: 0.73 } // the whole laptop, in the middle of the dark side

export function Stations({ t, from, to }: { t: number; from: number; to: number }) {
  if (t < from - 1 || t > to + 0.8) return null
  const v = STOPS.map((q, i) => (i ? go(t, s(q.id), 0.6, INOUT) : 1)), now = v.filter((x) => x > 0.5).length - 1, cur = STOPS[now]
  const enter = go(t, from, 0.7, INOUT), leave = go(t, to, 0.6, INOUT), told = at(cur.id, cur.k), lit = go(t, told - 0.08, 0.3), dark = 0.34 * (1 - lit)
  // The light side shrinks to its half when the first stop comes, and the dark side takes the film back at the end.
  return (
    <>
      <div style={{ position: 'absolute', left: LEFT, right: 0, top: 0, height: STRIP, overflow: 'hidden', visibility: t > from ? 'visible' : 'hidden' }}>
        <div style={{ position: 'absolute', left: -LEFT, top: 0, width: 1920, height: 1080, transform: `translateX(${(1 - enter) * 1240 + leave * 1300}px)` }}>
          <Computer cam={SIDE} tab={cur.tab}>
            {STOPS.map((q, i) => {
              const out = v[i + 1] ?? 0, start = s(q.id), seen = v[i] > 0 && out < 1 && t > from - 1
              if (t < start - 1.3 || (out >= 1 && t > (STOPS[i + 1] ? s(STOPS[i + 1].id) + 0.9 : 0))) return null
              const cam = mixCam(q.a, q.b, go(t, at(q.id, q.k) - 0.35, 1.1, INOUT)), y = (1 - v[i]) * 856 - 300 * out
              return (
                <div key={q.id} style={{ position: 'absolute', inset: 0, transform: `translateY(${y}px)`, visibility: seen ? 'visible' : 'hidden' }}>
                  <div style={{ position: 'absolute', left: 0, top: 0, width: 1440, height: 856, transformOrigin: '0 0', transform: `translate(${720 - cam.x * cam.z}px, ${428 - cam.y * cam.z}px) scale(${cam.z})` }}>
                    {q.shots.map((h, k) => { const a = k ? go(t, start + h.from, 0.16, linear) : 1, next = q.shots[k + 1], covered = next && t > start + next.from + 0.2; return <Page key={h.page} name={h.page} show={seen && a > 0 && !covered} draw={(d) => { d.documentElement.scrollTop = h.y; q.draw?.(d, t, h.page) }} style={{ opacity: a }} /> })}
                    <div style={{ position: 'absolute', left: 0, top: -44 }}>{q.over?.(t)}</div>
                    {q.id === 'db' && <Click t={t} at={start + 1.3} x={633} y={285} />}
                  </div>
                </div>
              )
            })}
            <div style={{ position: 'absolute', inset: 0, background: '#070B09', opacity: dark }} />
          </Computer>
        </div>
        <div style={{ position: 'absolute', left: 54, top: 0, width: 1060, opacity: enter * (1 - leave) }}>
          <div key={cur.id} style={{ position: 'absolute', top: 20, font: `600 36px/1.2 ${F.text}`, color: cur.ink, opacity: go(t, s(cur.id) + 0.25, 0.3), whiteSpace: 'nowrap' }}>{cur.name}</div>
        </div>
        {STOPS.map((q, i) => <Words key={q.id + 'so'} t={t} from={at(q.id, q.k) + 0.45} to={i < STOPS.length - 1 ? s(STOPS[i + 1].id) + 0.2 : to + 0.1} text={q.so} x={49} y={197} width={1090} size={36} align="left" ink="#A9BDB3" hot={q.ink} />)}
        {STOPS.map((q, i) => <Words key={q.id} t={t} from={at(q.id, q.k) - 0.05} to={i < STOPS.length - 1 ? s(STOPS[i + 1].id) + 0.2 : to + 0.1} text={q.idea} x={47} y={112} width={1090} size={72} align="left" ink={C.t1} hot={q.ink} />)}
      </div>
      <div style={{ position: 'absolute', left: 0, top: 0, width: LEFT, height: STRIP, overflow: 'hidden', background: E.pale, transform: `translateX(${-(1 - enter) * LEFT - leave * (LEFT + 20)}px)` }}>
        {STOPS.map((q, i) => {
          const out = v[i + 1] ?? 0, Picture = EVERYDAY[q.id]
          if (v[i] <= 0 || out >= 1) return null
          return (
            <div key={q.id} style={{ position: 'absolute', inset: 0, transform: `translateY(${-(1 - v[i]) * STRIP + out * STRIP}px)`, background: i % 2 ? E.pale2 : E.pale }}>
              <Words t={t} from={i ? s(q.id) + 0.2 : from + 0.35} to={999} text={q.know} x={42} y={106} width={655} size={50} align="left" ink={E.ink} hot={E.green} />
              <div style={{ position: 'absolute', left: 46, top: 250, width: 760, height: 700, transformOrigin: '0 0', transform: 'scale(.8)' }}><Picture p={t - s(q.id) - 0.12} /></div>
            </div>
          )
        })}
      </div>
    </>
  )
}
export function Click({ t, at: when, x, y }: { t: number; at: number; x: number; y: number }) {
  const m = go(t, when - 0.7, 0.6, INOUT)
  return <Cursor v={hold(t, when - 0.75, when + 0.35, 0.2)} x={x - 150 * (1 - m)} y={y + 110 * (1 - m) + Math.sin(m * Math.PI) * 18} press={Math.sin(go(t, when - 0.1, 0.24, linear) * Math.PI)} ring={go(t, when, 0.4)} />
}

/** The line with all nine tracks as stops. It is drawn in the middle, then rides at the bottom and shows where we are. */
const NAMES = ['DSA', 'Python', 'Databases', 'Operating systems', 'Networking', 'Backend', 'Infra', 'GenAI', 'System design']
export function Line({ t, draw, down, out }: { t: number; draw: number; down: number; out: number }) {
  if (t < draw || t > out + 0.5) return null
  const v = go(t, down, 0.7, INOUT), gone = go(t, out, 0.4, INOUT), y = lerp(600, 1016, v) + gone * 120, len = go(t, draw, 0.8, INOUT)
  const x = (i: number) => lerp(150 + i * 202.5, 120 + i * 210, v), at01 = [...STOPS.map((q) => q.id), 'sd'].reduce((n, id) => n + go(t, s(id) + 0.05, 0.55, INOUT), 0)
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: STRIP + (1 - v) * 110 + gone * 120, height: 110, background: '#060A08' }} />
      <div style={{ position: 'absolute', ...put(x(0), y - 3), width: (x(8) - x(0)) * len, height: 6, borderRadius: 3, background: '#2C3B34' }} />
      <div style={{ position: 'absolute', ...put(x(0), y - 3), width: x(at01) - x(0), height: 6, borderRadius: 3, background: C.accent }} />
      {NAMES.map((n, i) => { const pop = go(t, draw + 0.08 + i * 0.075, 0.4), on = at01 >= i - 0.15, now = Math.abs(at01 - i) < 0.5, r = lerp(20, 11, v) * pop * (now ? 1.25 : 1); return (
        <div key={n} style={{ position: 'absolute', ...put(x(i), y) }}>
          <svg width={2} height={2} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}><circle r={Math.max(0, r - lerp(2.5, 2, v))} fill={on ? C.accent : '#0B120F'} stroke={on ? C.accent : '#4D6158'} strokeWidth={lerp(5, 4, v)} opacity={pop > 0.1 ? 1 : 0} /></svg>
          <div style={{ position: 'absolute', left: -110, width: 220, top: 0, transform: `translateY(${lerp(38, 20, v)}px) scale(${lerp(1, 0.88, v)})`, transformOrigin: '50% 0', textAlign: 'center', font: `600 25px/1.15 ${F.text}`, color: now ? C.t1 : on ? '#9FB3A9' : '#75887E', opacity: pop, whiteSpace: 'nowrap' }}>{n}</div>
        </div>) })}
    </div>
  )
}
