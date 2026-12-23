// The pages of the long film -> public/pages/v2-*.html (and src/data/v2.json: the steps of the wrong run). Real screens, frozen.
// node scripts/capture/demo.mjs [part…]   parts: question wrong pass story guide word py db os net api infra ai sd
// Needs APP, APP_USER, APP_PASS and DB (a throwaway database: it sets the test account's progress).
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { session } from './session.mjs'
import { save } from './freeze.mjs'
execFileSync('python3', ['-c', `import sqlite3,datetime;c=sqlite3.connect('${process.env.DB}',timeout=20);now=datetime.datetime.now().isoformat(sep=' ');u=c.execute('select user_id from local_sessions limit 1').fetchone()[0]
c.execute("delete from student_progress");c.execute("insert into student_progress values(?,'reverse-linked-list',1,1,'[]',0,0,null,0,0,null,null,null,0,null,null,?)",(u,now))
for r in c.execute("select id from lessons").fetchall(): c.execute("insert or replace into student_lesson_progress values(?,?,'[]',1,?)",(u,r[0],now))
c.commit()`])
const Q = '/practice/reverse-linked-list'
const good = `class Solution:\n    def reverseList(self, head):\n        prev = None\n        cur = head\n        while cur:\n            nxt = cur.next\n            cur.next = prev\n            prev = cur\n            cur = nxt\n        return prev`
const bad = good.replace('            nxt = cur.next\n', '').replace('cur = nxt', 'cur = cur.next')
const type = async (b, code) => {
  await b.ev(`document.querySelector('.monaco-editor textarea,.monaco-editor .native-edit-context')?.focus()`)
  for (const t of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type: t, key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65, commands: t === 'keyDown' ? ['selectAll'] : [] })
  await b.ev(`(()=>{const e=document.activeElement;const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(code)});e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`); await b.sleep(900)
}
const press = async (b, find) => { const p = JSON.parse(await b.ev(`(()=>{const e=${find};if(!e)return 'null';const r=e.getBoundingClientRect();return JSON.stringify([Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)])})()`)); console.log('press', p); if (p) for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: 1, clickCount: 1 }); await b.sleep(900) }
// The editor's own line and caret are taken out: the film draws its caret itself.
const EDIT = `(()=>{document.querySelectorAll('.current-line,.cursors-layer').forEach(e=>e.remove());return 'ok'})()`
const step = async (re) => { const b = await session(Q, 1500); await b.until(`/Write Full Code/.test(document.body.innerText)`); await b.sleep(900); await b.click(re); await b.sleep(1500); return b }
// The app's in-browser runner wrongly calls this right answer "too slow" (known app fault, the server runner says "Correct and fast"): that row is left out.
const BIG = `{const e=[...document.querySelectorAll('*')].filter(e=>/^Big test/.test(e.innerText?.trim()??'')&&!/Next question/.test(e.innerText)&&/too slow|fast/.test(e.innerText))[0];if(e)e.remove()};`
const editor = async (code) => { const b = await step(/Write Full Code/); await b.until(`document.querySelector('.monaco-editor .view-line')`, 40000); if (code) await type(b, code); return b }
const run = async (b, words) => { await b.click(/^(▷ )?Run$/); await b.until(words, 40000) }
// One lesson in focus mode with its own moving picture opened, the picture's top at y = 84.
const see = `[...document.querySelectorAll('h2')].find(x=>/See it$/.test(x.innerText.trim())).closest('.cv-step')`
const lesson = async (path, guess = true, box = '.cv-sim,.cv-figure') => { const b = await session('/tracks/' + path, 3000); await b.until(`document.querySelectorAll('.cv-step').length>5`); await b.click(/^Focus mode/); await b.sleep(500)
  if (guess) for (let i = 0; i < 3; i++) { await b.ev(`[...document.querySelectorAll('button')].filter(x=>/^Show me without guessing/.test(x.innerText)).forEach(x=>x.click())`); await b.sleep(400) }
  await b.ev(`(()=>{const f=${see}.querySelector('${box}');f.scrollIntoView({behavior:'instant'});scrollBy({top:-84,behavior:'instant'})})()`); await b.sleep(500)
  b.hit = async (re, ms = 700) => { const r = await b.ev(`(()=>{const x=[...${see}.querySelectorAll('button')].find(x=>${re}.test((x.innerText||x.ariaLabel||'').trim()));x?.click();return !!x})()`); if (r !== true) console.log('no button', re); await b.sleep(ms) }
  b.keep = async (n) => { console.log(n, 'box', await b.ev(`(()=>{const r=${see}.querySelector('${box}').getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join(' ')})()`), 'y', await b.ev('Math.round(scrollY)')) ; await b.shot(process.env.S + '/v2/' + n + '.jpg'); }
  return b }
