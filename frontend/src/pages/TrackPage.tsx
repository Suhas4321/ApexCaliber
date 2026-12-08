import { ArrowRight, FileText } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { LearningPath } from '../api/learningTypes'
import type { World } from '../api/types'
import { displayTitle } from '../components/learn/format'
import LessonRow, { type LessonRowData } from '../components/learn/LessonRow'
import TrackRail from '../components/learn/TrackRail'
import { ErrorNote, Skeleton } from '../components/ui'
import { hostedAuthEnabled } from '../lib/auth'
import { safeReturnPath } from '../lib/authNavigation'
import { CITADELS } from '../lib/citadels'
import { useGrimoire } from '../lib/grimoire'
import { questUrl } from '../lib/journey'
import { useTrackProgress } from '../lib/useTrackProgress'

type LessonModule = LearningPath['modules'][number]

/**
 * A track's modules come in two kinds: lesson modules from the learning path, then the practice
 * topics (the same list the sidebar shows). One `?module=` URL param picks which one is open:
 * a lesson module's id, or a practice topic's number.
 */
type Station =
  | { kind: 'lessons'; key: string; title: string; summary: string; done: boolean; module: LessonModule }
  | { kind: 'practice'; key: string; title: string; summary: string; done: boolean; world: World }

const topicName = (name: string) => name.replace(/ — .*/, '')

const DIFFICULTY_TONE: Record<string, string> = { Easy: 'success', Medium: 'warning', Hard: 'danger' }

export default function TrackPage() {
  const { citadelId = '' } = useParams()
  const [params] = useSearchParams()
  const { tracks, worlds, paths, error } = useTrackProgress()
  const citadel = CITADELS.find((c) => c.id === citadelId)

  if (!citadel) return <div className="mx-auto max-w-[980px] px-[var(--shell-px)] py-10"><ErrorNote message="This track could not be found." /></div>
  if (error) return <div className="mx-auto max-w-[980px] px-[var(--shell-px)] py-10"><ErrorNote message={error} /></div>
  const track = tracks?.find((t) => t.id === citadel.id)
  if (!track || !worlds || !paths) return <TrackSkeleton />

  const stations: Station[] = [
    ...(paths[citadel.id]?.modules ?? []).filter((m) => m.lessons.length > 0).map((m): Station => ({
      kind: 'lessons', key: m.id, title: m.title, summary: m.summary, done: m.lessons.every((l) => l.mastered), module: m,
    })),
    ...citadel.worldIds.flatMap((id): Station[] => {
      const w = worlds.find((x) => x.id === id)
      return w ? [{ kind: 'practice', key: String(w.id), title: topicName(w.name), summary: w.tagline || w.core_idea, done: w.total > 0 && w.solved === w.total, world: w }] : []
    }),
  ]
  if (!stations.length) return <div className="mx-auto max-w-[980px] px-[var(--shell-px)] py-10"><p style={{ color: 'var(--ds-text-2)' }}>Lessons and practice for {citadel.shortName} are being prepared.</p></div>

  // Default: the module holding your next lesson, else the first topic with something left, else the first.
  const asked = stations.findIndex((s) => s.key === params.get('module'))
  const current = asked >= 0 ? asked : Math.max(0, stations.findIndex((s) =>
    s.kind === 'lessons' ? s.module.lessons.some((l) => l.id === track.next?.id) : !s.done))
  const station = stations[current]
  const total = track.lessonsTotal + track.practiceTotal
  const rail = (
    <TrackRail
      modules={stations.map((x) => ({ title: x.title, done: x.done, to: `?module=${x.key}` }))}
      current={current}
      fill={total ? (track.lessonsDone + track.practiceSolved) / total : 0}
      note={station.kind === 'lessons'
        ? `${station.module.lessons.filter((l) => l.mastered).length} of ${station.module.lessons.length} lessons done in this module`
        : `${station.world.solved} of ${station.world.total} solved in this topic`}
    />
  )

  return (
    <div className="mx-auto max-w-[980px] px-[var(--shell-px)] pb-16">
      {station.kind === 'lessons'
        ? <LessonModuleView key={station.key} citadelId={citadel.id} module={station.module} rail={rail} />
        : <TopicView key={station.key} world={station.world} rail={rail} />}
    </div>
  )
}

function Head({ title, summary, children }: { title: string; summary: string; children?: ReactNode }) {
  return (
    <div className="pt-8 sm:pt-10 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
      <div className="max-w-[60ch]">
        <h1 className="ds-display text-[32px] sm:text-[38px] leading-[1.1] font-[650]">{title}</h1>
        {summary && <p className="mt-2.5 text-[16.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{summary}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5 md:justify-end">{children}</div>}
    </div>
  )
}

