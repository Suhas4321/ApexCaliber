/**
 * /tracks/system-design: "The growing shop" (owner's pick, 23 Dec 2026). One picture per part of the course;
 * every finished lesson puts its pieces into it. Lessons, progress and unlock order come from the API like on
 * every track. Parts that are not written yet say so and lead to the older topics, which keep their own pages.
 */
import { ArrowRight, Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { LearningPath, LessonStep } from '../api/learningTypes'
import CourseMap, { type PieceState } from '../components/learn/CourseMap'
import { displayTitle } from '../components/learn/format'
import { ErrorNote, Skeleton } from '../components/ui'
import { COURSE, OLD_TOPIC_NAMES, oldTopicDone, type CourseLesson, type CoursePart } from '../lib/systemDesignCourse'
import { allLessons } from '../lib/levels'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useTrackProgress } from '../lib/useTrackProgress'

const TRACK = 'system_design'
const PAGE = '/tracks/system-design'
const SEEN_KEY = 'ac_system_design_picture_v1'
const shell = 'mx-auto max-w-6xl px-[var(--shell-px)]'

type RowState = 'done' | 'next' | 'open' | 'locked' | 'soon'
interface Row extends CourseLesson {
  live: LessonStep | null
  state: RowState
  /** A locked lesson: what to finish first. */
  first?: { id: string; title: string }
}
interface Part extends CoursePart {
  n: number
  rows: Row[]
  ready: number
  done: number
  next: Row | null
}

function buildParts(path: LearningPath | undefined, soon: boolean): Part[] {
  const live = new Map(allLessons(path).map((l) => [l.id, l]))
  return COURSE.map((c, i): Part => {
    const rows = c.lessons.filter((l) => !soon || l.star).map((l): Row => {
      const step = live.get(`${c.id}-${l.slug}`) ?? null
      const first = step?.prerequisite_details.find((x) => x.gating !== false && !x.mastered)
      return {
        ...l,
        title: step ? displayTitle(step.title) : l.title,
        live: step,
        state: !step ? 'soon' : step.mastered ? 'done' : step.ready ? 'open' : 'locked',
        first: first && { id: first.id, title: displayTitle(first.title) },
      }
    })
    const next = rows.find((r) => r.state === 'open') ?? null
    if (next) next.state = 'next'
    return { ...c, n: i + 1, rows, ready: rows.filter((r) => r.live).length, done: rows.filter((r) => r.state === 'done').length, next }
  }).filter((x) => x.rows.length > 0)
}

/** "Cache: stop asking the same question" -> "Cache". */
const shortTitle = (title: string) => title.split(': ')[0]
const lessonTo = (id: string) => `/tracks/${TRACK}/${id}`

function readSeen(): string[] | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null')
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : null
  } catch { return null }
}

export default function SystemDesignTrackPage() {
  const { paths, error } = useTrackProgress()
  const [params] = useSearchParams()
  const soon = params.get('path') === 'essentials'
  const path = paths?.[TRACK]
  const parts = useMemo(() => buildParts(path, soon), [path, soon])

  if (error) return <div className={`${shell} py-10`}><ErrorNote message={error} /></div>
  if (!paths) {
    return (
      <div className={`${shell} pb-16`} role="status" aria-label="Loading System Design">
        <Skeleton className="mt-12 h-12 w-[320px] max-w-full rounded-md" />
        <Skeleton className="mt-8 h-20 rounded-[14px]" />
        <Skeleton className="mt-4 h-[420px] rounded-[14px]" />
      </div>
    )
  }
  // A saved answer can be older than this visit, so the record of finished lessons is read with it.
  return <Course parts={parts} soon={soon} />
}

