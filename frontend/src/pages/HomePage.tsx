/**
 * /home: where am I, what's next, how far have I come (UI_UX_PLAN § 3.2, decision #13).
 * Greeting → Continue learning (or Start here) → Learning overview beside Last 7 days → All tracks.
 * Every number comes from the API; nothing renders a guess while it loads.
 */
import { Flame } from 'lucide-react'
import type { ReactNode } from 'react'
import type { LearningPath } from '../api/learningTypes'
import type { World } from '../api/types'
import ContinueRow, { type ContinueItem } from '../components/learn/ContinueRow'
import type { CoverKind } from '../components/learn/Cover'
import { displayTitle } from '../components/learn/format'
import LastSevenDays from '../components/learn/LastSevenDays'
import Overview from '../components/learn/Overview'
import TrackBoard from '../components/learn/TrackBoard'
import { ErrorNote, Skeleton } from '../components/ui'
import { useAuth } from '../lib/auth'
import { citadelForWorld } from '../lib/citadels'
import { currentQuest, questUrl, stagesDone } from '../lib/journey'
import { computeRankSummary } from '../lib/progression'
import { useServerStats } from '../lib/useServerStats'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useTrackProgress, type TrackProgress } from '../lib/useTrackProgress'

// Only three topic motifs exist so far (decision #14); other tracks show their icon on the same tint.
const COVERS: Record<string, CoverKind> = { dsa: 'split', sql_dbms: 'btree', os_concurrency: 'threads' }
const SYSTEM_DESIGN = { id: 'system-design', name: 'System Design', short: 'Sys design' }

export default function HomePage() {
  const { session } = useAuth()
  const { tracks, worlds, paths, error } = useTrackProgress()
  const stats = useServerStats()
  const sd = useSystemDesignProgress()

  if (error && !tracks) return <div className="mx-auto max-w-[1320px] px-[var(--shell-px)] pt-8"><ErrorNote message={error} /></div>
  if (!tracks || !worlds || !paths) return <HomeSkeleton />

  const name = session?.user.name || session?.user.email?.split('@')[0]
  const started = tracks.some((t) => t.lessonsDone + t.practiceSolved > 0) || sd.solved > 0
  const continueItems = continueLearning(tracks, worlds, paths)
  const startItem = started ? null : startHere(tracks, paths)

  const lessonsDone = sum(tracks, (t) => t.lessonsDone)
  const lessonsTotal = sum(tracks, (t) => t.lessonsTotal)
  const practiceSolved = sum(tracks, (t) => t.practiceSolved)
  const practiceTotal = sum(tracks, (t) => t.practiceTotal)
  const allDone = lessonsDone + practiceSolved + sd.solved
  const allTotal = lessonsTotal + practiceTotal + sd.total
  const rank = stats ? computeRankSummary(stats.xp, sd.solved) : null

  const statRows: [string, string][] = [
    ['Lessons done', `${lessonsDone} of ${lessonsTotal}`],
    ['Practice solved', `${practiceSolved} of ${practiceTotal}`],
    ['System Design topics', `${sd.solved} of ${sd.total}`],
  ]
  if (stats) statRows.push(['Due for review today', String(stats.reviews_due_today)])

  const week = stats?.activity_this_week ?? []
  const weekTotal = week.reduce((n, d) => n + d.count, 0)
  const items = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`

  return (
    <div className="mx-auto max-w-[1320px] px-[var(--shell-px)] pb-12">
      <div className="pt-8 sm:pt-10">
        <h1 className="ds-display text-[30px] sm:text-[34px] leading-[1.1] font-[650]">
          {started ? 'Welcome back' : 'Welcome'}{name ? `, ${name}` : ''}
        </h1>
        <p className="mt-2 text-[16px]" style={{ color: 'var(--ds-text-2)' }}>{greetingLine(started, stats?.streak ?? 0, continueItems.length)}</p>
      </div>

      {startItem && <ContinueRow title="Start here" items={[startItem]} />}
      {!startItem && continueItems.length > 0 && <ContinueRow items={continueItems} />}

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Overview
          pct={allTotal ? Math.round((allDone / allTotal) * 100) : 0}
          stats={statRows}
          rank={rank ? { name: rank.current.name, note: rank.next ? `${rank.xpToNext} XP to ${rank.next.name}` : 'Top rank' } : undefined}
          tracks={[
            ...tracks.map((t) => ({ id: t.id, label: t.citadel.shortName, name: t.citadel.shortName, done: t.lessonsDone + t.practiceSolved, total: t.lessonsTotal + t.practiceTotal })),
            { id: SYSTEM_DESIGN.id, label: SYSTEM_DESIGN.short, name: SYSTEM_DESIGN.name, done: sd.solved, total: sd.total },
          ]}
        />
        {stats ? (
          <LastSevenDays
            days={week.map((d) => [d.day, d.count])}
            summary={<><span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>{items(weekTotal)}</span> completed</>}
            label={items}
            footer={streakLine(stats.streak, week.at(-1)?.count ?? 0)}
          />
        ) : <Skeleton className="min-h-[320px] rounded-[var(--ds-radius-l)]" />}
      </div>

      <TrackBoard tracks={[
        ...tracks.map((t) => {
          // Tracks with lessons are measured in lessons; practice-only tracks in practice solved.
          const byLessons = t.lessonsTotal > 0
          return {
            id: t.id,
            name: t.citadel.shortName,
            done: byLessons ? t.lessonsDone : t.practiceSolved,
            total: byLessons ? t.lessonsTotal : t.practiceTotal,
            unit: byLessons ? 'lessons' : 'practice solved',
            next: t.next ? displayTitle(t.next.title) : undefined,
            to: `/tracks/${t.id}`,
          }
        }),
        { id: SYSTEM_DESIGN.id, name: SYSTEM_DESIGN.name, done: sd.solved, total: sd.total, unit: 'topics', to: '/tracks/system-design' },
      ]} />
    </div>
  )
}

const sum = (tracks: TrackProgress[], pick: (t: TrackProgress) => number) => tracks.reduce((n, t) => n + pick(t), 0)

function greetingLine(started: boolean, streak: number, waiting: number) {
  if (!started) return 'Start with the first lesson below. Every track is open to look around.'
  const parts = [streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'} in a row.` : null,
    waiting > 0 ? `${waiting === 1 ? 'One thing is' : `${waiting} things are`} waiting where you left off.` : 'Pick a track below to keep going.']
  return parts.filter(Boolean).join(' ')
}

