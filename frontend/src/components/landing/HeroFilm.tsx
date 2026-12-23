import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { WatchDemoLabel } from './DemoFilm'
import './HeroFilm.css'

/** What the film shows, from this second on. The times come from the film itself: video/src/Loop.tsx. */
const LINES: [number, string][] = [
  [0, 'See your code work, line by line.'], [5.9, 'Nine tracks in one place.'], [9.2, 'Build a system, part by part.'],
  [15, 'Databases'], [17.45, 'Operating Systems'], [19.9, 'Networking'], [22.35, 'GenAI'], [24.7, 'Nine tracks. One app.'],
]
const CARD_MS = 4000

/** The short silent film (made in /video). It plays by itself while it is on the screen. At its end the window asks
 *  "Want to see the full tour?" for a few seconds, then the film starts again. `held`: the long film is open. */
export default function HeroFilm({ held, onWatch }: { held: boolean; onWatch: () => void }) {
  const film = useRef<HTMLVideoElement>(null)
  const card = useRef<HTMLDivElement>(null)
  // A phone gets its own film with a closer camera.
  const [phone] = useState(() => window.matchMedia('(max-width: 600px)').matches)
  // Someone who asked for less motion starts the film themselves.
  const [wanted, setWanted] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [visible, setVisible] = useState(false)
  const [asking, setAsking] = useState(false)
  const [line, setLine] = useState(LINES[0][1])
  const src = `/video/apexcaliber-loop${phone ? '-phone' : ''}`

  useEffect(() => {
    if (!film.current) return
    const watch = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 })
    watch.observe(film.current)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    const video = film.current
    if (!video) return
    if (!wanted || !visible || held) { video.pause(); return }
    if (!asking) {
      // A browser may refuse to start a film by itself (battery saver): then the button must say "Play".
      video.play().catch((error: DOMException) => { if (error.name === 'NotAllowedError') setWanted(false) })
      return
    }
    let timer = 0
    const next = () => {
      // Never take the button away from under someone's pointer or keyboard.
      if (card.current?.matches(':hover, :focus-within')) { timer = window.setTimeout(next, 1000); return }
      video.currentTime = 0
      setLine(LINES[0][1])
      setAsking(false)
    }
    timer = window.setTimeout(next, CARD_MS)
    return () => window.clearTimeout(timer)
  }, [wanted, visible, held, asking])

  return (
    <div className="hero-film">
      {/* A click on the film opens the long one too; keyboards and screen readers use the buttons. */}
      <div className="hero-film__window" onClick={onWatch}>
        <div className="hero-film__title" aria-hidden><i /><i /><i /><span>ApexCaliber</span></div>
        <div className="hero-film__screen">
          <video
            ref={film} src={`${src}.mp4`} poster={`${src}-poster.jpg`} width={phone ? 1080 : 1920} height={phone ? 760 : 1000} preload="metadata" muted playsInline
            aria-label="One flight over the app: code runs line by line beside its picture, all nine learning tracks, a shop system built part by part, lessons on databases, operating systems, networking and AI, and last all these pages side by side. Don’t memorize the solution. Watch it work."
            onTimeUpdate={(event) => { const now = event.currentTarget.currentTime; setLine((LINES.findLast(([at]) => now >= at) ?? LINES[0])[1]) }}
            onEnded={() => setAsking(true)}
          />
          <div ref={card} className="hero-film__card" data-open={asking} inert={!asking}>
            <p>Want to see the full tour?</p>
            <button type="button" className="hero-film__watch" onClick={(event) => { event.stopPropagation(); onWatch() }}><WatchDemoLabel /></button>
          </div>
        </div>
      </div>
      <div className="hero-film__strip">
        <button type="button" className="hero-film__pause" aria-label={wanted ? 'Pause the film' : 'Play the film'} onClick={() => setWanted(!wanted)}>{wanted ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}</button>
        <p className="hero-film__line" aria-hidden>{asking ? '' : line}</p>
        <button type="button" className="hero-film__watch" onClick={onWatch}><WatchDemoLabel /></button>
      </div>
    </div>
  )
}
