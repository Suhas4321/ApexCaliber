/**
 * /design?view=components: the UI-1 component set (UI_UX_PLAN § 4.4), every piece in every state,
 * in both themes. Primitives: Radix (already the project's choice) for dialog, popover, tooltip,
 * tabs and accordion; Sonner for toasts (pick-ui-library). Motion uses the tokens in tokens.css;
 * the dedicated motion pass decides anything beyond these defaults.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Popover from '@radix-ui/react-popover'
import * as Tooltip from '@radix-ui/react-tooltip'
import * as Tabs from '@radix-ui/react-tabs'
import * as Accordion from '@radix-ui/react-accordion'
import { Toaster, toast } from 'sonner'
import {
  AlertTriangle, ArrowRight, BookOpen, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, Info, Lightbulb,
  Lock, PanelLeftOpen, RefreshCw, RotateCcw, Search, Settings2, Split, Trash2, X,
} from 'lucide-react'
import { FlashcardDeck } from './DesignLesson'
import { BoxTick, DrawCheck, StatefulButton } from '../design/motion'

const container = () => (typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null)

const GROUPS = [
  ['buttons', 'Buttons'], ['links', 'Links'], ['cards', 'Cards'], ['choices', 'Choices'], ['tabs', 'Tabs'],
  ['steppers', 'Steppers'], ['progress', 'Progress'], ['badges', 'Badges'], ['disclosure', 'Disclosure'],
  ['overlays', 'Overlays'], ['story', 'Story cards'], ['flashcard', 'Flashcard'], ['callouts', 'Callouts'], ['states', 'Empty, loading, error'],
] as const

export default function ComponentsPage() {
  return (
    <Tooltip.Provider delayDuration={400} skipDelayDuration={200}>
      <div className="mx-auto max-w-[1100px] pt-8 sm:pt-10">
        <h1 className="ds-display text-[32px] sm:text-[36px] leading-[1.1] font-[650]">Components</h1>
        <p className="mt-2 text-[16px] max-w-[64ch]" style={{ color: 'var(--ds-text-2)' }}>
          Every shared piece, built once, in all its states. Switch the theme in the header to check dark mode.
        </p>
        <nav aria-label="Components" className="mt-6 flex flex-wrap gap-1.5">
          {GROUPS.map(([id, label]) => <a key={id} href={`#c-${id}`} className="ds-badge no-underline" style={{ color: 'var(--ds-text)' }}>{label}</a>)}
        </nav>

        <Group id="buttons" title="Buttons"><ButtonsDemo /></Group>
        <Group id="links" title="Links"><LinksDemo /></Group>
        <Group id="cards" title="Cards"><CardsDemo /></Group>
        <Group id="choices" title="Choices"><ChoicesDemo /></Group>
        <Group id="tabs" title="Tabs and segmented control"><TabsDemo /></Group>
        <Group id="steppers" title="Steppers"><SteppersDemo /></Group>
        <Group id="progress" title="Progress"><ProgressDemo /></Group>
        <Group id="badges" title="Badges"><BadgesDemo /></Group>
        <Group id="disclosure" title="Disclosure"><DisclosureDemo /></Group>
        <Group id="overlays" title="Overlays"><OverlaysDemo /></Group>
        <Group id="story" title="Story cards"><StoryCarousel /></Group>
        <Group id="flashcard" title="Flashcard"><FlashcardDeck /></Group>
        <Group id="callouts" title="Callouts"><CalloutsDemo /></Group>
        <Group id="states" title="Empty, loading, error"><StatesDemo /></Group>
      </div>
      <Toaster position="bottom-right" toastOptions={{
        style: { background: 'var(--ds-surface)', color: 'var(--ds-text)', border: '1px solid var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)', fontFamily: 'var(--ds-font-text)' },
      }} />
    </Tooltip.Provider>
  )
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={`c-${id}`} className="mt-14 scroll-mt-20" aria-labelledby={`c-${id}-h`}>
      <h2 id={`c-${id}-h`} className="ds-display text-[22px] font-[650] mb-4">{title}</h2>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 md:grid-cols-[120px_1fr] md:items-center py-4 border-t first:border-t-0" style={{ borderColor: 'var(--ds-line)' }}>
      <span className="text-[14px]" style={{ color: 'var(--ds-text-3)' }}>{label}</span>
      <div className="flex flex-wrap items-center gap-2.5 min-w-0">{children}</div>
    </div>
  )
}

const Panel = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`ds-panel px-5 sm:px-6 py-2 ${className}`}>{children}</div>

/* ─────────────────────────────── buttons, links ─────────────────────────────── */

