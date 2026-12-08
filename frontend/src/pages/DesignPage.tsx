/**
 * /design: internal design-system specimen (UI-1, docs/ui/UI_UX_PLAN.md § 4 and § 10).
 *
 * Direction: Route Map in the brand green (owner, 8 Dec 2026). Tracks are lines, lessons are stations.
 * Shell follows the inset dashboard pattern (sidebar on the page ground, content in a raised panel with
 * its own header). Sidebar toggles from the header button, ⌘/Ctrl+B, or the sidebar's edge rail.
 * Account lives top right: hover or focus shows a short card, click opens the profile page.
 * State lives in the URL (?view=home|track|profile, ?mode=dark). All numbers are sample data for one
 * imagined learner, not product metrics.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { MotionConfig } from 'motion/react'
import {
  ArrowRight, Award, BarChart3, BookOpen, Check, ChevronRight, Code2, Flame, Home, Loader2, Lock, LogOut, Menu, Moon,
  PanelLeft, ScanSearch, Search, Settings, Shapes, Sun, Terminal, User, X,
} from 'lucide-react'
import '@fontsource-variable/schibsted-grotesk'
import '../design/tokens.css'
import ApexCaliberLogo from '../components/ApexCaliberLogo'
import { Nav, useNav, type View } from '../design/nav'

const LessonPage = lazy(() => import('./DesignLesson'))
const ComponentsPage = lazy(() => import('./DesignComponents'))

type Mode = 'light' | 'dark'

/* ─────────────────────────────── sample data ─────────────────────────────── */

// One imagined learner: finished most of Python, now starting DSA.
const TRACKS: { id: string; name: string; short: string; done: number; total: number; next: string }[] = [
  { id: 'dsa', name: 'DSA', short: 'DSA', done: 3, total: 52, next: 'Strings, split and join' },
  { id: 'python', name: 'Python', short: 'Python', done: 6, total: 10, next: 'Classes and dataclasses' },
  { id: 'databases', name: 'Databases & SQL', short: 'SQL', done: 4, total: 9, next: 'Indexes and slow queries' },
  { id: 'os', name: 'OS & Linux', short: 'OS', done: 3, total: 10, next: 'Processes and threads' },
  { id: 'networking', name: 'Networking', short: 'Network', done: 2, total: 5, next: 'What a DNS lookup does' },
  { id: 'backend', name: 'Backend & APIs', short: 'Backend', done: 2, total: 6, next: 'Designing a REST resource' },
  { id: 'infra', name: 'Infrastructure', short: 'Infra', done: 0, total: 4, next: 'Containers from first principles' },
  { id: 'genai', name: 'GenAI', short: 'GenAI', done: 2, total: 12, next: 'Embeddings in plain words' },
  { id: 'system-design', name: 'System Design', short: 'Sys design', done: 1, total: 27, next: 'Caching and where it lives' },
]
const LESSONS_DONE = TRACKS.reduce((n, t) => n + t.done, 0)
const LESSONS_TOTAL = TRACKS.reduce((n, t) => n + t.total, 0)

// DSA modules (UI_UX_PLAN § 8.3 puts Python for DSA first). Every module is a station on the DSA line.
const DSA_MODULES = [
  'Python for DSA', 'Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Stack', 'Binary Search',
  'Linked Lists', 'Trees', 'Heaps', 'Backtracking', 'Graphs', 'Greedy & Intervals', 'Dynamic Programming',
]

type LessonState = 'done' | 'current' | 'next' | 'locked'
const LESSONS: { n: number; title: string; summary: string; mins: number; state: LessonState; first?: string }[] = [
  { n: 1, title: 'Running Python, variables and types', summary: 'Run a file, name values, debug with print.', mins: 12, state: 'done' },
  { n: 2, title: 'Conditions, loops and functions', summary: 'if, for, range, and returning a value.', mins: 15, state: 'done' },
  { n: 3, title: 'Lists and what each operation costs', summary: 'Indexing, slicing, append versus insert.', mins: 18, state: 'done' },
  { n: 4, title: 'Strings, split and join', summary: 'Why strings never change, and building them fast.', mins: 14, state: 'current' },
  { n: 5, title: 'Dicts and sets: why in is fast', summary: 'Hashing in plain words, counting, lookups.', mins: 20, state: 'next' },
  { n: 6, title: 'Tuples, unpacking, enumerate and zip', summary: 'Loop over pairs without index bugs.', mins: 12, state: 'locked', first: 'Dicts and sets' },
]

// Lessons started but not finished: the "continue" row. Thumbnails are concept diagrams, not stock photos.
const IN_PROGRESS: { track: string; where: string; title: string; step: number; steps: number; left: number; thumb: 'split' | 'btree' | 'threads' }[] = [
  { track: 'dsa', where: 'Python for DSA · Lesson 4', title: 'Strings, split and join', step: 3, steps: 7, left: 8, thumb: 'split' },
  { track: 'databases', where: 'Indexes · Lesson 5', title: 'Indexes and slow queries', step: 2, steps: 6, left: 12, thumb: 'btree' },
  { track: 'os', where: 'Processes · Lesson 4', title: 'Processes and threads', step: 1, steps: 5, left: 15, thumb: 'threads' },
]

// Minutes studied, last 7 days ending today (Tuesday). Five days in a row: the 5-day streak.
const WEEK: [string, number][] = [['Wed', 20], ['Thu', 0], ['Fri', 35], ['Sat', 45], ['Sun', 30], ['Mon', 25], ['Tue', 40]]

const RANK = { name: 'Junior II', next: 'Junior III', points: 360, needed: 500 }

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)

/* ─────────────────────────────── routing (URL only) ─────────────────────────────── */

