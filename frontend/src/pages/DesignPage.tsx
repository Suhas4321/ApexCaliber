/**
 * /design: internal design-system specimen (UI-1, docs/ui/UI_UX_PLAN.md § 4 and § 10).
 *
 * Direction: Route Map in the brand green (owner, 8 Dec 2026). Tracks are lines, lessons are stations.
 * Shell follows the inset dashboard pattern (sidebar on the page ground, content in a raised panel with
 * its own header). Sidebar toggles from the header button, ⌘/Ctrl+B, or the sidebar's edge rail.
 * Theme lives in the URL (?mode=dark). Sample text is demonstration copy, not curriculum content.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Code2, Flame, Home, Loader2, Lock, Menu, Moon,
  PanelLeft, ScanSearch, Search, Sun, Terminal, X,
} from 'lucide-react'
import '@fontsource-variable/schibsted-grotesk'
import '../design/tokens.css'
import ApexCaliberLogo from '../components/ApexCaliberLogo'

type Mode = 'light' | 'dark'

const TRACKS: { id: string; name: string; done: number; total: number }[] = [
  { id: 'dsa', name: 'DSA', done: 3, total: 12 },
  { id: 'python', name: 'Python', done: 0, total: 10 },
  { id: 'databases', name: 'Databases & SQL', done: 2, total: 9 },
  { id: 'os', name: 'OS & Linux', done: 1, total: 10 },
  { id: 'networking', name: 'Networking', done: 0, total: 5 },
  { id: 'backend', name: 'Backend & APIs', done: 0, total: 6 },
  { id: 'infra', name: 'Infrastructure', done: 0, total: 4 },
  { id: 'genai', name: 'GenAI', done: 1, total: 12 },
  { id: 'system-design', name: 'System Design', done: 0, total: 27 },
]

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

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export default function DesignPage() {
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('mode') === 'dark' ? 'dark' : 'light'
  const toggleMode = () => setParams((p) => { p.set('mode', mode === 'dark' ? 'light' : 'dark'); return p }, { replace: true })
  const [rail, setRail] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => { document.title = 'Design system · Route Map' }, [])

  // ⌘B / Ctrl+B toggles the sidebar, as in most modern app shells. Instant: keyboard actions never animate.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'b' && (e.metaKey || e.ctrlKey) && !e.altKey) { e.preventDefault(); setRail((r) => !r) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div ref={rootRef} data-ds data-mode={mode} className="min-h-screen lg:flex" style={{ background: 'var(--ds-bg)' }}>
      {/* Desktop: sidebar on the page ground; collapses to an icon rail. */}
      <aside className="hidden lg:block relative sticky top-0 h-screen shrink-0" style={{ width: rail ? 64 : 268 }}>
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
        <div className="min-h-screen lg:min-h-[calc(100vh-16px)] lg:rounded-[var(--ds-radius-l)] lg:border" style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)' }}>
          <Header container={rootRef} mode={mode} onMode={toggleMode} rail={rail} onRail={() => setRail(!rail)} />
          <main className="px-4 sm:px-8 pb-24">
            <TrackPage />

            <div className="mx-auto max-w-[980px]">
              <Section title="Home: all tracks at a glance"><TrackGrid /></Section>
              <Section title="Controls"><Controls /></Section>
              <Section title="Contrast check (computed live from this theme)"><ContrastReport mode={mode} /></Section>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────── header ─────────────────────────────── */