function streakLine(streak: number, today: number): ReactNode {
  const icon = <Flame size={16} style={{ color: 'var(--ds-warning)' }} aria-hidden />
  if (streak <= 0) return <>{icon} No streak yet. One lesson or problem today starts one.</>
  return <>{icon} {streak}-day streak.{today === 0 ? ' Study today to keep it going.' : ''}</>
}

/** Practice in progress (or due for review) first, then each track you have started, at its next lesson. */
function continueLearning(tracks: TrackProgress[], worlds: World[], paths: Record<string, LearningPath>): ContinueItem[] {
  const out: ContinueItem[] = []
  const quest = currentQuest(worlds)
  if (quest && quest.reason !== 'next') {
    const q = quest.question
    const citadel = citadelForWorld(q.world_id)
    const done = Object.values(stagesDone(q.progress)).filter(Boolean).length
    out.push({
      key: `practice-${q.slug}`,
      to: questUrl(q),
      trackId: citadel.id,
      trackName: citadel.shortName,
      where: quest.reason === 'review' ? 'Review due' : `${worlds.find((w) => w.id === q.world_id)?.name ?? 'Practice'} · Practice`,
      title: q.title,
      step: done,
      steps: 4,
      cover: COVERS[citadel.id],
    })
  }
  for (const t of tracks) {
    if (out.length >= 3) break
    const item = t.lessonsDone > 0 ? lessonItem(t, paths) : null
    if (item) out.push(item)
  }
  return out
}

function startHere(tracks: TrackProgress[], paths: Record<string, LearningPath>): ContinueItem | null {
  const first = tracks.find((t) => t.next)
  return first ? lessonItem(first, paths) : null
}

/** The track's next lesson, with how far through its module you are. */
function lessonItem(t: TrackProgress, paths: Record<string, LearningPath>): ContinueItem | null {
  if (!t.next) return null
  const module = paths[t.id]?.modules.find((m) => m.lessons.some((l) => l.id === t.next!.id))
  if (!module) return null
  const index = module.lessons.findIndex((l) => l.id === t.next!.id)
  return {
    key: `lesson-${t.next.id}`,
    to: `/tracks/${t.id}/${t.next.id}`,
    trackId: t.id,
    trackName: t.citadel.shortName,
    where: `${module.title} · Lesson ${index + 1}`,
    title: displayTitle(t.next.title),
    step: module.lessons.filter((l) => l.mastered).length,
    steps: module.lessons.length,
    cover: COVERS[t.id],
  }
}

/** Shape-matched to the loaded page: heading, three cards, two panels, the board. */
function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-[1320px] px-[var(--shell-px)] pb-12" role="status" aria-label="Loading your home">
      <div className="pt-8 sm:pt-10 grid gap-3"><Skeleton className="h-9 w-72 rounded-md" /><Skeleton className="h-4 w-96 max-w-full rounded" /></div>
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[290px] rounded-[var(--ds-radius-l)]" />)}
      </div>
      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Skeleton className="h-[340px] rounded-[var(--ds-radius-l)]" /><Skeleton className="h-[340px] rounded-[var(--ds-radius-l)]" />
      </div>
      <Skeleton className="mt-10 h-[460px] rounded-[var(--ds-radius-l)]" />
    </div>
  )
}
