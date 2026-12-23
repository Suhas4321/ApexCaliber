// node scripts/sound-loop.mjs  ->  out/voice/loop-mix.wav: voice, soft music and small sounds for the short film on the landing page.
// Run it after voice.mjs (loop-voice). Times of flights, click and parts are those of src/Loop.tsx.
import { readFileSync } from 'node:fs'
import { studio } from './synth.mjs'
const lines = JSON.parse(readFileSync(new URL('../src/data/loop-voice.json', import.meta.url)))
const end = lines.at(-1), LEN = 29.7, CLICK = 9.05, PARTS = [0, 0.42, 0.78, 1.08, 1.36, 1.64, 1.92, 2.2, 2.46].map((s) => 10.25 + s * 1.2)
const { TAU, fx, note, pluck, pad, bass, bars, click, air, ping, mix } = studio(LEN)
const last = end.at - 0.3
bars(0, last, { drums: 5.6 })
for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) { pad(last, 2.2, m, 0.022, (i - 2.5) * 0.25); pluck(end.at + end.pauses[0] + i * 0.07, m + 12, 0.05, (i - 2.5) * 0.25) }
bass(last, 2.8, 38, 0.1)
// Every flight is a soft push of air; the last one, back over the whole board, is longer.
for (const [i, t] of [5.6, 14.5, 16.95, 19.4, 21.85].entries()) air(t + 0.1, 1.1, 0.07, i % 2 ? -0.4 : 0.4)
air(24.2, 1.6, 0.08, 0); click(CLICK); air(CLICK + 0.15, 0.7, 0.06, 0.2)
// The light runs over the nine tracks; the shop's parts land with a knock; the finished shop rings.
for (let i = 0; i < 9; i++) ping(7.3 + i * 0.1, 69 + [0, 2, 4, 5, 7, 9, 12, 14, 17][i], 0.016)
for (const [i, t] of PARTS.entries()) { note(fx, t + 0.22, 0.2, 0.08, (i % 3 - 1) * 0.3, (s) => Math.exp(-s * 34) * Math.sin(TAU * (180 + i * 14) * s)); ping(t + 0.25, 69 + [0, 2, 4, 7, 9, 12, 14, 16, 19][i], 0.018) }
for (const [i, m] of [74, 78, 81, 86].entries()) ping(PARTS[8] + 0.5 + i * 0.09, m, 0.028)
ping(16.65, 81, 0.04); ping(21.1, 78, 0.03); ping(23.45, 81, 0.035)
const { peak } = mix('out/voice/loop-voice.wav', 'out/voice/loop-mix.wav')
console.log('length', LEN, 'peak', peak.toFixed(2))
