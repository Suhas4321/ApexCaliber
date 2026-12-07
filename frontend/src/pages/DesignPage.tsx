/**
 * /design: internal design-system specimen (UI-1, docs/ui/UI_UX_PLAN.md § 4 and § 10).
 *
 * Step 1 shows three candidate directions as real UI in light and dark so the owner can pick
 * one in the browser. Palette and mode live in the URL (?palette=&mode=) so every view is
 * shareable and survives refresh. Nothing here touches the rest of the app.
 * Sample lesson text is demonstration copy for the preview, not curriculum content.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Check, Lightbulb, Loader2, Lock, Moon, Search, Sun } from 'lucide-react'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource-variable/literata'
import '../design/tokens.css'

type Palette = 'summit' | 'transit' | 'margin'
type Mode = 'light' | 'dark'

const DIRECTIONS: Record<Palette, { name: string; idea: string; type: string; signature: string }> = {
  summit: {
    name: 'Summit Survey',
    idea: 'A topographic survey sheet: sage ground, pine ink, contour lines. Ties the product to the Apex brand.',
    type: 'Bricolage Grotesque headings · Atkinson Hyperlegible Next text (built for low-vision readability)',
    signature: 'Progress drawn as an elevation profile: each lesson is a step up the climb.',
  },
  transit: {
    name: 'Route Map',
    idea: 'A metro line diagram: near-white ground, black ink, one signal orange. "Track" becomes literal.',
    type: 'Schibsted Grotesk headings · Inter text',
    signature: 'Every track is a line and every lesson a station, all visible at once, locked ones included.',
  },
  margin: {
    name: 'Margin Notes',
    idea: 'A well-made textbook: cool paper, teal ink, serif headings, notes set in the margin.',
    type: 'Literata headings · Inter text',
    signature: '"Where this analogy breaks" and tips sit in the margin beside the paragraph they explain.',
  },
}

// Real lesson titles from the planned Python-for-DSA module (UI_UX_PLAN § 8.3).
type LessonState = 'done' | 'current' | 'next' | 'locked'
const LESSONS: { n: number; title: string; summary: string; mins: number; state: LessonState; first?: string }[] = [
  { n: 1, title: 'Running Python, variables and types', summary: 'Run a file, name values, debug with print.', mins: 12, state: 'done' },
  { n: 2, title: 'Conditions, loops and functions', summary: 'if, for, range, and returning a value.', mins: 15, state: 'done' },
  { n: 3, title: 'Lists and what each operation costs', summary: 'Indexing, slicing, append versus insert.', mins: 18, state: 'done' },
  { n: 4, title: 'Strings, split and join', summary: 'Why strings never change, and building them fast.', mins: 14, state: 'current' },
  { n: 5, title: 'Dicts and sets: why `in` is fast', summary: 'Hashing in plain words, counting, lookups.', mins: 20, state: 'next' },
  { n: 6, title: 'Tuples, unpacking, enumerate and zip', summary: 'Loop over pairs without index bugs.', mins: 12, state: 'locked', first: 'Dicts and sets' },
]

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

export default function DesignPage() {
  const [params, setParams] = useSearchParams()
  const palette = (['summit', 'transit', 'margin'] as const).find((p) => p === params.get('palette')) ?? 'summit'
  const mode: Mode = params.get('mode') === 'dark' ? 'dark' : 'light'
  const set = (key: string, value: string) => setParams((p) => { p.set(key, value); return p }, { replace: true })
  const dir = DIRECTIONS[palette]

  useEffect(() => { document.title = `Design system · ${dir.name}` }, [dir.name])

  return (
    <div data-ds data-palette={palette} data-mode={mode} className="min-h-screen">
      <PreviewSwitcher palette={palette} mode={mode} set={set} />
      <TopBar palette={palette} mode={mode} onMode={() => set('mode', mode === 'dark' ? 'light' : 'dark')} />

      <main className="mx-auto max-w-[1200px] px-4 sm:px-8 pb-24">
        <header className="pt-10 pb-8 max-w-[68ch]">
          <h1 className="ds-display text-[34px] sm:text-[44px] leading-[1.08] font-[650]">{dir.name}</h1>
          <p className="mt-3 text-[17px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{dir.idea}</p>
          <dl className="mt-5 grid gap-2 text-[15px]">
            <Fact label="Type">{dir.type}</Fact>
            <Fact label="Signature">{dir.signature}</Fact>
          </dl>
        </header>

        <Section title="Track page">
          <TrackPage palette={palette} />
        </Section>

        <Section title="Lesson page">
          <LessonSample palette={palette} />
        </Section>

        <Section title="Home: all tracks at a glance">
          <TrackGrid />
        </Section>

        <Section title="Controls">
          <Controls />
        </Section>

        <Section title="Contrast check (computed live from this theme)">
          <ContrastReport palette={palette} mode={mode} />
        </Section>
      </main>
    </div>
  )
}

/* ─────────────────────────────── chrome ─────────────────────────────── */

