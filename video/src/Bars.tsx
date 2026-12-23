import type { ReactNode } from 'react'
import { C, F, lerp, mix } from './theme'

/**
 * The app's 3D bars (three-d/Scene3D.tsx, Box3D.tsx), drawn from props only, so a frame number can drive them.
 * k = size of one app pixel. `at` of a pointer can lie between two bars while it moves.
 */
export interface Cam { k: number; rx: number; rz: number; cx: number; cy: number }
export interface Pointer { name: 'l' | 'r'; at: number }
const W = 48, GAP = 16, P = 1100

export const barX = (i: number, n: number) => (i - (n - 1) / 2) * (W + GAP)
export const barH = (v: number, all: number[]) => 36 + (v / Math.max(...all)) * 120
export const camAt = (a: Cam, b: Cam, t: number): Cam => ({ k: a.k * (b.k / a.k) ** t, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t) })

/** Where a point of the 3D world lands on the picture. */
export function project(c: Cam, x: number, y: number, z: number) {
  const a = (c.rz * Math.PI) / 180, b = (c.rx * Math.PI) / 180
  const x1 = x * Math.cos(a) - y * Math.sin(a), y1 = x * Math.sin(a) + y * Math.cos(a)
  const y2 = y1 * Math.cos(b) - z * Math.sin(b), z2 = y1 * Math.sin(b) + z * Math.cos(b)
  const s = P / (P - z2)
  return { x: c.cx + x1 * s * c.k, y: c.cy + y2 * s * c.k }
}

interface Props { cam: Cam; values: number[]; pointers: Pointer[]; hit?: number[]; tags?: number }

/** hit[i] = a short push down when the thread of light reaches the bar. tags = opacity of the l and r markers. */
export function Bars({ cam, values, pointers, hit = [], tags = 1 }: Props) {
  const { k, rx, rz, cx, cy } = cam
  const n = values.length
  const px = (v: number) => `${v * k}px`
  const total = n * W + (n - 1) * GAP
  const face = (style: object, children?: ReactNode) => <div style={{ position: 'absolute', ...style }}>{children}</div>
  const near = (i: number) => Math.max(0, ...pointers.map((p) => 1 - Math.abs(p.at - i)))
  const [a, b] = pointers.map((p) => p.at)
  const edge = '1px solid rgba(255,255,255,.16)'

  return (
    <div style={{ position: 'absolute', left: cx, top: cy, width: 0, height: 0, perspective: px(P), perspectiveOrigin: '0 0' }}>
      <div style={{ position: 'absolute', transformStyle: 'preserve-3d', transform: `rotateX(${rx}deg) rotateZ(${rz}deg)` }}>
        <div style={{ position: 'absolute', left: px(-total / 2 - 32), top: px(-80), width: px(total + 64), height: px(160), transformStyle: 'preserve-3d' }}>
          {face({ inset: 0, borderRadius: px(12), border: edge, background: `linear-gradient(${C.s2}, ${C.s1})` },
            <div style={{ position: 'absolute', bottom: px(9), left: px(32), right: px(32), display: 'flex', gap: px(GAP), font: `500 ${px(14)} ${F.code}`, color: 'rgba(244,246,245,.8)' }}>
              {values.map((_, i) => <span key={i} style={{ width: px(W), textAlign: 'center' }}>{i}</span>)}
            </div>)}
          {face({ left: 0, right: 0, top: '100%', height: px(14), background: C.s3, transformOrigin: 'top', transform: 'rotateX(-90deg)', borderRadius: `0 0 ${px(12)} ${px(12)}` })}
        </div>
        <div style={{ position: 'absolute', left: px(barX(a, n) - W / 2 - 6), width: px((b - a) * (W + GAP) + W + 12), top: px(-W / 2 - 6), height: px(W + 12), borderRadius: px(10), background: 'rgba(0,245,155,.13)', border: '1px solid rgba(0,245,155,.42)', transform: `translateZ(${px(1)})` }} />
        {values.map((v, i) => {
          const on = near(i), h = barH(v, values), lift = 12 * on - 9 * (hit[i] ?? 0)
          const tone = (dark: string, blue: string) => mix(dark, blue, on)
          return (
            <div key={i} style={{ position: 'absolute', left: px(barX(i, n) - W / 2), top: px(-W / 2), width: px(W), height: px(W), transformStyle: 'preserve-3d', transform: `translateZ(${px(lift)})` }}>
              <div style={{ position: 'absolute', inset: px(-3), background: 'rgba(0,0,0,.5)', borderRadius: px(6), transform: `translateZ(${px(-lift + 1.5)})` }} />
              {face({ inset: 0, transform: `translateZ(${px(h)})`, background: tone('#26302b', '#4cc6fb'), border: edge, borderRadius: px(2), display: 'grid', placeItems: 'center' },
                <span style={{ font: `700 ${px(17)} ${F.code}`, color: '#fff', transform: `rotateZ(${-rz}deg)` }}>{v}</span>)}
              {face({ left: 0, right: 0, bottom: 0, height: px(h), transformOrigin: 'bottom', transform: 'rotateX(-90deg)', background: tone('#1a211d', '#2d97c8'), border: edge },
                <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(rgba(255,255,255,.2), transparent 45%, rgba(0,0,0,.35))' }} />)}
              {face({ top: 0, bottom: 0, right: 0, width: px(h), transformOrigin: 'right', transform: 'rotateY(90deg)', background: tone('#1f2723', '#1f6d92') })}
              {face({ top: 0, bottom: 0, left: 0, width: px(h), transformOrigin: 'left', transform: 'rotateY(-90deg)', background: tone('#1f2723', '#1f6d92') })}
            </div>
          )
        })}
      </div>
      {/* Markers face the viewer and stand above their bar, so both can always be read. */}
      {tags > 0 && pointers.map(({ name, at }) => {
        const i = Math.floor(at), f = at - i
        const h = lerp(barH(values[i], values), barH(values[Math.min(n - 1, i + 1)], values), f) + 26 + Math.sin(f * Math.PI) * 26
        const p = project({ ...cam, cx: 0, cy: 0 }, barX(at, n), 0, h)
        const col = name === 'l' ? C.l : C.r
        return (
          <div key={name} style={{ position: 'absolute', left: p.x, top: p.y, transform: 'translate(-50%,-100%)', display: 'grid', justifyItems: 'center', opacity: tags }}>
            <div style={{ font: `700 ${px(19)}/1 ${F.code}`, padding: `${px(5)} ${px(12)} ${px(6)}`, borderRadius: 999, background: col, color: name === 'l' ? '#022c1e' : '#fff', border: `${px(1.2)} solid rgba(255,255,255,.55)` }}>{name}</div>
            <div style={{ width: px(2), height: px(12), background: col }} />
          </div>
        )
      })}
    </div>
  )
}
