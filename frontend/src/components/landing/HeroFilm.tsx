import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import './HeroFilm.css'

const FILM = '/video/apexcaliber-short'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The product film (made in /video). Silent and looping; "Play with sound" switches to the version with a voice, once. */
export default function HeroFilm() {
  const ref = useRef<HTMLVideoElement>(null)
  const [voice, setVoice] = useState(false)
  const [playing, setPlaying] = useState(false)
  // Someone who asked for less motion, or who pressed pause, starts the film themselves.
  const wanted = useRef(!calm())

  // Plays while it is on the screen, rests when it is scrolled away.
  useEffect(() => {
    const film = ref.current
    if (!film) return
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) film.pause()
      else if (wanted.current) void film.play().catch(() => undefined)
    }, { threshold: 0.25 })
    watch.observe(film)
    return () => watch.disconnect()
  }, [voice])

  const toggle = () => {
    const film = ref.current
    if (!film) return
    wanted.current = film.paused
    if (film.paused) void film.play().catch(() => undefined)
    else film.pause()
  }
  const switchVoice = () => { wanted.current = true; setVoice(!voice) }

  return (
    <div className="hero-film">
      <video
        key={voice ? 'voice' : 'silent'} ref={ref} src={`${FILM}${voice ? '-voice' : ''}.mp4`} width={1920} height={1080} poster={`${FILM}-poster.jpg`} preload="metadata" playsInline muted={!voice} loop={!voice}
        aria-label="ApexCaliber in 25 seconds: code runs line by line beside its picture, the learning tracks, a shop system built part by part, and a lesson on how AI reads a word."
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { wanted.current = !calm(); setVoice(false) }}
      />
      <div className="hero-film__bar">
        <button type="button" onClick={toggle}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={switchVoice}>{voice ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}{voice ? 'Sound off' : 'Play with sound'}</button>
      </div>
    </div>
  )
}
