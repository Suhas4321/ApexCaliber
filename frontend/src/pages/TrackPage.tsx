import * as Accordion from '@radix-ui/react-accordion'
import { ArrowRight, ChevronDown, FileText } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { LearningPath } from '../api/learningTypes'
import type { QuestionSummary, World } from '../api/types'
import { displayTitle } from '../components/learn/format'
import LessonRow, { type LessonRowData } from '../components/learn/LessonRow'
import TrackRail from '../components/learn/TrackRail'
import { ErrorNote, Skeleton } from '../components/ui'
import { hostedAuthEnabled } from '../lib/auth'
import { safeReturnPath } from '../lib/authNavigation'
import { CITADELS, STUDIO_TRACKS, type Citadel } from '../lib/citadels'
import { useGrimoire } from '../lib/grimoire'
import { questUrl } from '../lib/journey'
import { useTrackProgress, type TrackProgress } from '../lib/useTrackProgress'

type LessonModule = LearningPath['modules'][number]

/**
 * A track's topics: lesson modules from the learning path first, then the practice topics (the same
 * list the sidebar shows). `key` is what `?module=` names: a lesson module id or a topic number.
 */
type Topic =
  | { kind: 'lessons'; key: string; title: string; sub: string; done: number; total: number; module: LessonModule }
  | { kind: 'practice'; key: string; title: string; sub: string; done: number; total: number; world: World }

const two = (n: number) => String(n).padStart(2, '0')
const topicName = (name: string) => name.replace(/ — .*/, '')
const TONE: Record<string, string> = { Easy: 'success', Medium: 'warning', Hard: 'danger' }
const shell = 'mx-auto max-w-[1320px] px-[var(--shell-px)]'

export default function TrackPage() {
  const { citadelId = '' } = useParams()
  const { tracks, worlds, paths, error } = useTrackProgress()
  const citadel = CITADELS.find((c) => c.id === citadelId)

  if (!citadel) return <div className={`${shell} py-10`}><ErrorNote message="This track could not be found." /></div>
  if (error) return <div className={`${shell} py-10`}><ErrorNote message={error} /></div>
  const track = tracks?.find((t) => t.id === citadel.id)
  if (!track || !worlds || !paths) return <TrackSkeleton />

  const topics: Topic[] = [
    ...(paths[citadel.id]?.modules ?? []).filter((m) => m.lessons.length > 0).map((m): Topic => ({
      kind: 'lessons', key: m.id, title: displayTitle(m.title), sub: `Lessons · ${m.summary}`,
      done: m.lessons.filter((l) => l.mastered).length, total: m.lessons.length, module: m,
    })),
    ...citadel.worldIds.flatMap((id): Topic[] => {
      const w = worlds.find((x) => x.id === id)
      return w ? [{ kind: 'practice', key: String(w.id), title: topicName(w.name), sub: w.tagline || w.core_idea, done: w.solved, total: w.questions.length, world: w }] : []
    }),
  ]
  if (!topics.length) return <div className={`${shell} py-10`}><p style={{ color: 'var(--ds-text-2)' }}>Lessons and practice for {citadel.shortName} are being prepared.</p></div>

  // Keyed by track so the open topics start fresh when you switch tracks.
  return <TrackIndex key={citadel.id} citadel={citadel} track={track} topics={topics} />
}

/** The one next thing: an unfinished lesson first (lessons open the track), then the next problem. */
function nextStep(citadelId: string, track: TrackProgress, topics: Topic[]) {
  if (track.next) {
    const lesson = track.next
    const started = track.lessonsDone > 0
    const to = `/tracks/${citadelId}/${lesson.id}${citadelId === 'dsa' ? '?practice=contains-duplicate' : ''}`
    return { label: `${started ? 'Continue' : 'Start'}: ${displayTitle(lesson.title)}`, to, topic: topics.find((t) => t.kind === 'lessons' && t.module.lessons.some((l) => l.id === lesson.id))?.key }
  }
  const qs = topics.flatMap((t) => (t.kind === 'practice' ? t.world.questions.map((q) => ({ q, key: t.key })) : []))
  const pick = qs.find(({ q }) => q.progress.status === 'review_due') ?? qs.find(({ q }) => q.progress.status === 'in_progress') ?? qs.find(({ q }) => !q.progress.solved)
  if (!pick) return null
  return { label: `${pick.q.progress.status === 'new' ? 'Start' : 'Continue'}: ${pick.q.title}`, to: questUrl(pick.q), topic: pick.key }
}