function Course({ parts, soon }: { parts: Part[]; soon: boolean }) {
  const [params] = useSearchParams()
  const [hot, setHot] = useState<string | null>(null)
  const { completedIds } = useSystemDesignProgress()
  const asked = params.get('module')
  const part = parts.find((x) => x.id === asked) ?? parts.find((x) => x.next) ?? parts[0]

  const planned = COURSE.flatMap((c) => c.lessons).filter((l) => !soon || l.star).length
  const ready = parts.reduce((n, x) => n + x.ready, 0)

  // Lessons finished since the last visit. The first visit only takes note.
  const doneIds = useMemo(() => parts.flatMap((x) => x.rows.flatMap((r) => (r.state === 'done' && r.live ? [r.live.id] : []))), [parts])
  const [seen] = useState(readSeen)
  const fresh = new Set(seen ? part.rows.filter((r) => r.state === 'done' && r.live && !seen.includes(r.live.id)).map((r) => r.slug) : [])
  useEffect(() => {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...(readSeen() ?? []), ...doneIds])])) } catch { /* storage blocked */ }
  }, [doneIds])

  const address = (change: { module?: string; soon?: boolean }) => {
    const q = new URLSearchParams()
    const keep = change.module ?? asked
    if (keep) q.set('module', keep)
    if (change.soon ?? soon) q.set('path', 'essentials')
    const s = q.toString()
    return s ? `${PAGE}?${s}` : PAGE
  }

  const states = new Map(part.rows.map((r): [string, PieceState] => [r.slug, r.state === 'done' || r.state === 'next' ? r.state : 'later']))
  const linkFor = (slug: string) => {
    const r = part.rows.find((x) => x.slug === slug)
    return r?.live ? lessonTo(r.live.id) : null
  }

  return (
    <div className={`${shell} pb-20`}>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-8 sm:pt-12">
        <div>
          <h1 className="ds-display text-[36px] sm:text-[44px] leading-[1.05] font-[650] tracking-[-0.03em]">System Design</h1>
          <p className="mt-2.5 text-[16px] leading-[1.55]" style={{ color: 'var(--ds-text-2)' }}>
            Every lesson adds one part to the picture.{' '}
            {ready < planned && <span className="ds-num">{ready} of {planned} lessons are ready, and the rest are being written.</span>}
          </p>
        </div>
        <nav aria-label="How much to study" className="ds-seg cm-seg">
          <Link to={address({ soon: false })} replace preventScrollReset aria-current={soon ? undefined : 'true'}>Full path</Link>
          <Link to={address({ soon: true })} replace preventScrollReset aria-current={soon ? 'true' : undefined}>Interview soon</Link>
        </nav>
      </header>

      <PartsBar parts={parts} open={part.id} address={(module) => address({ module })} />

      <section className="cv-sys cm-stage mt-4" aria-label={`${part.name}: your progress`}>
        <CourseMap key={`${part.id}-${soon}`} part={part} states={states} fresh={fresh} hot={hot} onHot={setHot} linkFor={linkFor} />
        <Foot part={part} parts={parts} address={(module) => address({ module })} />
      </section>

      <ol className="cm-lessons" aria-label={`Lessons in ${part.name}`}>
        {part.rows.map((r, i) => (
          <li key={r.slug} data-state={r.state} data-hot={hot === r.slug || undefined} onPointerEnter={() => setHot(r.slug)} onPointerLeave={() => setHot(null)}>
            <span className="cm-dot" aria-hidden>{r.state === 'done' ? <Check size={15} strokeWidth={2.5} /> : i + 1}</span>
            <div className="min-w-0">
              {r.live
                ? <Link to={lessonTo(r.live.id)} className="cm-title" onFocus={() => setHot(r.slug)} onBlur={() => setHot(null)}>{r.title}</Link>
                : <span className="cm-title">{r.title}</span>}
              <p className="cm-sub">
                {r.state === 'soon' ? 'Not written yet. ' : r.state === 'done' ? 'Done. ' : r.state === 'locked' && r.first ? `Opens after "${shortTitle(r.first.title)}". ` : r.live?.minutes ? `${r.live.minutes} min. ` : ''}
                {r.old && (
                  <Link to={`${PAGE}/${r.old}`} className="cm-old">
                    {r.live ? 'Simulator and practice task' : r.title.startsWith(OLD_TOPIC_NAMES[r.old])
                      ? <>Older topic<span className="sr-only">: {OLD_TOPIC_NAMES[r.old]}</span></>
                      : `Older topic: ${OLD_TOPIC_NAMES[r.old]}`}
                    {oldTopicDone(r.old, completedIds) ? ' (done)' : ''}
                  </Link>
                )}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-10 border-t pt-5 text-[14.5px] leading-[1.6]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
        The older topics have simulators and practice tasks.{' '}
        <Link to={`${PAGE}/topics`} className="ds-row-link ds-tap font-[600]" style={{ color: 'var(--ds-accent-text)' }}>See all {Object.keys(OLD_TOPIC_NAMES).length} older topics</Link>
      </p>
    </div>
  )
}

function PartsBar({ parts, open, address }: { parts: Part[]; open: string; address: (module: string) => string }) {
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    // On a phone the row scrolls sideways: keep the open part in view without moving the page.
    const row = bar.current
    const cell = row?.querySelector<HTMLElement>('[aria-current]')
    if (row && cell && row.scrollWidth > row.clientWidth) row.scrollLeft = cell.offsetLeft - row.offsetLeft - (row.clientWidth - cell.offsetWidth) / 2
  }, [open, parts.length])
  return (
    <nav ref={bar} className="cm-parts mt-7" aria-label="Parts of the course">
      {parts.map((x) => {
        const complete = x.ready > 0 && x.done === x.rows.length
        return (
          <Link key={x.id} to={address(x.id)} replace preventScrollReset aria-current={x.id === open ? 'true' : undefined} data-done={complete || undefined}>
            <span>{complete ? <Check size={15} strokeWidth={2.5} aria-label={`Part ${x.n}, done`} /> : x.n}</span>
            <span>{x.ready ? `${x.done}/${x.ready}` : 'Soon'}</span>
            <b>{x.name}</b>
          </Link>
        )
      })}
    </nav>
  )
}

