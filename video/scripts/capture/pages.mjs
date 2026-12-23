// The workspace (w), home (h) and four lesson (l) pages -> public/pages/*.html
import { session } from './session.mjs'
import { save } from './freeze.mjs'
import { readFileSync } from 'node:fs'
const code = JSON.parse(readFileSync(new URL('../../src/data/container.json', import.meta.url))).code.join('\n')
// Take out what the film draws itself, and mark what it changes per frame (data-f).
const PW = `(()=>{const q=(s)=>document.querySelector(s), leaf=(re)=>[...document.querySelectorAll('*')].filter(e=>!e.children.length&&re.test(e.textContent.trim()));
  const sc=[...document.querySelectorAll('*')].find(e=>getComputedStyle(e).transformStyle==='preserve-3d'); let box=sc; while(!/h-\\[290px\\]/.test(box.className)) box=box.parentElement; box.style.visibility='hidden';
  const vars=leaf(/^variables$/i).map(e=>e.closest('.rounded-md')).find(e=>e&&/area/.test(e.textContent)); if(vars) vars.style.visibility='hidden';
  const cmp=leaf(/^Comparisons/)[0]; cmp.parentElement.parentElement.innerHTML='<span class="text-faint">height = [3, 9, 3, 4, 7, 2, 12, 6]</span>';
  const st=leaf(/^Step:?$/).map(e=>e.parentElement).find(e=>/41/.test(e.textContent)); const num=[...(st??document.body).querySelectorAll('*')].find(e=>!e.children.length&&/^\\d+$/.test(e.textContent.trim())); num.dataset.f='step';
  leaf(/^Line \\d+$/).at(-1).dataset.f='line'; const cap=[...document.querySelectorAll('.font-plate')].find(e=>/^l ?\\+= ?1$/.test(e.textContent.trim())); cap.dataset.f='cap'; cap.textContent='l += 1';
  document.querySelectorAll('.current-line,.cursors-layer').forEach(e=>e.remove()); document.querySelectorAll('.active-line-number').forEach(e=>e.classList.remove('active-line-number'));
  q('.trace-line-highlight').parentElement.dataset.f='hl';
  const v=[...document.querySelectorAll('*')].filter(e=>/^VALUES:/i.test(e.textContent.trim())).at(-1); v.dataset.f='vals';
  const sl=q('input[type=range]').parentElement; sl.dataset.f='slider'; return sl.innerHTML.slice(0,1500)+' || '+v.outerHTML.slice(0,700)+' || '+q('[data-f=hl]').outerHTML.slice(0,300)})()`
const PH = `(()=>{const l=[...document.querySelectorAll('.ds-track-card')],n=(re)=>l.find(e=>re.test(e.querySelector('h3').textContent)),u=l[0].parentElement;n(/Interview/)?.remove();const g=n(/GenAI/),i=n(/^Infra/);i.before(g);u.append(i);l.forEach(e=>e.dataset.f='card');return [...u.children].map(e=>e.querySelector('h3').textContent.trim()).join(', ')})()`
const w = async () => { const b = await session('/practice/container-with-most-water', 1500); await b.until(`/Write Full Code/.test(document.body.innerText)`); await b.click(/Write Full Code/); await b.until(`document.querySelector('.monaco-editor .view-line')`)
  await b.ev(`document.querySelector('.monaco-editor textarea,.monaco-editor .native-edit-context')?.focus()`); for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65, commands: type === 'keyDown' ? ['selectAll'] : [] })
  await b.ev(`(()=>{const e=document.activeElement;const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(code)});e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`); await b.sleep(700)
  await b.click(/^(▷ )?Run$/); await b.until(`/All 9 tests passed/.test(document.body.innerText)&&/Correct and fast/.test(document.body.innerText)`); await b.click(/^Trace/); await b.sleep(800); await b.click(/Reference Walkthrough/); await b.until(`[...document.querySelectorAll('*')].some(e=>getComputedStyle(e).transformStyle==='preserve-3d')`)
  for (let i = 0; i < 7; i++) { await b.ev(`document.querySelector('[aria-label="Next step"]')?.click()`); await b.sleep(300) } await b.sleep(900); await save(b, 'work', PW); await b.close() }
const h = async () => { const b = await session('/home', 1500); await b.until(`document.querySelectorAll('.ds-track-card').length > 8`); await b.ev(`document.querySelector('#tracks-heading').scrollIntoView({behavior:'instant'})`); await b.sleep(1500); await b.ev(`scrollTo(0,99999)`); await b.sleep(1500); await b.ev(`scrollTo(0,0)`); await b.sleep(400); await save(b, 'home', PH); await b.close() }
// A lesson page: its real header, lesson list and title stay; everything under the title becomes one empty box for the film's picture.
const PL = `(()=>{const h=document.querySelector('h1'),head=h.parentElement,art=head.parentElement,grid=art.parentElement;while(head.nextElementSibling)head.nextElementSibling.remove();while(h.nextElementSibling)h.nextElementSibling.remove();
  document.querySelector('aside[aria-label="On this page"]')?.remove();grid.style.gridTemplateColumns='256px minmax(0,1fr)';grid.style.paddingTop='2px';grid.style.paddingBottom='0';art.style.maxWidth='none';head.style.marginTop='4px';h.style.cssText='font-size:34px;line-height:44px;white-space:nowrap';
  [...art.querySelectorAll('button')].forEach(e=>e.remove());const box=document.createElement('div');box.dataset.f='stage';box.style.cssText='height:490px;margin-top:8px';art.append(box);
  const list=document.querySelector('aside[aria-label$="lessons"]'),now=list.querySelector('[aria-current]');list.dataset.f='list';list.dataset.y=Math.max(0,Math.round((now?.getBoundingClientRect().y??0)-list.getBoundingClientRect().y+list.scrollTop-290));
  const r=box.getBoundingClientRect();return JSON.stringify([r.x,r.y,r.width,r.height,h.getBoundingClientRect().width,list.dataset.y,now?.innerText])})()`
const LESSONS = { dbms: 'sql_dbms/dbms-m5-pages-heap', os: 'os_concurrency/os-m2-scheduling', net: 'computer_networking/net-m4-http-wire', ai: 'ai_resume/genai-m6-tool-calling-loop' }
const l = async () => { for (const [name, path] of Object.entries(LESSONS)) { const b = await session('/tracks/' + path, 1500); await b.until(`document.querySelector('h1') && document.querySelector('aside[aria-label$="lessons"] [aria-current]')`); await save(b, 'lesson-' + name, PL); await b.close() } }
await Promise.all((process.argv[2] ?? 'whl').split('').map((k) => ({ w, h, l })[k]())); process.exit(0)
