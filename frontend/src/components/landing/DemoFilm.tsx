import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Play, RotateCcw, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import './DemoFilm.css'

const FILM = '/video/apexcaliber-demo'
const LENGTH = '1:51'

/** What every "Watch demo" button says. The length is there so nobody clicks into something longer than they want. */
export const WatchDemoLabel = () => <><i aria-hidden><Play size={14} fill="currentColor" /></i>Watch demo <span>{LENGTH}</span></>

type FullscreenVideo = HTMLVideoElement & { webkitDisplayingFullscreen?: boolean; webkitExitFullscreen?: () => void }

/** The long film with voice, over the page. It is only loaded when someone opens it. */
export default function DemoFilm({ open, onOpenChange, destination }: { open: boolean; onOpenChange: (open: boolean) => void; destination: string }) {
  const film = useRef<HTMLVideoElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const start = useRef<HTMLAnchorElement>(null)
  const [ended, setEnded] = useState(false)

  const finish = () => {
    // The next step is on the page, so leave full screen first (an iPhone has its own full screen).
    const video = film.current as FullscreenVideo | null
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    else if (video?.webkitDisplayingFullscreen) video.webkitExitFullscreen?.()
    setEnded(true)
    requestAnimationFrame(() => start.current?.focus({ preventScroll: true }))
  }
  const again = () => {
    setEnded(false)
    void film.current?.play().catch(() => undefined)
    film.current?.focus({ preventScroll: true })
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) setEnded(false); onOpenChange(next) }}>
      <Dialog.Portal>
        <Dialog.Overlay className="demo-film__shade" />
        <Dialog.Content
          className="demo-film" aria-describedby={undefined}
          onOpenAutoFocus={(event) => { event.preventDefault(); opener.current = document.activeElement as HTMLElement | null; film.current?.focus({ preventScroll: true }) }}
          onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus({ preventScroll: true }) }}
        >
          <div className="demo-film__head">
            <Dialog.Title>How ApexCaliber works <span>{LENGTH}</span></Dialog.Title>
            <Dialog.Close className="demo-film__close" aria-label="Close the demo"><X size={18} aria-hidden /></Dialog.Close>
          </div>
          <div className="demo-film__screen">
            <video ref={film} src={`${FILM}.mp4`} poster={`${FILM}-poster.jpg`} width={1920} height={1080} controls autoPlay playsInline inert={ended} onEnded={finish} aria-label="The ApexCaliber demo, with voice">
              <track kind="captions" src={`${FILM}.vtt`} srcLang="en" label="English" />
            </video>
            {ended && (
              <div className="demo-film__end">
                <p>Don’t memorize the solution.<br /><span>Watch it work.</span></p>
                <Link ref={start} className="landing-button" to={destination}>Start learning <ArrowRight size={18} aria-hidden /></Link>
                <button type="button" onClick={again}><RotateCcw size={16} aria-hidden /> Watch again</button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