function ButtonsDemo() {
  return (
    <Panel>
      <Row label="Variants">
        <button className="ds-btn ds-btn--primary">Start lesson</button>
        <button className="ds-btn ds-btn--secondary">Preview</button>
        <button className="ds-btn ds-btn--ghost">Skip for now</button>
        <button className="ds-btn ds-btn--danger"><Trash2 size={16} aria-hidden /> Reset progress</button>
      </Row>
      <Row label="Sizes">
        <button className="ds-btn ds-btn--primary ds-btn--s">Small</button>
        <button className="ds-btn ds-btn--primary">Medium</button>
        <button className="ds-btn ds-btn--primary ds-btn--l">Large</button>
      </Row>
      <Row label="Icon">
        {[[Bookmark, 'Save lesson'], [Settings2, 'Settings'], [X, 'Close']].map(([Icon, label]) => {
          const I = Icon as typeof Bookmark
          return (
            <Tooltip.Root key={label as string}>
              <Tooltip.Trigger asChild>
                <button className="ds-btn ds-btn--secondary !px-0 w-10" aria-label={label as string}><I size={17} aria-hidden /></button>
              </Tooltip.Trigger>
              <Tooltip.Portal container={container()}>
                <Tooltip.Content sideOffset={6} className="ds-floating ds-tooltip">{label as string}</Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )
        })}
      </Row>
      <Row label="States">
        <button className="ds-btn ds-btn--primary" disabled>Disabled</button>
        <StatefulButton label="Save notes (try me)" busyLabel="Saving" doneLabel="Saved"
          run={() => new Promise((r) => window.setTimeout(r, 1200))} />
        <span className="text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>Saving, then a drawn ✓, then back. The width never changes. Press scales to 0.98.</span>
      </Row>
    </Panel>
  )
}

function LinksDemo() {
  return (
    <Panel>
      <Row label="Inline">
        <p className="text-[16px]">Read <a href="#top" style={{ color: 'var(--ds-accent-text)' }}>Dicts and sets</a> first, then come back.</p>
      </Row>
      <Row label="Nav">
        <a href="#top" className="ds-nav-item" aria-current="page">Home</a>
        <a href="#top" className="ds-nav-item">Practice</a>
        <a href="#top" className="ds-nav-item">Progress</a>
      </Row>
      <Row label="Breadcrumb">
        <nav aria-label="Breadcrumb example"><ol className="flex items-center gap-1 text-[14px]">
          <li className="flex items-center gap-1"><a href="#top" className="no-underline" style={{ color: 'var(--ds-text-2)' }}>Tracks</a><ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden /></li>
          <li className="flex items-center gap-1"><a href="#top" className="no-underline" style={{ color: 'var(--ds-text-2)' }}>DSA</a><ChevronRight size={14} style={{ color: 'var(--ds-text-3)' }} aria-hidden /></li>
          <li className="font-[600]" aria-current="page">Two Pointers</li>
        </ol></nav>
      </Row>
    </Panel>
  )
}

/* ─────────────────────────────── cards ─────────────────────────────── */

type RowState = 'default' | 'current' | 'done' | 'locked'
function LessonRow({ state, title, summary }: { state: RowState; title: string; summary: string }) {
  const c = 'var(--ds-track-dsa)'
  return (
    <a href="#top" className="ds-row-link flex items-start gap-3 px-3 py-3 rounded-[var(--ds-radius-m)] no-underline"
      aria-current={state === 'current' ? 'step' : undefined}
      style={{ color: 'var(--ds-text)', ...(state === 'current' ? { background: 'color-mix(in srgb, var(--ds-track-dsa) 9%, var(--ds-surface))' } : {}) }}>
      <span className="mt-0.5 grid place-items-center size-5 shrink-0 rounded-full" aria-hidden style={{
        border: `2.5px solid ${state === 'done' ? 'var(--ds-success)' : state === 'current' ? c : 'var(--ds-line-strong)'}`,
        background: state === 'done' ? 'var(--ds-success)' : 'transparent',
      }}>{state === 'done' && <Check size={11} strokeWidth={3.5} color="var(--ds-surface)" />}</span>
      <span className="grid gap-0.5 min-w-0">
        <span className="font-[600] text-[15.5px] flex flex-wrap items-baseline gap-x-2">
          {title}
          {state === 'current' && <span className="text-[13px]" style={{ color: 'var(--ds-accent-text)' }}>In progress</span>}
          {state === 'done' && <span className="sr-only">(done)</span>}
        </span>
        <span className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{summary}</span>
        {state === 'locked' && (
          <span className="mt-1 text-[13.5px] flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}>
            <Lock size={13} aria-hidden /> Learn first: <span style={{ color: 'var(--ds-accent-text)' }}>Dicts and sets</span> · preview open
          </span>
        )}
      </span>
      <span className="ml-auto ds-num text-[13px] whitespace-nowrap" style={{ color: 'var(--ds-text-3)' }}>12 min</span>
    </a>
  )
}

