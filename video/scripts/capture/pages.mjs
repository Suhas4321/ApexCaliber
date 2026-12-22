// The workspace, home and lesson pages -> public/pages/*.html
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
const PA = `(()=>{document.querySelector('.cv-predict').remove();const v=document.querySelector('.cv-attn'),seg=v.querySelector('.cv-seg');[...v.children].forEach(e=>{if(!e.contains(seg)&&e!==seg)e.remove()});v.style.height='486px';seg.style.cssText='align-self:start;justify-self:start;height:38px;box-sizing:border-box';return v.innerHTML.slice(0,500)})()`
const w = async () => { const b = await session('/practice/container-with-most-water', 1500); await b.until(`/Write Full Code/.test(document.body.innerText)`); await b.click(/Write Full Code/); await b.until(`document.querySelector('.monaco-editor .view-line')`)
  await b.ev(`document.querySelector('.monaco-editor textarea,.monaco-editor .native-edit-context')?.focus()`); for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', modifiers: 2, windowsVirtualKeyCode: 65, commands: type === 'keyDown' ? ['selectAll'] : [] })
  await b.ev(`(()=>{const e=document.activeElement;const d=new DataTransfer();d.setData('text/plain',${JSON.stringify(code)});e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()`); await b.sleep(700)
  await b.click(/^(▷ )?Run$/); await b.until(`/All 9 tests passed/.test(document.body.innerText)&&/Correct and fast/.test(document.body.innerText)`); await b.click(/^Trace/); await b.sleep(800); await b.click(/Reference Walkthrough/); await b.until(`[...document.querySelectorAll('*')].some(e=>getComputedStyle(e).transformStyle==='preserve-3d')`)
  for (let i = 0; i < 7; i++) { await b.ev(`document.querySelector('[aria-label="Next step"]')?.click()`); await b.sleep(300) } await b.sleep(900); await save(b, 'work', PW); await b.close() }
const h = async () => { const b = await session('/home', 1500); await b.until(`document.querySelectorAll('.ds-track-card').length > 8`); await b.ev(`document.querySelector('#tracks-heading').scrollIntoView({behavior:'instant'})`); await b.sleep(1500); await b.ev(`scrollTo(0,99999)`); await b.sleep(1500); await b.ev(`scrollTo(0,0)`); await b.sleep(400); await save(b, 'home', PH); await b.close() }
const a = async () => { const b = await session('/tracks/ai_resume/genai-m2-self-attention', 1500); await b.until(`document.querySelector('.cv-predict')`); await b.ev(`[...document.querySelectorAll('h2')].find(x=>/See it/.test(x.innerText))?.scrollIntoView({behavior:'instant'})`); await b.sleep(900); console.log(await b.click(/Show me without/)); await b.sleep(1500); await save(b, 'lesson', PA); await b.close() }
await Promise.all([w(), h(), a()]); process.exit(0)
