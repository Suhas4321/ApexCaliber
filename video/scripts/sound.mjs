// node scripts/sound.mjs  ->  out/voice/demo-mix.wav: the voice, a soft music bed under it, and small sounds for clicks and moves.
// Everything is made here from sine waves and noise: no samples, no licences. Run it after voice.mjs; times come from the same file.
import { readFileSync, writeFileSync } from 'node:fs'
const lines = JSON.parse(readFileSync(new URL('../src/data/demo-voice.json', import.meta.url)))
const at = (id, k) => { const l = lines.find((x) => x.id === id); return l.at + (k === undefined ? 0 : l.pauses[k]) }
const R = 48000, LEN = at('end') + 5.1, N = Math.round(LEN * R), TAU = Math.PI * 2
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

// D, A over C sharp, B minor 7, G: warm and simple. 100 beats a minute, one chord for four beats.
const BEAT = 0.6, BAR = BEAT * 4, CH = [[50, 57, 62, 66, 69], [49, 57, 61, 64, 69], [47, 57, 62, 66, 69], [43, 55, 62, 67, 71]]
const start = at('nine') - 0.3, tour = at('py') - 0.4, end = at('end') - 0.3
// Before the light comes on: one low, open sound and nothing else.
pad(0, start - 0.8, 38, 0.05, -0.2); pad(0, start - 0.8, 45, 0.035, 0.2); for (const [t, m] of [[0.2, 74], [at('hook', 0), 66], [at('hook', 0) + 0.7, 62], [at('why') - 0.2, 74], [at('why', 0), 78]]) pluck(t, m, 0.05, 0.1)
for (let b = 0; ; b++) {
  const t = start + b * BAR; if (t >= end) break
  const c = CH[b % 4], len = Math.min(BAR, end - t), full = t >= tour - 0.1, calm = t < at('train') - 0.5
  c.slice(1).forEach((m, i) => pad(t, len, m, 0.02, (i - 1.5) * 0.4)); bass(t, Math.min(len, BEAT * 1.9), c[0] - (c[0] > 48 ? 12 : 0), 0.1); if (len > BEAT * 2.5) bass(t + BEAT * 2.5, BEAT * 1.4, c[0] - (c[0] > 48 ? 12 : 0), 0.07)
  const steps = [0, 2, 3, 4, 2, 3, 1, 3]; steps.forEach((k, i) => { const s = t + (i * BEAT) / 2; if (s < end && (!calm || i % 2 === 0)) pluck(s, c[k] + (k ? 12 : 24), (i % 4 === 0 ? 0.05 : 0.034), Math.sin(b * 3 + i * 1.3) * 0.5) })
  if (full) for (let i = 0; i < 4; i++) { const s = t + i * BEAT; if (s < end) { kick(s, i % 2 ? 0.07 : 0.12); shaker(s + BEAT / 2, 0.02, 0.35); shaker(s + BEAT * 0.75, 0.009, -0.35) } }
}
// The end: everything lands on D and rings out.
for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) { pad(end, 3.6, m, 0.022, (i - 2.5) * 0.25); pluck(at('end', 0) + i * 0.07, m + 12, 0.05, (i - 2.5) * 0.25) }
bass(end, 3, 38, 0.1); pluck(at('end') + 2.75, 86, 0.05); pluck(at('end') + 2.9, 81, 0.04)

