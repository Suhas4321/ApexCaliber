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
  ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Code2, Flame, Home, Loader2, Lock, LogOut, Menu, Moon,
  PanelLeft, ScanSearch, Search, Settings, Shapes, Sun, Terminal, User, X,
} from 'lucide-react'
import '@fontsource-variable/schibsted-grotesk'
import '../design/tokens.css'
import { CitadelIcon } from '../components/CitadelIcon'
import ApexCaliberLogo from '../components/ApexCaliberLogo'
import { Nav, useNav, type View } from '../design/nav'
import ContinueRow from '../components/learn/ContinueRow'
import Overview from '../components/learn/Overview'
import LastSevenDays from '../components/learn/LastSevenDays'
import TrackBoard from '../components/learn/TrackBoard'
import ModuleLine from '../components/learn/ModuleLine'
import LessonRow, { type LessonState } from '../components/learn/LessonRow'
import { fmtMins } from '../components/learn/format'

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
            <li className="flex items-center gap-1"><Link to={to('track')} className="ds-tap no-underline flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}><CitadelIcon id='dsa' size={14} />DSA</Link>{sep}</li>
            <li className="truncate font-[600]" aria-current="page">Python for DSA</li>
          </>}
          {view === 'lesson' && <>
            <li className="hidden sm:flex items-center gap-1"><Link to={to('home')} className="ds-tap no-underline" style={{ color: 'var(--ds-text-2)' }}>Tracks</Link>{sep}</li>
            <li className="hidden sm:flex items-center gap-1"><Link to={to('lesson')} className="ds-tap no-underline flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}><CitadelIcon id='system-design' size={14} />System Design</Link>{sep}</li>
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
      <Link to={to('profile')} onClick={() => setOpen(false)} className="grid place-items-center size-9 rounded-full no-underline" aria-label="Your profile, Sam">
        <Avatar size={30} />
      </Link>

      {/* pt-2 is an invisible bridge so the pointer can travel from the avatar into the card. */}
      <div className="ds-pop absolute right-0 top-full pt-2 w-[280px]" data-open={open}>
        <div className="rounded-[var(--ds-radius-m)] border p-2" style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <div className="flex items-center gap-3 px-2 pt-2 pb-3">
            <Avatar size={40} />
            <span className="grid leading-tight min-w-0">
              <span className="font-[650] text-[15px] truncate">Sam</span>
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
                <CitadelIcon id={t.id} size={18} style={{ color: open ? 'var(--ds-accent)' : undefined }} />,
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

/** The open track's modules, indented under it; the current one carries the green bar (as in the app). */
function ModuleStations() {
  return (
    <ul aria-label="DSA modules">
      {DSA_MODULES.map((m, i) => (
        <li key={m}><a href="#top" className="ds-nav-sub" aria-current={i === 0 ? 'page' : undefined}><span className="truncate">{m}</span></a></li>
      ))}
    </ul>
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
  const { to } = useNav()
  return (
    <div className="mx-auto max-w-[1320px]">
      <div className="pt-8 sm:pt-10">
        <h1 className="ds-display text-[30px] sm:text-[34px] leading-[1.1] font-[650]">Welcome back, Sam</h1>
        <p className="mt-2 text-[16px]" style={{ color: 'var(--ds-text-2)' }}>
          5 days in a row. Three lessons are waiting where you left them.
        </p>
      </div>

      <ContinueRow items={IN_PROGRESS.map((l, i) => {
        const track = TRACKS.find((t) => t.id === l.track)!
        return { key: l.title, to: i === 0 ? to('track') : '#top', trackId: track.id, trackName: track.name, where: l.where, title: l.title, step: l.step, steps: l.steps, note: `${l.left} min left`, cover: l.thumb }
      })} />

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Overview
          pct={Math.round((LESSONS_DONE / LESSONS_TOTAL) * 100)}
          stats={[
            ['Lessons done', `${LESSONS_DONE} of ${LESSONS_TOTAL}`],
            ['Practice solved', '14 of 116'],
            ['Study time this month', fmtMins(560)],
            ['Longest streak', '9 days'],
          ]}
          rank={{ name: RANK.name, note: `${RANK.needed - RANK.points} points to ${RANK.next}` }}
          tracks={TRACKS.map((t) => ({ id: t.id, label: t.short, name: t.name, done: t.done, total: t.total }))}
        />
        <LastSevenDays days={WEEK} summary={<><span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{fmtMins(WEEK.reduce((n, [, m]) => n + m, 0))}</span> studied</>} label={(m) => `${m} min`} footer={<><Flame size={16} style={{ color: 'var(--ds-warning)' }} aria-hidden /> 5-day streak. Study today to make it 6.</>} />
      </div>

      <TrackBoard tracks={TRACKS.map((t) => ({
        id: t.id, name: t.name, done: t.done, total: t.total, next: t.next,
        to: t.id === 'dsa' ? to('track') : t.id === 'system-design' ? to('lesson') : '#top',
      }))} />
    </div>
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
          <h1 className="ds-display text-[30px] leading-[1.1] font-[650]">Sam</h1>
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

      <ModuleLine title="The DSA line" meta="13 modules · 116 practice problems" modules={DSA_MODULES} current={0} />

      <h2 className="ds-display text-[20px] font-[650] mt-10 mb-3">Lessons in this module</h2>
      <ol className="ds-panel p-2 sm:p-3">
        {LESSONS.map((l, i) => <LessonRow key={l.n} lesson={{ key: String(l.n), title: l.title, summary: l.summary, state: l.state, mins: l.mins, first: l.first ? { title: l.first, to: '#top' } : undefined }} first={i === 0} last={i === LESSONS.length - 1} />)}
      </ol>
    </div>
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
