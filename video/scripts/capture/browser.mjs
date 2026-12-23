// A small headless Chrome driver.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export async function open({ w = 1600, h = 1000, dsf = 1, mobile = false, reduce = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'film-')); const port = 9400 + Math.floor(Math.random() * 500)
  const p = spawn(process.env.CHROME ?? '/usr/bin/google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--hide-scrollbars', '--autoplay-policy=document-user-activation-required', 'about:blank'], { stdio: 'ignore' })
  let t; for (let i = 0; i < 80 && !t; i++) { await new Promise((r) => setTimeout(r, 150)); t = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null) }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
  let id = 0; const wait = new Map(), logs = []
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id) } else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ')) }
  const send = (method, params = {}) => new Promise((r) => { wait.set(++id, (d) => r(d.result ?? d)); ws.send(JSON.stringify({ id, method, params })) })
  await send('Page.enable'); await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile })
  if (reduce) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? 'ERR ' + r.exceptionDetails.exception?.description : r.result?.value }
  return { send, ev, logs, sleep, go: async (u, ms = 1800) => { await send('Page.navigate', { url: u }); await sleep(ms) }, shot: async (f) => writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: f.endsWith('png') ? 'png' : 'jpeg', quality: 88 })).data, 'base64')), close: async () => { ws.close(); p.kill('SIGKILL'); await sleep(300); rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }) } }
}
