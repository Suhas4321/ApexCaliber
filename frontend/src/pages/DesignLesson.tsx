/**
 * /design?view=lesson: lesson page specimen (UI_UX_PLAN § 3.4 and § 3.6).
 *
 * Three columns: the track's lesson list, the reading column (≤ 70ch prose), and "On this page"
 * with scroll-spy. Focus mode hides everything except the text. Sections follow the System Design
 * template: Scenario → Requirements → First cut → Better design → Predict → Deep dive → Trade-offs
 * → Interview card → Practice. Sample content; the scenario is labelled illustrative.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion, useScroll } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Clock, Database, ListTree, Maximize2, MemoryStick, Minimize2, Monitor, PenLine, Play, RotateCcw, Server, X } from 'lucide-react'
import '@fontsource-variable/source-serif-4'
import { useNav } from '../design/nav'
import { CountUp, DrawCheck, StatefulButton } from '../design/motion'
import { SystemDiagram } from '../design/SystemDiagram'

const OUTLINE: { group: string; lessons: string[] }[] = [
  { group: 'Foundations', lessons: ['How to approach a design question', 'Caching and where it lives', 'Load balancing', 'SQL or NoSQL', 'Queues and async work', 'Replication and consistency'] },
  { group: 'High-level design', lessons: ['Rate limiter', 'URL shortener', 'Pastebin', 'Unique ID generator', 'Key-value store', 'Notification system', 'Chat system', 'News feed', 'Real-time leaderboard', 'Search autocomplete', 'Web crawler', 'Video streaming', 'Ride sharing', 'Payment system'] },
  { group: 'Low-level design', lessons: ['Parking lot', 'LRU cache', 'Elevator', 'Vending machine', 'Library system', 'Movie ticket booking', 'Logger'] },
]
// Lesson numbers run across groups: where each group starts.
const STARTS = OUTLINE.map((_, gi) => OUTLINE.slice(0, gi).reduce((a, g) => a + g.lessons.length, 0))
const ORDER = OUTLINE.flatMap((g) => g.lessons)
const FIRST_DONE = ['How to approach a design question']

/** Lesson progress for this page: which stations are done, which is current, which was just finished. */
type Progress = { done: Set<string>; current: string; justDone: string | null; finish: () => void; reset: () => void }
const ProgressCtx = createContext<Progress | null>(null)
const useProgress = () => useContext(ProgressCtx)!
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

const SECTIONS = [
  ['scenario', 'Scenario'], ['requirements', 'Requirements'], ['first-cut', 'First cut'], ['add-cache', 'Add a cache'],
  ['predict', 'Predict'], ['invalidation', 'Deep dive: stale data'], ['trade-offs', 'Trade-offs'], ['interview', 'Interview card'], ['practice', 'Practice'],
] as const

