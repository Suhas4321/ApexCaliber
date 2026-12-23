import { createPlayer, orientationLockFeature } from '@videojs/react'
import { NeutralVideoSkin, Video, videoFeatures } from '@videojs/react/video'
import '@videojs/react/video/neutral-skin.css'
import { ArrowRight, Maximize, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { FILM, type FilmHandle } from './Film'

type FullscreenVideo = HTMLVideoElement & { webkitDisplayingFullscreen?: boolean; webkitExitFullscreen?: () => void }

// A phone turns the film sideways in full screen, where the browser allows it.
const { Player, usePlayer } = createPlayer({ features: [...videoFeatures, orientationLockFeature] })

/** The film about the app (made in /video), in the page. It starts by itself when it is seen: silent, because browsers
 *  block sound nobody asked for, with captions instead. "Play with sound" starts it again with its voice. */
export default function FilmPlayer({ ref, still, asked, destination }: { ref: Ref<FilmHandle>; still: boolean; asked: boolean; destination: string }) {
  const box = useRef<HTMLDivElement>(null) // the green frame's inside
  const film = useRef<HTMLVideoElement>(null)
  const start = useRef<HTMLAnchorElement>(null)
  // `silent`: it plays without sound because it started by itself, not because someone muted it.
  const [silent, setSilent] = useState(false)
  const [ended, setEnded] = useState(false)
  const [muted, setMuted] = useState(false)

  const captions = (on: boolean) => { const track = film.current?.textTracks[0]; if (track) track.mode = on ? 'showing' : 'disabled' }

  useEffect(() => {
    const video = film.current
    if (!video) return
    // The film stops when it leaves the screen, and only goes on by itself if it was stopped that way.
    let first = !still && !asked, resume = false
    const watch = new IntersectionObserver(([entry]) => {
      const away = document.fullscreenElement || document.pictureInPictureElement
      if (entry.intersectionRatio < 0.15) {
        if (!video.paused && !away) { resume = true; video.pause() }
      } else if (entry.intersectionRatio >= 0.5) {
        if (first && video.paused && video.currentTime === 0) {
          video.muted = true
          video.play().then(() => { setSilent(video.muted); captions(video.muted) }, () => { video.muted = false }) // refused (battery saver): the big play button stays, with sound
        } else if (resume) void video.play().catch(() => undefined)
        first = resume = false
      }
    }, { threshold: [0, 0.15, 0.5] })
    watch.observe(video)
    return () => watch.disconnect()
  }, [still, asked])

  const playWithSound = () => {
    const video = film.current
    if (!video) return
    // All inside the click: a browser refuses sound that comes later.
    video.muted = false
    if (video.volume === 0) video.volume = 1
    video.currentTime = 0
    captions(false)
    setSilent(false)
    setEnded(false)
    void video.play().catch(() => undefined)
    if (box.current?.contains(document.activeElement)) box.current.focus({ preventScroll: true })
  }
  useImperativeHandle(ref, () => ({ playWithSound }))
  // "Watch demo" was pressed while this player was still loading.
  useEffect(() => { if (asked) playWithSound() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async () => {
    // The next step is on the page, so leave full screen first (an iPhone has its own full screen).
    const video = film.current as FullscreenVideo | null
    const using = document.fullscreenElement || box.current?.contains(document.activeElement)
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined)
    else if (video?.webkitDisplayingFullscreen) video.webkitExitFullscreen?.()
    flushSync(() => setEnded(true))
    if (using) start.current?.focus({ preventScroll: true })
  }

  return (
    <div ref={box} tabIndex={-1} role="group" aria-label="Film: how ApexCaliber works, 1 minute 51 seconds" className="film__box">
      <Player poster={`${FILM}-poster.jpg`} orientationLockType="landscape">
        <div className="film__screen">
          <div inert={ended}>
            <NeutralVideoSkin className="film__player">
              <Video
                ref={film} src={`${FILM}.mp4`} preload="metadata" playsInline disableRemotePlayback aria-label="The ApexCaliber demo, with voice" onEnded={finish}
                onVolumeChange={(event) => { const off = event.currentTarget.muted || event.currentTarget.volume === 0; setMuted(off); if (!off) setSilent(false) }}
              >
                <track kind="captions" src={`${FILM}.vtt`} srcLang="en" label="English" />
              </Video>
            </NeutralVideoSkin>
          </div>
          {ended && (
            <div className="film__end">
              <p>Don’t memorize the solution.<br /><span>Watch it work.</span></p>
              <Link ref={start} className="landing-button" to={destination}>Start learning <ArrowRight size={18} aria-hidden /></Link>
              <button type="button" onClick={playWithSound}><RotateCcw size={16} aria-hidden /> {silent ? 'Watch with sound' : 'Watch again'}</button>
            </div>
          )}
        </div>
        {/* The two things people look for stand below the film, always in sight, and cover nothing. */}
        <div className="film__strip">
          {silent
            ? <button type="button" className="film__button is-main" onClick={playWithSound}><Volume2 size={18} aria-hidden /> Play with sound</button>
            : <button type="button" className="film__button" onClick={() => { if (film.current) { film.current.muted = !muted; if (muted && film.current.volume === 0) film.current.volume = 1 } }}>{muted ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />} {muted ? 'Unmute' : 'Mute'}</button>}
          <FullScreen onPress={() => { if (silent || ended) playWithSound() }} />
        </div>
      </Player>
    </div>
  )
}

/** Full screen for someone who wants to watch properly: a film that is still silent starts again with its voice. */
function FullScreen({ onPress }: { onPress: () => void }) {
  const player = usePlayer()
  return <button type="button" className="film__button" onClick={() => { onPress(); void player.requestFullscreen().catch(() => undefined) }}><Maximize size={17} aria-hidden /> Full screen</button>
}
