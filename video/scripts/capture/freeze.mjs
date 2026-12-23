import { U } from './session.mjs'
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
const OUT = process.env.OUT ?? new URL('../../public/', import.meta.url).pathname
// Runs in the page: freezes it as one HTML text, with only the style rules it uses.
const freeze = `(() => {
  const used = new Set(), keep = (sel) => { try { return !!document.querySelector(sel.replace(/::?(before|after|placeholder|selection|marker|-webkit-[\\w-]+|hover|focus-visible|focus-within|focus|active|disabled|checked|target|open|starting-style|backdrop)(\\([^)]*\\))?/g, '') || '*') } catch { return true } }
  const out = (rules) => [...rules].map((r) => {
    if (r instanceof CSSStyleRule) return keep(r.selectorText) ? r.cssText : ''
    if (r instanceof CSSFontFaceRule) return ''
    if (r instanceof CSSKeyframesRule) return ''
    if (r.cssRules) { if (r.media && !matchMedia(r.media.mediaText).matches) return ''; const inner = out(r.cssRules); return inner.trim() ? r.cssText.slice(0, r.cssText.indexOf('{')) + '{' + inner + '}' : '' }
    return r.cssText
  }).join('\\n')
  let css = ''; const faces = []
  const walk = (rs) => { for (const r of rs) { if (r instanceof CSSFontFaceRule) faces.push(r.cssText); else if (r.cssRules) walk(r.cssRules) } }
  for (const s of document.styleSheets) { try { css += out(s.cssRules); walk(s.cssRules) } catch {} }
  document.querySelectorAll('canvas').forEach((c) => { const i = new Image(); try { i.src = c.toDataURL('image/jpeg', .8) } catch {} i.className = c.className; i.style.cssText = c.style.cssText; c.replaceWith(i) })
  document.querySelectorAll('script,vite-error-overlay,link[rel=stylesheet],style,link[rel=modulepreload]').forEach((e) => e.remove())
  document.querySelectorAll('a').forEach((a) => { if (/^Resume & Interview$/.test(a.textContent.trim())) (a.closest('nav > div') ?? a).remove() })
  document.querySelectorAll('button[aria-label^="Study clock"]').forEach((e) => (e.closest('div') ?? e).remove())
  document.querySelectorAll('a[href="/progress"].ds-badge').forEach((e) => e.remove())
  return { css, faces, html: document.documentElement.outerHTML, y: scrollY }
})()`
const fonts = new Map()
export async function save(b, name, prep = '') {
  if (prep) console.log(name, 'prep', await b.ev(prep))
  const loaded = JSON.parse(await b.ev(`JSON.stringify([...document.fonts].filter(f=>f.status==='loaded').map(f=>[f.family.replace(/["']/g,''),f.weight,f.style,f.unicodeRange]))`))
  const r = await b.ev(freeze); if (typeof r === 'string') return console.log(name, r)
  const want = r.faces.filter((f) => { const st = f.match(/font-style: (\w+)/)?.[1] ?? 'normal', w = (f.match(/font-weight: ([\d ]+)/)?.[1] ?? '400').trim(); return (!/unicode-range/.test(f) || /U\+0?-FF\b|U\+0-FF|U\+0000-00FF/i.test(f)) && loaded.some(([fam, lw, ls]) => f.includes(fam) && ls === st && (lw === 'normal' ? '400' : lw === 'bold' ? '700' : lw) === w) })
  const faces = []
  for (const f of new Set(want)) { const u = f.match(/url\("([^"]+\.woff2[^"]*)"\)/)?.[1]; if (!u) continue; const file = u.split('/').pop().split('?')[0]; if (!fonts.has(file)) { fonts.set(file, 1); if (!existsSync(OUT + 'fonts/' + file)) writeFileSync(OUT + 'fonts/' + file, Buffer.from(await (await fetch(new URL(u, U))).arrayBuffer())) } faces.push(f.replace(/src:[^;]+;/, `src: url("../fonts/${file}") format("woff2");`)) }
  const doc = '<!DOCTYPE html>' + r.html.replace('</head>', () => `<style>${faces.join('\n')}\n${r.css}\n*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}::-webkit-scrollbar{display:none}</style></head>`)
  writeFileSync(OUT + `pages/${name}.html`, doc); console.log(name, (doc.length / 1024).toFixed(0) + ' KB', faces.length, 'fonts', 'y', r.y)
}
