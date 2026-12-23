import { ArrowRight } from 'lucide-react'
import { type FocusEvent, useRef } from 'react'
import { Link } from 'react-router-dom'
import { FillText } from './FillText'
import { LANDING_TRACKS, LESSON_TOTAL, PROBLEMS_MORE_THAN } from './landingData'
import { between, clamp, mix, useScrollProgress } from './scroll'
import TrackArt from './TrackArt'

const FROM = 0.05
const TO = 0.96

/** Nine cards that travel sideways while the page scrolls down. When `still`, they are a plain grid. */
export default function TrackRail({ still, linkFor }: { still: boolean; linkFor: (path: string) => string }) {
  const section = useRef<HTMLElement>(null)
  const rail = useRef<HTMLUListElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const travel = () => Math.max(0, (rail.current?.scrollWidth ?? 0) - document.documentElement.clientWidth)

  useScrollProgress(section, (p) => {
    if (!rail.current || !heading.current) return
    heading.current.style.setProperty('--p', String(still ? 1 : between(p, 0, 0.14)))
    rail.current.style.transform = still ? '' : `translate3d(${-between(p, FROM, TO) * travel()}px, 0, 0)`
  })

  /** Tab can land on a card that is off the screen: scroll the page to where that card stands in the middle. */
  const showCard = (event: FocusEvent<HTMLAnchorElement>) => {
    if (still || !section.current || !event.currentTarget.matches(':focus-visible')) return
    const card = event.currentTarget.parentElement!
    const wanted = clamp((card.offsetLeft + card.offsetWidth / 2 - document.documentElement.clientWidth / 2) / Math.max(1, travel()))
    const top = section.current.getBoundingClientRect().top + window.scrollY
    const length = section.current.offsetHeight - (section.current.firstElementChild as HTMLElement).offsetHeight
    window.scrollTo({ top: top + mix(FROM, TO, wanted) * length })
  }

  return (
    <section className="lp-tracks" id="tracks" ref={section}>
      <div className="lp-pin lp-tracks-pin">
        <div className="lp-wrap lp-tracks-head">
          <h2 ref={heading}><FillText text="Nine tracks. One engineer." /></h2>
          <p>{LESSON_TOTAL} lessons and more than {PROBLEMS_MORE_THAN} practice problems.</p>
        </div>
        <ul className="lp-rail" ref={rail}>
          {LANDING_TRACKS.map((track) => (
            <li key={track.id}>
              <Link className="lp-card" to={linkFor(track.path)} onFocus={showCard}>
                <span className="lp-card-art"><TrackArt id={track.id} /></span>
                <h3>{track.name}</h3>
                <p>{track.what}</p>
                <span className="lp-card-foot">{track.lessons} lessons <ArrowRight size={16} aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