export default function DesignPage() {
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('mode') === 'dark' ? 'dark' : 'light'
  const v = params.get('view')
  const view: View = v === 'track' || v === 'lesson' || v === 'profile' || v === 'components' ? v : 'home'
  const to = (next: View) => { const p = new URLSearchParams(params); p.set('view', next); return `?${p}` }
  const toggleMode = () => setParams((p) => { p.set('mode', mode === 'dark' ? 'light' : 'dark'); return p }, { replace: true })
  const [rail, setRail] = useState(view === 'lesson')
  const [focus, setFocus] = useState(false)
  // Lessons get the room: the app sidebar folds to its icon rail there, and focus mode ends on leaving.
  // Adjusted during render when the view changes (React's recommended alternative to an effect).
  const [shownView, setShownView] = useState(view)
  if (shownView !== view) {
    setShownView(view)
    setRail(view === 'lesson')
    if (view !== 'lesson') setFocus(false)
  }
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => { document.title = 'Design system · Route Map' }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [view])

  // ⌘B / Ctrl+B toggles the sidebar, as in most modern app shells. Instant: keyboard actions never animate.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'b' && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); setRail((r) => !r) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <MotionConfig reducedMotion="user">
    <Nav.Provider value={{ view, to, focus, setFocus }}>
      <div ref={rootRef} data-ds data-mode={mode} className="min-h-screen lg:flex" style={{ background: 'var(--ds-bg)' }}>
        {/* Desktop: sidebar on the page ground; collapses to an icon rail. */}
        <aside className={`${focus ? 'hidden' : 'hidden lg:block'} relative sticky top-0 h-screen shrink-0`} style={{ width: rail ? 64 : 268 }}>
          <div className="ds-scroll-quiet h-full overflow-y-auto overflow-x-hidden">
            <Sidebar rail={rail} />
          </div>
          {/* Edge rail: click the sidebar's edge to collapse/expand (shadcn SidebarRail pattern). */}
          <button
            onClick={() => setRail(!rail)}
            aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
            title={`${rail ? 'Expand' : 'Collapse'} sidebar (${isMac ? '⌘' : 'Ctrl+'}B)`}
            tabIndex={-1}
            className="ds-edge-rail absolute inset-y-0 -right-2 w-4 cursor-ew-resize"
          />
        </aside>

        <div className="flex-1 min-w-0 lg:py-2 lg:pr-2">
          {/* Inset content panel: owns the header, so the top of every page has context and actions. */}
          <div className={`min-h-screen lg:min-h-[calc(100vh-16px)] ${focus ? 'lg:ml-2' : ''} lg:rounded-[var(--ds-radius-l)] lg:border`} style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)' }}>
            <Header container={rootRef} mode={mode} onMode={toggleMode} rail={rail} onRail={() => setRail(!rail)} />
            <main className="px-4 sm:px-8 pb-24">
              {view === 'home' && <HomePage />}
              {view === 'track' && <TrackPage />}
              {view === 'lesson' && <Suspense fallback={null}><LessonPage /></Suspense>}
              {view === 'profile' && <ProfilePage />}
              {view === 'components' && <Suspense fallback={null}><ComponentsPage /></Suspense>}

              {view === 'home' && (
                <div className="mx-auto max-w-[1320px] mt-20 pt-2 border-t" style={{ borderColor: 'var(--ds-line)' }}>
                  <Section title="Controls"><Controls /></Section>
                  <Section title="Contrast check (computed live from this theme)"><ContrastReport mode={mode} /></Section>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>
    </Nav.Provider>
    </MotionConfig>
  )
}

/* ─────────────────────────────── header ─────────────────────────────── */