// Small sounds. A click, a key, a soft push of air, a ping.
const click = (t) => { note(fx, t, 0.05, 0.1, 0.15, (s) => Math.exp(-s * 190) * (Math.sin(TAU * 1900 * s) + 0.5 * rnd())); note(fx, t + 0.075, 0.04, 0.05, 0.15, (s) => Math.exp(-s * 230) * Math.sin(TAU * 1400 * s)) }
const key = (t, g = 0.035) => { const f = 900 + 500 * Math.abs(rnd()); note(fx, t, 0.04, g, rnd() * 0.3, (s) => Math.exp(-s * 160) * (0.6 * rnd() + Math.sin(TAU * f * s))) }
const air = (t, len = 0.6, g = 0.05, dir = 0.5) => { let l = 0, h = 0; note(fx, t, len, g, dir, (s) => { const q = s / len, c = 0.03 + 0.12 * Math.sin(Math.PI * q); l += c * (rnd() - l); h += 0.012 * (l - h); return Math.sin(Math.PI * q) ** 2 * (l - h) * 3 }) }
const ping = (t, m, g = 0.05) => note(fx, t, 0.9, g, 0, (s) => Math.min(1, s / 0.003) * Math.exp(-s * 5.5) * (Math.sin(TAU * hz(m) * s) + 0.3 * Math.sin(TAU * hz(m) * 2.76 * s) * Math.exp(-s * 14)))
// Last week: Run is pressed, the tick lands. Today: the lines go away, one word is typed and taken back.
click(0.56); ping(0.92, 81, 0.05); ping(1.01, 86, 0.04); for (let i = 0; i < 8; i++) note(fx, at('hook', 0) - 0.1 + i * 0.062, 0.16, 0.06, 0.35 - i * 0.08, (s) => Math.exp(-s * 34) * Math.sin(TAU * (340 - i * 24) * s)); for (let i = 0; i < 4; i++) { key(at('hook', 0) + 0.58 + i * 0.06, 0.035); key(at('hook', 0) + 0.91 + i * 0.05, 0.022) }
air(at('why') - 0.42, 0.8, 0.09, 0); air(at('nine') - 0.3, 0.8); air(at('train') - 0.35, 1.3, 0.07, 0.6)
for (let i = 0; i < 5; i++) ping(at('train', 0) + 0.3 + i * 0.3, 74 + [0, 2, 4, 7, 9][i], 0.022)
note(fx, at('train', 1) + 0.12, 0.35, 0.1, -0.1, (s) => Math.exp(-s * 18) * (Math.sin(TAU * 410 * s) + 0.6 * Math.sin(TAU * 1130 * s) + 0.25 * rnd())); air(at('train', 1) + 0.3, 1.6, 0.07, 0.8); air(at('list') - 0.3, 0.6, 0.06, 0.5); note(fx, at('list') + 0.24, 0.2, 0.08, 0, (s) => Math.exp(-s * 30) * Math.sin(TAU * 520 * s))
for (let i = 0; i < 4; i++) ping(at('list') + 0.65 + i * 0.07, 81 + i * 2, 0.02)
for (const t of [at('word') - 0.42, at('word') + 0.9, at('blocks') - 0.3, at('try') - 0.3, at('story') - 0.3, at('fix') - 0.25, at('view') - 0.3, at('loud') - 0.3, at('same') - 0.35, at('py') - 0.4, at('sd') - 0.4, at('other') - 0.4, at('here') - 0.45, at('real') - 0.45, end - 0.15]) air(t, 0.65, 0.05, 0.3)
air(at('save') - 0.85, 0.9, 0.09, 0); air(at('real') + 0.25, 1.4, 0.07, 0)
// The shop: every part lands with a soft knock, the finished shop rings.
for (const [i, t] of [at('sd', 0), at('sd', 2), at('sd', 3) + 1, ...[0, 0.27, 0.54, 0.81, 1.08, 1.35].map((x) => at('sd', 4) + x)].entries()) { note(fx, t + 0.22, 0.2, 0.09, (i % 3 - 1) * 0.3, (s) => Math.exp(-s * 34) * Math.sin(TAU * (180 + i * 14) * s)); ping(t + 0.25, 69 + [0, 2, 4, 7, 9, 12, 14, 16, 19][i], 0.02) }
for (const [i, m] of [74, 78, 81, 86].entries()) ping(at('sd', 4) + 1.95 + i * 0.09, m, 0.03)
// The four steps climb up.
for (let k = 0; k < 4; k++) ping(at('here', k) - 0.05, [69, 74, 78, 81][k], 0.045)
click(at('word', 1) - 0.2); click(at('blocks', 0) - 0.05); click(at('blocks', 0) + 0.57); click(at('view') + 0.62); click(at('other', 0) + 0.72); click(at('try', 0) - 0.12); click(at('story') + 1.45); click(at('fix') + 1.08); click(at('db') + 1.05)
for (let t = at('try') - 0.05, e = at('try', 0) - 0.6; t < e; t += 0.052) key(t, 0.018); for (let i = 0; i < 9; i++) key(at('fix') + 0.17 + i * 0.047, 0.022); for (let i = 0; i < 3; i++) key(at('fix') + 0.67 + i * 0.05, 0.022)
ping(at('fix', 0) + 0.1, 81, 0.045); ping(at('fix', 0) + 0.22, 86, 0.05)
ping(at('save') + 0.15, 74, 0.035); ping(at('flip') + 0.5, 78, 0.035); ping(at('move') + 0.4, 81, 0.035); for (let i = 0; i < 4; i++) ping(at('around') + 0.2 + i * 0.29, 78 + i * 2, 0.022)
for (const id of ['db', 'os', 'net', 'api', 'infra', 'ai']) air(at(id) - 0.28, 0.55, 0.045, id.length % 2 ? 0.4 : -0.4)

