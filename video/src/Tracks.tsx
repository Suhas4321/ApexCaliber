import type { ReactNode } from 'react'
import { Chip, Table, Talk } from './Models'
import SystemPartArt, { type SystemPartType } from './SystemParts'
import { C, F, lerp } from './theme'

const art = (type: SystemPartType) => <SystemPartArt type={type} state="ok" fill={3} shade="drum9" />
// The nine learning tracks of the home page. "Resume & Interview" is left out on purpose.
const TRACKS: { name: string[]; art?: ReactNode }[] = [
  { name: ['Python', '& DSA'] }, { name: ['System', 'Design'], art: art('balancer') }, { name: ['GenAI'], art: <Talk /> },
  { name: ['Python', '& Data'], art: <Table /> }, { name: ['DBMS', '& Caching'], art: art('database') }, { name: ['OS &', 'Concurrency'], art: <Chip /> },
  { name: ['FastAPI', '& Backend'], art: art('server') }, { name: ['Networking'], art: art('edge') }, { name: ['Infra &', 'Messaging'], art: art('queue') },
]
const G = { w: 548, h: 252, gap: 22, x: 116, y: 52 }
export interface Rect { x: number; y: number; w: number; h: number }
export const cardRect = (i: number): Rect => ({ x: G.x + (i % 3) * (G.w + G.gap), y: G.y + Math.floor(i / 3) * (G.h + G.gap), w: G.w, h: G.h })
export const FULL: Rect = { x: 0, y: 0, w: 1920, h: 1080 }
export const mixRect = (a: Rect, b: Rect, t: number): Rect => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) })

export const Name = ({ i, v }: { i: number; v: number }) => (
  <div style={{ position: 'absolute', left: 262, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', font: `700 42px/1.14 ${F.display}`, letterSpacing: '-.022em', color: C.t1, opacity: v }}>
    {TRACKS[i].name.map((n) => <span key={n}>{n}</span>)}
  </div>
)

/** show[i] 0..1 = the card has arrived. leave = the others step back while card `open` grows into the next scene. */
export function Tracks({ show, open, hover }: { show: number[]; open: number; hover: number }) {
  return (
    <div className="shop">
      <svg width={0} height={0} style={{ position: 'absolute' }}><defs><linearGradient id="drum9"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient></defs></svg>
      {TRACKS.map((t, i) => {
        const r = cardRect(i), first = i === 0, target = i === 1, v = show[i]
        const out = target ? 0 : open
        return (
          <div key={i} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, opacity: Math.min(1, v * 1.4) * (1 - Math.min(1, out * 1.8)), transform: `translateY(${(1 - v) * 46}px) scale(${lerp(0.94, 1, v) - 0.05 * out})` }}>
            {!first && <div style={{ position: 'absolute', inset: 0, borderRadius: 24, background: 'linear-gradient(#18201c, #121815)', border: `1.5px solid ${C.line2}`, opacity: target ? 1 - Math.min(1, open * 6) : 1 }} />}
            {target && hover > 0 && open < 0.2 && <div style={{ position: 'absolute', inset: 0, borderRadius: 24, border: `3px solid ${C.accent}`, opacity: hover * (1 - open * 5) }} />}
            {!first && !(target && open > 0) && (
              <svg viewBox="0 0 96 80" width={204} height={170} style={{ position: 'absolute', left: 26, top: 38, overflow: 'visible' }}><g data-lit="">
                <ellipse cx={48} cy={71} rx={46} ry={9} fill={C.live} opacity={0.3} />{t.art}</g></svg>
            )}
            {!first && <Name i={i} v={target ? 1 - Math.min(1, open * 5) : 1} />}
          </div>
        )
      })}
    </div>
  )
}
