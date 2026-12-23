import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { continueRender, delayRender, staticFile } from 'remotion'
import { SCREEN } from './Computer'

/**
 * A real page of the app, frozen (public/pages/*.html, made by scripts/capture). It stays sharp in any zoom.
 * draw(doc) runs for every frame and puts the moving bits (step number, lit line, counters) in place.
 */
export function Page({ name, draw, show, style }: { name: string; draw?: (doc: Document) => void; show: boolean; style?: CSSProperties }) {
  const ref: RefObject<HTMLIFrameElement | null> = useRef(null)
  const [handle] = useState(() => delayRender(`page ${name}`, { timeoutInMilliseconds: 60000 }))
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const f = ref.current!
    const done = async () => {
      const d = f.contentDocument
      if (!d || d.URL === 'about:blank' || d.readyState !== 'complete') return
      f.removeEventListener('load', done)
      await Promise.all([...d.fonts].map((x) => x.load().catch(() => null)))
      setReady(true)
      setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => continueRender(handle))), 700)
    }
    f.addEventListener('load', done)
    void done()
    return () => f.removeEventListener('load', done)
  }, [handle])
  useLayoutEffect(() => { if (ready && show && ref.current?.contentDocument) draw?.(ref.current.contentDocument) })
  return <iframe ref={ref} src={staticFile(`pages/${name}.html`)} title={name} scrolling="no" style={{ position: 'absolute', left: 0, top: 0, width: SCREEN.w, height: SCREEN.h - SCREEN.bar, border: 0, visibility: show ? 'visible' : 'hidden', ...style }} />
}