function PreviewSwitcher({ palette, mode, set }: { palette: Palette; mode: Mode; set: (k: string, v: string) => void }) {
  return (
    <div className="border-b" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-sunken)' }}>
      <div className="mx-auto max-w-[1200px] px-4 sm:px-8 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]">
        <span style={{ color: 'var(--ds-text-2)' }}>Design preview</span>
        <div role="radiogroup" aria-label="Direction" className="flex flex-wrap gap-1.5">
          {(Object.keys(DIRECTIONS) as Palette[]).map((p, i) => (
            <button key={p} role="radio" aria-checked={palette === p} onClick={() => set('palette', p)}
              className={`ds-btn ds-btn--s ${palette === p ? 'ds-btn--primary' : 'ds-btn--secondary'}`}>
              {String.fromCharCode(65 + i)} · {DIRECTIONS[p].name}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Theme" className="flex gap-1.5 sm:ml-auto">
          {(['light', 'dark'] as Mode[]).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => set('mode', m)}
              className={`ds-btn ds-btn--s ${mode === m ? 'ds-btn--primary' : 'ds-btn--secondary'}`}>
              {m === 'light' ? <Sun size={15} aria-hidden /> : <Moon size={15} aria-hidden />} {m === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Draft mark for the logo refresh brief (§ 4.5): one-colour summit, readable at 16 px, no glow. */
function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--ds-accent)" />
      <path d="M5 17.5 12 6l7 11.5" fill="none" stroke="var(--ds-on-accent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.2 13.2h5.6" stroke="var(--ds-on-accent)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function TopBar({ palette, mode, onMode }: { palette: Palette; mode: Mode; onMode: () => void }) {
  const nav = ['Home', 'Tracks', 'Practice', 'Progress']
  return (
    <div className="border-b" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-surface)' }}>
      <div className="mx-auto max-w-[1200px] h-14 px-4 sm:px-8 flex items-center gap-2 sm:gap-6">
        <a href="#top" className="flex items-center gap-2 no-underline" style={{ color: 'var(--ds-text)' }}>
          <Mark />
          <span className="ds-display text-[17px] font-[650]">ApexCaliber</span>
        </a>
        <nav aria-label="Main" className="hidden md:flex items-center gap-1">
          {nav.map((label) => (
            <a key={label} href="#top" aria-current={label === 'Tracks' ? 'page' : undefined}
              className="px-3 py-2 rounded-[var(--ds-radius-s)] text-[15px] no-underline"
              style={label === 'Tracks'
                ? { color: 'var(--ds-text)', background: 'var(--ds-sunken)', fontWeight: 600 }
                : { color: 'var(--ds-text-2)' }}>
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button className="ds-btn ds-btn--secondary ds-btn--s hidden sm:inline-flex" style={{ color: 'var(--ds-text-2)' }}>
            <Search size={15} aria-hidden /> Search <kbd className="ml-2 text-[12px] font-[inherit]" style={{ color: 'var(--ds-text-3)' }}>⌘K</kbd>
          </button>
          <span className="ds-badge" title="Your rank">
            <RankGlyph palette={palette} /> Junior II
          </span>
          <button className="ds-btn ds-btn--ghost ds-btn--s" aria-label={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} onClick={onMode}>
            {mode === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  )
}

function RankGlyph({ palette }: { palette: Palette }) {
  // Rank shown as two of three tier pips, drawn in the direction's signature language.
  return palette === 'transit'
    ? <svg width="22" height="8" viewBox="0 0 22 8" aria-hidden><path d="M2 4h18" stroke="var(--ds-accent)" strokeWidth="2" /><circle cx="3" cy="4" r="2.6" fill="var(--ds-accent)" /><circle cx="11" cy="4" r="2.6" fill="var(--ds-accent)" /><circle cx="19" cy="4" r="2.2" fill="var(--ds-surface)" stroke="var(--ds-accent)" strokeWidth="1.5" /></svg>
    : <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden><path d="M1 11 7 1l6 10Z" fill="var(--ds-accent-soft)" stroke="var(--ds-accent)" strokeWidth="1.4" strokeLinejoin="round" /><path d="M3.6 7h6.8" stroke="var(--ds-accent)" strokeWidth="1.4" /></svg>
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14 first-of-type:mt-6">
      <h2 className="ds-display text-[22px] font-[650] mb-5">{title}</h2>
      {children}
    </section>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] gap-3">
      <dt style={{ color: 'var(--ds-text-3)' }}>{label}</dt>
      <dd style={{ color: 'var(--ds-text)' }}>{children}</dd>
    </div>
  )
}

/* ─────────────────────────────── track page ─────────────────────────────── */

function TrackPage({ palette }: { palette: Palette }) {
  const done = LESSONS.filter((l) => l.state === 'done').length
  return (
    <div className="ds-panel overflow-hidden">
      <div className="p-5 sm:p-7 grid gap-6 md:grid-cols-[1fr_auto] md:items-end border-b" style={{ borderColor: 'var(--ds-line)' }}>
        <div className="max-w-[60ch]">
          <p className="text-[14px] flex items-center gap-2" style={{ color: 'var(--ds-text-2)' }}>
            <span className="inline-block size-2.5 rounded-full" style={{ background: 'var(--ds-track-dsa)' }} aria-hidden /> DSA track · Module 1 of 13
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
      {palette === 'summit' && <ElevationProfile />}
      <ol className="p-2 sm:p-3">
        {LESSONS.map((l, i) => <LessonRow key={l.n} lesson={l} palette={palette} first={i === 0} last={i === LESSONS.length - 1} />)}
      </ol>
    </div>
  )
}

/** Summit signature: the module as a climb. Done lessons are filled ground, the learner sits at the marker. */
function ElevationProfile() {
  const pts = [8, 22, 30, 46, 58, 64, 78, 84, 90, 96, 99, 104] // relative elevation per lesson (12 lessons)
  const w = 1000, h = 120, step = w / (pts.length - 1)
  const y = (v: number) => h - 12 - (v / 104) * (h - 30)
  const line = pts.map((v, i) => `${i ? 'L' : 'M'}${i * step},${y(v)}`).join(' ')
  const doneIdx = 3
  const filled = pts.slice(0, doneIdx + 1).map((v, i) => `${i ? 'L' : 'M'}${i * step},${y(v)}`).join(' ') + ` L${doneIdx * step},${h} L0,${h} Z`
  return (
    <figure className="px-5 sm:px-7 pt-5 border-b" style={{ borderColor: 'var(--ds-line)' }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-[96px] block" role="img"
        aria-label="Module progress as a climb: lessons 1 to 3 done, you are at lesson 4 of 12.">
        {[0.25, 0.5, 0.75].map((f) => <path key={f} d={`M0,${h * f} H${w}`} stroke="var(--ds-signature)" strokeWidth="1" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />)}
        <path d={filled} fill="var(--ds-accent-soft)" />
        <path d={line} fill="none" stroke="var(--ds-line-strong)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <path d={pts.slice(0, doneIdx + 1).map((v, i) => `${i ? 'L' : 'M'}${i * step},${y(v)}`).join(' ')} fill="none" stroke="var(--ds-accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="flex justify-between py-2 text-[13px] ds-num" style={{ color: 'var(--ds-text-3)' }}>
        <span>Start</span><span>You are here · lesson 4</span><span>Module summit · 12</span>
      </figcaption>
    </figure>
  )
}

function LessonRow({ lesson: l, palette, first, last }: { lesson: (typeof LESSONS)[number]; palette: Palette; first: boolean; last: boolean }) {
  const current = l.state === 'current'
  const locked = l.state === 'locked'
  return (
    <li className="grid grid-cols-[40px_1fr] sm:grid-cols-[40px_1fr_auto] gap-x-3 items-stretch rounded-[var(--ds-radius-s)] px-2"
      style={current ? { background: 'var(--ds-accent-soft)' } : undefined} aria-current={current ? 'step' : undefined}>
      <Marker state={l.state} palette={palette} n={l.n} first={first} last={last} />
      <div className="py-3.5 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-[600] text-[16px]" style={{ color: 'var(--ds-text)' }}>{l.title.replace(/`/g, '')}</span>
          {current && <span className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>In progress</span>}
        </div>
        <p className="text-[14.5px] mt-0.5" style={{ color: 'var(--ds-text-2)' }}>{l.summary}</p>
        {locked && (
          <p className="text-[14px] mt-1.5 flex items-center gap-1.5" style={{ color: 'var(--ds-text-2)' }}>
            <Lock size={14} aria-hidden /> Learn first: <a href="#top" style={{ color: 'var(--ds-accent-text)' }}>{l.first}</a> · you can still read the preview
          </p>
        )}
      </div>
      <span className="hidden sm:flex items-center ds-num text-[14px]" style={{ color: 'var(--ds-text-3)' }}>{l.mins} min</span>
    </li>
  )
}

function Marker({ state, palette, n, first, last }: { state: LessonState; palette: Palette; n: number; first: boolean; last: boolean }) {
  if (palette === 'transit') {
    // Route line runs through every station; colour shows how far you've travelled.
    const on = 'var(--ds-track-dsa)', off = 'var(--ds-line-strong)'
    // Done rows are travelled end to end; the current row is travelled only up to its station.
    const line = state === 'done' ? on : state === 'current' ? `linear-gradient(${on} 50%, ${off} 50%)` : off
    return (
      <span className="relative flex justify-center" aria-hidden>
        <span className="absolute w-[4px]" style={{ top: first ? '50%' : 0, bottom: last ? '50%' : 0, background: line }} />
        <span className="relative self-center rounded-full" style={{
          width: state === 'current' ? 20 : 14, height: state === 'current' ? 20 : 14,
          background: state === 'done' ? 'var(--ds-track-dsa)' : 'var(--ds-surface)',
          border: `3px solid ${state === 'done' || state === 'current' ? 'var(--ds-track-dsa)' : 'var(--ds-line-strong)'}`,
        }} />
      </span>
    )
  }
  if (palette === 'margin') {
    return (
      <span className="ds-display self-center text-center text-[22px] font-[500] ds-num" aria-hidden
        style={{ color: state === 'done' ? 'var(--ds-accent-text)' : state === 'current' ? 'var(--ds-text)' : 'var(--ds-text-3)' }}>
        {state === 'done' ? <Check size={20} className="inline" /> : n}
      </span>
    )
  }
  return (
    <span className="self-center justify-self-center grid place-items-center size-7 rounded-full" aria-hidden style={{
      background: state === 'done' ? 'var(--ds-accent)' : 'var(--ds-surface)',
      color: state === 'done' ? 'var(--ds-on-accent)' : 'var(--ds-text-2)',
      border: `1.5px solid ${state === 'done' || state === 'current' ? 'var(--ds-accent)' : 'var(--ds-line-strong)'}`,
    }}>
      {state === 'done' ? <Check size={15} strokeWidth={3} /> : state === 'locked' ? <Lock size={12} /> : <span className="text-[12px] font-[700] ds-num">{n}</span>}
    </span>
  )
}

/* ─────────────────────────────── lesson ─────────────────────────────── */

function LessonSample({ palette }: { palette: Palette }) {
  const breaks = (
    <div className="ds-callout ds-callout--warn">
      <AlertTriangle size={18} style={{ color: 'var(--ds-warning)' }} aria-hidden />
      <div className="text-[15px] leading-relaxed">
        <p className="font-[700]">Where this analogy breaks</p>
        <p className="mt-1">You don't pick the locker. Python computes it from the key, and two keys can land on the same one. Then it checks nearby lockers, so a lookup is fast on average, not always.</p>
      </div>
    </div>
  )
  const steps = ['Story', 'Idea', 'See it', 'Check', 'Interview']
  return (
    <div className="ds-panel p-5 sm:p-8">
      <nav aria-label="Lesson sections" className="flex flex-wrap gap-1.5 mb-7">
        {steps.map((s, i) => (
          <a key={s} href="#top" aria-current={i === 1 ? 'step' : undefined} className="ds-badge no-underline"
            style={i === 1 ? { background: 'var(--ds-accent)', color: 'var(--ds-on-accent)', borderColor: 'var(--ds-accent)' }
              : i < 1 ? { color: 'var(--ds-accent-text)' } : undefined}>
            {i < 1 && <Check size={13} aria-hidden />}{s}
          </a>
        ))}
      </nav>
      <div className={palette === 'margin' ? 'grid gap-8 lg:grid-cols-[minmax(0,68ch)_260px]' : ''}>
        <article className="max-w-[68ch] text-[17px] leading-[1.7]">
          <h3 className="ds-display text-[30px] leading-[1.15] font-[650]">Dicts and sets: why <code className="font-mono text-[0.85em]">in</code> is fast</h3>
          <p className="mt-4" style={{ color: 'var(--ds-text-2)' }}>
            Checking <code className="font-mono text-[0.9em]">x in my_list</code> looks at items one by one. With a million items, that can be a million checks.
            A set answers the same question in about one step, no matter how big it gets.
          </p>
          <div className="ds-callout mt-6">
            <Lightbulb size={18} style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
            <div className="text-[15.5px] leading-relaxed">
              <p className="font-[700]">In simple terms</p>
              <p className="mt-1">A list is a queue of people you ask one at a time. A set is a wall of numbered lockers: the key itself tells you which locker to open.</p>
            </div>
          </div>
          {palette !== 'margin' && <div className="mt-4">{breaks}</div>}
          <pre className="ds-stage mt-6 p-4 overflow-x-auto"><code>
            <span style={{ color: 'var(--ds-stage-key)' }}>def</span> has_duplicate(nums):{'\n'}
            {'    '}seen = <span style={{ color: 'var(--ds-stage-key)' }}>set</span>(){'\n'}
            {'    '}<span style={{ color: 'var(--ds-stage-key)' }}>for</span> x <span style={{ color: 'var(--ds-stage-key)' }}>in</span> nums:{'\n'}
            {'        '}<span style={{ color: 'var(--ds-stage-key)' }}>if</span> x <span style={{ color: 'var(--ds-stage-key)' }}>in</span> seen:  <span style={{ color: 'var(--ds-stage-muted)' }}># about one step: hash x, open its slot</span>{'\n'}
            {'            '}<span style={{ color: 'var(--ds-stage-key)' }}>return</span> True{'\n'}
            {'        '}seen.add(x){'\n'}
            {'    '}<span style={{ color: 'var(--ds-stage-key)' }}>return</span> False
          </code></pre>
          <Check3 />
        </article>
        {palette === 'margin' && (
          <aside aria-label="Margin notes" className="text-[15px] lg:pt-[92px]">
            {breaks}
            <p className="mt-4 text-[14px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
              <span className="font-[700]" style={{ color: 'var(--ds-text)' }}>Interview tip.</span> Say "average O(1)" and mention collisions. Saying "always O(1)" is the weak answer.
            </p>
          </aside>
        )}
      </div>
    </div>
  )
}

function Check3() {
  const choices = ['About 1', 'About 20', 'About 1,000,000']
  const answer = 2
  const [picked, setPicked] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  return (
    <fieldset className="mt-8">
      <legend className="ds-display text-[20px] font-[650]">Check</legend>
      <p className="mt-1 text-[16px]" style={{ color: 'var(--ds-text-2)' }}>A list holds 1,000,000 numbers. In the worst case, how many items does <code className="font-mono text-[0.9em]">x in the_list</code> look at?</p>
      <div role="radiogroup" className="mt-4 grid gap-2">
        {choices.map((c, i) => {
          const result = checked && picked === i ? (i === answer ? 'correct' : 'incorrect') : checked && i === answer ? 'correct' : undefined
          return (
            <button key={c} role="radio" aria-checked={picked === i} data-result={result} className="ds-choice"
              disabled={checked} onClick={() => setPicked(i)}>
              <span className="ds-choice__dot" aria-hidden>
                {result === 'correct' && <Check size={13} strokeWidth={3} style={{ color: 'var(--ds-success)' }} />}
              </span>
              {c}
              {result && <span className="ml-auto text-[14px] font-[600]" style={{ color: result === 'correct' ? 'var(--ds-success)' : 'var(--ds-danger)' }}>{result === 'correct' ? 'Correct' : 'Not quite'}</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {!checked
          ? <button className="ds-btn ds-btn--primary" disabled={picked === null} onClick={() => setChecked(true)}>Check answer</button>
          : <button className="ds-btn ds-btn--secondary" onClick={() => { setChecked(false); setPicked(null) }}>Try again</button>}
        {checked && <p role="status" className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>A list has no shortcut: if <code className="font-mono">x</code> is last or missing, every item gets checked.</p>}
      </div>
    </fieldset>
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

function ContrastReport({ palette, mode }: { palette: Palette; mode: Mode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [rows, setRows] = useState<{ pair: string; fg: string; bg: string; r: number; min: number }[]>([])
  useEffect(() => {
    if (!ref.current) return
    const s = getComputedStyle(ref.current)
    const v = (k: string) => s.getPropertyValue(`--ds-${k}`).trim()
    setRows(PAIRS.map(([f, b, min]) => ({ pair: `${f} on ${b}`, fg: v(f), bg: v(b), r: ratio(v(f), v(b)), min })))
  }, [palette, mode])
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
