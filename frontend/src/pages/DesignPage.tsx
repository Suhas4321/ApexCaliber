/**
 * /design: internal design-system specimen (UI-1, docs/ui/UI_UX_PLAN.md § 4 and § 10).
 *
 * Direction: Route Map (owner's pick, 8 Dec 2026). Tracks are lines, lessons are stations.
 * Step 2 adds the redesigned left sidebar (owner asked to keep one) and keeps the existing logo.
 * Theme lives in the URL (?mode=dark) so every view is shareable. Nothing here touches other pages.
 * Sample text is demonstration copy for the preview, not curriculum content.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowRight, BarChart3, BookOpen, Check, Code2, Flame, Home, Loader2, Lock, Menu, Moon,
  PanelLeftClose, PanelLeftOpen, ScanSearch, Search, Sun, Terminal, X,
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

// DSA modules (UI_UX_PLAN § 8.3 puts Python for DSA first). The open track shows every module as a station.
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

export default function DesignPage() {
  const [params, setParams] = useSearchParams()
  const mode: Mode = params.get('mode') === 'dark' ? 'dark' : 'light'
  const toggleMode = () => setParams((p) => { p.set('mode', mode === 'dark' ? 'light' : 'dark'); return p }, { replace: true })
  const [rail, setRail] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => { document.title = 'Design system · Route Map' }, [])

  return (
    <div ref={rootRef} data-ds data-mode={mode} className="min-h-screen lg:flex">
      {/* Desktop: persistent sidebar, collapsible to an icon rail. */}
      <aside
        className="hidden lg:flex sticky top-0 h-screen shrink-0 flex-col border-r overflow-y-auto overflow-x-hidden"
        style={{ width: rail ? 68 : 276, borderColor: 'var(--ds-line)', background: 'var(--ds-surface)', transition: 'width var(--ds-dur-open) var(--ds-ease-out)' }}
      >
        <Sidebar rail={rail} onRail={() => setRail(!rail)} mode={mode} onMode={toggleMode} />
      </aside>

      <div className="flex-1 min-w-0">
        {/* Mobile and tablet: slim bar + drawer (Radix Dialog, per AGENTS.md invariant 4). */}
        <MobileBar container={rootRef} mode={mode} onMode={toggleMode} />
        <main className="mx-auto max-w-[1040px] px-4 sm:px-8 pb-24">
          <header className="pt-10 pb-6 max-w-[68ch]">
            <h1 className="ds-display text-[34px] sm:text-[42px] leading-[1.08] font-[650]">Route Map</h1>
            <p className="mt-3 text-[17px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
              A metro line diagram: tracks are lines, modules and lessons are stations. Near-white ground, black ink, one signal orange.
              Try the sidebar's collapse button and the theme switch.
            </p>
          </header>

          <Section title="Track page">
            <TrackPage />
          </Section>

          <Section title="Home: all tracks at a glance">
            <TrackGrid />
          </Section>

          <Section title="Controls">
            <Controls />
          </Section>

          <Section title="Contrast check (computed live from this theme)">
            <ContrastReport mode={mode} />
          </Section>
        </main>
      </div>
    </div>
  )
}

/* ─────────────────────────────── sidebar ─────────────────────────────── */

function Sidebar({ rail, onRail, mode, onMode, onNavigate }: { rail: boolean; onRail?: () => void; mode: Mode; onMode: () => void; onNavigate?: () => void }) {
  const item = (icon: ReactNode, label: string, opts: { current?: boolean; after?: ReactNode } = {}) => (
    <a href="#top" onClick={onNavigate} className={`ds-nav-item ${rail ? 'justify-center' : ''}`} aria-current={opts.current ? 'page' : undefined}
      title={rail ? label : undefined} aria-label={rail ? label : undefined}>
      <span className="grid place-items-center size-5 shrink-0" aria-hidden>{icon}</span>
      {!rail && <span className="truncate">{label}</span>}
      {!rail && opts.after}
    </a>
  )
  const group = (label: string) => rail ? <hr className="my-3 mx-2" style={{ borderColor: 'var(--ds-line)' }} /> : <p className="ds-nav-group">{label}</p>

  return (
    <div className="flex flex-col min-h-full p-3">
      <div className={`flex items-center ${rail ? 'flex-col gap-2' : 'h-11 justify-between pl-1'}`}>
        <a href="#top" aria-label="ApexCaliber home" className="no-underline"><ApexCaliberLogo size="sm" showText={!rail} /></a>
        {onRail && (
          <button className="ds-btn ds-btn--ghost ds-btn--s !px-2" onClick={onRail} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!rail}
            style={{ color: 'var(--ds-text-2)' }}>
            {rail ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </button>
        )}
      </div>

      <button className={`ds-btn ds-btn--secondary ds-btn--s mt-3 ${rail ? '!px-0' : 'justify-start'}`} aria-label="Search" style={{ color: 'var(--ds-text-2)' }}>
        <Search size={15} aria-hidden />
        {!rail && <>Search <kbd className="ml-auto text-[12px] font-[inherit]" style={{ color: 'var(--ds-text-3)' }}>⌘K</kbd></>}
      </button>

      <nav aria-label="Main" className="mt-3 grid gap-0.5">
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

      <div className={`mt-auto pt-4 border-t grid gap-2 ${rail ? 'justify-items-center' : ''}`} style={{ borderColor: 'var(--ds-line)' }}>
        {rail ? (
          <span className="ds-badge !px-1.5" title="Junior II · 5-day streak"><Flame size={14} aria-hidden /> 5</span>
        ) : (
          <div className="flex items-center justify-between gap-2 px-1 text-[14px]">
            <span><span className="font-[650]">Junior II</span> <span style={{ color: 'var(--ds-text-3)' }}>· 140 pts to Junior III</span></span>
            <span className="flex items-center gap-1 ds-num" style={{ color: 'var(--ds-text-2)' }} title="Streak"><Flame size={14} aria-hidden /> 5</span>
          </div>
        )}
        <div className={`flex items-center ${rail ? 'flex-col gap-2' : 'gap-2'}`}>
          <span className="grid place-items-center size-8 rounded-full text-[13px] font-[700] shrink-0" style={{ background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }} aria-hidden>S</span>
          {!rail && <span className="text-[14px] truncate">Suhas</span>}
          <button className={`ds-btn ds-btn--ghost ds-btn--s !px-2 ${rail ? '' : 'ml-auto'}`} onClick={onMode} style={{ color: 'var(--ds-text-2)' }}
            aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
            {mode === 'dark' ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  )
}

/** The open track's modules as stations on its line: every module visible, how far you've travelled in colour. */
function ModuleStations() {
  const currentIdx = 0
  return (
    <ol className="relative ml-[18px] my-1 pl-5" aria-label="DSA modules">
      <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] -translate-x-1/2 rounded-full" style={{ background: 'var(--ds-line-strong)' }} />
      {DSA_MODULES.map((m, i) => (
        <li key={m} className="relative">
          <span aria-hidden className="absolute -left-5 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{
            width: i === currentIdx ? 13 : 9, height: i === currentIdx ? 13 : 9,
            background: 'var(--ds-surface)', border: `${i === currentIdx ? 3 : 2}px solid ${i === currentIdx ? 'var(--ds-track-dsa)' : 'var(--ds-line-strong)'}`,
          }} />
          <a href="#top" className="block py-[5px] text-[13.5px] leading-snug no-underline rounded-[var(--ds-radius-s)] px-1.5 hover:bg-[var(--ds-sunken)]"
            aria-current={i === currentIdx ? 'location' : undefined}
            style={{ color: i === currentIdx ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: i === currentIdx ? 650 : 450 }}>
            {m}
          </a>
        </li>
      ))}
    </ol>
  )
}

