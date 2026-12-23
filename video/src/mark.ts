import { C } from './theme'
import { go } from './time'
/** Highlight boxes. The place always comes from the page itself, frame by frame: nothing is placed by hand. */
type Find = (d: Document) => DOMRect | null
const join = (r: DOMRect[]) => { const l = Math.min(...r.map((x) => x.left)), t = Math.min(...r.map((x) => x.top)); return r.length ? new DOMRect(l, t, Math.max(...r.map((x) => x.right)) - l, Math.max(...r.map((x) => x.bottom)) - t) : null }
const texts = (d: Document, word: string, root: Node = d.body) => {
  const w = d.createTreeWalker(root, 4), out: DOMRect[] = []
  for (let n = w.nextNode(); n; n = w.nextNode()) { const i = (n.textContent ?? '').indexOf(word); if (i < 0) continue; const r = d.createRange(); r.setStart(n, i); r.setEnd(n, i + word.length); const b = r.getBoundingClientRect(); if (b.width && b.bottom > 0 && b.top < 856) out.push(b) }
  return out
}
/** The words themselves: the n-th place where they stand on the page now. */
export const word = (s: string, n = 0): Find => (d) => texts(d, s)[n] ?? null
/** One box around several words. */
export const words = (...s: string[]): Find => (d) => join(s.flatMap((x) => texts(d, x)))
/** A whole line of the code editor, without the empty space before it. */
export const line = (i: number): Find => (d) => { const l = [...d.querySelectorAll<HTMLElement>('.view-line')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[i - 1]; if (!l) return null; const w = d.createTreeWalker(l, 4), out: DOMRect[] = []; for (let n = w.nextNode(); n; n = w.nextNode()) { const s = n.textContent ?? '', a = s.length - s.trimStart().length; if (!s.trim()) continue; const r = d.createRange(); r.setStart(n, a); r.setEnd(n, s.length); out.push(r.getBoundingClientRect()) } return join(out) }
/** The last lines of a printed table: from the line that starts with `from` to the end. */
export const tail = (from: string): Find => (d) => { for (const p of d.querySelectorAll('pre')) { const b = p.getBoundingClientRect(), s = p.textContent ?? '', i = s.lastIndexOf(from); if (b.bottom < 0 || b.top > 800 || i < 0) continue; const w = d.createTreeWalker(p, 4), out: DOMRect[] = []; let at = 0; for (let n = w.nextNode(); n; n = w.nextNode()) { const l = n.textContent!.length; if (at + l > i) { const r = d.createRange(); r.setStart(n, Math.max(0, i - at)); r.setEnd(n, n.textContent!.trimEnd().length || l); out.push(...[...r.getClientRects()].filter((x) => x.width > 2)) } at += l } return join(out) } return null }
export const box = (sel: string): Find => (d) => d.querySelector(sel)?.getBoundingClientRect() ?? null
/** Draws the box: it closes in on the words from `from`, and leaves at `to`. */
export function mark(d: Document, t: number, key: string, find: Find, from: number, o: { to?: number; color?: string; pad?: [number, number]; width?: number } = {}) {
  let e = d.getElementById('mk-' + key); const v = go(t, from, 0.4) , out = go(t, o.to ?? 999, 0.2, (n) => n), r = v > 0 && out < 1 ? find(d) : null
  if (!r) { e?.remove(); return }
  if (!e) { e = d.createElement('div'); e.id = 'mk-' + key; d.body.append(e) }
  const [px, py] = o.pad ?? [6, 3]
  e.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;box-sizing:border-box;border-radius:6px;border:${o.width ?? 2}px solid ${o.color ?? C.accent};left:${r.left - px}px;top:${r.top - py}px;width:${r.width + 2 * px}px;height:${r.height + 2 * py}px;opacity:${Math.min(1, v * 2) * (1 - out)};transform:scale(${1.3 - 0.3 * v})`
}
