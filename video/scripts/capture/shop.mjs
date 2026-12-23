// The System Design page and its text after each lesson -> public/pages/<name>.html, src/data/<name>-states.json
import { session, U } from './session.mjs'
import { save } from './freeze.mjs'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const DB = process.env.DB, NAME = process.argv[2] ?? 'shop' // the long film has its own copy: v3-shop
if (!DB || /patternforge\.db$/.test(DB)) throw new Error('DB must be a throwaway copy: this script writes lesson progress into it')
const ids = JSON.parse(execFileSync('python3', ['-c', `import sqlite3,json;c=sqlite3.connect('${DB}');print(json.dumps([r[0] for r in c.execute("select l.id from lessons l where l.id like 'sysdesign-m1-%' order by l.position")]))`]).toString())
const set = (n) => execFileSync('python3', ['-c', `import sqlite3,sys,datetime;c=sqlite3.connect('${DB}',timeout=10);c.execute("delete from student_lesson_progress where lesson_id like 'sysdesign-m1-%'");[c.execute("insert into student_lesson_progress values('local',?,'[]',1,?)",(i,datetime.datetime.now().isoformat(sep=' '))) for i in sys.argv[1:]];c.commit()`, ...ids.slice(0, n)])
console.log(ids); set(0)
const b = await session('/tracks/system-design?module=sysdesign-m1', 1500)
await b.until(`document.querySelector('.cm-foot')`)
const grab = `JSON.stringify(Object.fromEntries(['.cm-parts','.cm-foot','.cm-lessons'].map(s=>[s,document.querySelector(s)?.innerHTML??null])))`
const states = []
for (let n = 0; n <= ids.length; n++) { if (n) { set(n); await b.go(U + '/tracks/system-design?module=sysdesign-m1', 900); await b.until(`document.querySelector('.cm-parts')?.innerText.includes('${n}/${ids.length}')`) } states.push(JSON.parse(await b.ev(grab))); console.log(n, (await b.ev(`document.querySelector('.cm-foot')?.innerText.replace(/\\n+/g,' / ').slice(0,150)`))) }
writeFileSync(new URL(`../../src/data/${NAME}-states.json`, import.meta.url), JSON.stringify(states)); console.log((JSON.stringify(states).length / 1024).toFixed(0), 'KB')
set(0); await b.go(U + '/tracks/system-design?module=sysdesign-m1', 3000); await b.until(`document.querySelector('.cm-map--wide .cm-piece')`); await save(b, NAME, `(()=>{document.querySelector('.cm-map--wide').innerHTML='';document.querySelector('.cm-map--phone')?.remove();const p=[...document.querySelectorAll('p')].find(e=>/adds one part to the picture/.test(e.textContent));p.textContent='Every lesson adds one part to the picture.';return document.querySelector('.cm-map--wide').getAttribute('viewBox')})()`); await b.close(); process.exit(0)