function MobileBar({ container, mode, onMode }: { container: React.RefObject<HTMLDivElement | null>; mode: Mode; onMode: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="lg:hidden sticky top-0 z-10 h-14 px-4 flex items-center gap-2 border-b" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-surface)' }}>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className="ds-btn ds-btn--ghost ds-btn--s !px-2" aria-label="Open navigation" style={{ color: 'var(--ds-text)' }}>
          <Menu size={20} aria-hidden />
        </Dialog.Trigger>
        {/* Portal into the themed root so the drawer keeps the design tokens. */}
        <Dialog.Portal container={container.current}>
          <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.4)' }} />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] overflow-y-auto"
            style={{ background: 'var(--ds-surface)', boxShadow: 'var(--ds-shadow-overlay)' }}>
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2 absolute right-3 top-3" aria-label="Close navigation" style={{ color: 'var(--ds-text-2)' }}>
              <X size={18} aria-hidden />
            </Dialog.Close>
            <Sidebar rail={false} mode={mode} onMode={onMode} onNavigate={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ApexCaliberLogo size="sm" />
      <button className="ds-btn ds-btn--ghost ds-btn--s !px-2 ml-auto" aria-label="Search" style={{ color: 'var(--ds-text-2)' }}><Search size={18} aria-hidden /></button>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 first-of-type:mt-4">
      <h2 className="ds-display text-[22px] font-[650] mb-5">{title}</h2>
      {children}
    </section>
  )
}

/* ─────────────────────────────── track page ─────────────────────────────── */

function TrackPage() {
  const done = LESSONS.filter((l) => l.state === 'done').length
  return (
    <div className="ds-panel overflow-hidden">
      <div className="p-5 sm:p-7 grid gap-6 md:grid-cols-[1fr_auto] md:items-end border-b" style={{ borderColor: 'var(--ds-line)' }}>
        <div className="max-w-[60ch]">
          <p className="text-[14px] flex items-center gap-2" style={{ color: 'var(--ds-text-2)' }}>
            <span className="ds-line-bullet" style={{ background: 'var(--ds-track-dsa)' }} aria-hidden /> DSA track · Module 1 of 13
          </p>
          <h3 className="ds-display mt-2 text-[28px] leading-tight font-[650]">Python for DSA</h3>
          <p className="mt-2 text-[16px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
            Enough Python to read a problem signature and write a working solution, explained from zero.
          </p>
        </div>
        <div className="grid gap-3 md:justify-items-end">
          <span className="ds-num text-[15px]" style={{ color: 'var(--ds-text-2)' }}>{done} of 12 lessons done</span>
          <button className="ds-btn ds-btn--primary">Continue: Strings, split and join <ArrowRight size={16} aria-hidden /></button>
        </div>
      </div>
      <ol className="p-2 sm:p-3">
        {LESSONS.map((l, i) => <LessonRow key={l.n} lesson={l} first={i === 0} last={i === LESSONS.length - 1} />)}
      </ol>
    </div>
  )
}

function LessonRow({ lesson: l, first, last }: { lesson: (typeof LESSONS)[number]; first: boolean; last: boolean }) {
  const current = l.state === 'current'
  const on = 'var(--ds-track-dsa)', off = 'var(--ds-line-strong)'
  // Done rows are travelled end to end; the current row is travelled only up to its station.
  const line = l.state === 'done' ? on : current ? `linear-gradient(${on} 50%, ${off} 50%)` : off
  return (
    <li className="grid grid-cols-[40px_1fr] sm:grid-cols-[40px_1fr_auto] gap-x-3 items-stretch rounded-[var(--ds-radius-s)] px-2"
      style={current ? { background: 'var(--ds-accent-soft)' } : undefined} aria-current={current ? 'step' : undefined}>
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