function Header({ container, mode, onMode, rail, onRail }: {
  container: React.RefObject<HTMLDivElement | null>; mode: Mode; onMode: () => void; rail: boolean; onRail: () => void
}) {
  const [drawer, setDrawer] = useState(false)
  const iconBtn = 'ds-btn ds-btn--ghost ds-btn--s !px-2'
  return (
    <header className="sticky top-0 z-10 h-14 px-3 sm:px-4 flex items-center gap-2 border-b lg:rounded-t-[var(--ds-radius-l)]"
      style={{ borderColor: 'var(--ds-line)', background: 'color-mix(in srgb, var(--ds-surface) 92%, transparent)', backdropFilter: 'saturate(1.4) blur(8px)' }}>
      {/* Desktop: toggle the sidebar. Mobile: open the drawer (Radix Dialog, AGENTS.md invariant 4). */}
      <button className={`${iconBtn} hidden lg:inline-flex`} onClick={onRail} aria-expanded={!rail} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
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

      <span className="hidden lg:block h-5 w-px mx-1" style={{ background: 'var(--ds-line)' }} aria-hidden />
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-1 text-[14px] min-w-0">
          <li className="hidden sm:flex items-center gap-1"><a href="#top" className="no-underline" style={{ color: 'var(--ds-text-2)' }}>Tracks</a><ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden /></li>
          <li className="flex items-center gap-1"><a href="#top" className="no-underline flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}><span className="ds-line-bullet !size-2.5" style={{ background: 'var(--ds-track-dsa)' }} aria-hidden />DSA</a><ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden /></li>
          <li className="truncate font-[600]" aria-current="page">Python for DSA</li>
        </ol>
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button className="ds-btn ds-btn--secondary ds-btn--s hidden md:inline-flex w-[240px] justify-start whitespace-nowrap" style={{ color: 'var(--ds-text-3)', borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
          <Search size={15} aria-hidden /> Search…
          <kbd className="ml-auto text-[12px] font-[inherit] px-1.5 rounded border" style={{ borderColor: 'var(--ds-line)' }}>{isMac ? '⌘' : 'Ctrl '}K</kbd>
        </button>
        <button className={`${iconBtn} md:hidden`} aria-label="Search" style={{ color: 'var(--ds-text-2)' }}><Search size={18} aria-hidden /></button>
        <span className="ds-badge hidden sm:inline-flex" title="5-day streak"><Flame size={14} style={{ color: 'var(--ds-warning)' }} aria-hidden /> <span className="ds-num">5</span></span>
        <span className="ds-badge hidden sm:inline-flex" title="Rank: Junior II, 140 points to Junior III" style={{ color: 'var(--ds-accent-text)', background: 'var(--ds-accent-soft)', borderColor: 'transparent' }}>Junior II</span>
        <button className={iconBtn} onClick={onMode} style={{ color: 'var(--ds-text-2)' }} aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
          {mode === 'dark' ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
        </button>
      </div>
    </header>
  )
}

/* ─────────────────────────────── sidebar ─────────────────────────────── */

function Sidebar({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const item = (icon: ReactNode, label: string, opts: { current?: boolean; after?: ReactNode } = {}) => (
    <a href="#top" onClick={onNavigate} className={`ds-nav-item ${rail ? 'justify-center !px-0' : ''}`} aria-current={opts.current ? 'page' : undefined}
      title={rail ? label : undefined} aria-label={rail ? label : undefined}>
      <span className="grid place-items-center size-5 shrink-0" aria-hidden>{icon}</span>
      {!rail && <span className="truncate">{label}</span>}
      {!rail && opts.after}
    </a>
  )
  const group = (label: string) => rail ? <hr className="my-3 mx-3" style={{ borderColor: 'var(--ds-line)' }} /> : <p className="ds-nav-group">{label}</p>

  return (
    <div className="flex flex-col min-h-full px-3 pb-3">
      <a href="#top" aria-label="ApexCaliber home" onClick={onNavigate} className={`flex items-center h-14 no-underline ${rail ? 'justify-center' : 'pl-1'}`}>
        <ApexCaliberLogo size="sm" showText={!rail} />
      </a>

      <nav aria-label="Main" className="grid gap-0.5">
        {item(<Home size={18} />, 'Home')}
        {item(<Code2 size={18} />, 'Practice')}
        {item(<BarChart3 size={18} />, 'Progress')}

        {group('Tracks')}
        {TRACKS.map((t) => {
          const open = t.id === 'dsa'
          return (
            <div key={t.id}>
              {item(
                <span className="ds-line-bullet" style={{ background: `var(--ds-track-${t.id})`, ...(open && rail ? { outline: '2px solid var(--ds-text)', outlineOffset: 2 } : {}) }} />,
                t.name,
                { current: open, after: <span className="ml-auto ds-num text-[13px]" style={{ color: 'var(--ds-text-3)' }}>{t.done}/{t.total}</span> },
              )}
              {open && !rail && <ModuleStations />}
            </div>
          )
        })}

        {group('Tools')}
        {item(<ScanSearch size={18} />, 'Pattern finder')}
        {item(<BookOpen size={18} />, 'Cheat sheets')}
        {item(<Terminal size={18} />, 'Sandbox')}

        {group('Private')}
        {item(<Lock size={16} />, 'Resume Grill', { after: <span className="ml-auto text-[12px]" style={{ color: 'var(--ds-text-3)' }}>Only you</span> })}
      </nav>

      {/* Account sits at the bottom, as in most app shells; theme and status live in the header. */}
      <a href="#top" onClick={onNavigate} className={`ds-nav-item mt-auto !min-h-[48px] ${rail ? 'justify-center !px-0' : ''}`} aria-label={rail ? 'Account: Suhas' : undefined}>
        <span className="grid place-items-center size-8 rounded-full text-[13px] font-[700] shrink-0" style={{ background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }} aria-hidden>S</span>
        {!rail && <span className="grid leading-tight min-w-0"><span className="font-[600] truncate" style={{ color: 'var(--ds-text)' }}>Suhas</span><span className="text-[12.5px] truncate">Junior II · 5-day streak</span></span>}
      </a>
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

/* ─────────────────────────────── home grid ─────────────────────────────── */

function TrackGrid() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {TRACKS.map((t) => {
        const pct = Math.round((t.done / t.total) * 100)
        return (
          <li key={t.id} className="ds-panel p-4">
            <a href="#top" className="no-underline block" style={{ color: 'var(--ds-text)' }}>
              <span className="flex items-center gap-2 font-[600] text-[16px]">
                <span className="inline-block size-2.5 rounded-full" style={{ background: `var(--ds-track-${t.id})` }} aria-hidden />
                {t.name}
              </span>
              <span className="mt-3 flex items-center gap-3">
                <span className="ds-progress flex-1" role="progressbar" aria-valuenow={t.done} aria-valuemin={0} aria-valuemax={t.total} aria-label={`${t.name} lessons done`}>
                  <span style={{ width: `${pct}%` }} />
                </span>
                <span className="ds-num text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{t.done}/{t.total}</span>
              </span>
            </a>
          </li>
        )
      })}
    </ul>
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