export default function LessonPage() {
  const { focus, setFocus } = useNav()
  const [active, setActive] = useState<string>(SECTIONS[0][0])
  const [done, setDone] = useState(() => new Set(FIRST_DONE))
  const [justDone, setJustDone] = useState<string | null>(null)
  const current = ORDER.find((l) => !done.has(l)) ?? ORDER[ORDER.length - 1]
  const progress: Progress = {
    done, current, justDone,
    finish: () => { setJustDone(current); setDone(new Set([...done, current])) },
    reset: () => { setJustDone(null); setDone(new Set(FIRST_DONE)) },
  }
  const articleRef = useRef<HTMLElement>(null)

  // Scroll-spy: the section nearest the top of the reading area is "current" in On this page.
  useEffect(() => {
    const els = SECTIONS.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (hit) setActive(hit.target.id)
    }, { rootMargin: '-80px 0px -65% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!focus) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFocus(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus, setFocus])

  return (
    <ProgressCtx.Provider value={progress}>
    <div className={`ds-lesson mx-auto pt-6 sm:pt-8 grid gap-10 ${focus ? 'max-w-[760px]' : 'max-w-[1480px] lg:grid-cols-[256px_minmax(0,1fr)] xl:grid-cols-[256px_minmax(0,1fr)_232px] xl:gap-14'}`}>
      {!focus && (
        <aside className="hidden lg:block sticky top-[76px] self-start max-h-[calc(100vh-96px)] overflow-y-auto ds-scroll-quiet pb-6" aria-label="System Design lessons">
          <LessonOutline />
        </aside>
      )}

      <article ref={articleRef} className="min-w-0">
        {/* Toolbar: where you are, and the reading controls. */}
        <div className="flex flex-wrap items-center gap-2 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
          {!focus && <OutlineDrawer />}
          <span className="flex items-center gap-1.5 min-w-0">
            <span className="ds-line-bullet !size-2.5" style={{ background: 'var(--ds-track-system-design)' }} aria-hidden />
            <span className="truncate">System Design · Foundations · Lesson 2 of 27</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <button className="ds-btn ds-btn--secondary ds-btn--s" onClick={() => setFocus(!focus)} aria-pressed={focus} title={focus ? 'Exit focus (Esc)' : 'Focus: hide everything but the lesson'}>
              {focus ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />} {focus ? 'Exit focus' : 'Focus'}
            </button>
          </span>
        </div>

        <header className="mt-6">
          <h1 className="text-[34px] sm:text-[44px] leading-[1.08] font-[650] [text-wrap:balance]">Caching and where it lives</h1>
          <p className="mt-3 text-[18px] leading-relaxed max-w-[60ch]" style={{ color: 'var(--ds-text-2)' }}>
            Keep the data people read most somewhere faster than the database, and decide how long it may be out of date.
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
            <li className="flex items-center gap-1.5"><Clock size={15} aria-hidden /> 25 min</li>
            <li>Level: <span style={{ color: 'var(--ds-text)' }}>Beginner</span></li>
            <li>Topics: <span style={{ color: 'var(--ds-text)' }}>cache-aside, TTL, invalidation</span></li>
            <li className="flex items-center gap-1.5">Learn first: <Check size={14} style={{ color: 'var(--ds-success)' }} aria-label="done" /> <a href="#top" className="ds-tap" style={{ color: 'var(--ds-accent-text)' }}>How to approach a design question</a></li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button className="ds-btn ds-btn--primary"><Play size={16} aria-hidden /> Practice this design</button>
            <button className="ds-btn ds-btn--secondary"><PenLine size={16} aria-hidden /> Recall from memory</button>
          </div>
        </header>

        <div className="mt-4">
          <Section id="scenario" n={1} title="Scenario">
            <span className="ds-badge mb-4">Illustrative scenario</span>
            <Prose>
              <p>A shop runs a sale. Every product page view runs three database queries: product, price and stock. Traffic jumps tenfold in the first hour, the database spends all its time answering the same few hundred pages, and pages that loaded instantly now take seconds.</p>
              <p>Almost every one of those queries asks a question the database answered a moment ago. That repetition is what a cache removes.</p>
            </Prose>
          </Section>

          <Section id="requirements" n={2} title="Requirements">
            <div className="grid gap-4 sm:grid-cols-2">
              <Facts title="Must do" items={['Show a product page fast, even at peak traffic', 'A price change reaches readers within a minute']} />
              <Facts title="Shape of the load" items={['Far more reads than writes', 'A small set of products gets most views', 'Being a few seconds stale is acceptable for stock counts, not at checkout']} />
            </div>
          </Section>

          <Section id="first-cut" n={3} title="First cut">
            <Prose><p>Start with the simplest thing: the app asks the database on every request. It is correct, and it is the design that falls over in the scenario.</p></Prose>
            <FirstCutDiagram />
            <Note tone="warn">Left broken on purpose: every page view becomes three queries, so database load grows exactly with traffic.</Note>
          </Section>

          <Section id="add-cache" n={4} title="Add a cache">
            <Prose>
              <p>Put an in-memory store such as Redis next to the app. On each read the app checks the cache first. On a hit it never touches the database. On a miss it reads the database, then stores the answer with a time-to-live (TTL) so the entry expires on its own.</p>
              <p>This pattern is called <strong>cache-aside</strong>: the app, not the cache, decides what goes in.</p>
            </Prose>
            <CacheAsideDiagram />
            <Code lines={[
              'def get_product(product_id):',
              '    key = f"product:{product_id}"',
              '    cached = r.get(key)',
              '    if cached is not None:              # hit: no database work',
              '        return json.loads(cached)',
              '    row = db.fetch_product(product_id)  # miss: ask the database',
              '    r.set(key, json.dumps(row), ex=60)  # keep it for 60 seconds',
              '    return row',
            ]} />
          </Section>

          <Section id="predict" n={5} title="Predict">
            <Predict />
          </Section>

          <Section id="invalidation" n={6} title="Deep dive: stale data">
            <Prose><p>A cache is a copy, and copies go out of date. How you handle that is the real design decision.</p></Prose>
            <div className="mt-5 grid gap-3">
              <Rung grade="Bad" text="Cache forever. Fast, but a price change may never reach readers." />
              <Rung grade="Good" text="Expire entries with a TTL. Staleness is bounded by the TTL you choose." />
              <Rung grade="Great" text="Delete the key when the product changes, and keep the TTL as a safety net in case a delete is lost." />
            </div>
          </Section>

          <Section id="trade-offs" n={7} title="Trade-offs">
            <div className="overflow-x-auto rounded-[var(--ds-radius-m)] border" style={{ borderColor: 'var(--ds-line)' }}>
              <table className="w-full text-[14.5px] min-w-[520px]">
                <thead><tr className="text-left" style={{ background: 'var(--ds-sunken)' }}>
                  {['Pattern', 'Reads', 'Writes', 'Risk'].map((h) => <th key={h} className="px-4 py-2.5 font-[600]">{h}</th>)}
                </tr></thead>
                <tbody>
                  {[
                    ['Cache-aside', 'Miss costs one extra trip', 'Go to the database only', 'Stale until TTL or delete'],
                    ['Write-through', 'Usually a hit', 'Write cache and database together', 'Slower writes'],
                    ['Write-back', 'Usually a hit', 'Write cache now, database later', 'Data loss if the cache dies'],
                  ].map((row) => (
                    <tr key={row[0]} className="border-t" style={{ borderColor: 'var(--ds-line)' }}>
                      {row.map((c, i) => <td key={i} className={`px-4 py-3 align-top ${i ? '' : 'font-[600]'}`} style={i ? { color: 'var(--ds-text-2)' } : undefined}>{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="interview" n={8} title="Interview card">
            <FlashcardDeck />
          </Section>

          <Section id="practice" n={9} title="Practice">
            <ul className="grid gap-2">
              {['Cache a product page and pick a TTL', 'Find the bug: a cache that never expires', 'Design the read path for a news feed'].map((p, i) => (
                <li key={p}>
                  <a href="#top" className="ds-row-link flex items-center gap-3 px-4 py-3.5 rounded-[var(--ds-radius-m)] border no-underline" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
                    <span className="ds-num text-[13px] w-5" style={{ color: 'var(--ds-text-3)' }}>{i + 1}</span>
                    <span className="font-[550]">{p}</span>
                    <ArrowRight size={16} className="ml-auto" style={{ color: 'var(--ds-text-3)' }} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <FinishLesson />

        <nav className="mt-10 pt-6 border-t grid gap-3 sm:grid-cols-2" style={{ borderColor: 'var(--ds-line)' }} aria-label="Lesson navigation">
          <a href="#top" className="ds-card-link rounded-[var(--ds-radius-m)] border p-4 no-underline" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
            <span className="flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}><ArrowLeft size={14} aria-hidden /> Previous</span>
            <span className="font-[600]">How to approach a design question</span>
          </a>
          <a href="#top" className="ds-card-link rounded-[var(--ds-radius-m)] border p-4 no-underline sm:text-right" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
            <span className="flex items-center gap-1.5 text-[13px] sm:justify-end" style={{ color: 'var(--ds-text-2)' }}>Next <ArrowRight size={14} aria-hidden /></span>
            <span className="font-[600]">Load balancing</span>
          </a>
        </nav>
      </article>

      {!focus && (
        <aside className="hidden xl:block sticky top-[76px] self-start" aria-label="On this page">
          <p className="text-[13px] font-[600] mb-3" style={{ color: 'var(--ds-text-3)' }}>On this page</p>
          <Contents active={active} articleRef={articleRef} />
        </aside>
      )}
    </div>
    </ProgressCtx.Provider>
  )
}

/**
 * On this page. One marker slides to the section you are reading (200 ms), and a faint line fills
 * with your scroll through the lesson. Both follow your own scrolling; nothing plays by itself.
 */
function Contents({ active, articleRef }: { active: string; articleRef: React.RefObject<HTMLElement | null> }) {
  const listRef = useRef<HTMLOListElement>(null)
  const markerRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  const { scrollYProgress } = useScroll({ target: articleRef, offset: ['start start', 'end end'] })
  useLayoutEffect(() => {
    const link = listRef.current?.querySelector<HTMLElement>('[aria-current="true"]')
    if (link && markerRef.current) {
      // 1px base sized with scaleY, so moving between one- and two-line entries animates too.
      const m = markerRef.current
      if (!placed.current) m.style.transition = 'none'
      m.style.transform = `translateY(${link.offsetTop}px) scaleY(${link.offsetHeight})`
      if (!placed.current) { void m.offsetWidth; m.style.transition = ''; placed.current = true }
    }
  }, [active])
  return (
    <ol ref={listRef} className="relative grid">
      <span aria-hidden className="absolute left-0 top-0 bottom-0 w-[2px] rounded-full" style={{ background: 'var(--ds-line)' }} />
      <motion.span aria-hidden className="absolute left-0 top-0 bottom-0 w-[2px] rounded-full origin-top"
        style={{ scaleY: scrollYProgress, background: 'color-mix(in srgb, var(--ds-accent) 35%, var(--ds-line))' }} />
      <span ref={markerRef} aria-hidden className="ds-toc-marker absolute left-0 top-0 w-[2px] h-px origin-top" style={{ background: 'var(--ds-accent)' }} />
      {SECTIONS.map(([id, label]) => (
        <li key={id}><a href={`#${id}`} className="ds-toc-link" aria-current={active === id ? 'true' : undefined}>{label}</a></li>
      ))}
    </ol>
  )
}

/**
 * End of lesson. Marking it done saves, shows a ✓, then the route moves on: the finished station
 * fills, the line grows to the next station, and the count ticks up (the "dot to dot" moment).
 */
function FinishLesson() {
  const { current, justDone, finish, reset } = useProgress()
  return (
    <div className="mt-14 rounded-[var(--ds-radius-l)] border p-5 sm:p-6 flex flex-wrap items-center gap-4" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-bg)' }}>
      {justDone ? (
        <div className="ds-reveal flex flex-wrap items-center gap-3 w-full">
          <span className="grid place-items-center size-9 rounded-full" style={{ background: 'var(--ds-success-soft)' }}><DrawCheck size={18} color="var(--ds-success)" /></span>
          <span className="grid">
            <span className="font-[650]">Lesson done</span>
            <span className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Next station: {current}</span>
          </span>
          <span className="ml-auto flex gap-2">
            <button className="ds-btn ds-btn--ghost ds-btn--s" onClick={reset}><RotateCcw size={14} aria-hidden /> Replay</button>
            <a href="#top" className="ds-btn ds-btn--primary ds-btn--s no-underline">Next lesson <ArrowRight size={15} aria-hidden /></a>
          </span>
        </div>
      ) : (
        <>
          <span className="grid">
            <span className="font-[650]">Finished reading?</span>
            <span className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>Mark it done and your route moves to the next station.</span>
          </span>
          <span className="ml-auto">
            <StatefulButton label="Mark lesson done" busyLabel="Saving" doneLabel="Done"
              run={async () => { await wait(600); window.setTimeout(finish, 450) }} />
          </span>
        </>
      )}
    </div>
  )
}

/* ─────────────────────────────── outline ─────────────────────────────── */

function LessonOutline({ onNavigate }: { onNavigate?: () => void }) {
  const { to } = useNav()
  const { done, current, justDone } = useProgress()
  return (
    <div>
      <Link to={to('home')} onClick={onNavigate} className="flex items-center gap-2 font-[650] text-[15px] no-underline" style={{ color: 'var(--ds-text)' }}>
        <span className="ds-line-bullet" style={{ background: 'var(--ds-track-system-design)' }} aria-hidden /> System Design
        <span className="ml-auto text-[13px] font-[500]" style={{ color: 'var(--ds-text-3)' }}><CountUp value={done.size} />/{ORDER.length}</span>
      </Link>
      {OUTLINE.map((g, gi) => (
        <div key={g.group} className="mt-5">
          <p className="text-[12.5px] font-[600] mb-1.5" style={{ color: 'var(--ds-text-3)' }}>{g.group}</p>
          <ol className="grid gap-px">
            {g.lessons.map((l, li) => {
              const n = STARTS[gi] + li + 1
              const isDone = done.has(l), isCurrent = l === current, fresh = l === justDone
              const last = li === g.lessons.length - 1
              return (
                <li key={l} className="relative">
                  {/* Route line to the next station: travelled once this lesson is done. */}
                  {!last && (
                    <span aria-hidden className="absolute left-[15px] top-[24px] -bottom-[8px] w-[2px] rounded-full" style={{ background: 'var(--ds-line)' }}>
                      {isDone && (
                        <motion.span className="absolute inset-0 rounded-full origin-top" style={{ background: 'var(--ds-success)' }}
                          initial={fresh ? { scaleY: 0 } : false} animate={{ scaleY: 1 }}
                          transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1], delay: 0.15 }} />
                      )}
                    </span>
                  )}
                  <a href="#top" onClick={onNavigate} aria-current={isCurrent ? 'page' : undefined}
                    className="ds-station-link relative flex items-start gap-2.5 px-2 py-[6px] rounded-[var(--ds-radius-s)] no-underline text-[13.5px] leading-snug"
                    style={isCurrent ? { background: 'var(--ds-sunken)', color: 'var(--ds-text)', fontWeight: 650 } : { color: 'var(--ds-text-2)' }}>
                    <span className="relative mt-[1px] grid place-items-center size-4 shrink-0 rounded-full" aria-hidden style={{
                      border: `2px solid ${isDone ? 'var(--ds-success)' : isCurrent ? 'var(--ds-track-system-design)' : 'var(--ds-line-strong)'}`,
                      background: 'var(--ds-surface)',
                      // The new current station lights up after the line has reached it.
                      transition: 'border-color 200ms var(--ds-ease-out) 550ms',
                    }}>
                      {isDone && (
                        <motion.span key={fresh ? 'fresh' : 'done'} className="absolute -inset-[2px] grid place-items-center rounded-full" style={{ background: 'var(--ds-success)' }}
                          initial={fresh ? { scale: 0.6, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }}>
                          <Check size={10} strokeWidth={3.5} color="var(--ds-surface)" />
                        </motion.span>
                      )}
                    </span>
                    <span className="ds-num w-4 shrink-0 text-right" style={{ color: 'var(--ds-text-3)', fontWeight: 450 }}>{n}</span>
                    <span>{l}{isDone && <span className="sr-only"> (done)</span>}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </div>
  )
}

/** Below 1024px the lesson list lives in a Radix Dialog drawer (AGENTS.md invariant 4). */
function OutlineDrawer() {
  const [open, setOpen] = useState(false)
  const container = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="ds-btn ds-btn--secondary ds-btn--s lg:hidden"><ListTree size={14} aria-hidden /> Lessons</Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
        <Dialog.Content aria-describedby={undefined} className="ds-scroll-quiet fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] overflow-y-auto p-4 pt-14"
          style={{ background: 'var(--ds-surface)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <Dialog.Title className="sr-only">System Design lessons</Dialog.Title>
          <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2 absolute right-3 top-3" aria-label="Close lessons" style={{ color: 'var(--ds-text-2)' }}><X size={18} aria-hidden /></Dialog.Close>
          <LessonOutline onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ─────────────────────────────── blocks ─────────────────────────────── */

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="pt-12" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-[25px] sm:text-[28px] leading-tight font-[650] mb-5">
        <span className="ds-num mr-2" style={{ color: 'var(--ds-text-3)' }}>{n}.</span>{title}
      </h2>
      {children}
    </section>
  )
}

function Prose({ children }: { children: ReactNode }) {
  return <div className="ds-prose max-w-[62ch]">{children}</div>
}

function Facts({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[var(--ds-radius-m)] border p-4" style={{ borderColor: 'var(--ds-line)' }}>
      <h3 className="font-[650] text-[15.5px] mb-2">{title}</h3>
      <ul className="grid gap-1.5 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>
        {items.map((i) => <li key={i} className="flex gap-2"><span aria-hidden style={{ color: 'var(--ds-text-3)' }}>–</span>{i}</li>)}
      </ul>
    </div>
  )
}

function Note({ tone, children }: { tone: 'warn'; children: ReactNode }) {
  return (
    <p className={`mt-4 ds-callout ${tone === 'warn' ? 'ds-callout--warn' : ''} text-[15px] !grid-cols-1`} style={{ color: 'var(--ds-text)' }}>{children}</p>
  )
}

function Rung({ grade, text }: { grade: 'Bad' | 'Good' | 'Great'; text: string }) {
  const tone = { Bad: ['var(--ds-danger)', 'var(--ds-danger-soft)'], Good: ['var(--ds-warning)', 'var(--ds-warning-soft)'], Great: ['var(--ds-success)', 'var(--ds-success-soft)'] }[grade]
  return (
    <div className="grid grid-cols-[64px_1fr] gap-4 items-start rounded-[var(--ds-radius-m)] border p-4" style={{ borderColor: 'var(--ds-line)' }}>
      <span className="ds-badge justify-center" style={{ color: tone[0], background: tone[1], borderColor: 'transparent' }}>{grade}</span>
      <span className="text-[15.5px] leading-relaxed">{text}</span>
    </div>
  )
}

/** Architecture sketch. Boxes and arrows from tokens, so it follows the theme. */
/* The two request paths for this lesson, drawn on the shared SystemDiagram. */
const CLIENT = { id: 'client', label: 'Client', sub: 'browser', icon: Monitor }
const APP = { id: 'app', label: 'App server', sub: 'product API', icon: Server }
const DB = { id: 'db', label: 'Database', sub: 'Postgres', icon: Database }

function FirstCutDiagram() {
  return (
    <SystemDiagram title="Request path: no cache" height={140}
      nodes={[{ ...CLIENT, x: 98, y: 70 }, { ...APP, x: 320, y: 70 }, { ...DB, x: 542, y: 70 }]}
      edges={[
        { id: 'req', from: 'client', to: 'app', d: 'M178 56 H240', lx: 209, ly: 56 },
        { id: 'q', from: 'app', to: 'db', d: 'M400 56 H462', lx: 431, ly: 56, danger: true },
        { id: 'qback', from: 'db', to: 'app', d: 'M462 84 H400', lx: 431, ly: 84 },
        { id: 'resp', from: 'app', to: 'client', d: 'M240 84 H178', lx: 209, ly: 84 },
      ]}
      scenarios={[{ name: 'Every request', steps: [
        { edge: 'req', text: 'The browser asks the app for product 42.' },
        { edge: 'q', text: 'The app runs 3 queries on the database: product, price, stock.', danger: true },
        { edge: 'qback', text: 'The database answers all three.' },
        { edge: 'resp', text: 'The app renders the page and sends it back.' },
      ] }]}
      footnote="Every page view repeats steps 2 and 3, so database load grows exactly with traffic."
      compact={{ width: 300, height: 320,
        nodes: { client: [150, 50], app: [150, 160], db: [150, 270] },
        edges: {
          req: { d: 'M138 79 V131', lx: 138, ly: 105 }, resp: { d: 'M162 131 V79', lx: 162, ly: 105 },
          q: { d: 'M138 189 V241', lx: 138, ly: 215 }, qback: { d: 'M162 241 V189', lx: 162, ly: 215 },
        } }} />
  )
}

function CacheAsideDiagram() {
  return (
    <SystemDiagram title="Request path: cache-aside" height={290}
      nodes={[{ ...CLIENT, x: 98, y: 80 }, { ...APP, x: 320, y: 80 }, { ...DB, x: 542, y: 80 },
        { id: 'cache', label: 'Cache', sub: 'Redis', icon: MemoryStick, x: 320, y: 220, tone: 'accent' }]}
      edges={[
        { id: 'req', from: 'client', to: 'app', d: 'M178 66 H240', lx: 209, ly: 66 },
        { id: 'get', from: 'app', to: 'cache', d: 'M306 109 V191', lx: 306, ly: 150 },
        { id: 'reply', from: 'cache', to: 'app', d: 'M334 191 V109', lx: 334, ly: 150 },
        { id: 'db', from: 'app', to: 'db', d: 'M400 66 H462', lx: 431, ly: 66 },
        { id: 'dbback', from: 'db', to: 'app', d: 'M462 94 H400', lx: 431, ly: 94 },
        { id: 'set', from: 'app', to: 'cache', d: 'M392 109 C392 150 430 220 400 220', lx: 407, ly: 180 },
        { id: 'resp', from: 'app', to: 'client', d: 'M240 94 H178', lx: 209, ly: 94 },
      ]}
      scenarios={[
        { name: 'Cache hit', steps: [
          { edge: 'req', text: 'The browser asks the app for product 42.' },
          { edge: 'get', text: 'The app asks the cache for product:42.' },
          { edge: 'reply', text: 'Hit: the cache has it and sends it straight back.' },
          { edge: 'resp', text: 'The app sends the page. The database was never touched.' },
        ] },
        { name: 'Cache miss', steps: [
          { edge: 'req', text: 'The browser asks the app for product 42.' },
          { edge: 'get', text: 'The app asks the cache for product:42.' },
          { edge: 'reply', text: 'Miss: nothing stored yet, or the entry expired.' },
          { edge: 'db', text: 'The app reads the database.' },
          { edge: 'dbback', text: 'The database answers.' },
          { edge: 'set', text: 'The app stores the answer in the cache with a 60-second TTL.' },
          { edge: 'resp', text: 'The app sends the page. The next reader gets a hit.' },
        ] },
      ]}
      compact={{ width: 320, height: 340,
        nodes: { client: [160, 45], app: [160, 160], cache: [80, 300], db: [240, 300] },
        edges: {
          req: { d: 'M148 74 V131', lx: 148, ly: 102 }, resp: { d: 'M172 131 V74', lx: 172, ly: 102 },
          get: { d: 'M98 189 L70 271', lx: 84, ly: 230 }, reply: { d: 'M106 271 L134 189', lx: 120, ly: 230 },
          db: { d: 'M186 189 L214 271', lx: 200, ly: 230 }, dbback: { d: 'M248 271 L222 189', lx: 235, ly: 230 },
          set: { d: 'M90 168 C30 168 30 250 40 271', lx: 39, ly: 212 },
        } }} />
  )
}

/** Code always sits on the dark stage (night zone), in both themes. */
function Code({ lines }: { lines: string[] }) {
  const paint = (line: string) => {
    const hash = line.indexOf('#')
    const [code, comment] = hash >= 0 ? [line.slice(0, hash), line.slice(hash)] : [line, '']
    const parts = code.split(/(f?"[^"]*"|\bdef\b|\breturn\b|\bif\b|\bis not\b|\bNone\b)/g)
    return <>
      {parts.map((p, i) => {
        if (/^f?"/.test(p)) return <span key={i} style={{ color: 'var(--ds-stage-str)' }}>{p}</span>
        if (/^(def|return|if|is not|None)$/.test(p)) return <span key={i} style={{ color: 'var(--ds-stage-key)' }}>{p}</span>
        return <span key={i}>{p}</span>
      })}
      {comment && <span style={{ color: 'var(--ds-stage-muted)' }}>{comment}</span>}
    </>
  }
  return (
    <figure className="mt-5 ds-stage overflow-hidden">
      <figcaption className="px-4 py-2 border-b text-[12.5px]" style={{ borderColor: 'var(--ds-stage-line)', color: 'var(--ds-stage-muted)' }}>cache_aside.py</figcaption>
      <pre className="ds-scroll-quiet overflow-x-auto px-4 py-3.5 text-[13.5px] leading-[1.7]"><code>
        {lines.map((l, i) => <div key={i}>{paint(l) }{l === '' && ' '}</div>)}
      </code></pre>
    </figure>
  )
}

/** Predict-before-reveal (PEDAGOGY_GUIDE § 3): answer first, then the explanation appears. */
function Predict() {
  const choices = ['10:00:00, right away', '10:00:30', '10:01:00']
  const answer = 1
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <div className="rounded-[var(--ds-radius-l)] border p-5 sm:p-6" style={{ borderColor: 'var(--ds-line)' }}>
      <p className="text-[16.5px] leading-relaxed max-w-[64ch]">
        A product's price is cached at <span className="ds-num font-[600]">09:59:30</span> with a 60-second TTL. The price changes in the database at <span className="ds-num font-[600]">10:00:00</span>, and nothing deletes the key. When can a reader first see the new price?
      </p>
      <div role="radiogroup" aria-label="Your prediction" className="mt-4 grid gap-2 max-w-[440px]">
        {choices.map((c, i) => {
          const result = picked === null ? undefined : i === answer ? 'correct' : i === picked ? 'incorrect' : undefined
          return (
            <button key={c} role="radio" aria-checked={picked === i} disabled={picked !== null} onClick={() => setPicked(i)} className="ds-choice" data-result={result}>
              <span className="ds-choice__dot" aria-hidden /> <span className="ds-num">{c}</span>
              {result === 'correct' && <span className="ml-auto"><DrawCheck size={16} color="var(--ds-success)" label="correct" /></span>}
            </button>
          )
        })}
      </div>
      <div aria-live="polite">
        {picked !== null && (
          <div className="mt-4 ds-prose ds-reveal max-w-[64ch]">
            <p><strong>{picked === answer ? 'Right.' : 'Not quite.'}</strong> The entry expires 60 seconds after it was written, at 10:00:30. Until then every reader gets the old price; the first read after that misses, loads the new price and caches it again.</p>
          </div>
        )}
        {picked !== null && <button className="ds-btn ds-btn--ghost ds-btn--s mt-3 ds-reveal" style={{ animationDelay: '60ms' }} onClick={() => setPicked(null)}>Try again</button>}
      </div>
    </div>
  )
}

type Card = { id: string; q: string; weak: string; short: string; long: string }
const CARDS: Card[] = [
  {
    id: 'forever', q: 'Why not cache everything forever?',
    weak: '“Because memory is expensive.” True, but it misses the real problem: correctness.',
    short: 'A cache is a copy. Without expiry or invalidation the copy drifts from the database, so users see wrong data. A TTL bounds how wrong it can be.',
    long: 'Two reasons. Correctness: a copy without expiry can stay stale indefinitely, so I delete keys on write and keep a TTL as a safety net for lost deletes. Cost: memory is finite, so the cache evicts with a policy like LRU, and caching cold data just pushes out hot data. I size the TTL from how stale each field may be: a few seconds for stock counts, while checkout always reads the database.',
  },
  {
    id: 'aside', q: 'What is cache-aside, in one breath?',
    weak: '“The cache sits beside the database.” That names it without saying who does what.',
    short: 'The app owns the cache. On a read it checks the cache, and on a miss it reads the database and fills the cache. On a write it updates the database and deletes the key.',
    long: 'The application talks to both stores; the cache never talks to the database. Reads: try the cache, on a miss load from the database and set the key with a TTL. Writes: update the database first, then delete the key, so the next read refills it. It is simple and only caches what is actually read, but the first read after every write is a miss, and a delete that fails leaves stale data until the TTL runs out.',
  },
  {
    id: 'through', q: 'When would you pick write-through over cache-aside?',
    weak: '“When writes matter more.” Too vague to act on.',
    short: 'When data is read soon after it is written and a miss right after a write is too slow. Write-through updates the cache on every write, so reads stay warm.',
    long: 'Write-through writes to the cache and the database together, so a fresh write is already cached. That suits read-after-write paths like a profile you just edited. The costs: every write is slower because it touches two stores, and you cache data nobody may read. I still keep a TTL. For write-heavy data that is rarely read, cache-aside is the better default.',
  },
]

/**
 * Interview flashcards. A card lifts slightly on hover; clicking grows it into a large view
 * (shared layout, 350 ms drawer curve) and closing shrinks it back into its slot.
 */
export function FlashcardDeck() {
  const [openId, setOpenId] = useState<string | null>(null)
  const container = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null
  const card = CARDS.find((c) => c.id === openId)
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({})
  const lastId = useRef<string | null>(null)
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {CARDS.map((c, i) => (
        <motion.button key={c.id} ref={(el) => { triggers.current[c.id] = el }} onClick={() => { lastId.current = c.id; setOpenId(c.id) }}
          aria-haspopup="dialog" layoutId={openId === c.id ? undefined : `card-${c.id}`} transition={MORPH}
          className="ds-lift text-left rounded-[var(--ds-radius-l)] border p-4 grid content-between gap-6 min-h-[148px]"
          style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-surface)', borderRadius: 12, opacity: openId === c.id ? 0 : 1 }}>
          <span className="text-[12.5px] font-[600]" style={{ color: 'var(--ds-text-3)' }}>Card {i + 1} of {CARDS.length}</span>
          <span className="font-[650] text-[16px] leading-snug" style={{ color: 'var(--ds-text)' }}>{c.q}</span>
        </motion.button>
      ))}
      <Dialog.Root open={!!card} onOpenChange={(o) => { if (!o) setOpenId(null) }}>
        <AnimatePresence>
          {card && (
            <Dialog.Portal forceMount container={container}>
              <Dialog.Overlay asChild forceMount>
                <motion.div className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-50 grid place-items-center p-4 pointer-events-none">
                <Dialog.Content asChild forceMount aria-describedby={undefined}
                  onCloseAutoFocus={(e) => { e.preventDefault(); if (lastId.current) triggers.current[lastId.current]?.focus() }}>
                  <motion.div layoutId={`card-${card.id}`} transition={MORPH}
                    className="pointer-events-auto w-full max-w-[640px] max-h-[85vh] overflow-y-auto border"
                    style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-surface)', borderRadius: 16, boxShadow: 'var(--ds-shadow-overlay)' }}>
                    <BigCard card={card} />
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </div>
  )
}

const MORPH = { duration: 0.35, ease: [0.32, 0.72, 0, 1] as const }

function BigCard({ card }: { card: Card }) {
  const [long, setLong] = useState(false)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: 0.12, ease: [0.23, 1, 0.32, 1] } }} exit={{ opacity: 0, transition: { duration: 0.1, ease: [0.23, 1, 0.32, 1] } }}>
      <div className="flex items-start gap-3 px-5 sm:px-6 py-4 border-b" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-sunken)' }}>
        <Dialog.Title className="font-[650] text-[18px] leading-snug">“{card.q}”</Dialog.Title>
        <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2 ml-auto -mr-2 -mt-1" aria-label="Close card" style={{ color: 'var(--ds-text-2)' }}><X size={18} aria-hidden /></Dialog.Close>
      </div>
      <dl className="px-5 sm:px-6 py-5 grid gap-5">
        <div>
          <dt className="text-[13px] font-[600]" style={{ color: 'var(--ds-danger)' }}>Weak answer</dt>
          <dd className="mt-1 text-[15.5px]" style={{ color: 'var(--ds-text-2)' }}>{card.weak}</dd>
        </div>
        <div>
          <dt className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>15-second answer</dt>
          <dd className="mt-1 text-[15.5px] leading-relaxed">{card.short}</dd>
        </div>
        <div>
          <dt className="text-[13px] font-[600]" style={{ color: 'var(--ds-accent-text)' }}>45-second answer</dt>
          {long
            ? <dd className="ds-reveal mt-1 text-[15.5px] leading-relaxed">{card.long}</dd>
            : <dd className="mt-2"><button className="ds-btn ds-btn--secondary ds-btn--s" onClick={() => setLong(true)}>Say yours first, then reveal</button></dd>}
        </div>
      </dl>
    </motion.div>
  )
}
