import type { ReactNode } from 'react'
import { Mark } from './Kit'
import { C, F, FREE, lerp } from './theme'

/** The laptop and its browser window. Everything on it is placed in screen pixels (1440 x 900), and one camera looks at it. */
export const SCREEN = { w: 1440, h: 900, bar: 44, bezel: 20 }
/** The screen point (x, y) sits in the middle of the film, z film pixels per screen pixel. turn = degrees the laptop is turned. */
export interface Cam { x: number; y: number; z: number; turn?: number }
export const mixCam = (a: Cam, b: Cam, t: number): Cam => {
  const z = a.z * (b.z / a.z) ** t
  // Moving the point with the zoom keeps the path straight on the film.
  const f = Math.abs(a.z / b.z - 1) < 1e-6 ? t : (1 / z - 1 / a.z) / (1 / b.z - 1 / a.z)
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z, turn: lerp(a.turn ?? 0, b.turn ?? 0, t) }
}

export function Backdrop({ drift }: { drift: number }) {
  const beam = (left: number, w: number, a: number) => <div style={{ position: 'absolute', left: left + drift, top: -160, width: w, height: 1000, background: `linear-gradient(rgba(0,196,124,${a}), rgba(0,120,78,${a * 0.5}) 46%, transparent)`, filter: 'blur(70px)' }} />
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'linear-gradient(#0a100d, #070908 62%, #050706)' }}>
      {beam(120, 210, 0.2)}{beam(520, 130, 0.13)}{beam(980, 260, 0.17)}{beam(1500, 170, 0.22)}
      <div style={{ position: 'absolute', left: 160, right: 160, top: 836, height: 150, background: 'radial-gradient(50% 50% at 50% 26%, rgba(0,245,155,.14), transparent)' }} />
    </div>
  )
}

export function Computer({ cam, tab, children }: { cam: Cam; tab: string; children: ReactNode }) {
  const { w, h, bar, bezel } = SCREEN
  const W = w + bezel * 2, base = W + 120, turn = cam.turn ?? 0
  return (
    <div style={{ position: 'absolute', left: 960, top: 540, width: 0, height: 0, perspective: turn ? 3200 : undefined }}>
      <div style={{ position: 'absolute', transformOrigin: '0 0', transform: `${turn ? `rotateY(${turn}deg) ` : FREE + ' '}scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)`, width: w, height: h }}>
        {/* Lid */}
        <div style={{ position: 'absolute', left: -bezel - 3, top: -bezel - 3, width: W + 6, height: h + bezel * 2 + 10, borderRadius: '34px 34px 6px 6px', background: 'linear-gradient(100deg, #8d9893, #4d5753 9%, #333b37 50%, #4d5753 91%, #8d9893)', boxShadow: '0 40px 90px -10px rgba(0,0,0,.75)' }} />
        <div style={{ position: 'absolute', left: -bezel, top: -bezel, width: W, height: h + bezel * 2 + 6, borderRadius: '31px 31px 4px 4px', background: '#030404' }} />
        <div style={{ position: 'absolute', left: w / 2 - 4, top: -bezel / 2 - 4, width: 7, height: 7, borderRadius: 9, background: '#1b2420', boxShadow: '0 0 0 1.5px #0d1210' }} />
        {/* Deck: hinge, front edge with the finger notch, feet shadow */}
        <div style={{ position: 'absolute', left: w / 2 - base / 2, top: h + bezel + 6, width: base, height: 30, borderRadius: '5px 5px 34px 34px / 5px 5px 24px 24px', background: 'linear-gradient(#c3ccc8, #8f9a95 9%, #717c77 40%, #3c4440 82%, #1d2220)' }}>
          <div style={{ position: 'absolute', left: '50%', marginLeft: -112, width: 224, height: 12, borderRadius: '0 0 13px 13px', background: 'linear-gradient(#3a423e, #6a756f)' }} />
        </div>
        <div style={{ position: 'absolute', left: w / 2 - base / 2 + 60, top: h + bezel + 38, width: base - 120, height: 26, background: 'radial-gradient(50% 50% at 50% 0, rgba(0,0,0,.8), transparent)' }} />
        {/* Screen */}
        <div style={{ position: 'absolute', inset: 0, borderRadius: 13, overflow: 'hidden', background: C.bg }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: bar, background: '#1a201d', borderBottom: '1px solid #262e2a' }}>
            {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => <span key={c} style={{ position: 'absolute', left: 18 + i * 21, top: 16, width: 12.500, height: 12.500, borderRadius: 9, background: c }} />)}
            <div style={{ position: 'absolute', left: 96, top: 7, width: 268, height: 38, borderRadius: '10px 10px 0 0', background: '#0f1311', display: 'flex', alignItems: 'center', gap: 9, padding: '0 14px', font: `500 13.500px ${F.text}`, color: C.t1, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              <Mark size={18} />{tab}<span style={{ marginLeft: 'auto', color: C.t3, fontSize: 16 }}>×</span>
            </div>
            <span style={{ position: 'absolute', left: 380, top: 10, font: `400 20px ${F.text}`, color: C.t3 }}>+</span>
          </div>
          <div style={{ position: 'absolute', left: 0, top: bar, width: w, height: h - bar, overflow: 'hidden', isolation: 'isolate' }}>{children}</div>
        </div>
      </div>
    </div>
  )
}