// Freezing changes the page, so every state is taken in its own visit.
const states = (path, name, list, box) => async () => { for (const [n, acts] of Object.entries(list)) { const b = await lesson(path, true, box); for (const a of acts) { if (a === BUCKET) { console.log(await b.ev(a)); await b.sleep(500) } else await b.hit(a) } await b.keep(`v2-${name}${n}`); await save(b, `v2-${name}${n}`); await b.close() } }
const BUCKET = `(()=>{const l=[...document.querySelectorAll('.cv-rl select')].at(-1),o=[...l.options].find(o=>/Token bucket/.test(o.text));Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(l,o.value);l.dispatchEvent(new Event('change',{bubbles:true}));return o.text})()`
const parts = {
  question: async () => { const b = await editor(); await save(b, 'v2-blank', EDIT); await b.close() },
  code: async () => { for (const [n, c] of [['v2-bad', bad], ['v2-good', good]]) { const b = await editor(c); await save(b, n, EDIT); await b.close() } },
  // Every step of the wrong run as the app draws it -> v2.json, and the page they are put into.
  wrong: async () => { const b = await editor(bad); await run(b, `/2 of 7 tests passed/.test(document.body.innerText)`); await b.sleep(700); await b.click(/^Pause/); await b.ev(`document.querySelector('[aria-label="Jump to first step"]')?.click()`); await b.sleep(400)
    const MARK = `(()=>{const leaf=(re)=>[...document.querySelectorAll('*')].filter(e=>!e.children.length&&re.test(e.textContent.trim()));const v=leaf(/^variables in memory$/i)[0],r=document.querySelector('input[type=range]');let p=r;while(!p.contains(v))p=p.parentElement;p.dataset.f='panel';
      const l=leaf(/^Line \\d+$/).at(-1);l.dataset.f='line';const val=[...document.querySelectorAll('*')].filter(e=>/^VALUES:/i.test(e.textContent.trim())).at(-1);val.parentElement.dataset.f='vals';const h=document.querySelector('.trace-line-highlight');if(h)h.dataset.f='hl';
      return JSON.stringify({panel:p.innerHTML,line:l.textContent,vals:val.parentElement.innerHTML,y:Math.round(h?.getBoundingClientRect().top??0),step:document.body.innerText.match(/Step (\\d+)\\/\\d+/)?.[1]})})()`
    const steps = []; for (let i = 0; i < 10; i++) { const s = JSON.parse(await b.ev(MARK)); if (s.step !== steps.at(-1)?.step) steps.push(s); await b.ev(`document.querySelector('[aria-label="Next step"]')?.click()`); await b.sleep(400) }
    console.log(steps.map((s) => [s.step, s.line, s.y].join('/')).join(' ')); writeFileSync(new URL('../../src/data/v2.json', import.meta.url), JSON.stringify(steps)); await save(b, 'v2-wrong', EDIT); await b.close() },
  // Taken at the moment the tests are green, while the big test still runs.
  pass: async () => { const b = await editor(good); await b.click(/^(▷ )?Run$/); for (let i = 0; i < 1200; i++) { if (await b.ev(`/All 7 tests passed/.test(document.body.innerText)`) === true) break; await b.sleep(50) } console.log(await b.ev(`document.body.innerText.match(/All 7 tests[\\s\\S]{0,160}/)?.[0]`)); await save(b, 'v2-pass', EDIT.replace('return', BIG + 'return')); await b.shot(process.env.S + '/v2/v2-pass.jpg'); await b.close() },
  // The app's picture view after 7 of 7: the list on the left, the code on the right. Every step -> view.json.
  view: async () => { const b = await editor(good); await run(b, `/All 7 tests passed/.test(document.body.innerText)`); await b.click(/^Trace/); await b.until(`[...document.querySelectorAll('button')].some(x=>/Reference Walkthrough/.test(x.innerText)&&!x.disabled)`, 30000); await b.click(/Reference Walkthrough/); await b.until(`document.querySelector('.stage')`); await b.sleep(900); await b.click(/^Pause/)
    const LOOK = `(()=>{const st=document.querySelector('.stage');st.dataset.f='stage';const pill=[...document.querySelectorAll('*')].filter(e=>!e.children.length&&/^Line \\d+$/.test(e.textContent.trim())).at(-1);if(pill)pill.dataset.f='line';
      const val=[...document.querySelectorAll('*')].filter(e=>/^VALUES:/i.test(e.textContent.trim())).at(-1);if(val)val.parentElement.dataset.f='vals';const h=document.querySelector('.trace-line-highlight');if(h)h.dataset.f='hl';
      return JSON.stringify({stage:st.innerHTML,line:pill?.textContent??'',vals:val?.parentElement.innerHTML??'',y:Math.round(h?.getBoundingClientRect().top??0),step:st.innerText.match(/Step:\\s*(\\d+)/)?.[1]})})()`
    const steps = []; for (let i = 0; i < 31; i++) { const x = JSON.parse(await b.ev(LOOK)); if (x.step !== steps.at(-1)?.step) steps.push(x); if (i === 3 || i === 10) await b.shot(process.env.S + `/v3/view${i}.jpg`); await b.ev(`document.querySelector('[aria-label="Next step"]')?.click()`); await b.sleep(650) }
    console.log(steps.map((x) => [x.step, x.line, x.y].join('/')).join(' '), JSON.stringify(steps).length); writeFileSync(new URL('../../src/data/view.json', import.meta.url), JSON.stringify(steps)); await save(b, 'v3-view', EDIT.replace('return', BIG + 'return')); await b.close() },
  // The three small blocks of the answer.
  blocks: async () => { for (const n of [1, 2, 3]) { const b = await step(/Building Blocks/); await b.until(`document.querySelector('.monaco-editor .view-line')`, 40000); await b.click(new RegExp('^Block ' + n)); await b.sleep(1200); console.log(await b.ev(`document.body.innerText.match(/Skip drills[\\s\\S]{0,240}/)?.[0]`)); await b.shot(process.env.S + `/v3/block${n}.jpg`); await save(b, `v3-block${n}`, EDIT); await b.close() } },
  story: async () => { for (const open of [false, true]) { const b = await step(/Core Trick/); if (open) { await press(b, `[...document.querySelectorAll('.ds-hand__card')].find(x=>/Wrong pattern/.test(x.innerText))`); await b.sleep(900) } await b.shot(process.env.S + `/v2/v2-story${+open}.jpg`); await save(b, `v2-story${+open}`); await b.close() } },
  guide: async () => { const b = await step(/Core Trick/); await press(b, `[...document.querySelectorAll('button,a')].find(x=>/Interview Playbook/.test(x.textContent))`); await b.sleep(900); await b.shot(process.env.S + '/v2/v2-guide.jpg'); await save(b, 'v2-guide'); await b.close() },
  word: async () => { for (const open of [false, true]) { const b = await session('/tracks/dsa/dsa-m3-linked-list', 3000); await b.until(`document.querySelector('.cv-step')`); await b.click(/^Focus mode/); await b.sleep(1500); if (!open) await save(b, 'v2-lesson'); else { await b.ev(`(()=>{const w=[...document.querySelectorAll('.word-link')].find(x=>x.innerText==='queue');scrollBy({top:w.getBoundingClientRect().top-430,behavior:'instant'})})()`); await b.sleep(500); await press(b, `[...document.querySelectorAll('.word-link')].find(x=>x.innerText==='queue')`); await b.shot(process.env.S + '/v2/v2-word.jpg'); await save(b, 'v2-word') } await b.close() } },
  py: states('python_data/python-m5-groupby', 'py', { 0: [] }),
  db: states('sql_dbms/dbms-m5-btree', 'db', { 0: [], 1: ['/^Insert$/'] }),
  os: states('os_concurrency/os-m4-deadlock', 'os', { 0: [], 1: ['/^P1:/'], 2: ['/^P1:/', '/^P2:/'], 3: ['/^P1:/', '/^P2:/', '/^P1:/'], 4: ['/^P1:/', '/^P2:/', '/^P1:/', '/^P2:/'] }),
  net: states('computer_networking/net-m0-packets', 'net', { 0: ['/^Pause the animation/'] }),
  api: states('backend_apis/backend-m8-rate-limit-algorithms', 'api', { 0: [BUCKET], 1: [BUCKET, '/^Run all/'] }),
  infra: states('infra_messaging/infra-m2-pods-deployments', 'infra', { 0: [] }),
  ai: states('ai_resume/genai-m2-self-attention', 'ai', { 0: [] }),
}
const todo = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts)
// The two runs go alone (with too many browsers the Run click gets lost); the rest three at a time.
for (const k of todo.filter((k) => /wrong|pass|view/.test(k))) await parts[k]()
const rest = todo.filter((k) => !/wrong|pass|view/.test(k)); await Promise.all([0, 1, 2].map(async () => { for (let k; (k = rest.shift());) await parts[k]() })); process.exit(0)
