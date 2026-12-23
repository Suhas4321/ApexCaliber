import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ApexCaliberLogo from '../components/ApexCaliberLogo'
import AccountMenu from '../components/AccountMenu'
import { BandsShaderBackground } from '../components/BandsShaderBackground'
import Film, { type FilmHandle, WatchDemoLabel } from '../components/landing/Film'
import { FillHeading } from '../components/landing/FillText'
import LoopDemo from '../components/landing/LoopDemo'
import OneIdea from '../components/landing/OneIdea'
import { clamp, mix, smooth, useScrollProgress, useStill } from '../components/landing/scroll'
import TrackRail from '../components/landing/TrackRail'
import { useAuth } from '../lib/auth'
import { signInPath } from '../lib/authNavigation'
import './LandingPage.css'

const signInUrl = '/sign-in?next=%2Fapp'

export default function LandingPage() {
  const { session } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const still = useStill()
  const hero = useRef<HTMLElement>(null)
  const film = useRef<HTMLDivElement>(null)
  const player = useRef<FilmHandle>(null)
  const [asked, setAsked] = useState(false)
  const destination = session ? '/home' : signInUrl

  useEffect(() => {
    document.title = 'ApexCaliber — Learn software engineering by seeing it work'
    return () => { document.title = 'ApexCaliber — Your learning workspace' }
  }, [])

  // The film leans back at first and stands up as the page scrolls.
  useScrollProgress(hero, (p) => {
    if (!film.current) return
    const up = smooth(clamp(p * 1.9))
    film.current.style.transform = still ? '' : `perspective(1800px) rotateX(${mix(16, 0, up)}deg) scale(${mix(0.9, 1, up)})`
  })

  const watch = () => {
    film.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
    if (player.current) player.current.playWithSound()
    else setAsked(true)
  }

  return <div className={still ? 'landing is-still' : 'landing'} id="top">
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <header className="landing-header">
      <div className="landing-header-inner">
        <Link to="/" aria-label="ApexCaliber home" className="landing-brand"><ApexCaliberLogo size="sm" /></Link>
        <nav aria-label="Main navigation" className={menuOpen ? 'landing-nav is-open' : 'landing-nav'}>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#tracks" onClick={() => setMenuOpen(false)}>Tracks</a>
          <Link to={destination} className="landing-nav-mobile-action" onClick={() => setMenuOpen(false)}>{session ? 'Open my journey' : 'Sign in'} <ArrowRight size={16} /></Link>
        </nav>
        <div className="landing-header-actions">
          <Link to={destination} className="landing-signin">{session ? 'My journey' : 'Sign in'} <ArrowUpRight size={15} /></Link>
          <Link to={destination} className="landing-button landing-button-small">Start learning</Link>
          {session && <AccountMenu className="landing-account" />}
        </div>
        <button className="landing-menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </header>

    <main id="landing-main">
      <section className="lp-hero" aria-labelledby="landing-title" ref={hero}>
        <div className="lp-bands" aria-hidden><BandsShaderBackground className="inset-0 h-full" /></div>
        <div className="lp-wrap">
          <h1 id="landing-title">Learn software engineering <span>by seeing it work.</span></h1>
          <p>Nine tracks, from your first loop to system design. Read the idea, run the code, and watch every line do its job.</p>
          <div className="lp-hero-actions">
            <Link className="landing-button" to={destination}>Start learning <ArrowRight size={18} aria-hidden /></Link>
            <button type="button" className="film-watch" onClick={watch}><WatchDemoLabel /></button>
          </div>
          <div className="lp-hero-film" ref={film}><Film ref={player} still={still} asked={asked} destination={destination} /></div>
        </div>
      </section>

      <LoopDemo still={still} />
      <TrackRail still={still} linkFor={(path) => (session ? path : signInPath(path))} />
      <OneIdea still={still} />
    </main>

    <div className="lp-end">
      <div className="lp-bands" aria-hidden><BandsShaderBackground className="inset-0 h-full" /></div>
      <section className="lp-wrap">
        <FillHeading still={still} text={'Stop memorizing.\nStart understanding.'} hot="Start understanding." />
        <Link className="landing-button" to={destination}>Start learning <ArrowRight size={18} aria-hidden /></Link>
      </section>
    </div>
    <footer className="lp-foot"><div className="lp-wrap">
      <ApexCaliberLogo size="sm" />
      <span>Learn software engineering by seeing it work.</span>
      <span>Illustrations in the app by <a href="https://storyset.com" target="_blank" rel="noreferrer">Storyset</a></span>
      <a href="#top">Back to top</a>
    </div></footer>
  </div>
}
