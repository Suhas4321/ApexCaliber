// node scripts/web.mjs  ->  the film for the landing page, its poster and its captions, in frontend/public/video/
// From the full quality film: DEMO=out/apexcaliber-demo-v6.mp4
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const from = process.env.DEMO ?? 'out/apexcaliber-demo-v6.mp4', to = '../frontend/public/video/apexcaliber-demo'
const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1) }
run('-i', from, '-vf', 'scale=1920:-2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-profile:v', 'high',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `${to}.mp4`)
run('-ss', '46.4', '-i', from, '-frames:v', '1', '-vf', 'scale=1920:-2:flags=lanczos', '-q:v', '4', '-update', '1', `${to}-poster.jpg`)

const clock = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23)
const cues = JSON.parse(readFileSync('src/data/demo-voice.json', 'utf8')).flatMap(({ say, at, len, pauses }) => {
  const words = say.replaceAll('Apex Caliber', 'ApexCaliber').replaceAll('A I', 'AI'), parts = words.match(/[^.?]+[.?]/g).map((s) => s.trim())
  // Short lines stay whole. A long one is cut at its sentences, when every pause of the voice is the end of one.
  if (words.length < 84 || parts.length !== pauses.length + 1) return [[at, at + len, words]]
  return parts.map((p, i) => [i ? at + pauses[i - 1] : at, i < pauses.length ? at + pauses[i] : at + len, p])
})
writeFileSync(`${to}.vtt`, `WEBVTT\n\n${cues.map(([a, b, s]) => `${clock(a)} --> ${clock(b)}\n${s}\n`).join('\n')}`)
