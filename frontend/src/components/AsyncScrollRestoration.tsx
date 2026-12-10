import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// Last scroll position per history entry, for this tab's lifetime.
const positions = new Map<string, number>()

/**
 * Back and Forward for pages that load their data after they render.
 *
 * React Router's <ScrollRestoration> restores the old position at once, but on a page
 * that is still a loading skeleton the document is too short, so the browser clamps it
 * to the top. On a Back or Forward visit this waits until the page is tall enough, then
 * scrolls to the saved position. It gives up after 3 s, or as soon as the learner
 * scrolls, presses a key or touches the screen. New pages are left to <ScrollRestoration>.
 */
export default function AsyncScrollRestoration() {
  const { key } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    let target = navigationType === 'POP' ? positions.get(key) ?? 0 : 0
    const root = document.documentElement
    const settle = () => {
      target = 0
      observer.disconnect()
      window.clearTimeout(timer)
    }
    const restore = () => {
      if (target && root.scrollHeight - window.innerHeight >= target) {
        window.scrollTo(0, target)
        settle()
      }
    }
    const remember = () => {
      // Ignore scrolls caused by leaving this entry (history.state already holds the next key).
      if (!target && window.history.state?.key === key) positions.set(key, window.scrollY)
    }
    const observer = new ResizeObserver(restore)
    const timer = window.setTimeout(settle, 3000)
    observer.observe(document.body)
    restore()

    window.addEventListener('scroll', remember, { passive: true })
    for (const name of ['wheel', 'touchstart', 'keydown'] as const) window.addEventListener(name, settle, { passive: true })
    return () => {
      settle()
      window.removeEventListener('scroll', remember)
      for (const name of ['wheel', 'touchstart', 'keydown'] as const) window.removeEventListener(name, settle)
    }
  }, [key, navigationType])

  return null
}
