import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'

export const clamp = (n: number) => Math.max(0, Math.min(1, n))
/** How far p is between a and b, 0 to 1. */
export const between = (p: number, a: number, b: number) => clamp((p - a) / (b - a))
export const smooth = (n: number) => n * n * (3 - 2 * n)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/* One clock for the whole page. Parts write straight to the DOM (no React work while scrolling), and the clock
   sleeps as soon as the page stops moving. */
type Kind = 'pin' | 'pass'
interface Part { el: HTMLElement; kind: Kind; draw: (p: number) => void; top: number; travel: number; last: number }
const parts = new Set<Part>()
let eased = -1
let frame = 0
let before = 0
let sizes: ResizeObserver | null = null

function measure() {
  const screen = window.innerHeight
  const bottom = document.documentElement.scrollHeight - screen
  for (const part of parts) {
    const top = part.el.getBoundingClientRect().top + window.scrollY
    const height = part.el.offsetHeight
    // pin: from "the section reaches the top" to "its sticky child lets go". The child's own height is used, not
    // the window's, because a phone's window grows and shrinks with the address bar.
    // pass: from "enters at the bottom" to "stands near the middle", or to the end of the page if that comes first.
    if (part.kind === 'pin') { part.top = top; part.travel = height - ((part.el.firstElementChild as HTMLElement | null)?.offsetHeight ?? screen) }
    else { part.top = top - screen * 0.92; part.travel = Math.min(screen * 0.36 + height / 2, bottom - part.top) }
    part.last = -1
  }
  wake()
}
function tick(now: number) {
  const target = window.scrollY
  const step = Math.min(64, now - before)
  before = now
  // Small wheel steps are eased; a jump (a menu link, the End key) lands at once.
  if (eased < 0 || Math.abs(target - eased) < 0.4 || Math.abs(target - eased) > window.innerHeight * 1.5) eased = target
  else eased += (target - eased) * (1 - Math.exp(-step / 84))
  for (const part of parts) {
    const p = clamp((eased - part.top) / Math.max(1, part.travel))
    if (p !== part.last) { part.last = p; part.draw(p) }
  }
  frame = eased === target ? 0 : requestAnimationFrame(tick)
}
function wake() {
  if (frame) return
  before = performance.now()
  frame = requestAnimationFrame(tick)
}

/** Calls draw(0..1) while the element scrolls by. draw must only touch the DOM. */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, draw: (p: number) => void, kind: Kind = 'pin') {
  const latest = useRef(draw)
  useLayoutEffect(() => { latest.current = draw })
  useEffect(() => {
    if (!ref.current) return
    const part: Part = { el: ref.current, kind, draw: (p) => latest.current(p), top: 0, travel: 1, last: -1 }
    if (!parts.size) {
      eased = -1
      window.addEventListener('scroll', wake, { passive: true })
      window.addEventListener('resize', measure)
      // Fonts, images and the header can all move the sections.
      sizes = new ResizeObserver(measure)
      sizes.observe(document.body)
    }
    parts.add(part)
    measure()
    return () => {
      parts.delete(part)
      if (parts.size) return
      window.removeEventListener('scroll', wake)
      window.removeEventListener('resize', measure)
      sizes?.disconnect()
      cancelAnimationFrame(frame)
      frame = 0
    }
  }, [ref, kind])
}

/** True when the page should not play with the scroll: less motion was asked for, or the screen is too low to hold a scene. */
export function useStill() {
  const [still, setStill] = useState(readStill)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let width = window.innerWidth
    const update = () => setStill(readStill())
    // On a phone the height changes with the address bar; only a turn of the phone counts.
    const onResize = () => {
      if (window.innerWidth === width && window.matchMedia('(pointer: coarse)').matches) return
      width = window.innerWidth
      update()
    }
    motion.addEventListener('change', update)
    window.addEventListener('resize', onResize)
    return () => { motion.removeEventListener('change', update); window.removeEventListener('resize', onResize) }
  }, [])
  return still
}
/* Side by side a scene needs 540 px; one above the other (up to 900 px wide, as in the CSS) it needs 620. */
const readStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerHeight < (window.innerWidth > 900 ? 540 : 620)
