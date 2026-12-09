import { useEffect, useState, type RefObject } from 'react'
import { useReducedMotion } from 'motion/react'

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

/** Reduced motion, following the OS setting live. null (unknown) counts as reduced until known. */
export function useReduce() {
  return useReducedMotion() !== false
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
