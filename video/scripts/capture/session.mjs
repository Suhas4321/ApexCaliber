// Opens the running app as a signed-in test account.
import { open } from './browser.mjs'
export const U = process.env.APP ?? 'http://127.0.0.1:5301'
const account = JSON.stringify({ username: process.env.APP_USER, password: process.env.APP_PASS })
export const session = async (u, ms = 5000, o = {}) => { const b = await open({ w: 1440, h: 856, ...o }); await b.go(U + '/', 600); await b.ev(`fetch('/api/local-auth/login',{method:'POST',headers:{'content-type':'application/json'},body:${JSON.stringify(account)}}).then(r=>r.status)`); await b.go(U + u, ms)
  b.click = (re) => b.ev(`(()=>{const x=[...document.querySelectorAll('button,[role=tab],a')].find(x=>${re}.test((x.innerText||x.ariaLabel||'').trim()));if(!x)return 'none ${String(re).replace(/['\\/]/g,'')}';x.click();return 'ok'})()`)
  b.until = async (e, ms = 15000) => { for (let i = 0; i < ms / 150; i++) { if (await b.ev(`!!(${e})`) === true) return b.sleep(500); await b.sleep(150) } console.log('never:', e) }
  return b }
