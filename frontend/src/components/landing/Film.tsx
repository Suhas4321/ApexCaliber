import { Play } from 'lucide-react'
import { lazy, type Ref, Suspense } from 'react'
import './Film.css'

export const FILM = '/video/apexcaliber-demo'
export type FilmHandle = { playWithSound: () => void }

/** What the button in the hero says. The length is there so nobody clicks into something longer than they want. */
export const WatchDemoLabel = () => <><i aria-hidden><Play size={14} fill="currentColor" /></i>Watch demo <span>1:51</span></>

// The player is about 80 KB, so only this page loads it, and the text does not wait for it. If it cannot load, the browser's own player does the job.
const FilmPlayer = lazy(() => import('./FilmPlayer').catch(() => ({ default: PlainFilm })))
const PlainFilm = () => <div className="film__screen"><video className="film__player" src={`${FILM}.mp4`} poster={`${FILM}-poster.jpg`} controls preload="metadata" playsInline><track kind="captions" src={`${FILM}.vtt`} srcLang="en" label="English" /></video></div>

/** The green frame with the film in it. `asked`: "Watch demo" was pressed before the player was there. */
export default function Film(props: { ref: Ref<FilmHandle>; still: boolean; asked: boolean; destination: string }) {
  return (
    <div className="film">
      <Suspense fallback={<><div className="film__screen"><img className="film__player" src={`${FILM}-poster.jpg`} alt="" /></div><div className="film__strip" /></>}>
        <FilmPlayer {...props} />
      </Suspense>
    </div>
  )
}