function CardsDemo() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="grid gap-4 content-start">
        {/* Track card */}
        <a href="#top" className="ds-card-link ds-panel p-5 no-underline grid gap-3" style={{ color: 'var(--ds-text)' }}>
          <span className="flex items-center gap-2.5 font-[650] text-[17px]"><span className="ds-line-bullet" style={{ background: 'var(--ds-track-databases)' }} aria-hidden />Databases &amp; SQL</span>
          <span className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Model data, write queries, and know why one is slow.</span>
          <span className="flex items-center gap-3">
            <span className="ds-progress flex-1" role="progressbar" aria-valuenow={4} aria-valuemin={0} aria-valuemax={9} aria-label="Databases lessons done"><span style={{ transform: 'scaleX(0.44)' }} /></span>
            <span className="ds-num text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>4/9</span>
          </span>
          <span className="text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Next: <span style={{ color: 'var(--ds-text)' }}>Indexes and slow queries</span></span>
        </a>
        {/* Info card */}
        <div className="ds-panel p-5">
          <p className="flex items-center gap-2 font-[650]"><Info size={17} style={{ color: 'var(--ds-text-2)' }} aria-hidden /> How ranks work</p>
          <p className="mt-1.5 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Points come from finished lessons and solved practice, never from time spent.</p>
        </div>
      </div>
      <div className="grid gap-4 content-start">
        <div className="ds-panel p-1.5">
          <p className="px-3 pt-2.5 pb-1 text-[13px]" style={{ color: 'var(--ds-text-3)' }}>Lesson rows: done, current, default, locked preview</p>
          <LessonRow state="done" title="Lists and what each operation costs" summary="Indexing, slicing, append versus insert." />
          <LessonRow state="current" title="Strings, split and join" summary="Why strings never change, and building them fast." />
          <LessonRow state="default" title="Dicts and sets: why in is fast" summary="Hashing in plain words, counting, lookups." />
          <LessonRow state="locked" title="Tuples, unpacking, enumerate and zip" summary="Loop over pairs without index bugs." />
        </div>
        <div className="ds-panel p-1.5">
          <p className="px-3 pt-2.5 pb-1 text-[13px]" style={{ color: 'var(--ds-text-3)' }}>Practice rows</p>
          {[['Two Sum', 'Easy', 'Hash map', 'Solved'], ['Container With Most Water', 'Medium', 'Two pointers', 'Attempted'], ['Trapping Rain Water', 'Hard', 'Two pointers', '']].map(([t, d, p, s]) => (
            <a key={t} href="#top" className="ds-row-link flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-3 rounded-[var(--ds-radius-m)] no-underline" style={{ color: 'var(--ds-text)' }}>
              <span className="font-[600] text-[15px]">{t}</span>
              <Difficulty level={d as Level} />
              <span className="text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>{p}</span>
              <span className="ml-auto text-[13.5px] flex items-center gap-1.5" style={{ color: s === 'Solved' ? 'var(--ds-success)' : 'var(--ds-text-3)' }}>
                {s === 'Solved' && <Check size={14} aria-hidden />}{s || 'Not started'}
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────── choices ─────────────────────────────── */

function ChoicesDemo() {
  const [radio, setRadio] = useState<number | null>(1)
  const [checks, setChecks] = useState([true, false, true])
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="ds-panel p-5 grid gap-2">
        <p className="text-[13px] mb-1" style={{ color: 'var(--ds-text-3)' }}>Radio cards: idle, selected</p>
        <div role="radiogroup" aria-label="Time complexity" className="grid gap-2">
          {['O(n²): check every pair', 'O(n): one pass with a hash map', 'O(n log n): sort first'].map((c, i) => (
            <button key={c} role="radio" aria-checked={radio === i} onClick={() => setRadio(i)} className="ds-choice"><span className="ds-choice__dot" aria-hidden />{c}</button>
          ))}
        </div>
        <p className="text-[13px] mt-3 mb-1" style={{ color: 'var(--ds-text-3)' }}>After checking: correct, incorrect, disabled</p>
        <button role="radio" aria-checked="false" disabled className="ds-choice" data-result="correct"><span className="ds-choice__dot" aria-hidden />O(n): one pass<span className="ml-auto"><DrawCheck size={16} color="var(--ds-success)" label="correct" /></span></button>
        <button role="radio" aria-checked="true" disabled className="ds-choice" data-result="incorrect"><span className="ds-choice__dot" aria-hidden />O(n²): every pair<X size={16} className="ml-auto" style={{ color: 'var(--ds-danger)' }} aria-label="incorrect" /></button>
        <button role="radio" aria-checked="false" disabled className="ds-choice"><span className="ds-choice__dot" aria-hidden />O(n log n): sort first</button>
      </div>
      <div className="ds-panel p-5 grid gap-2 content-start">
        <p className="text-[13px] mb-1" style={{ color: 'var(--ds-text-3)' }}>Checkbox cards: pick all that apply</p>
        {['Reads far outnumber writes', 'Data changes every second', 'A little staleness is fine'].map((c, i) => (
          <button key={c} role="checkbox" aria-checked={checks[i]} onClick={() => setChecks(checks.map((v, j) => (j === i ? !v : v)))} className="ds-choice">
            <span className="ds-choice__box" aria-hidden><BoxTick /></span>{c}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ─────────────────────────────── tabs ─────────────────────────────── */

/** Radix Tabs with one indicator that slides to the active trigger. Arrow keys move between tabs. */
function SlidingTabs({ items, variant, label, children }: { items: string[]; variant: 'tabs' | 'segmented'; label: string; children: (v: string) => ReactNode }) {
  const [value, setValue] = useState(items[0])
  const listRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>('[data-state="active"]')
    if (active && barRef.current) {
      // Fixed 100px base, sized with scaleX: only transform animates (no width transition).
      // The first placement is instant; only later tab changes slide.
      const bar = barRef.current
      if (!placed.current) bar.style.transition = 'none'
      bar.style.transform = `translateX(${active.offsetLeft}px) scaleX(${active.offsetWidth / 100})`
      if (!placed.current) { void bar.offsetWidth; bar.style.transition = ''; placed.current = true }
    }
  }, [value])
  const seg = variant === 'segmented'
  return (
    <Tabs.Root value={value} onValueChange={setValue}>
      <Tabs.List ref={listRef} aria-label={label} className={`relative inline-flex ${seg ? 'p-1 rounded-[var(--ds-radius-m)]' : 'gap-1 border-b w-full'}`}
        style={seg ? { background: 'var(--ds-sunken)' } : { borderColor: 'var(--ds-line)' }}>
        <span ref={barRef} aria-hidden className={`ds-tabs-indicator left-0 ${seg ? 'top-1 bottom-1 rounded-[var(--ds-radius-s)]' : '-bottom-px h-[2px]'}`}
          style={seg ? { background: 'var(--ds-surface)', boxShadow: '0 1px 2px rgb(0 0 0 / 0.08), 0 0 0 1px var(--ds-line)' } : { background: 'var(--ds-accent)' }} />
        {items.map((it) => (
          <Tabs.Trigger key={it} value={it} className={`relative z-[1] font-[600] text-[14px] ${seg ? 'h-8 px-3.5' : 'h-10 px-3'}`}
            style={{ color: value === it ? 'var(--ds-text)' : 'var(--ds-text-2)' }}>{it}</Tabs.Trigger>
        ))}
      </Tabs.List>
      {items.map((it) => <Tabs.Content key={it} value={it} className="pt-4">{children(it)}</Tabs.Content>)}
    </Tabs.Root>
  )
}

function TabsDemo() {
  const code: Record<string, string> = {
    Python: 'seen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        return [seen[target - x], i]\n    seen[x] = i',
    Java: 'Map<Integer, Integer> seen = new HashMap<>();\nfor (int i = 0; i < nums.length; i++) {\n    Integer j = seen.get(target - nums[i]);\n    if (j != null) return new int[]{j, i};\n    seen.put(nums[i], i);\n}',
    'C++': 'unordered_map<int, int> seen;\nfor (int i = 0; i < nums.size(); i++) {\n    auto it = seen.find(target - nums[i]);\n    if (it != seen.end()) return {it->second, i};\n    seen[nums[i]] = i;\n}',
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="ds-panel p-5">
        <SlidingTabs items={['Story', 'Idea', 'See it', 'Check']} variant="tabs" label="Lesson sections">
          {(v) => <p className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>The <strong style={{ color: 'var(--ds-text)' }}>{v}</strong> panel. Tabs are for switching views of one thing; lesson sections themselves stay on one page.</p>}
        </SlidingTabs>
      </div>
      <div className="ds-panel p-5">
        <SlidingTabs items={['Python', 'Java', 'C++']} variant="segmented" label="Code language">
          {(v) => <pre className="ds-stage px-4 py-3 text-[13px] leading-[1.65] overflow-x-auto ds-scroll-quiet"><code>{code[v]}</code></pre>}
        </SlidingTabs>
      </div>
    </div>
  )
}

/* ─────────────────────────────── steppers ─────────────────────────────── */

function SteppersDemo() {
  const steps = ['Story', 'Idea', 'See it', 'Check', 'Interview', 'Practice']
  const current = 2
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="ds-panel p-5">
        <p className="text-[13px] mb-4" style={{ color: 'var(--ds-text-3)' }}>Horizontal: lesson and practice steps</p>
        <ol className="flex items-start ds-scroll-quiet overflow-x-auto pb-1" aria-label="Lesson steps">
          {steps.map((s, i) => {
            const done = i < current, now = i === current
            return (
              <li key={s} className="flex-1 min-w-[72px] grid justify-items-center gap-2 relative" aria-current={now ? 'step' : undefined}>
                {i > 0 && <span aria-hidden className="absolute top-[13px] right-1/2 w-full h-[2px] -z-0" style={{ background: done || now ? 'var(--ds-accent)' : 'var(--ds-line)' }} />}
                <a href="#top" className="relative grid place-items-center size-7 rounded-full text-[13px] font-[650] no-underline ds-num" style={{
                  background: done ? 'var(--ds-accent)' : 'var(--ds-surface)', color: done ? 'var(--ds-on-accent)' : now ? 'var(--ds-accent-text)' : 'var(--ds-text-3)',
                  border: `2px solid ${done || now ? 'var(--ds-accent)' : 'var(--ds-line-strong)'}`,
                }} aria-label={`${s}${done ? ', done' : now ? ', current' : ''}`}>{done ? <Check size={14} strokeWidth={3} aria-hidden /> : i + 1}</a>
                <span className="text-[13px]" style={{ color: now ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: now ? 650 : 450 }}>{s}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="ds-panel p-5">
        <p className="text-[13px] mb-3" style={{ color: 'var(--ds-text-3)' }}>Vertical: track outline</p>
        <ol className="relative ml-2 pl-6" aria-label="Module outline">
          <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] -translate-x-1/2 rounded-full" style={{ background: 'var(--ds-line)' }} />
          {['Python for DSA', 'Arrays & Hashing', 'Two Pointers', 'Sliding Window'].map((m, i) => (
            <li key={m} className="relative py-1.5 text-[14.5px]" aria-current={i === 1 ? 'location' : undefined} style={{ color: i === 1 ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: i === 1 ? 650 : 450 }}>
              <span aria-hidden className="absolute -left-6 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{
                width: i === 1 ? 14 : 10, height: i === 1 ? 14 : 10,
                background: i === 0 ? 'var(--ds-track-dsa)' : 'var(--ds-surface)', border: `${i === 1 ? 3 : 2}px solid ${i <= 1 ? 'var(--ds-track-dsa)' : 'var(--ds-line-strong)'}`,
              }} />
              {m}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

/* ─────────────────────────────── progress, badges ─────────────────────────────── */

function Ring({ value, max, size = 56, label }: { value: number; max: number; size?: number; label: string }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ds-sunken)" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ds-accent)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - value / max)} style={{ transition: 'stroke-dashoffset var(--ds-dur-progress) var(--ds-ease-out)' }} />
      </svg>
      <span className="absolute ds-num text-[13px] font-[650]">{Math.round((value / max) * 100)}%</span>
    </span>
  )
}

function ProgressDemo() {
  const [v, setV] = useState(4)
  return (
    <Panel>
      <Row label="Bar">
        <span className="ds-progress w-full max-w-[320px]" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={9} aria-label="Lessons done"><span style={{ transform: `scaleX(${v / 9})` }} /></span>
        <span className="ds-num text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{v}/9</span>
        <button className="ds-btn ds-btn--secondary ds-btn--s" onClick={() => setV((x) => (x >= 9 ? 0 : x + 1))}>Finish a lesson</button>
      </Row>
      <Row label="Ring"><Ring value={v} max={9} label="Module progress" /><Ring value={14} max={116} size={44} label="Practice solved" /></Row>
      <Row label="Step dots">
        <span className="flex items-center gap-1.5" role="img" aria-label="Step 3 of 6">
          {Array.from({ length: 6 }, (_, i) => <span key={i} className="h-2 rounded-full" style={{ width: i === 2 ? 20 : 8, background: i <= 2 ? 'var(--ds-accent)' : 'var(--ds-line-strong)' }} />)}
        </span>
      </Row>
      <Row label="Count badge"><span className="ds-badge ds-num">3 of 12 lessons</span><span className="ds-badge ds-num">14 solved</span></Row>
    </Panel>
  )
}

type Level = 'Easy' | 'Medium' | 'Hard'
function Difficulty({ level }: { level: Level }) {
  const t = { Easy: 'success', Medium: 'warning', Hard: 'danger' }[level]
  return <span className="ds-badge" style={{ color: `var(--ds-${t})`, background: `var(--ds-${t}-soft)`, borderColor: 'transparent' }}>{level}</span>
}

function BadgesDemo() {
  return (
    <Panel>
      <Row label="Difficulty"><Difficulty level="Easy" /><Difficulty level="Medium" /><Difficulty level="Hard" /></Row>
      <Row label="Type">{['Lesson', 'Practice', 'High-level design', 'Low-level design', 'OOP'].map((t) => <span key={t} className="ds-badge">{t}</span>)}</Row>
      <Row label="Status">
        <span className="ds-badge" style={{ color: 'var(--ds-success)' }}><Check size={13} aria-hidden /> Done</span>
        <span className="ds-badge" style={{ color: 'var(--ds-accent-text)', background: 'var(--ds-accent-soft)', borderColor: 'transparent' }}>In progress</span>
        <span className="ds-badge"><Lock size={12} aria-hidden /> Learn first</span>
        <span className="ds-badge">Illustrative scenario</span>
      </Row>
      <Row label="Rank"><span className="ds-badge" style={{ color: 'var(--ds-accent-text)', background: 'var(--ds-accent-soft)', borderColor: 'transparent' }}>Junior II</span></Row>
    </Panel>
  )
}

/* ─────────────────────────────── disclosure ─────────────────────────────── */

function DisclosureDemo() {
  const [more, setMore] = useState(false)
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Accordion.Root type="multiple" defaultValue={['a']} className="ds-panel px-1.5">
        {[['a', 'Why is lookup in a dict O(1) on average?', 'The key is hashed to a slot, so Python jumps straight there instead of scanning. Collisions make the worst case slower, but they are rare with a good hash.'],
          ['b', 'When is a list faster than a set?', 'For a handful of items, or when you need order and duplicates. Building a set costs time too.'],
          ['c', 'Can a list be a dict key?', 'No. Keys must be hashable, and a list can change after it is hashed. Use a tuple.']].map(([v, q, a], i) => (
          <Accordion.Item key={v} value={v} className={i ? 'border-t' : ''} style={{ borderColor: 'var(--ds-line)' }}>
            <Accordion.Header>
              <Accordion.Trigger className="w-full flex items-center gap-3 text-left px-3.5 py-3.5 font-[600] text-[15px]">
                {q}<ChevronDown size={17} className="ds-accordion-chevron ml-auto shrink-0" style={{ color: 'var(--ds-text-3)' }} aria-hidden />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="ds-accordion-content">
              <p className="px-3.5 pb-4 text-[15px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{a}</p>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
      <div className="ds-panel p-5">
        <p className="text-[15.5px] leading-relaxed">
          A hash map trades memory for speed: it stores every key once so that each later lookup is a jump, not a search.
          {more && ' That is why counting problems, two-sum style pairing and duplicate checks almost always start with one. The cost is extra space proportional to the number of keys, which interviewers will ask you to state.'}
        </p>
        <button className="ds-btn ds-btn--ghost ds-btn--s mt-2 !px-0" aria-expanded={more} onClick={() => setMore(!more)} style={{ color: 'var(--ds-accent-text)' }}>
          {more ? 'Show less' : 'Show more'}
        </button>
      </div>
    </div>
  )
}

/* ─────────────────────────────── overlays ─────────────────────────────── */

const COMMANDS = ['Go to Home', 'Go to Practice', 'Open DSA track', 'Open lesson: Strings, split and join', 'Open lesson: Caching and where it lives', 'Switch theme', 'Open Sandbox']

function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const hits = COMMANDS.filter((c) => c.toLowerCase().includes(q.toLowerCase()))
  const close = () => { setOpen(false); setQ(''); setI(0) }
  return (
    <Dialog.Root open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <Dialog.Trigger className="ds-btn ds-btn--secondary"><Search size={16} aria-hidden /> Command palette</Dialog.Trigger>
      <Dialog.Portal container={container()}>
        <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
        <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-[22%] z-50 w-[min(560px,92vw)] -translate-x-1/2 rounded-[var(--ds-radius-l)] border overflow-hidden"
          style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <div className="flex items-center gap-2.5 px-4 border-b" style={{ borderColor: 'var(--ds-line)' }}>
            <Search size={17} style={{ color: 'var(--ds-text-3)' }} aria-hidden />
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setI(0) }} placeholder="Search lessons, tracks, actions"
              role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={hits[i] ? `cmd-${i}` : undefined} aria-label="Search commands"
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)) }
                if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
                if (e.key === 'Enter' && hits[i]) { toast(hits[i]); close() }
              }}
              className="ds-bare flex-1 h-12 bg-transparent text-[15.5px]" style={{ color: 'var(--ds-text)' }} />
            <kbd className="text-[12px] px-1.5 rounded border" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-3)' }}>Esc</kbd>
          </div>
          <ul id="cmd-list" role="listbox" aria-label="Results" className="p-1.5 max-h-[300px] overflow-y-auto ds-scroll-quiet">
            {hits.map((c, k) => (
              <li key={c} id={`cmd-${k}`} role="option" aria-selected={k === i} onMouseMove={() => setI(k)} onClick={() => { toast(c); close() }}
                className="flex items-center gap-2 px-3 h-10 rounded-[var(--ds-radius-s)] text-[14.5px] cursor-pointer"
                style={k === i ? { background: 'var(--ds-sunken)', color: 'var(--ds-text)' } : { color: 'var(--ds-text-2)' }}>
                {c}{k === i && <ArrowRight size={15} className="ml-auto" aria-hidden />}
              </li>
            ))}
            {!hits.length && <li className="px-3 py-6 text-center text-[14px]" style={{ color: 'var(--ds-text-3)' }}>No match for “{q}”.</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function OverlaysDemo() {
  return (
    <Panel>
      <Row label="Dialog">
        <Dialog.Root>
          <Dialog.Trigger className="ds-btn ds-btn--danger"><Trash2 size={16} aria-hidden /> Reset progress</Dialog.Trigger>
          <Dialog.Portal container={container()}>
            <Dialog.Overlay className="ds-overlay fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
            <Dialog.Content className="ds-dialog fixed left-1/2 top-1/2 z-50 w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[var(--ds-radius-l)] border p-6"
              style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
              <Dialog.Title className="ds-display text-[20px] font-[650]">Reset all progress?</Dialog.Title>
              <Dialog.Description className="mt-2 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>
                This clears 23 finished lessons and 14 solved problems. It can’t be undone.
              </Dialog.Description>
              <div className="mt-6 flex justify-end gap-2">
                <Dialog.Close className="ds-btn ds-btn--secondary">Cancel</Dialog.Close>
                <Dialog.Close className="ds-btn ds-btn--danger" onClick={() => toast('Progress kept: this is only a demo.')}>Reset</Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <span className="text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>Focus is trapped; Escape closes; focus returns to the button.</span>
      </Row>
      <Row label="Drawer">
        <Dialog.Root>
          <Dialog.Trigger className="ds-btn ds-btn--secondary"><PanelLeftOpen size={16} aria-hidden /> Open drawer</Dialog.Trigger>
          <Dialog.Portal container={container()}>
            <Dialog.Overlay className="ds-overlay fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] p-5" style={{ background: 'var(--ds-surface)', boxShadow: 'var(--ds-shadow-overlay)' }}>
              <Dialog.Title className="font-[650] text-[16px]">Lessons</Dialog.Title>
              <p className="mt-2 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Used for navigation and the lesson list below 1024px.</p>
              <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2 absolute right-3 top-3" aria-label="Close"><X size={18} aria-hidden /></Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </Row>
      <Row label="Popover">
        <Popover.Root>
          <Popover.Trigger className="ds-btn ds-btn--secondary">What is a TTL?</Popover.Trigger>
          <Popover.Portal container={container()}>
            <Popover.Content sideOffset={8} align="start" className="ds-floating w-[280px] p-4 text-[14.5px] leading-relaxed">
              <strong>Time to live.</strong> How long a cached copy may be served before it expires and the next read fetches a fresh one.
              <Popover.Arrow width={12} height={6} style={{ fill: 'var(--ds-surface)' }} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </Row>
      <Row label="Tooltip">
        <Tooltip.Root>
          <Tooltip.Trigger asChild><button className="ds-btn ds-btn--secondary">Hover or focus me</button></Tooltip.Trigger>
          <Tooltip.Portal container={container()}><Tooltip.Content sideOffset={6} className="ds-floating ds-tooltip">Short hint, never essential info</Tooltip.Content></Tooltip.Portal>
        </Tooltip.Root>
      </Row>
      <Row label="Toast">
        <button className="ds-btn ds-btn--secondary" onClick={() => toast.success('Lesson saved', { description: 'Strings, split and join' })}>Success</button>
        <button className="ds-btn ds-btn--secondary" onClick={() => toast.error('Couldn’t save', { description: 'You’re offline. We’ll retry when you’re back.' })}>Error</button>
      </Row>
      <Row label="Command"><CommandPalette /></Row>
    </Panel>
  )
}

/* ─────────────────────────────── story cards ─────────────────────────────── */

const STORY = [
  ['The problem', 'A sale starts and every product page runs three queries. The database answers the same few hundred questions again and again.'],
  ['The idea', 'Keep the answers you just gave somewhere faster, and reuse them for a short while.'],
  ['The catch', 'A copy can go out of date. How long you allow that is the real design decision.'],
]

/** In-section carousel: always visible, buttons and ←/→ keys move between cards. */
function StoryCarousel() {
  const [i, setI] = useState(0)
  const go = (n: number) => setI(Math.max(0, Math.min(STORY.length - 1, n)))
  return (
    <section aria-roledescription="carousel" aria-label="Story: why caches exist" className="ds-panel p-5 sm:p-6 max-w-[720px]"
      tabIndex={0} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1) }}>
      <div aria-live="polite" aria-roledescription="slide" aria-label={`${i + 1} of ${STORY.length}`} className="min-h-[120px]">
        <p className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>{STORY[i][0]}</p>
        <p className="mt-2 text-[18px] leading-relaxed">{STORY[i][1]}</p>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className="ds-btn ds-btn--secondary ds-btn--s !px-2" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous card"><ChevronLeft size={17} aria-hidden /></button>
        <span className="flex gap-1.5" aria-hidden>{STORY.map((_, k) => <span key={k} className="h-1.5 rounded-full" style={{ width: k === i ? 18 : 6, background: k === i ? 'var(--ds-accent)' : 'var(--ds-line-strong)', transition: 'width var(--ds-dur-indicator) var(--ds-ease-out)' }} />)}</span>
        <button className="ds-btn ds-btn--secondary ds-btn--s !px-2" onClick={() => go(i + 1)} disabled={i === STORY.length - 1} aria-label="Next card"><ChevronRight size={17} aria-hidden /></button>
        <span className="ml-auto ds-num text-[13px]" style={{ color: 'var(--ds-text-3)' }}>{i + 1} / {STORY.length} · ← → keys</span>
      </div>
    </section>
  )
}

/* ─────────────────────────────── callouts ─────────────────────────────── */

function CalloutsDemo() {
  const items: [typeof BookOpen, string, string, string][] = [
    [BookOpen, 'In simple terms', 'A cache is a sticky note next to your desk so you stop walking to the filing cabinet.', 'accent'],
    [Split, 'Where this analogy breaks', 'A sticky note never updates itself. A real cache needs a rule for when the copy is too old.', 'warning'],
    [AlertTriangle, 'Warning', 'Never cache a checkout price: a stale copy here costs real money.', 'danger'],
    [Lightbulb, 'Tip', 'Say the TTL out loud in interviews and explain why you picked it.', 'success'],
  ]
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {items.map(([Icon, title, text, tone]) => (
        <div key={title} className="ds-callout" style={{ background: `var(--ds-${tone}-soft)`, borderColor: `color-mix(in srgb, var(--ds-${tone === 'accent' ? 'accent' : tone}) 30%, transparent)` }}>
          <span aria-hidden style={{ color: tone === 'accent' ? 'var(--ds-accent-text)' : `var(--ds-${tone})` }}><Icon size={18} /></span>
          <div><p className="font-[650] text-[15px]">{title}</p><p className="mt-1 text-[15px] leading-relaxed">{text}</p></div>
        </div>
      ))}
    </div>
  )
}

