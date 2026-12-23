import { Easing, interpolate } from 'remotion'
// All times are seconds of the film. Nothing here uses a clock, only the frame number.
export const OUT = Easing.bezier(0.22, 0.9, 0.3, 1)
export const INOUT = Easing.bezier(0.62, 0, 0.2, 1)
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
/** 0 before `from`, 1 after `from + len`. */
export const go = (t: number, from: number, len: number, easing: (n: number) => number = OUT) => interpolate(t, [from, from + len], [0, 1], { ...clamp, easing })
/** In at `a`, out at `b`. */
export const hold = (t: number, a: number, b: number, len = 0.35) => Math.min(go(t, a, len), 1 - go(t, b, len * 0.7))
