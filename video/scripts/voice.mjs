// npm install --no-save kokoro-js, then: node scripts/voice.mjs [voice] [file]
// Speaks src/data/voice.json, cuts the hidden silence at both ends of every line, puts the lines one after another with a
// short breath between them (out/voice/all.wav), and writes the times back: src/Film.tsx starts each scene from them.
// Kokoro (Apache-2.0) runs on this computer; it downloads its model once (about 90 MB). Not in package.json: it brings old image packages the film does not need.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { KokoroTTS } from 'kokoro-js'
const name = process.argv[3] ?? 'voice' // or demo-voice, the long film, or loop-voice, the short one on the landing page
const file = new URL(`../src/data/${name}.json`, import.meta.url)
const lines = JSON.parse(readFileSync(file))
const voice = process.argv[2] ?? 'af_heart', LEAD = 0.12, BREATH = 0.17, RATE = 24000
mkdirSync('out/voice', { recursive: true })
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })
const parts = [new Float32Array(LEAD * RATE)]; let t = LEAD
for (const l of lines) {
  const { audio } = await tts.generate(l.say, { voice, speed: l.speed ?? 1.04 })
  // First and last moment louder than a breath, with 40 ms around them.
  let a = 0, b = audio.length - 1
  while (Math.abs(audio[a]) < 0.012) a++
  while (Math.abs(audio[b]) < 0.008) b--
  const cut = audio.slice(Math.max(0, a - 0.04 * RATE), b + 0.06 * RATE)
  // want: the scene is already there, the line waits for it (the silent film's own voice, loop-voice).
  if (l.want > t) { parts.push(new Float32Array(Math.round((l.want - t) * RATE))); t = l.want }
  l.at = +t.toFixed(3); l.len = +(cut.length / RATE).toFixed(3)
  // Pauses inside the line, in seconds from its start: pictures can wait for the next words.
  l.pauses = []; let quiet = 0
  for (let i = 0; i < cut.length; i++) { if (Math.abs(cut[i]) < 0.012) quiet++; else { if (quiet > 0.13 * RATE && i > quiet) l.pauses.push(+(i / RATE).toFixed(2)); quiet = 0 } }
  const rest = BREATH + (l.gap ?? 0) // gap: a little more time for the picture
  parts.push(cut, new Float32Array(Math.round(rest * RATE))); t += l.len + rest
  console.log(l.at, '+', l.len, l.pauses.join(' '), l.say)
}
const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0
for (const p of parts) { all.set(p, o); o += p.length }
const wav = Buffer.alloc(44 + all.length * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(36 + all.length * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(all.length * 2, 40)
all.forEach((x, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2))
writeFileSync(`out/voice/${name === 'voice' ? 'all' : name}.wav`, wav); writeFileSync(file, JSON.stringify(lines, null, 1) + '\n')
console.log('last word ends at', (t - BREATH).toFixed(2))
