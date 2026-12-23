// Pictures of the frozen pages for the wall at the end of the long film -> public/wall/*.jpg
import { execFileSync } from 'node:child_process'
import { mkdirSync, renameSync } from 'node:fs'
import { open } from './browser.mjs'
const P = new URL('../../public/', import.meta.url).pathname, Y = { home: 612, 'v2-word': 2587, 'v2-db1': 2589, 'v2-os4': 2152, 'v2-api1': 4362, 'v2-ai0': 2470, 'demo-server-4': 2469, 'v2-infra0': 2351 }
// The pages are small on the wall, so they get lighter there. Only the light changes, the colors stay.
const lift = (f) => { execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'eq=gamma=1.22', '-q:v', '3', f + '.tmp.jpg']); renameSync(f + '.tmp.jpg', f) }
mkdirSync(P + 'wall', { recursive: true })
const todo = ['home', 'v2-word', 'v3-block2', 'v2-wrong', 'v3-view', 'v2-pass', 'v2-guide', 'v2-db1', 'v2-os4', 'v2-ai0', 'demo-server-4', 'v2-api1', 'v2-infra0', 'v2-story1']
// One browser, one page after the other: two browsers at once can get mixed up. The story card goes last, it is the slow one.
const b = await open({ w: 1440, h: 856 })
for (const n of todo) { await b.go('file://' + P + `pages/${n}.html`, 700); await b.ev(`document.documentElement.scrollTop=${Y[n] ?? 0}`); await b.sleep(150); await b.shot(P + `wall/${n}.jpg`); lift(P + `wall/${n}.jpg`) }
await b.close(); process.exit(0)
