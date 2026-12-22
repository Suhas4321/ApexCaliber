// npm install --no-save kokoro-js, then: node scripts/voice.mjs [voice]  ->  out/voice/<n>.wav, one clip per line.
// Kokoro (Apache-2.0) runs on this computer; it downloads its model once (about 90 MB). Not in package.json: it brings old image packages the film does not need.
import { mkdirSync, readFileSync } from 'node:fs'
import { KokoroTTS } from 'kokoro-js'
const lines = JSON.parse(readFileSync(new URL('../src/data/voice.json', import.meta.url)))
const voice = process.argv[2] ?? 'af_heart'
mkdirSync('out/voice', { recursive: true })
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' })
for (const [i, l] of lines.entries()) {
  const a = await tts.generate(l.say, { voice, speed: l.speed ?? 1 })
  await a.save(`out/voice/${i + 1}.wav`)
  const sec = a.audio.length / a.sampling_rate
  console.log(`${i + 1}  starts ${l.at}s  lasts ${sec.toFixed(2)}s  ends ${(l.at + sec).toFixed(2)}s  must end by ${l.until}s  ${l.at + sec > l.until ? 'TOO LONG' : 'ok'}  ${l.say}`)
}