// A small room for the music, so it does not sound dry.
const room = (x) => { const o = new Float32Array(N); for (const [d, g] of [[1687, 0.74], [1931, 0.72], [2473, 0.7], [2903, 0.68]]) { const b = new Float32Array(d); let l = 0; for (let i = 0; i < N; i++) { const y = b[i % d]; l += 0.35 * (y - l); b[i % d] = x[i] + l * g; o[i] += y * 0.25 } } return o }
const wet = music.map(room)
// The voice, from 24 to 48 thousand samples a second; the music goes down while it speaks.
const wav = readFileSync('out/voice/demo-voice.wav'), V = new Float32Array(N); for (let i = 0; i < N; i++) { const p = i / 2, k = Math.floor(p), g = (j) => (44 + j * 2 + 1 < wav.length ? wav.readInt16LE(44 + j * 2) / 32768 : 0); V[i] = g(k) + (g(k + 1) - g(k)) * (p - k) }
const out = Buffer.alloc(44 + N * 4); let env = 0, peak = 0; const L = [new Float32Array(N), new Float32Array(N)]
for (let i = 0; i < N; i++) { const a = Math.abs(V[i]); env += (a > env ? 0.002 : 0.00005) * (a - env); const duck = 1 / (1 + 14 * env), fade = Math.min(1, i / (R * 0.4)) * Math.min(1, (N - i) / (R * 0.9)); for (const c of [0, 1]) { const y = V[i] * 0.95 + (music[c][i] * 0.8 + wet[c][i] * 0.32) * 0.62 * duck * fade + fx[c][i] * 0.8 * fade; L[c][i] = y; peak = Math.max(peak, Math.abs(y)) } }
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40)
const s = Math.min(1, 0.97 / peak); for (let i = 0; i < N; i++) for (const c of [0, 1]) out.writeInt16LE(Math.round(L[c][i] * s * 32767), 44 + i * 4 + c * 2)
writeFileSync('out/voice/demo-mix.wav', out)
const db = (f) => (20 * Math.log10(Math.sqrt(f.reduce((n, v) => n + v * v, 0) / f.length))).toFixed(1), bed = (a, b) => { const o = new Float32Array(Math.round((b - a) * R)); for (let i = 0; i < o.length; i++) { const j = Math.round(a * R) + i; o[i] = L[0][j] - V[j] * 0.95 } return db(o) }
console.log('length', LEN.toFixed(2), 'peak', peak.toFixed(2), 'voice', db(V), 'dB; under it: hook', bed(0.2, 3), 'train', bed(12, 17), 'code', bed(30, 45), 'tour', bed(56, 80), 'end', bed(LEN - 2.4, LEN - 1))
