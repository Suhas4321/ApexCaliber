// node scripts/web.mjs loop | loop-phone | demo   ->  the small files for the landing page, in frontend/public/video/
// loop, loop-phone: from out/<name>.mp4 (render.mjs --id=...) and the sound out/voice/loop-mix.wav (sound-loop.mjs). demo: from the full quality film, DEMO=out/apexcaliber-demo-v6.mp4
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const name = process.argv[2], demo = name === 'demo', from = demo ? (process.env.DEMO ?? 'out/apexcaliber-demo-v6.mp4') : `out/${name}.mp4`
const to = `../frontend/public/video/apexcaliber-${name}`
const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1) }
const size = { loop: '1600:-2', 'loop-phone': '900:-2', demo: '1920:-2' }[name]
run('-i', from, ...(demo ? [] : ['-i', 'out/voice/loop-mix.wav', '-map', '0:v', '-map', '1:a', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000']), '-vf', `scale=${size}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', demo ? 'slow' : 'slower', '-crf', demo ? '27' : '28', '-profile:v', 'high',
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', demo ? '128k' : '96k', ...(demo ? [] : ['-shortest']), '-movflags', '+faststart', `${to}.mp4`)
// The loop's poster is its first frame, so nothing jumps when it starts.
run('-ss', demo ? '46.4' : '0', '-i', from, '-frames:v', '1', '-vf', `scale=${size}:flags=lanczos`, '-q:v', '4', '-update', '1', `${to}-poster.jpg`)

if (demo) {
  const clock = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23)
  const cues = JSON.parse(readFileSync('src/data/demo-voice.json', 'utf8')).flatMap(({ say, at, len, pauses }) => {
    const words = say.replaceAll('Apex Caliber', 'ApexCaliber').replaceAll('A I', 'AI'), parts = words.match(/[^.?]+[.?]/g).map((s) => s.trim())
    // Short lines stay whole. A long one is cut at its sentences, when every pause of the voice is the end of one.
    if (words.length < 84 || parts.length !== pauses.length + 1) return [[at, at + len, words]]
    return parts.map((p, i) => [i ? at + pauses[i - 1] : at, i < pauses.length ? at + pauses[i] : at + len, p])
  })
  writeFileSync(`${to}.vtt`, `WEBVTT\n\n${cues.map(([a, b, s]) => `${clock(a)} --> ${clock(b)}\n${s}\n`).join('\n')}`)
}