/** Where "Resume" goes inside one topic: the next lesson, or review due, in progress, then first unsolved. */
function topicNext(t: Topic, citadelId: string) {
  if (t.kind === 'lessons') {
    const l = t.module.lessons.find((x) => x.ready && !x.mastered)
    if (!l) return null
    return { label: `${t.done ? 'Continue' : 'Start'}: ${displayTitle(l.title)}`, to: `/tracks/${citadelId}/${l.id}${citadelId === 'dsa' ? '?practice=contains-duplicate' : ''}` }
  }
  const qs = t.world.questions
  const q = qs.find((x) => x.progress.status === 'review_due') ?? qs.find((x) => x.progress.status === 'in_progress') ?? qs.find((x) => !x.progress.solved)
  return q ? { label: `${q.progress.status === 'new' ? 'Start' : 'Resume'}: ${q.title}`, to: questUrl(q) } : null
}

function TrackIndex({ citadel, track, topics }: { citadel: Citadel; track: TrackProgress; topics: Topic[] }) {
  const [params] = useSearchParams()
  const navType = useNavigationType()
  const { key: locationKey } = useLocation()
  const navigate = useNavigate()
  const asked = params.get('module')
  const next = nextStep(citadel.id, track, topics)
  const valid = (k: string | null | undefined): k is string => !!k && topics.some((t) => t.key === k)
  const [open, setOpen] = useState<string[]>(() => [valid(asked) ? asked : valid(next?.topic) ? next.topic : topics[0].key])
  // The panel follows the topic you last opened or focused (not hover: it would flicker and skips touch and keyboard).
  const [focusKey, setFocusKey] = useState(open[0])
  const [seen, setSeen] = useState(asked)
  const [skipping, setSkipping] = useState(false)
  const [skipError, setSkipError] = useState<string | null>(null)

  // A sidebar click while you are here changes ?module=: open that topic too (render-time state sync).
  if (asked !== seen) {
    setSeen(asked)
    if (valid(asked) && !open.includes(asked)) setOpen([...open, asked])
    if (valid(asked)) setFocusKey(asked)
  }

  useEffect(() => {
    // Back/Forward restore their own scroll (AsyncScrollRestoration). The first page load is also a POP
    // (key 'default'), and a shared ?module= link should still land on its topic.
    if (!valid(asked) || (navType === 'POP' && locationKey !== 'default')) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Wait out the 320ms open animation: until then the page may be too short to reach the topic.
    const timer = window.setTimeout(() => {
      document.getElementById(`topic-${asked}`)?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
    }, reduce ? 0 : 340)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the asked topic changes, not on every render
  }, [asked])

  const skipToPractice = async () => {
    setSkipping(true)
    setSkipError(null)
    try {
      await api.fastTrackPath(citadel.id)
      // B-6: go back to where the learner was headed (?next=), else W01's first question.
      navigate(safeReturnPath(new URLSearchParams(window.location.search).get('next') ?? '/practice/contains-duplicate'))
    } catch (e) {
      setSkipError(e instanceof Error ? e.message : 'Could not skip the foundations')
      setSkipping(false)
    }
  }

  const total = track.lessonsTotal + track.practiceTotal
  const focused = topics.find((t) => t.key === focusKey) ?? topics[0]
  const onOpenChange = (value: string[]) => {
    const added = value.find((k) => !open.includes(k))
    if (added) setFocusKey(added)
    setOpen(value)
  }
  const title = STUDIO_TRACKS.find((t) => t.id === citadel.id)?.title ?? citadel.shortName

  return (
    // Two columns once the content area (not the window) is 1000px wide: a collapsed sidebar counts.
    <div className={`${shell} pb-16 @container`}>
      <div className="grid gap-x-10 @min-[1000px]:grid-cols-[minmax(0,68fr)_minmax(0,32fr)]">
      <div className="min-w-0">
      <div className="pt-8 sm:pt-10 grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <h1 className="ds-display text-[32px] sm:text-[38px] leading-[1.1] font-[650]">{title}</h1>
          <p className="ds-num mt-2 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>
            {track.practiceTotal > 0 && `${track.practiceSolved} of ${track.practiceTotal} solved`}
            {track.practiceTotal > 0 && track.lessonsTotal > 0 && ' · '}
            {track.lessonsTotal > 0 && `${track.lessonsDone} of ${track.lessonsTotal} lessons`}
          </p>
        </div>
        <div className="grid gap-2 justify-items-start md:justify-items-end">
          {next && <Link to={next.to} className="ds-btn ds-btn--primary ds-btn--l">{next.label} <ArrowRight size={17} aria-hidden /></Link>}
          {citadel.id === 'dsa' && track.next && !hostedAuthEnabled && (
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" disabled={skipping} aria-busy={skipping} onClick={skipToPractice}>
              {skipping ? 'Unlocking practice…' : 'I already know Python, skip to practice'}
            </button>
          )}
        </div>
      </div>
      {skipError && <div className="mt-3"><ErrorNote message={skipError} /></div>}
      <TrackRail fill={total ? (track.lessonsDone + track.practiceSolved) / total : 0} />

      <Accordion.Root type="multiple" value={open} onValueChange={onOpenChange} className="ds-topics mt-8">
        {topics.map((t, i) => <TopicItem key={t.key} topic={t} n={i + 1} citadelId={citadel.id} onFocusTopic={setFocusKey} />)}
      </Accordion.Root>
      </div>
      <aside className="hidden @min-[1000px]:block pt-8 sm:pt-10" aria-label="Topic details">
        <FocusPanel key={focused.key} topic={focused} citadelId={citadel.id} />
      </aside>
      </div>
    </div>
  )
}

