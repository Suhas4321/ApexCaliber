import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { WatchDemoLabel } from './DemoFilm'
import './HeroFilm.css'

/** What the voice says, for everyone who watches without sound. The times come from the film: video/src/data/loop-voice.json. */
const LINES: [number, string][] = [
  [0, 'See your code work, line by line.'], [5.9, 'Nine engineering tracks, all in one place.'], [9.2, 'Build a whole shop, part by part.'],
  [14.9, 'How does a database find one order?'], [17.2, 'How does one CPU run every program?'], [19.9, 'How does a message cross the world?'],
  [22.1, 'And how does AI answer you?'], [24.4, 'Nine tracks. One app.'], [26.3, 'Don’t memorize the solution. Watch it work.'],
]
const CARD_MS = 4000

/** The short film (made in /video). It plays by itself, silently, while it is on the screen; "Sound on" starts it again with its voice. At its end the window asks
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
  const [sound, setSound] = useState(false)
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

  const toggleSound = () => {
    const video = film.current
    if (!video) return
    setSound(!sound)
    if (sound) return
    // From the start, so the voice begins with its first words. Sound must start inside the click, or a browser refuses it.
    video.muted = false
    video.currentTime = 0
    setLine(LINES[0][1])
    setAsking(false)
    setWanted(true)
    void video.play().catch(() => setSound(false))
  }

  return (
    <div className="hero-film">
      {/* A click on the film opens the long one too; keyboards and screen readers use the buttons. */}
      <div className="hero-film__window" onClick={onWatch}>
        <div className="hero-film__title" aria-hidden><i /><i /><i /><span>ApexCaliber</span></div>
        <div className="hero-film__screen">
          <video
            ref={film} src={`${src}.mp4`} poster={`${src}-poster.jpg`} width={phone ? 1080 : 1920} height={phone ? 760 : 1000} preload="metadata" muted={!sound} playsInline
            aria-label="One flight over the app: code runs line by line beside its picture, all nine learning tracks, a shop system built part by part, lessons on databases, operating systems, networking and AI, and last all these pages side by side. Don’t memorize the solution. Watch it work."
            onTimeUpdate={(event) => { const now = event.currentTarget.currentTime; setLine((LINES.findLast(([at]) => now >= at) ?? LINES[0])[1]) }}
            // The voice is heard once; the next round is silent again.
            onEnded={() => { setAsking(true); setSound(false) }}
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
        <button type="button" className="hero-film__sound" onClick={toggleSound}>{sound ? <VolumeX size={17} aria-hidden /> : <Volume2 size={17} aria-hidden />}<span>{sound ? 'Sound off' : 'Sound on'}</span></button>
        <button type="button" className="hero-film__watch" onClick={onWatch}><WatchDemoLabel /></button>
      </div>
    </div>
  )
}
