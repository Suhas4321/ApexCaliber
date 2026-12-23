// node scripts/stills.mjs 0 3.5 9  ->  out/stills/<seconds>.jpg   (several times of the film, to check it without a full render)
import { bundle } from '@remotion/bundler'
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer'
const browserExecutable = process.env.CHROME ?? '/usr/bin/google-chrome'
const id = process.argv.find((a) => a.startsWith('--id='))?.slice(5) ?? (process.argv.includes('--demo') ? 'demo' : 'short'), dir = id === 'demo' ? 'out/v5' : id === 'short' ? 'out/stills' : `out/${id}`
const times = process.argv.slice(2).filter((a) => !a.startsWith('--')).map(Number)
const chrome = { browserExecutable, chromeMode: 'chrome-for-testing' }
import { rmSync } from 'node:fs'
const serveUrl = await bundle({ outDir: new URL(`../out/bundle-${process.pid}`, import.meta.url).pathname, entryPoint: new URL('../src/index.tsx', import.meta.url).pathname })
const puppeteerInstance = await openBrowser('chrome', chrome)
const composition = await selectComposition({ serveUrl, id, puppeteerInstance, ...chrome })
const todo = [...times]
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let t; (t = todo.shift()) !== undefined;) await renderStill({ composition, serveUrl, puppeteerInstance, ...chrome, frame: Math.min(composition.durationInFrames - 1, Math.round(t * composition.fps)), output: `${dir}/${t.toFixed(2).padStart(5, '0')}.jpg`, imageFormat: 'jpeg', jpegQuality: 92, onBrowserLog: (l) => l.type === 'error' && console.log('page error:', l.text.slice(0, 300)) })
}))
await puppeteerInstance.close({ silent: true }); rmSync(serveUrl, { recursive: true, force: true }); process.exit(0)