const TIERS = ['Easy', 'Medium', 'Hard'] as const

/** Sticky details for the focused topic: what it is about, solved by difficulty, and where to go next. */
function FocusPanel({ topic: t, citadelId }: { topic: Topic; citadelId: string }) {
  const openGuide = useGrimoire()
  const go = topicNext(t, citadelId)
  return (
    <div className="ds-focus-panel">
      <p className="text-[13px] font-[600]" style={{ color: 'var(--ds-text-3)' }}>{t.kind === 'lessons' ? 'Lesson module' : 'Practice topic'}</p>
      <h2 className="ds-display mt-1 text-[21px] leading-[1.25] font-[650]">{t.title}</h2>
      {t.kind === 'practice' ? <>
        {t.world.tagline && <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{t.world.tagline}</p>}
        {t.world.core_idea && <p className="mt-4 text-[14.5px] leading-relaxed">{t.world.core_idea}</p>}
        <dl className="mt-5 grid gap-3">
          {TIERS.map((d) => {
            const qs = t.world.questions.filter((q) => q.difficulty === d)
            if (!qs.length) return null
            const solved = qs.filter((q) => q.progress.solved).length
            return (
              <div key={d} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 text-[13.5px]">
                <dt style={{ color: 'var(--ds-text-2)' }}>{d}</dt>
                <span className="ds-topic-bar" aria-hidden><span style={{ '--fill': solved / qs.length } as CSSProperties} /></span>
                <dd className="ds-num" style={{ color: 'var(--ds-text-2)' }}>{solved} / {qs.length}<span className="sr-only"> solved</span></dd>
              </div>
            )
          })}
        </dl>
      </> : <>
        <p className="mt-2 text-[15px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{t.module.summary}</p>
        <p className="ds-num mt-4 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{t.done} of {t.total} lessons done</p>
      </>}
      <div className="mt-6 grid gap-2">
        {go && <Link to={go.to} title={go.label} className="ds-btn ds-btn--primary justify-between min-w-0"><span className="min-w-0 truncate">{go.label}</span><ArrowRight size={16} aria-hidden className="shrink-0" /></Link>}
        {t.kind === 'practice' && <button type="button" className="ds-btn ds-btn--secondary" onClick={() => openGuide(t.world.id)}><FileText size={15} aria-hidden /> Open topic guide</button>}
      </div>
    </div>
  )
}

