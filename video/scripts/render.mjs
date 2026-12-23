// node scripts/render.mjs [--draft] [--demo]  ->  out/film.mp4 (high quality master) or out/draft.mp4 (half size)
// --id=loop --out=out/loop.mp4 = the silent film on the landing page; --id=loop-phone its phone version
// --demo = the long film: out/demo.mp4, or out/demo-draft.mp4 (1280x720, 30 frames a second)
import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'
const draft = process.argv.includes('--draft'), demo = process.argv.includes('--demo')
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7).split('-').map(Number) // seconds, for a quick look
const id = process.argv.find((a) => a.startsWith('--id='))?.slice(5) ?? (demo ? 'demo' : 'short') // or loop, loop-phone
const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6) // another file name, for tests
const chrome = { browserExecutable: process.env.CHROME ?? '/usr/bin/google-chrome', chromeMode: 'chrome-for-testing' }
import { rmSync } from 'node:fs'
const serveUrl = await bundle({ outDir: new URL(`../out/bundle-${process.pid}`, import.meta.url).pathname, entryPoint: new URL('../src/index.tsx', import.meta.url).pathname })
const composition = await selectComposition({ serveUrl, id, ...chrome })
let last = -1
await renderMedia({
  composition, serveUrl, ...chrome, codec: 'h264', muted: true, concurrency: Number(process.env.JOBS ?? 5), scale: Number(process.env.SCALE ?? (draft ? (demo ? 2 / 3 : 0.5) : 1)), everyNthFrame: draft && demo ? 2 : 1, crf: draft ? 18 : 12, x264Preset: draft ? 'veryfast' : 'medium',
  imageFormat: draft ? 'jpeg' : 'png', frameRange: part ? [part[0] * 60, Math.min(composition.durationInFrames, part[1] * 60) - 1] : null,
  outputLocation: out ?? (demo ? (draft ? 'out/demo-draft.mp4' : 'out/demo.mp4') : draft ? 'out/draft.mp4' : 'out/film.mp4'),
  onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p > last) console.log(`${(last = p) * 10}%`) },
  onBrowserLog: (l) => l.type === 'error' && console.log('page error:', l.text.slice(0, 300)),
})
rmSync(serveUrl, { recursive: true, force: true }); process.exit(0)