function Header({ container, mode, onMode, rail, onRail }: {
  container: React.RefObject<HTMLDivElement | null>; mode: Mode; onMode: () => void; rail: boolean; onRail: () => void
}) {
  const { view, to, focus } = useNav()
  const [drawer, setDrawer] = useState(false)
  const iconBtn = 'ds-btn ds-btn--ghost ds-btn--s !px-2'
  const sep = <ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden />
  return (
    <header className="sticky top-0 z-20 h-14 px-3 sm:px-4 flex items-center gap-2 border-b lg:rounded-t-[var(--ds-radius-l)]"
      style={{ borderColor: 'var(--ds-line)', background: 'color-mix(in srgb, var(--ds-surface) 92%, transparent)', backdropFilter: 'saturate(1.4) blur(8px)' }}>
      {/* Desktop: toggle the sidebar. Mobile: open the drawer (Radix Dialog, AGENTS.md invariant 4). */}
      <button className={`${iconBtn} hidden ${focus ? '' : 'lg:inline-flex'}`} onClick={onRail} aria-expanded={!rail} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
        title={`Toggle sidebar (${isMac ? '⌘' : 'Ctrl+'}B)`} style={{ color: 'var(--ds-text-2)' }}>
        <PanelLeft size={18} aria-hidden />
      </button>
      <Dialog.Root open={drawer} onOpenChange={setDrawer}>
        <Dialog.Trigger className={`${iconBtn} lg:hidden`} aria-label="Open navigation" style={{ color: 'var(--ds-text)' }}>
          <Menu size={20} aria-hidden />
        </Dialog.Trigger>
        <Dialog.Portal container={container.current}>
          <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
          <Dialog.Content aria-describedby={undefined} className="ds-scroll-quiet fixed inset-y-0 left-0 z-50 w-[288px] max-w-[85vw] overflow-y-auto"
            style={{ background: 'var(--ds-bg)', boxShadow: 'var(--ds-shadow-overlay)' }}>
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Close className={`${iconBtn} absolute right-3 top-3`} aria-label="Close navigation" style={{ color: 'var(--ds-text-2)' }}>
              <X size={18} aria-hidden />
            </Dialog.Close>
            <Sidebar rail={false} onNavigate={() => setDrawer(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <span className={`hidden ${focus ? '' : 'lg:block'} h-5 w-px mx-1`} style={{ background: 'var(--ds-line)' }} aria-hidden />
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-1 text-[14px] min-w-0">
          {view === 'home' && <li className="font-[600]" aria-current="page">Home</li>}
          {view === 'profile' && <li className="font-[600]" aria-current="page">Profile</li>}
          {view === 'components' && <li className="font-[600]" aria-current="page">Components</li>}
          {view === 'track' && <>
            <li className="hidden sm:flex items-center gap-1"><Link to={to('home')} className="ds-tap no-underline" style={{ color: 'var(--ds-text-2)' }}>Tracks</Link>{sep}</li>
            <li className="flex items-center gap-1"><Link to={to('track')} className="ds-tap no-underline flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}><span className="ds-line-bullet !size-2.5" style={{ background: 'var(--ds-track-dsa)' }} aria-hidden />DSA</Link>{sep}</li>
            <li className="truncate font-[600]" aria-current="page">Python for DSA</li>
          </>}
          {view === 'lesson' && <>
            <li className="hidden sm:flex items-center gap-1"><Link to={to('home')} className="ds-tap no-underline" style={{ color: 'var(--ds-text-2)' }}>Tracks</Link>{sep}</li>
            <li className="hidden sm:flex items-center gap-1"><Link to={to('lesson')} className="ds-tap no-underline flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}><span className="ds-line-bullet !size-2.5" style={{ background: 'var(--ds-track-system-design)' }} aria-hidden />System Design</Link>{sep}</li>
            <li className="truncate font-[600]" aria-current="page">Caching and where it lives</li>
          </>}
        </ol>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button className="ds-btn ds-btn--secondary ds-btn--s hidden md:inline-flex w-[240px] justify-start whitespace-nowrap" style={{ color: 'var(--ds-text-3)', borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
          <Search size={15} aria-hidden /> Search…
          <kbd className="ml-auto text-[12px] font-[inherit] px-1.5 rounded border" style={{ borderColor: 'var(--ds-line)' }}>{isMac ? '⌘' : 'Ctrl '}K</kbd>
        </button>
        <button className={`${iconBtn} md:hidden`} aria-label="Search" style={{ color: 'var(--ds-text-2)' }}><Search size={18} aria-hidden /></button>
        <span className="ds-badge hidden sm:inline-flex" title="5-day streak"><Flame size={14} style={{ color: 'var(--ds-warning)' }} aria-hidden /> <span className="ds-num">5</span></span>
        <button className={iconBtn} onClick={onMode} style={{ color: 'var(--ds-text-2)' }} aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {mode === 'dark' ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
        </button>
        <AccountMenu />
      </div>
    </header>
  )
}

function Avatar({ size = 32 }: { size?: number }) {
  return (
    <span className="grid place-items-center rounded-full font-[700] shrink-0" aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42, background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }}>S</span>
  )
}

/**
 * Account, top right. Mouse hover (after a short intent delay) or keyboard focus shows a short card;
 * click opens the profile page. Touch skips the hover card and goes straight to the page.
 */
function AccountMenu() {
  const { to } = useNav()
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const later = (next: boolean, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(next), ms) }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const pct = Math.round((RANK.points / RANK.needed) * 100)
  const link = 'ds-row-link flex items-center gap-2.5 px-2.5 h-9 rounded-[var(--ds-radius-s)] no-underline text-[14px]'

  return (
    <div className="relative"
      onPointerEnter={(e) => e.pointerType === 'mouse' && later(true, 180)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && later(false, 120)}
      // Keyboard focus opens the card; focus from a mouse click does not (the click navigates).
      onFocus={(e) => { if ((e.target as HTMLElement).matches(':focus-visible')) later(true, 0) }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) later(false, 0) }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      <Link to={to('profile')} onClick={() => setOpen(false)} className="grid place-items-center size-9 rounded-full no-underline" aria-label="Your profile, Suhas">
        <Avatar size={30} />
      </Link>

      {/* pt-2 is an invisible bridge so the pointer can travel from the avatar into the card. */}
      <div className="ds-pop absolute right-0 top-full pt-2 w-[280px]" data-open={open}>
        <div className="rounded-[var(--ds-radius-m)] border p-2" style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <div className="flex items-center gap-3 px-2 pt-2 pb-3">
            <Avatar size={40} />
            <span className="grid leading-tight min-w-0">
              <span className="font-[650] text-[15px] truncate">Suhas</span>
              <span className="text-[13px] truncate" style={{ color: 'var(--ds-text-2)' }}>{RANK.name} · 5-day streak</span>
            </span>
          </div>
          <div className="px-2 pb-3">
            <div className="flex justify-between text-[12.5px] mb-1.5" style={{ color: 'var(--ds-text-2)' }}>
              <span>To {RANK.next}</span><span className="ds-num">{RANK.points} / {RANK.needed}</span>
            </div>
            <span className="ds-progress block" role="progressbar" aria-valuenow={RANK.points} aria-valuemin={0} aria-valuemax={RANK.needed} aria-label={`Points to ${RANK.next}`}>
              <span style={{ transform: `scaleX(${pct / 100})` }} />
            </span>
          </div>
          <div className="border-t pt-1.5 grid" style={{ borderColor: 'var(--ds-line)' }}>
            <Link to={to('profile')} onClick={() => setOpen(false)} className={link} style={{ color: 'var(--ds-text)' }}><User size={16} aria-hidden /> View profile</Link>
            <a href="#top" className={link} style={{ color: 'var(--ds-text)' }}><Settings size={16} aria-hidden /> Settings</a>
            <a href="#top" className={link} style={{ color: 'var(--ds-text-2)' }}><LogOut size={16} aria-hidden /> Sign out</a>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────── sidebar ─────────────────────────────── */

function Sidebar({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const { view, to } = useNav()
  const item = (icon: ReactNode, label: string, opts: { current?: boolean; after?: ReactNode; href?: string } = {}) => (
    <Link to={opts.href ?? '#top'} onClick={onNavigate} className={`ds-nav-item ${rail ? 'justify-center !px-0' : ''}`} aria-current={opts.current ? 'page' : undefined}
      title={rail ? label : undefined} aria-label={rail ? label : undefined}>
      <span className="grid place-items-center size-5 shrink-0" aria-hidden>{icon}</span>
      {!rail && <span className="truncate">{label}</span>}
      {!rail && opts.after}
    </Link>
  )
  const group = (label: string) => rail ? <hr className="my-3 mx-3" style={{ borderColor: 'var(--ds-line)' }} /> : <p className="ds-nav-group">{label}</p>

  return (
    <div className="flex flex-col min-h-full px-3 pb-6">
      <Link to={to('home')} aria-label="ApexCaliber home" onClick={onNavigate} className={`flex items-center h-14 no-underline ${rail ? 'justify-center' : 'pl-1'}`}>
        <ApexCaliberLogo size="sm" showText={!rail} />
      </Link>

      <nav aria-label="Main" className="grid gap-0.5">
        {item(<Home size={18} />, 'Home', { current: view === 'home', href: to('home') })}
        {item(<Code2 size={18} />, 'Practice')}
        {item(<BarChart3 size={18} />, 'Progress')}

        {group('Tracks')}
        {TRACKS.map((t) => {
          const open = (t.id === 'dsa' && view === 'track') || (t.id === 'system-design' && view === 'lesson')
          return (
            <div key={t.id}>
              {item(
                <span className="ds-line-bullet" style={{ background: `var(--ds-track-${t.id})`, ...(open && rail ? { outline: '2px solid var(--ds-text)', outlineOffset: 2 } : {}) }} />,
                t.name,
                { current: open, href: t.id === 'dsa' ? to('track') : t.id === 'system-design' ? to('lesson') : undefined, after: <span className="ml-auto ds-num text-[13px]" style={{ color: 'var(--ds-text-3)' }}>{t.done}/{t.total}</span> },
              )}
              {open && !rail && t.id === 'dsa' && <ModuleStations />}
            </div>
          )
        })}

        {group('Tools')}
        {item(<ScanSearch size={18} />, 'Pattern finder')}
        {item(<BookOpen size={18} />, 'Cheat sheets')}
        {item(<Terminal size={18} />, 'Sandbox')}

        {group('Design system')}
        {item(<Shapes size={18} />, 'Components', { current: view === 'components', href: to('components') })}

        {group('Private')}
        {item(<Lock size={16} />, 'Resume Grill', { after: <span className="ml-auto text-[12px]" style={{ color: 'var(--ds-text-3)' }}>Only you</span> })}
      </nav>
    </div>
  )
}

/** The open track's modules as stations on its line: every module visible. */
function ModuleStations() {
  const currentIdx = 0
  return (
    <ol className="relative ml-[18px] my-1 pl-5" aria-label="DSA modules">
      <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] -translate-x-1/2 rounded-full" style={{ background: 'var(--ds-line-strong)' }} />
      {DSA_MODULES.map((m, i) => (
        <li key={m} className="relative">
          <span aria-hidden className="absolute -left-5 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{
            width: i === currentIdx ? 13 : 9, height: i === currentIdx ? 13 : 9,
            background: 'var(--ds-bg)', border: `${i === currentIdx ? 3 : 2}px solid ${i === currentIdx ? 'var(--ds-track-dsa)' : 'var(--ds-line-strong)'}`,
          }} />
          <a href="#top" className="ds-station-link block py-[5px] text-[13.5px] leading-snug no-underline rounded-[var(--ds-radius-s)] px-1.5"
            aria-current={i === currentIdx ? 'location' : undefined}
            style={{ color: i === currentIdx ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: i === currentIdx ? 650 : 450 }}>
            {m}
          </a>
        </li>
      ))}
    </ol>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="ds-display text-[22px] font-[650] mb-5">{title}</h2>
      {children}
    </section>
  )
}

/* ─────────────────────────────── home ─────────────────────────────── */

function HomePage() {
  return (
    <div className="mx-auto max-w-[1320px]">
      <div className="pt-8 sm:pt-10">
        <h1 className="ds-display text-[30px] sm:text-[34px] leading-[1.1] font-[650]">Welcome back, Suhas</h1>
        <p className="mt-2 text-[16px]" style={{ color: 'var(--ds-text-2)' }}>
          5 days in a row. Three lessons are waiting where you left them.
        </p>
      </div>

      <ContinueRow />

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Overview />
        <LastSevenDays />
      </div>

      <TrackBoard />
    </div>
  )
}

/** Lessons in progress, each with a concept thumbnail so you recognise the topic at a glance. */
function ContinueRow() {
  const { to } = useNav()
  return (
    <section className="mt-8" aria-labelledby="continue-h">
      <h2 id="continue-h" className="ds-display text-[20px] font-[650] mb-4">Continue learning</h2>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        {IN_PROGRESS.map((l, i) => {
          const track = TRACKS.find((t) => t.id === l.track)!
          const first = i === 0
          return (
            <li key={l.title} className={first ? 'md:col-span-2 lg:col-span-1' : ''}>
              <Link to={first ? to('track') : '#top'} className="ds-card-link group grid content-start h-full rounded-[var(--ds-radius-l)] border p-2 no-underline"
                style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)', background: 'var(--ds-surface)' }}>
                <Thumb kind={l.thumb} track={l.track} />
                <div className="px-2 pt-3.5 pb-2 grid gap-1">
                  <span className="flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                    <span className="ds-line-bullet !size-2.5" style={{ background: `var(--ds-track-${track.id})` }} aria-hidden />
                    {track.name} · {l.where}
                  </span>
                  <span className="font-[650] text-[17px] leading-snug">{l.title}</span>
                  <span className="mt-2.5 flex items-center gap-3">
                    <span className="ds-progress flex-1" role="progressbar" aria-valuenow={l.step} aria-valuemin={0} aria-valuemax={l.steps} aria-label={`${l.title}: step ${l.step} of ${l.steps}`}>
                      <span style={{ transform: `scaleX(${l.step / l.steps})` }} />
                    </span>
                    <span className="ds-num text-[13px] whitespace-nowrap" style={{ color: 'var(--ds-text-3)' }}>{l.left} min left</span>
                  </span>
                  {first && (
                    <span className="ds-btn ds-btn--primary mt-3 justify-self-start">Continue <ArrowRight size={16} aria-hidden /></span>
                  )}
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Lesson covers: one bold, simple motif per topic on a soft tint of the track colour.
 * Same height on every card, few shapes, almost no text: recognisable at a glance in both themes.
 */
function Thumb({ kind, track }: { kind: 'split' | 'btree' | 'threads'; track: string }) {
  const c = `var(--ds-track-${track})`
  const soft = `color-mix(in srgb, ${c} 22%, var(--ds-surface))`
  const paper = 'var(--ds-surface)'
  return (
    <div className="h-[168px] rounded-[var(--ds-radius-m)] grid place-items-center overflow-hidden" aria-hidden
      style={{ background: `color-mix(in srgb, ${c} 11%, var(--ds-surface))` }}>
      <svg viewBox="0 0 240 120" className="h-[120px] w-auto">
        {kind === 'split' && (
          <g>
            {/* One string, cut into three pieces. */}
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${18 + i * 72} 34)`}>
                <rect width="60" height="52" rx="14" fill={c} />
                <text x="30" y="34" textAnchor="middle" fontSize="22" fontWeight="650" fill={paper} style={{ fontFamily: 'var(--ds-font-mono)' }}>
                  {['a', 'b', 'c'][i]}
                </text>
              </g>
            ))}
            {[0, 1].map((i) => <rect key={i} x={84 + i * 72} y="28" width="2" height="64" rx="1" fill={c} opacity="0.45" />)}
          </g>
        )}
        {kind === 'btree' && (
          <g strokeLinecap="round">
            {/* Root and three children; the highlighted path is the lookup. */}
            <path d="M120 34 L52 86 M120 34 L188 86" stroke={soft} strokeWidth="5" />
            <path d="M120 34 L120 86" stroke={c} strokeWidth="5" />
            <rect x="92" y="14" width="56" height="34" rx="11" fill={c} />
            <rect x="24" y="72" width="56" height="34" rx="11" fill={soft} />
            <rect x="92" y="72" width="56" height="34" rx="11" fill={c} />
            <rect x="160" y="72" width="56" height="34" rx="11" fill={soft} />
          </g>
        )}
        {kind === 'threads' && (
          <g>
            {/* One process, three threads taking turns. */}
            <rect x="14" y="10" width="212" height="100" rx="18" fill="none" stroke={c} strokeWidth="3" opacity="0.5" />
            {[[30, 70, 130, 60], [72, 54, 190, 22], [40, 26, 150, 56]].map(([x1, w1, x2, w2], i) => (
              <g key={i}>
                <rect x="30" y={30 + i * 26} width="180" height="10" rx="5" fill={soft} />
                <rect x={x1} y={30 + i * 26} width={w1} height="10" rx="5" fill={c} />
                <rect x={x2} y={30 + i * 26} width={w2} height="10" rx="5" fill={c} />
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  )
}

/** Overall progress plus the "skill shape": how far along each of the nine tracks you are. */
function Overview() {
  const pct = Math.round((LESSONS_DONE / LESSONS_TOTAL) * 100)
  const stats: [string, string][] = [
    ['Lessons done', `${LESSONS_DONE} of ${LESSONS_TOTAL}`],
    ['Practice solved', '14 of 116'],
    ['Study time this month', fmtMins(560)],
    ['Longest streak', '9 days'],
  ]
  return (
    <section className="ds-panel p-5 sm:p-6" aria-labelledby="overview-h">
      <h2 id="overview-h" className="ds-display text-[20px] font-[650]">Learning overview</h2>
      <div className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.25fr)] sm:items-center">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="ds-display ds-num text-[44px] leading-none font-[650]">{pct}%</span>
            <span className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>of all tracks</span>
          </p>
          <dl className="mt-5 grid">
            {stats.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2 border-t text-[14.5px]" style={{ borderColor: 'var(--ds-line)' }}>
                <dt style={{ color: 'var(--ds-text-2)' }}>{k}</dt>
                <dd className="ds-num font-[600]">{v}</dd>
              </div>
            ))}
          </dl>
          {/* Rank sits in the same row rhythm as the stats above, not in a box of its own. */}
          <p className="flex items-center gap-2 py-2 border-t text-[14.5px]" style={{ borderColor: 'var(--ds-line)' }}>
            <Award size={15} style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
            <span><span className="font-[650]" style={{ color: 'var(--ds-accent-text)' }}>{RANK.name}</span><span style={{ color: 'var(--ds-text-2)' }}> · {RANK.needed - RANK.points} points to {RANK.next}</span></span>
          </p>
        </div>
        <SkillShape />
      </div>
    </section>
  )
}

/** Radar of the nine tracks. Rings at 25/50/75/100% done. The numbers are also in the track board below. */
function SkillShape() {
  const cx = 180, cy = 150, R = 104
  const n = TRACKS.length
  const pt = (i: number, r: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  }
  const ring = (f: number) => TRACKS.map((_, i) => pt(i, R * f).join(',')).join(' ')
  const shape = TRACKS.map((t, i) => pt(i, R * Math.max(0.04, t.done / t.total)))
  const summary = TRACKS.map((t) => `${t.name} ${Math.round((t.done / t.total) * 100)}%`).join(', ')
  return (
    <figure className="m-0">
      <svg viewBox="0 0 360 300" className="w-full h-auto max-w-[420px] mx-auto block" role="img" aria-label={`Progress by track: ${summary}`}>
        <defs>
          <radialGradient id="skill-fill" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="var(--ds-accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--ds-accent)" stopOpacity="0.12" />
          </radialGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill="none" stroke="var(--ds-line)" strokeWidth="1" />)}
        {TRACKS.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--ds-line)" strokeWidth="1" /> })}
        <polygon points={shape.map((p) => p.join(',')).join(' ')} fill="url(#skill-fill)" stroke="var(--ds-accent)" strokeWidth="2" strokeLinejoin="round" />
        {shape.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill={`var(--ds-track-${TRACKS[i].id})`} stroke="var(--ds-surface)" strokeWidth="2" />)}
        {TRACKS.map((t, i) => {
          const [x, y] = pt(i, R + 20)
          const anchor = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end'
          return <text key={t.id} x={x} y={y + 4} textAnchor={anchor} fontSize="12.5" fill="var(--ds-text-2)">{t.short}</text>
        })}
      </svg>
    </figure>
  )
}

function LastSevenDays() {
  const max = Math.max(...WEEK.map(([, m]) => m))
  const total = WEEK.reduce((n, [, m]) => n + m, 0)
  return (
    <section className="ds-panel p-5 sm:p-6 flex flex-col" aria-labelledby="week-h">
      <h2 id="week-h" className="ds-display text-[20px] font-[650]">Last 7 days</h2>
      <p className="mt-1 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}><span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{fmtMins(total)}</span> studied</p>
      <ul className="mt-6 flex-1 min-h-[150px] grid grid-cols-7 gap-2 items-end">
        {WEEK.map(([day, m], i) => {
          const today = i === WEEK.length - 1
          return (
            <li key={day} className="grid gap-2 justify-items-center h-full grid-rows-[1fr_auto]" aria-label={`${day}: ${m ? `${m} min` : 'no study'}`}>
              <span className="w-full max-w-[28px] self-end rounded-[5px]" aria-hidden style={{
                height: m ? `${Math.max(8, (m / max) * 100)}%` : 4,
                background: today ? 'var(--ds-accent)' : m ? 'color-mix(in srgb, var(--ds-accent) 35%, var(--ds-sunken))' : 'var(--ds-line)',
              }} />
              <span className="text-[12.5px]" style={{ color: today ? 'var(--ds-text)' : 'var(--ds-text-3)', fontWeight: today ? 650 : 450 }} aria-hidden>{day}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-5 pt-4 border-t flex items-center gap-2 text-[14px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
        <Flame size={16} style={{ color: 'var(--ds-warning)' }} aria-hidden /> 5-day streak. Study today to make it 6.
      </p>
    </section>
  )
}

/** All nine tracks as lines on one board: how far along you are and the next station on each. */
function TrackBoard() {
  const { to } = useNav()
  return (
    <section className="mt-10" aria-labelledby="tracks-h">
      <h2 id="tracks-h" className="ds-display text-[20px] font-[650] mb-4">All tracks</h2>
      <ul className="ds-panel p-1.5 sm:p-2 grid">
        {TRACKS.map((t, i) => {
          const pct = t.done / t.total
          const color = `var(--ds-track-${t.id})`
          return (
            <li key={t.id} className={i ? 'border-t' : ''} style={{ borderColor: 'var(--ds-line)' }}>
              <Link to={t.id === 'dsa' ? to('track') : t.id === 'system-design' ? to('lesson') : '#top'} className="ds-row-link grid gap-x-5 gap-y-2.5 items-center px-3 py-3.5 rounded-[var(--ds-radius-m)] no-underline
                grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[200px_minmax(0,1fr)_64px_minmax(0,220px)_16px]" style={{ color: 'var(--ds-text)' }}>
                <span className="flex items-center gap-2.5 font-[600] text-[15.5px] min-w-0">
                  <span className="ds-line-bullet" style={{ background: color }} aria-hidden />
                  <span className="truncate">{t.name}</span>
                </span>
                <span className="ds-num text-[14px] md:order-3 text-right" style={{ color: 'var(--ds-text-2)' }}>{t.done}/{t.total}</span>
                {/* The line: travelled part thick in the track colour, you-are-here station, the rest thin. */}
                <span className="relative h-4 col-span-2 md:col-span-1 md:order-2" role="progressbar" aria-valuenow={t.done} aria-valuemin={0} aria-valuemax={t.total} aria-label={`${t.name}: ${t.done} of ${t.total} lessons`}>
                  <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full" style={{ background: 'var(--ds-line)' }} />
                  <span className="absolute left-0 top-1/2 h-[5px] -translate-y-1/2 rounded-full" style={{ width: `${pct * 100}%`, background: color }} />
                  <span className="absolute top-1/2 size-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${Math.max(pct * 100, 1)}%`, background: 'var(--ds-surface)', border: `3px solid ${t.done ? color : 'var(--ds-line-strong)'}` }} />
                </span>
                <span className="col-span-2 md:col-span-1 md:order-4 text-[14px] truncate" style={{ color: 'var(--ds-text-2)' }}>
                  {t.done ? 'Next' : 'Start'}: <span style={{ color: 'var(--ds-text)' }}>{t.next}</span>
                </span>
                <ChevronRight size={16} className="hidden md:block md:order-5" style={{ color: 'var(--ds-text-3)' }} aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ─────────────────────────────── profile ─────────────────────────────── */

function ProfilePage() {
  const pct = Math.round((RANK.points / RANK.needed) * 100)
  return (
    <div className="mx-auto max-w-[820px] pt-8 sm:pt-10">
      <div className="flex items-center gap-4">
        <Avatar size={64} />
        <div>
          <h1 className="ds-display text-[30px] leading-[1.1] font-[650]">Suhas</h1>
          <p className="mt-1 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>{RANK.name} · learning since September 2026</p>
        </div>
      </div>

      <section className="ds-panel p-5 sm:p-6 mt-8" aria-labelledby="rank-h">
        <h2 id="rank-h" className="ds-display text-[20px] font-[650]">Rank</h2>
        <div className="mt-3 flex justify-between text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>
          <span>{RANK.name} → {RANK.next}</span><span className="ds-num">{RANK.points} / {RANK.needed} points</span>
        </div>
        <span className="ds-progress block mt-2" role="progressbar" aria-valuenow={RANK.points} aria-valuemin={0} aria-valuemax={RANK.needed} aria-label={`Points to ${RANK.next}`}>
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <p className="mt-3 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Points come from finished lessons and solved practice, never from time spent.</p>
      </section>

      <section className="ds-panel mt-4 grid" aria-label="Account">
        {[['Email and sign-in', 'Change how you sign in'], ['Appearance', 'Light, dark, or follow the system'], ['Export my data', 'Download your progress as JSON']].map(([k, v], i) => (
          <a key={k} href="#top" className={`ds-row-link flex items-center gap-4 px-5 py-4 no-underline ${i ? 'border-t' : ''}`} style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
            <span className="grid"><span className="font-[600]">{k}</span><span className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{v}</span></span>
            <ChevronRight size={16} className="ml-auto" style={{ color: 'var(--ds-text-3)' }} aria-hidden />
          </a>
        ))}
      </section>
    </div>
  )
}

/* ─────────────────────────────── track page ─────────────────────────────── */

function TrackPage() {
  const done = LESSONS.filter((l) => l.state === 'done').length
  return (
    <div className="mx-auto max-w-[980px]">
      {/* Page head: where you are, what's next, how far you've come. */}
      <div className="pt-8 sm:pt-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
        <div className="max-w-[60ch]">
          <h1 className="ds-display text-[32px] sm:text-[38px] leading-[1.1] font-[650]">Python for DSA</h1>
          <p className="mt-2.5 text-[16.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
            Enough Python to read a problem signature and write a working solution, explained from zero.
          </p>
        </div>
        <div className="grid gap-2.5 md:justify-items-end">
          <span className="ds-num text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Module 1 of 13 · {done} of 12 lessons done</span>
          <button className="ds-btn ds-btn--primary ds-btn--l">Continue: Strings, split and join <ArrowRight size={17} aria-hidden /></button>
        </div>
      </div>

      <LineDiagram />

      <h2 className="ds-display text-[20px] font-[650] mt-10 mb-3">Lessons in this module</h2>
      <ol className="ds-panel p-2 sm:p-3">
        {LESSONS.map((l, i) => <LessonRow key={l.n} lesson={l} first={i === 0} last={i === LESSONS.length - 1} />)}
      </ol>
    </div>
  )
}

/** Signature: the whole DSA track as one line diagram, every module a station, you-are-here marked. */
function LineDiagram() {
  const current = 0
  return (
    <figure className="mt-8 rounded-[var(--ds-radius-l)] border px-4 sm:px-6 pt-5 pb-4" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[14px]">
        <span className="font-[600] whitespace-nowrap">The DSA line</span>
        <span className="ds-num" style={{ color: 'var(--ds-text-3)' }}>13 modules · 116 practice problems</span>
      </figcaption>
      <div className="ds-scroll-quiet overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6">
        <ol className="relative grid min-w-[880px] pt-6 pb-1" style={{ gridTemplateColumns: `repeat(${DSA_MODULES.length}, minmax(0, 1fr))` }} aria-label="DSA modules">
          <span aria-hidden className="absolute left-[3.85%] right-[3.85%] top-[33px] h-[5px] rounded-full" style={{ background: 'var(--ds-line)' }} />
          {DSA_MODULES.map((m, i) => (
            <li key={m} className="relative grid justify-items-center gap-2 text-center" aria-current={i === current ? 'location' : undefined}>
              <span aria-hidden className="rounded-full" style={{
                width: i === current ? 21 : 15, height: i === current ? 21 : 15, marginTop: i === current ? 0 : 3,
                background: 'var(--ds-surface)', border: `${i === current ? 4 : 3}px solid ${i === current ? 'var(--ds-track-dsa)' : 'var(--ds-line-strong)'}`,
              }} />
              <span className="text-[12.5px] leading-tight px-0.5" style={{ color: i === current ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: i === current ? 650 : 450 }}>{m}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}

function LessonRow({ lesson: l, first, last }: { lesson: (typeof LESSONS)[number]; first: boolean; last: boolean }) {
  const current = l.state === 'current'
  const on = 'var(--ds-track-dsa)', off = 'var(--ds-line-strong)'
  // Done rows are travelled end to end; the current row is travelled only up to its station.
  const line = l.state === 'done' ? on : current ? `linear-gradient(${on} 50%, ${off} 50%)` : off
  return (
    <li className="grid grid-cols-[40px_1fr] sm:grid-cols-[40px_1fr_auto] gap-x-3 items-stretch rounded-[var(--ds-radius-s)] px-2"
      style={current ? { background: 'color-mix(in srgb, var(--ds-track-dsa) 9%, var(--ds-surface))' } : undefined} aria-current={current ? 'step' : undefined}>
      <span className="relative flex justify-center" aria-hidden>
        <span className="absolute w-[4px]" style={{ top: first ? '50%' : 0, bottom: last ? '50%' : 0, background: line }} />
        <span className="relative self-center rounded-full" style={{
          width: current ? 20 : 14, height: current ? 20 : 14,
          background: l.state === 'done' ? on : 'var(--ds-surface)',
          border: `3px solid ${l.state === 'done' || current ? on : off}`,
        }} />
      </span>
      <div className="py-3.5 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-[600] text-[16px]">{l.title}</span>
          {current && <span className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>In progress</span>}
        </div>
        <p className="text-[14.5px] mt-0.5" style={{ color: 'var(--ds-text-2)' }}>{l.summary}</p>
        {l.state === 'locked' && (
          <p className="text-[14px] mt-1.5 flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}>
            <Lock size={14} aria-hidden /> Learn first: <a href="#top" style={{ color: 'var(--ds-accent-text)' }}>{l.first}</a> · you can still read the preview
          </p>
        )}
      </div>
      <span className="hidden sm:flex items-center ds-num text-[14px]" style={{ color: 'var(--ds-text-3)' }}>{l.mins} min</span>
    </li>
  )
}

/* ─────────────────────────────── controls ─────────────────────────────── */

function Controls() {
  return (
    <div className="ds-panel p-5 sm:p-7 grid gap-7">
      <Row label="Buttons">
        <button className="ds-btn ds-btn--primary">Start lesson</button>
        <button className="ds-btn ds-btn--secondary">Preview</button>
        <button className="ds-btn ds-btn--ghost">Skip for now</button>
        <button className="ds-btn ds-btn--danger">Reset progress</button>
        <button className="ds-btn ds-btn--primary" disabled>Disabled</button>
        <button className="ds-btn ds-btn--primary" aria-busy="true"><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden /> Saving</button>
      </Row>
      <Row label="Sizes">
        <button className="ds-btn ds-btn--primary ds-btn--s">Small</button>
        <button className="ds-btn ds-btn--primary">Medium</button>
        <button className="ds-btn ds-btn--primary ds-btn--l">Large</button>
      </Row>
      <Row label="Badges">
        <span className="ds-badge" style={{ color: 'var(--ds-success)', background: 'var(--ds-success-soft)', borderColor: 'transparent' }}>Easy</span>
        <span className="ds-badge" style={{ color: 'var(--ds-warning)', background: 'var(--ds-warning-soft)', borderColor: 'transparent' }}>Medium</span>
        <span className="ds-badge" style={{ color: 'var(--ds-danger)', background: 'var(--ds-danger-soft)', borderColor: 'transparent' }}>Hard</span>
        <span className="ds-badge"><Check size={13} aria-hidden /> Done</span>
        <span className="ds-badge"><Lock size={12} aria-hidden /> Learn first</span>
        <span className="ds-badge" style={{ color: 'var(--ds-accent-text)', background: 'var(--ds-accent-soft)', borderColor: 'transparent' }}>Lesson</span>
      </Row>
      <Row label="Input">
        <label className="grid gap-1.5 w-full max-w-[360px] text-[14px] font-[600]">
          Search lessons
          <input className="ds-input" placeholder="Try “hash map”" />
        </label>
      </Row>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 md:grid-cols-[110px_1fr] md:items-center">
      <span className="text-[14px]" style={{ color: 'var(--ds-text-3)' }}>{label}</span>
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
    </div>
  )
}

/* ─────────────────────────────── contrast ─────────────────────────────── */

const PAIRS: [string, string, number][] = [
  ['text', 'bg', 4.5], ['text-2', 'bg', 4.5], ['text-3', 'surface', 4.5], ['on-accent', 'accent', 4.5],
  ['accent-text', 'surface', 4.5], ['accent-text', 'accent-soft', 4.5], ['danger', 'danger-soft', 4.5],
  ['line-strong', 'surface', 3], ['stage-text', 'stage-bg', 4.5],
]

function ratio(a: string, b: string) {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

function ContrastReport({ mode }: { mode: Mode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState<{ pair: string; fg: string; bg: string; r: number; min: number }[]>([])
  useEffect(() => {
    if (!ref.current) return
    const s = getComputedStyle(ref.current)
    const v = (k: string) => s.getPropertyValue(`--ds-${k}`).trim()
    setRows(PAIRS.map(([f, b, min]) => ({ pair: `${f} on ${b}`, fg: v(f), bg: v(b), r: ratio(v(f), v(b)), min })))
  }, [mode])
  return (
    <div ref={ref} className="ds-panel overflow-x-auto">
      <table className="w-full text-[14.5px] ds-num">
        <thead>
          <tr style={{ color: 'var(--ds-text-3)' }} className="text-left">
            <th className="font-[600] px-4 py-3">Pair</th><th className="font-[600] px-4 py-3">Sample</th>
            <th className="font-[600] px-4 py-3">Ratio</th><th className="font-[600] px-4 py-3">Needs</th><th className="font-[600] px-4 py-3">Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.pair} className="border-t" style={{ borderColor: 'var(--ds-line)' }}>
              <td className="px-4 py-2.5 font-mono text-[13px]">{row.pair}</td>
              <td className="px-4 py-2.5"><span className="inline-block px-2 py-0.5 rounded font-[600]" style={{ color: row.fg, background: row.bg, border: '1px solid var(--ds-line)' }}>Aa</span></td>
              <td className="px-4 py-2.5">{row.r.toFixed(2)}:1</td>
              <td className="px-4 py-2.5" style={{ color: 'var(--ds-text-2)' }}>{row.min}:1</td>
              <td className="px-4 py-2.5 font-[600]" style={{ color: row.r >= row.min ? 'var(--ds-success)' : 'var(--ds-danger)' }}>{row.r >= row.min ? 'Pass' : 'Fail'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