function TopicItem({ topic: t, n, citadelId, onFocusTopic }: { topic: Topic; n: number; citadelId: string; onFocusTopic: (key: string) => void }) {
  const openGuide = useGrimoire()
  const unit = t.kind === 'lessons' ? 'lessons done' : 'solved'
  const go = topicNext(t, citadelId)
  return (
    <Accordion.Item value={t.key} id={`topic-${t.key}`} className="ds-topic">
      <Accordion.Header className="ds-topic-head">
        <span className="ds-topic-n" aria-hidden>{two(n)}</span>
        {/* The trigger's ::after covers the whole row, so the count and chevron toggle too. */}
        <Accordion.Trigger className="ds-topic-trigger" onFocus={() => onFocusTopic(t.key)}>
          <span className="ds-topic-title">{t.title}</span>
          <span className="ds-topic-sub">{t.sub}</span>
          <span className="sr-only">, {t.done} of {t.total} {unit}</span>
        </Accordion.Trigger>
        <span className="ds-topic-count ds-num" aria-hidden>{t.done} / {t.total}</span>
        <ChevronDown size={17} className="ds-topic-chev" aria-hidden />
      </Accordion.Header>
      <Accordion.Content className="ds-accordion-content">
        {/* Narrow layouts have no panel: its two actions sit at the top of the open topic. */}
        <div className="ds-topic-actions @min-[1000px]:hidden">
          {go && <Link to={go.to} className="ds-btn ds-btn--secondary ds-btn--s">{go.label} <ArrowRight size={15} aria-hidden /></Link>}
          {t.kind === 'practice' && <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={() => openGuide(t.world.id)}><FileText size={15} aria-hidden /> Topic guide</button>}
        </div>
        {t.kind === 'lessons' ? <LessonList citadelId={citadelId} module={t.module} /> : <QuestionList world={t.world} />}
      </Accordion.Content>
    </Accordion.Item>
  )
}

function LessonList({ citadelId, module }: { citadelId: string; module: LessonModule }) {
  const next = module.lessons.find((l) => l.ready && !l.mastered)
  const lessonTo = (id: string) => `/tracks/${citadelId}/${id}`
  const rows: LessonRowData[] = module.lessons.map((l) => {
    const first = l.prerequisite_details.find((p) => !p.mastered)
    return {
      key: l.id,
      title: displayTitle(l.title),
      summary: l.summary,
      state: l.mastered ? 'done' : l.id === next?.id ? 'current' : l.ready ? 'next' : 'locked',
      note: 'Up next',
      to: lessonTo(l.id),
      first: first && { title: displayTitle(first.title), to: lessonTo(first.id) },
    }
  })
  return <>
    <Rows rows={rows} />
    {module.practice_challenges.length > 0 && <>
      <p className="ds-topic-caption">Practice with these ideas</p>
      <Rows rows={module.practice_challenges.map((c) => ({ key: c.slug, title: c.title, summary: '', state: 'next', to: `/practice/${c.slug}` }))} />
    </>}
  </>
}

function QuestionList({ world }: { world: World }) {
  if (!world.questions.length) return <p className="ds-topic-caption">Questions for this topic are being prepared. The topic guide is ready.</p>
  const next = world.questions.find((q) => q.progress.status === 'review_due' || q.progress.status === 'in_progress')
  return <Rows rows={world.questions.map((q) => questionRow(q, q.slug === next?.slug))} />
}

function questionRow(q: QuestionSummary, isNext: boolean): LessonRowData {
  const s = q.progress.status
  const tone = TONE[q.difficulty]
  return {
    key: q.slug,
    title: q.title,
    summary: q.patterns.slice(0, 2).join(' · '),
    state: s === 'solved' ? 'done' : isNext || s === 'review_due' || s === 'in_progress' ? 'current' : 'next',
    note: s === 'review_due' ? 'Review due' : 'In progress',
    to: questUrl(q),
    tag: <span className="ds-badge" style={tone ? { color: `var(--ds-${tone})`, background: `var(--ds-${tone}-soft)`, borderColor: 'transparent' } : undefined}>{q.difficulty}</span>,
  }
}

function Rows({ rows }: { rows: LessonRowData[] }): ReactNode {
  return <ol className="ds-index ds-index--dense ds-index--nested">{rows.map((r, i) => <LessonRow key={r.key} n={i + 1} lesson={r} />)}</ol>
}

function TrackSkeleton() {
  return (
    <div className={`${shell} pb-16`} role="status" aria-label="Loading track">
      <div className="pt-8 sm:pt-10 grid gap-3"><Skeleton className="h-10 w-72 max-w-full rounded-md" /><Skeleton className="h-4 w-56 rounded" /></div>
      <Skeleton className="mt-9 h-px" />
      <div className="mt-8 grid gap-2">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14 rounded-[var(--ds-radius-s)]" />)}</div>
    </div>
  )
}
