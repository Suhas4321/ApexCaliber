import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'

/** [on screen now, has been on screen]. Loops pause when off screen (03-motion-and-visualizers). */
export function useInView(ref: RefObject<Element | null>, margin = '0px') {
  const [inView, setInView] = useState(false)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting)
      if (e.isIntersecting) setSeen(true)
    }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin])
  return [inView, seen] as const
}

const REDUCE = '(prefers-reduced-motion: reduce)'
const watchReduce = (onChange: () => void) => {
  const m = window.matchMedia(REDUCE)
  m.addEventListener('change', onChange)
  return () => m.removeEventListener('change', onChange)
}

/** Reduced motion, read from the OS setting and followed live. Without a window it counts as reduced. */
export function useReduce() {
  return useSyncExternalStore(watchReduce, () => window.matchMedia(REDUCE).matches, () => true)
}

/** Width of an element, for switching a figure between its wide and stacked layouts. */
export function useWidth(ref: RefObject<Element | null>) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return width
}
