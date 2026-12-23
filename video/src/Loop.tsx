import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion'
import { type Cam, SCREEN, mixCam } from './Computer'
import { type Cues, Scenes } from './Film'
import { C, FREE } from './theme'
import { INOUT, go } from './time'

/**
 * The silent film on the landing page. Only the app: the page draws the window, the green frame and the words around it
 * (frontend/src/components/landing/HeroFilm.tsx, its LINES follow the times here). A phone gets its own, closer camera.
 */
export const LOOP_LENGTH = 23
const Q: Cues = {
  run: 0.6, speed: 0.92, home: 5.4, click: 8.3, shop: 8.4,
  lessons: [0, 0.42, 0.78, 1.08, 1.36, 1.64, 1.92, 2.2, 2.46].map((s) => 9.2 + s * 1.1), tracks: [13.6, 15.8, 18, 20.2],
}
type Path = { at: number; len: number; to: Cam }[]
const WIDE: Cam = { x: 720, y: 419, z: 1.337 }
const DESK: Path = [
  { at: 0, len: 0, to: WIDE }, { at: 0.5, len: 1.4, to: { x: 592, y: 520, z: 1.62 } }, { at: Q.home - 0.2, len: 1, to: WIDE },
  { at: Q.home + 0.9, len: 1, to: { x: 720, y: 484, z: 1.337 } }, { at: Q.shop, len: 1, to: { x: 805, y: 566, z: 1.5 } }, { at: Q.tracks[0] - 0.1, len: 0.7, to: { x: 805, y: 377, z: 1.5 } },
]
const PHONE: Path = [
  { at: 0, len: 0, to: { x: 505, y: 440, z: 1.07 } }, { at: Q.run + 0.9, len: 1.2, to: { x: 326, y: 533, z: 1.66 } }, { at: Q.home - 0.2, len: 1, to: { x: 780, y: 420, z: 1.05 } },
  { at: Q.home + 0.9, len: 1, to: { x: 830, y: 484, z: 0.985 } }, { at: Q.shop, len: 1, to: { x: 720, y: 621, z: 1.4 } }, { at: Q.shop + 1.8, len: 2.6, to: { x: 1000, y: 621, z: 1.4 } },
  { at: Q.tracks[0] - 0.1, len: 0.7, to: { x: 869, y: 420, z: 1.01 } },
]

export function Loop() {
  const { fps, width, height } = useVideoConfig(), t = useCurrentFrame() / fps
  // The view never leaves the page. Both ends of a move are inside, so every step between them is too.
  const inside = ({ x, y, z }: Cam): Cam => {
    const w = width / 2 / z + 1, h = height / 2 / z + 1
    return { z, x: Math.min(SCREEN.w - w, Math.max(w, x)), y: Math.min(SCREEN.h - h, Math.max(SCREEN.bar + h, y)) }
  }
  const path = width > 1200 ? DESK : PHONE
  let cam = inside(path[0].to)
  for (const p of path.slice(1)) if (t > p.at) cam = mixCam(cam, inside(p.to), go(t, p.at, p.len, INOUT))
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: width / 2, top: height / 2, width: SCREEN.w, height: SCREEN.h, transformOrigin: '0 0', transform: `${FREE} scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        <div style={{ position: 'absolute', left: 0, top: SCREEN.bar, width: SCREEN.w, height: SCREEN.h - SCREEN.bar, overflow: 'hidden', isolation: 'isolate' }}><Scenes t={t} q={Q} /></div>
      </div>
    </AbsoluteFill>
  )
}
