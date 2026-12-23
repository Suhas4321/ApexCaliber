// node scripts/layers.mjs <page> <page>  -> the layers the browser gives parts of a frozen page after calm() (RAW=1: before it). Letters on such layers shake in a zoom.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { spawn } from 'node:child_process'
import WebSocket from 'ws'
const root = path.resolve('public'), T = { '.html': 'text/html', '.woff2': 'font/woff2', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' }
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u.startsWith('/host/')) { r.setHeader('content-type', 'text/html'); return r.end(`<body style="margin:0;background:#111;overflow:hidden"><div style="position:absolute;transform-origin:0 0;transform:rotate(0.035deg) scale(.915)"><div style="transform-origin:0 0;transform:translate(10.3px,4.7px) scale(1.55)"><iframe scrolling=no src="/pages/${u.slice(6)}.html" style="width:1440px;height:856px;border:0"></iframe></div></div>`) } const f = path.join(root, u); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end() } r.setHeader('content-type', T[path.extname(f)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(r) }).listen(0)
const base = `http://localhost:${srv.address().port}`

const calm = (await import('esbuild')).transformSync(fs.readFileSync('src/calm.ts', 'utf8'), { loader: 'ts' }).code.replace(/export\s*\{[^}]*\};?/, '').replaceAll('export ', '')
const port = 9400 + Math.floor(Math.random() * 300), dir = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'film-'))
const ch = spawn('/usr/bin/google-chrome', ['--headless=new', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1920,1080', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let tabs; for (let i = 0; i < 60 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null) }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => ws.on('open', r)); let id = 0, layers = []; const wait = new Map()
ws.on('message', (m) => { const x = JSON.parse(m); if (x.id) { if (x.error) console.log('ERR', JSON.stringify(x.error)); wait.get(x.id)(x.result ?? {}); wait.delete(x.id) } else if (x.method === 'LayerTree.layerTreeDidChange' && x.params.layers) layers = x.params.layers })
const c = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
await c('Page.enable'); await c('DOM.enable')
for (const n of process.argv.slice(2)) {
  await c('LayerTree.disable'); layers = []; await c('Page.navigate', { url: `${base}/host/${n}` }); await sleep(900)
  const all = `[...document.querySelector('iframe').contentDocument.querySelectorAll('body *')].map((e)=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round).join()})`
  await c('Runtime.evaluate', { expression: `window.a=${all}` })
  if (!process.env.RAW) await c('Runtime.evaluate', { expression: `(()=>{${calm};const f=document.querySelector('iframe');const getComputedStyle=f.contentWindow.getComputedStyle.bind(f.contentWindow);calm(f.contentDocument)})()` }); await sleep(700)
  const moved = (await c('Runtime.evaluate', { returnByValue: true, expression: `(()=>{const b=${all};const m=b.map((x,i)=>x===a[i]?0:i+' '+a[i]+' -> '+x).filter(Boolean);return m.length+' of '+b.length+' parts moved '+m.slice(0,3).join(' ; ')})()` })).result?.value
  await c('LayerTree.enable'); await c('Runtime.evaluate', { expression: `document.querySelector('iframe').style.width='1441px'` }); await c('Page.captureScreenshot'); await sleep(700)
  console.log(`== ${n}: ${layers.length} layers, ${moved}`); await c('DOM.getDocument', { depth: 0 })
  for (const l of layers) { const r = await c('LayerTree.compositingReasons', { layerId: l.layerId }); let who = ''; if (l.backendNodeId) { const d = await c('DOM.describeNode', { backendNodeId: l.backendNodeId }); const a = d.node?.attributes ?? []; who = d.node?.nodeName + '.' + (a[a.indexOf('class') + 1] ?? '').slice(0, 50) } console.log('  ', `${l.width}x${l.height}`, l.drawsContent ? 'draws' : '-', who, (r.compositingReasonIds ?? []).join(',')) }
}
ws.close(); ch.kill('SIGKILL'); srv.close(); await sleep(300); fs.rmSync(dir, { recursive: true, force: true })
