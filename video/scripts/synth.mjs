// The instruments and small sounds for both films, and the mix with the voice. Used by sound.mjs (long film) and sound-loop.mjs (short one).
import { readFileSync, writeFileSync } from 'node:fs'
export const R = 48000, BEAT = 0.6, BAR = BEAT * 4 // 100 beats a minute, one chord for four beats
// D, A over C sharp, B minor 7, G: warm and simple.
export const CH = [[50, 57, 62, 66, 69], [49, 57, 61, 64, 69], [47, 57, 62, 66, 69], [43, 55, 62, 67, 71]]
/** A studio for a film of LEN seconds. Every sound starts at a second of the film. mix() puts the voice on top; the music goes down while it speaks. */
export function studio(LEN) {
  const N = Math.round(LEN * R), TAU = Math.PI * 2
  const music = [new Float32Array(N), new Float32Array(N)], fx = [new Float32Array(N), new Float32Array(N)]
  const hz = (n) => 440 * 2 ** ((n - 69) / 12)
  /** One note: f(age, frequency) gives the wave; pan -1..1. */
  const note = (bus, start, len, gain, pan, f) => { const a = Math.max(0, Math.round(start * R)), n = Math.min(N - a, Math.round(len * R)); for (let i = 0; i < n; i++) { const v = f(i / R) * gain; bus[0][a + i] += v * Math.sqrt((1 - pan) / 2); bus[1][a + i] += v * Math.sqrt((1 + pan) / 2) } }
  const pluck = (t, m, g, pan = 0) => { const f = hz(m); note(music, t, 1.6, g, pan, (s) => Math.min(1, s / 0.004) * Math.exp(-s * 3.4) * (Math.sin(TAU * f * s + 1.1 * Math.exp(-s * 9) * Math.sin(TAU * f * 2 * s)) + 0.22 * Math.exp(-s * 6) * Math.sin(TAU * f * 3 * s))) }
  const pad = (t, len, m, g, pan) => { const f = hz(m); note(music, t, len + 1.4, g, pan, (s) => { const e = Math.min(1, s / 1.1) * Math.min(1, Math.max(0, (len + 1.4 - s) / 1.4)); return e * (Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 1.0035 * s + 1) + 0.18 * Math.sin(TAU * f * 2.002 * s)) }) }
  const bass = (t, len, m, g) => { const f = hz(m); note(music, t, len, g, 0, (s) => Math.min(1, s / 0.02) * Math.min(1, Math.max(0, (len - s) / 0.2)) * Math.exp(-s * 0.9) * (Math.sin(TAU * f * s) + 0.25 * Math.sin(TAU * f * 2 * s))) }
  const kick = (t, g) => note(music, t, 0.3, g, 0, (s) => Math.exp(-s * 16) * Math.sin(TAU * (48 * s + 5 * (1 - Math.exp(-s * 34)))))
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const shaker = (t, g, pan) => { let p = 0; note(music, t, 0.07, g, pan, (s) => { const w = rnd(), h = w - p; p = w; return Math.exp(-s * 70) * h }) }
  // Small sounds. A click, a key, a soft push of air, a ping.
  const click = (t) => { note(fx, t, 0.05, 0.1, 0.15, (s) => Math.exp(-s * 190) * (Math.sin(TAU * 1900 * s) + 0.5 * rnd())); note(fx, t + 0.075, 0.04, 0.05, 0.15, (s) => Math.exp(-s * 230) * Math.sin(TAU * 1400 * s)) }
  const key = (t, g = 0.035) => { const f = 900 + 500 * Math.abs(rnd()); note(fx, t, 0.04, g, rnd() * 0.3, (s) => Math.exp(-s * 160) * (0.6 * rnd() + Math.sin(TAU * f * s))) }
  const air = (t, len = 0.6, g = 0.05, dir = 0.5) => { let l = 0, h = 0; note(fx, t, len, g, dir, (s) => { const q = s / len, c = 0.03 + 0.12 * Math.sin(Math.PI * q); l += c * (rnd() - l); h += 0.012 * (l - h); return Math.sin(Math.PI * q) ** 2 * (l - h) * 3 }) }
  const ping = (t, m, g = 0.05) => note(fx, t, 0.9, g, 0, (s) => Math.min(1, s / 0.003) * Math.exp(-s * 5.5) * (Math.sin(TAU * hz(m) * s) + 0.3 * Math.sin(TAU * hz(m) * 2.76 * s) * Math.exp(-s * 14)))
  /** Bars of music from `from` to `to`: drums start at `drums`; until `easy` only half the notes play. */
  function bars(from, to, { drums = Infinity, easy = 0 } = {}) {
    for (let b = 0; ; b++) {
      const t = from + b * BAR; if (t >= to) break
      const c = CH[b % 4], len = Math.min(BAR, to - t), full = t >= drums - 0.1, calm = t < easy
      c.slice(1).forEach((m, i) => pad(t, len, m, 0.02, (i - 1.5) * 0.4)); bass(t, Math.min(len, BEAT * 1.9), c[0] - (c[0] > 48 ? 12 : 0), 0.1); if (len > BEAT * 2.5) bass(t + BEAT * 2.5, BEAT * 1.4, c[0] - (c[0] > 48 ? 12 : 0), 0.07)
      const steps = [0, 2, 3, 4, 2, 3, 1, 3]; steps.forEach((k, i) => { const s = t + (i * BEAT) / 2; if (s < to && (!calm || i % 2 === 0)) pluck(s, c[k] + (k ? 12 : 24), (i % 4 === 0 ? 0.05 : 0.034), Math.sin(b * 3 + i * 1.3) * 0.5) })
      if (full) for (let i = 0; i < 4; i++) { const s = t + i * BEAT; if (s < to) { kick(s, i % 2 ? 0.07 : 0.12); shaker(s + BEAT / 2, 0.02, 0.35); shaker(s + BEAT * 0.75, 0.009, -0.35) } }
    }
  }
  function mix(voice, file) {
    // A small room for the music, so it does not sound dry.
    const room = (x) => { const o = new Float32Array(N); for (const [d, g] of [[1687, 0.74], [1931, 0.72], [2473, 0.7], [2903, 0.68]]) { const b = new Float32Array(d); let l = 0; for (let i = 0; i < N; i++) { const y = b[i % d]; l += 0.35 * (y - l); b[i % d] = x[i] + l * g; o[i] += y * 0.25 } } return o }
    const wet = music.map(room)
    // The voice, from 24 to 48 thousand samples a second; the music goes down while it speaks.
    const wav = readFileSync(voice), V = new Float32Array(N); for (let i = 0; i < N; i++) { const p = i / 2, k = Math.floor(p), g = (j) => (44 + j * 2 + 1 < wav.length ? wav.readInt16LE(44 + j * 2) / 32768 : 0); V[i] = g(k) + (g(k + 1) - g(k)) * (p - k) }
    const out = Buffer.alloc(44 + N * 4); let env = 0, peak = 0; const L = [new Float32Array(N), new Float32Array(N)]
    for (let i = 0; i < N; i++) { const a = Math.abs(V[i]); env += (a > env ? 0.002 : 0.00005) * (a - env); const duck = 1 / (1 + 14 * env), fade = Math.min(1, i / (R * 0.4)) * Math.min(1, (N - i) / (R * 0.9)); for (const c of [0, 1]) { const y = V[i] * 0.95 + (music[c][i] * 0.8 + wet[c][i] * 0.32) * 0.62 * duck * fade + fx[c][i] * 0.8 * fade; L[c][i] = y; peak = Math.max(peak, Math.abs(y)) } }
    out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40)
    const s = Math.min(1, 0.97 / peak); for (let i = 0; i < N; i++) for (const c of [0, 1]) out.writeInt16LE(Math.round(L[c][i] * s * 32767), 44 + i * 4 + c * 2)
    writeFileSync(file, out)
    return { V, L, peak }
  }
  return { TAU, fx, rnd, note, pluck, pad, bass, bars, click, key, air, ping, mix }
}
