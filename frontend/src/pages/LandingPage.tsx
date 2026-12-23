import { ArrowRight, ArrowUpRight, Check, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ApexCaliberLogo from '../components/ApexCaliberLogo'
import AccountMenu from '../components/AccountMenu'
import { BandsShaderBackground } from '../components/BandsShaderBackground'
import DemoFilm, { WatchDemoLabel } from '../components/landing/DemoFilm'
import HeroFilm from '../components/landing/HeroFilm'
import { MethodScrollStack } from '../components/landing/MethodScrollStack'
import { TracksMagicBento } from '../components/landing/TracksMagicBento'
import { WorkspaceStageshow } from '../components/landing/WorkspaceStageshow'
import { useAuth } from '../lib/auth'
import { signInPath } from '../lib/authNavigation'
import './LandingPage.css'

const signInUrl = '/sign-in?next=%2Fapp'

const tracks = [
  { index: '01', title: 'Data structures & algorithms', detail: 'Patterns, problems, and code practice', path: '/home' },
  { index: '02', title: 'Python & data', detail: 'Language fundamentals to data tools', path: '/tracks/python_data' },
  { index: '03', title: 'SQL & databases', detail: 'Tables, queries, and storage', path: '/tracks/sql_dbms' },
  { index: '04', title: 'Operating systems', detail: 'Processes, threads, and coordination', path: '/tracks/os_concurrency' },
  { index: '05', title: 'Backend & APIs', detail: 'Requests, responses, and services', path: '/tracks/backend_apis' },
  { index: '06', title: 'Computer networks', detail: 'From DNS to the packets underneath', path: '/tracks/computer_networking' },
  { index: '07', title: 'AI & retrieval', detail: 'Models, embeddings, and applications', path: '/tracks/ai_resume' },
  { index: '08', title: 'System design', detail: 'Build a service, then make it scale', path: '/tracks/system-design' },
]

export default function LandingPage() {
  const { session } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const destination = session ? '/home' : signInUrl

  useEffect(() => {
    document.title = 'ApexCaliber — Learn engineering by building the answer'
    return () => { document.title = 'ApexCaliber — Your learning workspace' }
  }, [])

  return <div className="landing">
    <a className="landing-skip" href="#landing-main">Skip to content</a>
    <header className="landing-header">
      <div className="w-full px-4 sm:px-6 landing-header-inner">
        <Link to="/" aria-label="ApexCaliber home" className="landing-brand"><ApexCaliberLogo size="md" /></Link>
        <nav aria-label="Main navigation" className={menuOpen ? 'landing-nav is-open' : 'landing-nav'}>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#tracks" onClick={() => setMenuOpen(false)}>Learning tracks</a>
          <a href="#practice" onClick={() => setMenuOpen(false)}>Inside the workspace</a>
          <Link to={destination} className="landing-nav-mobile-action" onClick={() => setMenuOpen(false)}>{session ? 'Open my journey' : 'Sign in'} <ArrowRight size={16} /></Link>
        </nav>
        <div className="landing-header-actions">
          <Link to={destination} className="landing-signin">{session ? 'My journey' : 'Sign in'} <ArrowUpRight size={15} /></Link>
          <Link to={destination} className="landing-button landing-button-small">Start learning <ArrowRight size={16} /></Link>
          {session && <AccountMenu className="landing-account" />}
        </div>
        <button className="landing-menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </header>

    <main id="landing-main">
      <section className="landing-hero relative w-full" aria-labelledby="landing-title">
        <BandsShaderBackground className="-top-[77px] h-[calc(75%+77px)]" />
        <div className="landing-container relative z-[1] flex flex-col items-center">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow"><span className="landing-eyebrow-line" /> STRUCTURED ENGINEERING STUDIO</p>
            <h1 id="landing-title">Engineering fundamentals,<br /><span>traced line by line.</span></h1>
            <p className="landing-hero-description">Built for engineering students and graduates who want working intuition, not memorized templates. Start from first principles, inspect live state changes, and verify every solution in code.</p>
            <div className="landing-hero-actions">
              <Link className="landing-button" to={destination}>Start your journey <ArrowRight size={18} /></Link>
              <button type="button" className="hero-film__watch is-square" onClick={() => setDemoOpen(true)}><WatchDemoLabel /></button>
            </div>
            <div className="landing-hero-footnote"><span className="landing-footnote-mark"><Check size={13} /></span> Built for the step between “I read it” and “I can solve it.”</div>
          </div>

          <div className="landing-demo-wrap">
            <HeroFilm held={demoOpen} onWatch={() => setDemoOpen(true)} />
          </div>
        </div>
      </section>

      <MethodScrollStack destination={destination} />

      <TracksMagicBento tracks={tracks} hasSession={Boolean(session)} signInPath={signInPath} />

      <WorkspaceStageshow destination={destination} />

      <section className="landing-close landing-container"><p className="landing-eyebrow">YOUR NEXT STEP</p><h2>Start small.<br /><span>Build real confidence.</span></h2><p>One concept, one trace, one solved problem at a time.</p><Link className="landing-button" to={destination}>Start learning <ArrowRight size={18} /></Link></section>
    </main>
    <DemoFilm open={demoOpen} onOpenChange={setDemoOpen} destination={destination} />
    <footer className="landing-footer"><div className="landing-container"><ApexCaliberLogo size="sm" /><span>Learn from first principles. Practice toward the interview.</span><span>Illustrations by <a href="https://storyset.com" target="_blank" rel="noreferrer">Storyset</a></span><a href="#landing-main">Back to top ↑</a></div></footer>
  </div>
}
