import type { ReactNode } from 'react'
import { C, F } from './theme'

/** One short line; rises in, leaves upwards. */
export function Caption({ children, v, out = 0, y = 1000 }: { children: ReactNode; v: number; out?: number; y?: number }) {
  if (v <= 0 || out >= 1) return null
  return (
    <div style={{ position: 'absolute', left: 120, bottom: 1080 - y - 22, overflow: 'hidden', padding: '8px 12px 22px 0' }}>
      <div style={{ font: `700 84px/1.08 ${F.display}`, letterSpacing: '-.025em', color: C.t1, whiteSpace: 'nowrap', transform: `translateY(${(1 - v) * 125 - out * 40}%)`, opacity: 1 - out }}>{children}</div>
    </div>
  )
}

/** The app's own mark (ApexCaliberLogo.tsx). draw = the line climbs to the peak. */
export function Mark({ size, draw = 1 }: { size: number; draw?: number }) {
  return (
    <span style={{ display: 'grid', placeItems: 'center', width: size, height: size, borderRadius: size * 0.21, background: C.accent }}>
      <svg viewBox="0 0 40 40" fill="none" width={size * 0.78} height={size * 0.78}>
        <path d="M4 30 12 23l4 3L25 8l11 22" stroke="#08090A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${draw} 2`} opacity={draw > 0 ? 1 : 0} />
        <path d="M11 33c4-7 8-3 12-9 2-3 3-6 2-10" stroke="#065F46" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2.4 3.2" opacity={Math.max(0, draw * 3 - 2)} />
        <circle cx="25" cy="8" r={2.3 * Math.max(0, Math.min(1, draw * 3 - 1.6))} fill="#08090A" />
      </svg>
    </span>
  )
}
export function Logo({ size, pop, draw, name }: { size: number; pop: number; draw: number; name: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.28 }}>
      <span style={{ transform: `scale(${0.7 + 0.3 * pop})`, opacity: Math.min(1, pop * 2) }}><Mark size={size} draw={draw} /></span>
      <span style={{ overflow: 'hidden', padding: '6px 0 14px' }}><span style={{ display: 'inline-block', font: `700 ${size * 0.62}px/1 ${F.display}`, letterSpacing: '-.025em', color: C.t1, transform: `translateX(${(name - 1) * 105}%)` }}>Apex<span style={{ fontWeight: 400, color: C.t2 }}>Caliber</span></span></span>
    </span>
  )
}

/** Moves on a bent path, presses once. */
export function Cursor({ x, y, press, ring, v }: { x: number; y: number; press: number; ring: number; v: number }) {
  if (v <= 0) return null
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: v }}>
      {ring > 0 && ring < 1 && <span style={{ position: 'absolute', width: 130 * ring, height: 130 * ring, left: -65 * ring, top: -65 * ring, borderRadius: 999, border: `4px solid ${C.accent}`, opacity: 1 - ring }} />}
      <svg width={54} height={66} viewBox="0 0 27 33" style={{ position: 'absolute', left: -4, top: -4, transformOrigin: '4px 4px', transform: `scale(${1 - 0.16 * press})` }}>
        <path d="M2 2v23.500l6-5.600 4 9.600 4.600-1.900-4-9.400h8.400z" fill="#fff" stroke="#0b0f0d" strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </div>
  )
}

/** A plain laptop, no maker's logo. The screen is 1600 x 1000. */
export const SCREEN = { w: 1600, h: 1000, bezel: 26 }
export function Laptop({ children, scale, x, y }: { children: ReactNode; scale: number; x: number; y: number }) {
  const { w, h, bezel } = SCREEN
  const W = w + bezel * 2, base = W + 250
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: W, transformOrigin: '0 0', transform: `scale(${scale})` }}>
      <div style={{ position: 'relative', width: W, height: h + bezel * 2 + 8, borderRadius: '44px 44px 0 0', padding: 3, background: 'linear-gradient(#7d8883, #3a423e 12%, #262c29)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: '41px 41px 0 0', background: '#040505', padding: bezel - 3 }}>
          <div style={{ position: 'relative', width: w, height: h, borderRadius: 20, overflow: 'hidden', background: C.bg }}>{children}</div>
        </div>
        <div style={{ position: 'absolute', left: '50%', top: 11, width: 9, height: 9, marginLeft: -4, borderRadius: 9, background: '#1c2421', border: '1px solid #2f3a35' }} />
      </div>
      {/* Deck, seen from the front */}
      <div style={{ position: 'relative', width: base, marginLeft: (W - base) / 2, height: 38, borderRadius: '6px 6px 46px 46px', background: 'linear-gradient(#aab4af, #6f7a75 16%, #48514d 60%, #1d2220)' }}>
        <div style={{ position: 'absolute', left: '50%', marginLeft: -130, width: 260, height: 15, borderRadius: '0 0 16px 16px', background: 'linear-gradient(#39413d, #59635e)' }} />
      </div>
    </div>
  )
}