/* ─────────────────────────────── empty, loading, error ─────────────────────────────── */

function StatesDemo() {
  const [run, setRun] = useState(0)
  return (
    <div className="grid gap-3">
    <div><button className="ds-btn ds-btn--ghost ds-btn--s" onClick={() => setRun(run + 1)}><RotateCcw size={14} aria-hidden /> Replay drawings</button></div>
    <div key={run} className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="ds-panel p-5 grid gap-3 content-start" aria-busy="true" aria-label="Loading lessons">
        <p className="text-[13px]" style={{ color: 'var(--ds-text-3)' }}>Loading: shaped like the rows it replaces</p>
        {[0, 1, 2].map((k) => (
          <div key={k} className="flex items-start gap-3">
            <span className="ds-skeleton size-5 !rounded-full shrink-0" />
            <span className="grid gap-2 flex-1"><span className="ds-skeleton h-3.5 w-3/4" /><span className="ds-skeleton h-3 w-1/2" /></span>
          </div>
        ))}
      </div>
      <div className="ds-panel p-6 grid justify-items-center text-center gap-2 content-center">
        <EmptyArt />
        <p className="font-[650]">No practice matches “heaps”</p>
        <p className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Heaps open after Trees. Try “tree” or clear the filter.</p>
        <button className="ds-btn ds-btn--secondary ds-btn--s mt-1">Clear filter</button>
      </div>
      <div className="ds-panel p-6 grid justify-items-center text-center gap-2 content-center" role="alert">
        <OfflineArt />
        <p className="font-[650]">Couldn’t load your progress</p>
        <p className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>The server didn’t answer. Your work is saved on this device.</p>
        <button className="ds-btn ds-btn--primary ds-btn--s mt-1"><RefreshCw size={14} aria-hidden /> Try again</button>
      </div>
    </div>
    </div>
  )
}

