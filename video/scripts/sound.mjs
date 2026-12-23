// node scripts/sound.mjs  ->  out/voice/demo-mix.wav: the voice, a soft music bed under it, and small sounds for clicks and moves.
// Everything is made here from sine waves and noise: no samples, no licences. Run it after voice.mjs; times come from the same file.
import { readFileSync } from 'node:fs'
import { R, studio } from './synth.mjs'
const lines = JSON.parse(readFileSync(new URL('../src/data/demo-voice.json', import.meta.url)))
const at = (id, k) => { const l = lines.find((x) => x.id === id); return l.at + (k === undefined ? 0 : l.pauses[k]) }
const LEN = at('end') + 5.1, { TAU, fx, rnd, note, pluck, pad, bass, bars, click, key, air, ping, mix } = studio(LEN)
const start = at('nine') - 0.3, tour = at('py') - 0.4, end = at('end') - 0.3
// Before the light comes on: one low, open sound and nothing else.
pad(0, start - 0.8, 38, 0.05, -0.2); pad(0, start - 0.8, 45, 0.035, 0.2); for (const [t, m] of [[0.2, 74], [at('hook', 0), 66], [at('hook', 0) + 0.7, 62], [at('why') - 0.2, 74], [at('why', 0), 78]]) pluck(t, m, 0.05, 0.1)
bars(start, end, { drums: tour, easy: at('train') - 0.5 })
// The end: everything lands on D and rings out.
for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) { pad(end, 3.6, m, 0.022, (i - 2.5) * 0.25); pluck(at('end', 0) + i * 0.07, m + 12, 0.05, (i - 2.5) * 0.25) }
bass(end, 3, 38, 0.1); pluck(at('end') + 2.75, 86, 0.05); pluck(at('end') + 2.9, 81, 0.04)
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
const { V, L, peak } = mix('out/voice/demo-voice.wav', 'out/voice/demo-mix.wav')
const db = (f) => (20 * Math.log10(Math.sqrt(f.reduce((n, v) => n + v * v, 0) / f.length))).toFixed(1), bed = (a, b) => { const o = new Float32Array(Math.round((b - a) * R)); for (let i = 0; i < o.length; i++) { const j = Math.round(a * R) + i; o[i] = L[0][j] - V[j] * 0.95 } return db(o) }
console.log('length', LEN.toFixed(2), 'peak', peak.toFixed(2), 'voice', db(V), 'dB; under it: hook', bed(0.2, 3), 'train', bed(12, 17), 'code', bed(30, 45), 'tour', bed(56, 80), 'end', bed(LEN - 2.4, LEN - 1))
