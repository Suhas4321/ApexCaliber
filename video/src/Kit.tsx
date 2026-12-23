import type { ReactNode } from 'react'
import { C, F, put } from './theme'

/** One short line under the picture; rises in, leaves upwards. */
export function Caption({ children, v, out = 0 }: { children: ReactNode; v: number; out?: number }) {
  if (v <= 0 || out >= 1) return null
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 912, height: 118, overflow: 'hidden', textAlign: 'center' }}>
      <div style={{ font: `700 78px/1.2 ${F.display}`, letterSpacing: '-.026em', color: C.t1, whiteSpace: 'nowrap', transform: `translateY(${(1 - v) * 125 - out * 36}%)`, opacity: 1 - out }}>{children}</div>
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
    <div style={{ position: 'absolute', ...put(x, y), opacity: v }}>
      {ring > 0 && ring < 1 && <span style={{ position: 'absolute', width: 130 * ring, height: 130 * ring, left: -65 * ring, top: -65 * ring, borderRadius: 999, border: `4px solid ${C.accent}`, opacity: 1 - ring }} />}
      <svg width={54} height={66} viewBox="0 0 27 33" style={{ position: 'absolute', left: -4, top: -4, transformOrigin: '4px 4px', transform: `scale(${1 - 0.16 * press})` }}>
        <path d="M2 2v23.500l6-5.600 4 9.600 4.600-1.900-4-9.400h8.400z" fill="#fff" stroke="#0b0f0d" strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </div>
  )
}