/**
 * Empty and error art: drawn in once when the state appears (60 ms apart, 600 ms each), then still.
 * Thin strokes in text colours so it reads as part of the page, not clip art.
 */
const n = (i: number) => ({ '--i': i }) as React.CSSProperties

function EmptyArt() {
  return (
    <svg className="ds-illustration mb-1" width="120" height="84" viewBox="0 0 120 84" fill="none" aria-hidden
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* A short list with nothing in it, and a lens looking at it. */}
      <rect x="10" y="10" width="70" height="60" rx="8" stroke="var(--ds-line-strong)" pathLength={1} style={n(0)} />
      <path d="M22 28h30M22 40h22M22 52h26" stroke="var(--ds-line-strong)" pathLength={1} style={n(1)} />
      <circle cx="84" cy="48" r="16" stroke="var(--ds-text-3)" fill="var(--ds-surface)" pathLength={1} style={n(2)} />
      <path d="M96 60l12 12" stroke="var(--ds-text-3)" strokeWidth="3" pathLength={1} style={n(3)} />
      <path d="M78 48h12" stroke="var(--ds-accent)" pathLength={1} style={n(4)} />
    </svg>
  )
}

function OfflineArt() {
  return (
    <svg className="ds-illustration mb-1" width="120" height="84" viewBox="0 0 120 84" fill="none" aria-hidden
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* A plug pulled out of its socket: the connection, not the user, is the problem. */}
      <path d="M6 42h26" stroke="var(--ds-text-3)" pathLength={1} style={n(0)} />
      <rect x="32" y="32" width="16" height="20" rx="4" stroke="var(--ds-text-3)" pathLength={1} style={n(1)} />
      <path d="M48 37h7M48 47h7" stroke="var(--ds-text-3)" pathLength={1} style={n(2)} />
      <path d="M114 42H90" stroke="var(--ds-text-3)" pathLength={1} style={n(3)} />
      <rect x="74" y="30" width="16" height="24" rx="4" stroke="var(--ds-text-3)" pathLength={1} style={n(4)} />
      <path d="M62 26l3 7M60 58l4-7M68 42h-3" stroke="var(--ds-danger)" pathLength={1} style={n(5)} />
    </svg>
  )
}