/** Where you are in this picture, and one button. */
function Foot({ part, parts, address }: { part: Part; parts: Part[]; address: (module: string) => string }) {
  const inView = new Set(part.rows.map((r) => r.slug))
  const pieces = part.pieces.filter((x) => inView.has(x.by))
  const have = pieces.filter((x) => part.rows.find((r) => r.slug === x.by)?.state === 'done').length
  const picture = part.picture ?? 'This picture'
  const count = have === pieces.length ? `${picture} is complete.` : `${picture} has ${have} of its ${pieces.length} parts.`

  let small = count
  let adds: string | undefined
  let title: string
  let text: string | undefined
  let to: string
  let button: string
  const locked = part.rows.find((r) => r.state === 'locked')
  const later = parts.find((x) => x.next && x.id !== part.id)
  const older = part.rows.find((r) => r.old)?.old

  if (part.next?.live) {
    adds = part.next.adds
    title = part.next.title
    text = part.next.live.summary
    to = lessonTo(part.next.live.id)
    button = part.done ? 'Continue' : 'Start'
  } else if (locked?.first) {
    small = `Finish one lesson first. It opens "${shortTitle(locked.title)}".`
    title = locked.first.title
    to = lessonTo(locked.first.id)
    button = 'Open it'
  } else if (part.ready && later?.next?.live) {
    small = part.ready < part.rows.length ? `${count} You finished every lesson that is ready here.` : count
    title = `Next: ${later.name}`
    text = later.next.live.summary
    to = address(later.id)
    button = 'Go there'
  } else if (part.ready) {
    small = count
    title = part.ready < part.rows.length ? 'You finished every lesson that is ready here' : 'You finished this part'
    to = `${PAGE}/topics`
    button = 'Practice tasks'
  } else {
    small = 'These lessons are not written yet.'
    title = older ? 'Until then, use the older topics' : 'The practice rounds come last'
    text = older ? 'They have a simulator and a practice task. The text is harder than in the new lessons.' : 'You design a system on your own first. The answer opens after that.'
    to = older ? `${PAGE}/${older}` : address((later ?? parts[0]).id)
    button = older ? `Open ${OLD_TOPIC_NAMES[older]}` : `Go to ${(later ?? parts[0]).name}`
  }

  return (
    <div className="cm-foot">
      <div className="min-w-0">
        <small className="ds-num">{small}{adds && <span className="cm-adds"> The next lesson adds {adds}.</span>}</small>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      <Link to={to} className="cm-go">{button} <ArrowRight size={17} aria-hidden /></Link>
    </div>
  )
}
