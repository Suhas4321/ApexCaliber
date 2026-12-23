import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import './HeroFilm.css'

const FILM = '/video/apexcaliber-short'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The product film (made in /video). Browsers only let a film start by itself without sound, so it loops muted and
 *  "Play with sound" starts it from the beginning with the voice, once. */
export default function HeroFilm() {
  const ref = useRef<HTMLVideoElement>(null)
  const [sound, setSound] = useState(false)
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
  }, [])

  const toggle = () => {
    const film = ref.current
    if (!film) return
    wanted.current = film.paused
    if (film.paused) void film.play().catch(() => undefined)
    else film.pause()
  }
  const switchSound = (on: boolean, play: boolean) => {
    const film = ref.current
    if (!film) return
    film.muted = !on
    setSound(on)
    if (on) film.currentTime = 0
    wanted.current = play
    if (play) void film.play().catch(() => undefined)
  }

  return (
    <div className="hero-film">
      <video
        ref={ref} src={`${FILM}.mp4`} width={1920} height={1080} poster={`${FILM}-poster.jpg`} preload="metadata" playsInline muted={!sound} loop={!sound}
        aria-label="ApexCaliber in 25 seconds: code runs line by line beside its picture, the learning tracks, a shop system built part by part, and an AI assistant that answers from documents and shows its source."
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => switchSound(false, !calm())}
      />
      <div className="hero-film__bar">
        <button type="button" onClick={toggle}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={() => switchSound(!sound, true)}>{sound ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}{sound ? 'Sound off' : 'Play with sound'}</button>
      </div>
    </div>
  )
}
