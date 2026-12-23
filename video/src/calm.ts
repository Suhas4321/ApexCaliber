/**
 * Makes a frozen page glide in a zoom.
 * The browser snaps letters to whole pixels (see FREE in theme.ts). FREE switches that off, but not on parts that get a layer
 * of their own: blurred parts, parts that scroll, fixed bars, 3D moves, and all that lies over them. So none of those stay.
 * See which layers are left: node scripts/layers.mjs <page> <page>
 */
export function calm(d: Document) {
  const s = d.createElement('style')
  s.textContent = '*,*::before,*::after{text-rendering:geometricPrecision!important;backdrop-filter:none!important;will-change:auto!important}.ds-hand__card,.ds-story-sheet{background-color:var(--ds-surface)!important}'
  d.head.append(s)
  for (const e of d.querySelectorAll<HTMLElement>('body *')) {
    if (!e.style) continue
    const o = getComputedStyle(e)
    if (/auto|scroll/.test(o.overflowX + o.overflowY) && e.offsetWidth) {
      const x = e.scrollLeft, y = e.scrollTop, bar = e.offsetWidth - e.clientWidth - parseFloat(o.borderLeftWidth) - parseFloat(o.borderRightWidth)
      if (bar > 1) e.style.setProperty('padding-right', `${parseFloat(o.paddingRight) + bar}px`, 'important')
      e.style.setProperty('overflow', 'hidden', 'important'); e.scrollLeft = x; e.scrollTop = y
    }
    if (/3d|translateZ/.test(e.style.transform)) e.style.transform = e.style.transform.replace(/translate3d\(([^,]+),([^,]+),[^)]+\)/g, 'translate($1,$2)').replace(/translateZ\([^)]*\)/g, '')
    // Bars and pictures that stay in place while the page scrolls: put on the page itself, and follow() carries them along.
    const pos = o.position, top = parseFloat(o.top) // read now: o changes with the page
    if (pos === 'fixed' || pos === 'sticky') {
      const was = e.getBoundingClientRect(), old = e.style.position
      e.dataset.follow = pos === 'fixed' ? 'fixed' : String(top); e.style.setProperty('position', pos === 'fixed' ? 'absolute' : 'relative', 'important')
      if (pos === 'sticky') e.style.setProperty('inset', 'auto', 'important')
      follow(d)
      const now = e.getBoundingClientRect()
      if (e.dataset.follow === 'NaN' || Math.abs(now.top - was.top) + Math.abs(now.left - was.left) + Math.abs(now.width - was.width) + Math.abs(now.height - was.height) > 0.5) { e.style.position = old; e.style.removeProperty('inset'); delete e.dataset.follow; e.style.translate = '' }
    }
  }
}
/** Runs after every change of the page: what the browser does for fixed and sticky parts. */
export function follow(d: Document) {
  for (const e of d.querySelectorAll<HTMLElement>('[data-follow]')) {
    if (e.dataset.follow === 'fixed') { e.style.translate = `0 ${d.documentElement.scrollTop}px`; continue }
    e.style.translate = ''
    let box = e.parentElement; while (box && box !== d.body && getComputedStyle(box).overflowY === 'visible') box = box.parentElement
    const from = box && box !== d.body ? box.getBoundingClientRect().top : 0, r = e.getBoundingClientRect(), p = e.parentElement!, end = p.getBoundingClientRect().bottom - parseFloat(getComputedStyle(p).paddingBottom)
    e.style.translate = `0 ${Math.max(0, Math.min(from + Number(e.dataset.follow) - r.top, end - r.bottom))}px`
  }
}