function LessonModuleView({ citadelId, module, rail }: { citadelId: string; module: LessonModule; rail: ReactNode }) {
  const navigate = useNavigate()
  const [skipping, setSkipping] = useState(false)
  const [skipError, setSkipError] = useState<string | null>(null)
  const next = module.lessons.find((l) => l.ready && !l.mastered)
  const lessonTo = (id: string) => `/tracks/${citadelId}/${id}`
  // The DSA foundations hand you to the first practice problem when they finish.
  const nextTo = next && (citadelId === 'dsa' ? `${lessonTo(next.id)}?practice=contains-duplicate` : lessonTo(next.id))

  const skipToPractice = async () => {
    setSkipping(true)
    setSkipError(null)
    try {
      await api.fastTrackPath(citadelId)
      // B-6: go back to where the learner was headed (?next=), else W01's first question.
      navigate(safeReturnPath(new URLSearchParams(window.location.search).get('next') ?? '/practice/contains-duplicate'))
    } catch (e) {
      setSkipError(e instanceof Error ? e.message : 'Could not skip the foundations')
      setSkipping(false)
    }
  }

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
    <Head title={displayTitle(module.title)} summary={module.summary}>
      {next && nextTo && <Link to={nextTo} className="ds-btn ds-btn--primary ds-btn--l">{module.lessons.some((l) => l.mastered) ? 'Continue' : 'Start'}: {displayTitle(next.title)} <ArrowRight size={17} aria-hidden /></Link>}
      {citadelId === 'dsa' && next && !hostedAuthEnabled && (
        <button type="button" className="ds-btn ds-btn--secondary ds-btn--l" disabled={skipping} aria-busy={skipping} onClick={skipToPractice}>
          {skipping ? 'Unlocking practice…' : 'I already know Python, skip to practice'}
        </button>
      )}
    </Head>
    {skipError && <div className="mt-3"><ErrorNote message={skipError} /></div>}
    {rail}

    <h2 className="ds-display text-[20px] font-[650] mt-12 mb-4">Lessons in this module</h2>
    <ol className="ds-index">{rows.map((r, i) => <LessonRow key={r.key} n={i + 1} lesson={r} />)}</ol>

    {module.practice_challenges.length > 0 && <>
      <h2 className="ds-display text-[20px] font-[650] mt-12 mb-1.5">Practice with these ideas</h2>
      <p className="mb-4 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>
        {module.completed ? 'You have the ideas. Try them on a new problem.' : 'Best after the lessons above, but open whenever you like.'}
      </p>
      <ol className="ds-index">
        {module.practice_challenges.map((c, i) => <LessonRow key={c.slug} n={i + 1} lesson={{ key: c.slug, title: c.title, summary: '', state: 'next', to: `/practice/${c.slug}` }} />)}
      </ol>
    </>}
  </>
}

function TopicView({ world, rail }: { world: World; rail: ReactNode }) {
  const openGuide = useGrimoire()
  const next = world.questions.find((q) => q.progress.status === 'review_due' || q.progress.status === 'in_progress') ?? world.questions.find((q) => !q.progress.solved)
  const rows: LessonRowData[] = world.questions.map((q) => {
    const tone = DIFFICULTY_TONE[q.difficulty]
    return {
      key: q.slug,
      title: q.title,
      summary: q.patterns.slice(0, 2).join(' · '),
      state: q.progress.solved && q.progress.status !== 'review_due' ? 'done' : q.slug === next?.slug ? 'current' : 'next',
      note: q.progress.status === 'review_due' ? 'Review due' : q.progress.status === 'in_progress' ? 'In progress' : 'Up next',
      to: questUrl(q),
      tag: <span className="ds-badge" style={tone ? { color: `var(--ds-${tone})`, background: `var(--ds-${tone}-soft)`, borderColor: 'transparent' } : undefined}>{q.difficulty}</span>,
    }
  })

  return <>
    <Head title={topicName(world.name)} summary={world.tagline || world.core_idea}>
      {next && <Link to={questUrl(next)} className="ds-btn ds-btn--primary ds-btn--l">{next.progress.status === 'new' ? 'Start practice' : 'Continue practice'} <ArrowRight size={17} aria-hidden /></Link>}
      <button type="button" className="ds-btn ds-btn--secondary ds-btn--l" onClick={() => openGuide(world.id)}><FileText size={16} aria-hidden /> Topic guide</button>
    </Head>
    {rail}

    <h2 className="ds-display text-[20px] font-[650] mt-12 mb-4">Practice in this topic</h2>
    {rows.length
      ? <ol className="ds-index">{rows.map((r, i) => <LessonRow key={r.key} n={i + 1} lesson={r} />)}</ol>
      : <p style={{ color: 'var(--ds-text-2)' }}>Questions for this topic are being prepared. The topic guide is ready.</p>}
  </>
}

function TrackSkeleton() {
  return (
    <div className="mx-auto max-w-[980px] px-[var(--shell-px)] pb-16" role="status" aria-label="Loading track">
      <div className="pt-8 sm:pt-10 grid gap-3"><Skeleton className="h-10 w-80 max-w-full rounded-md" /><Skeleton className="h-4 w-[28rem] max-w-full rounded" /></div>
      <Skeleton className="mt-9 h-24 rounded-[var(--ds-radius-m)]" />
      <div className="mt-12 grid gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-[var(--ds-radius-s)]" />)}</div>
    </div>
  )
}
