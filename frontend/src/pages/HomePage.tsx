/**
 * /home: intro (tagline + illustration) -> continue strip -> 8-track grid.
 * Every count, lesson state, and next-step link comes strictly from live API & syllabus data.
 */
import { ArrowRight, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LearningPath, LessonStep } from '../api/learningTypes'
import type { QuestionSummary, World } from '../api/types'
import { displayTitle } from '../components/learn/format'
import ContinuePanel, { type FocusItem } from '../components/learn/ContinuePanel'
import HomeIntro from '../components/learn/HomeIntro'
import TrackFolderCard, { type TrackCellData, type TrackNextAction } from '../components/learn/TrackFolderCard'
import { useAuth } from '../lib/auth'
import { citadelForWorld, STUDIO_TRACKS } from '../lib/citadels'
import { currentQuest, questUrl, stagesDone } from '../lib/journey'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../lib/systemDesignData'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useServerStatsState } from '../lib/useServerStats'
import { useTrackProgress, type TrackProgress } from '../lib/useTrackProgress'

/** Grid order, foundations first; the folder tab names each track's stage. */
const TRACK_ORDER: Array<{ id: string; stage: string }> = [
  { id: 'dsa', stage: 'Foundations' },
  { id: 'python_data', stage: 'Foundations' },
  { id: 'sql_dbms', stage: 'Systems' },
  { id: 'os_concurrency', stage: 'Systems' },
  { id: 'backend_apis', stage: 'Backend' },
  { id: 'computer_networking', stage: 'Systems' },
  { id: 'system_design', stage: 'Architecture' },
  { id: 'ai_resume', stage: 'GenAI' },
]

export default function HomePage() {
  const { session } = useAuth()
  const { tracks, worlds, paths, error, retry } = useTrackProgress()
  const { stats, error: statsError, retry: retryStats } = useServerStatsState()
  const sd = useSystemDesignProgress()

  if (error && !tracks) {
    return (
      <div className="mx-auto max-w-[1200px] px-[var(--shell-px)] py-10">
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 border px-4 py-3 rounded-[var(--ds-radius-m)] text-[14px]"
          style={{
            borderColor: 'color-mix(in srgb, var(--ds-danger) 40%, transparent)',
            background: 'var(--ds-danger-soft)',
            color: 'var(--ds-danger)',
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="ds-btn ds-btn--secondary ds-btn--s min-h-[44px] sm:min-h-[34px]"
          >
            <RefreshCw size={14} aria-hidden /> Try again
          </button>
        </div>
      </div>
    )
  }

  if (!tracks || !worlds || !paths) return <HomeSkeleton />

  const name = session?.user.name || session?.user.email?.split('@')[0]
  const lessonsDone = sum(tracks, (t) => t.lessonsDone)
  const practiceSolved = sum(tracks, (t) => t.practiceSolved)
  const anyPartialLesson = Object.values(paths).some((p) =>
    p.modules.some((m) => m.lessons.some((l) => !l.mastered && l.ready && l.position > 0 && m.lessons.some((x) => x.mastered))),
  )
  const anyActivePractice = worlds.some((w) =>
    w.questions.some((q) => q.progress.status === 'in_progress' || q.progress.status === 'review_due' || q.progress.attempts > 0),
  )
  const started = lessonsDone + practiceSolved + sd.solved > 0 || anyActivePractice || anyPartialLesson

  const focusQueue = buildFocusQueue(tracks, worlds, paths, sd.completedIds, sd.solved, sd.total)
  const primaryFocus = started
    ? (focusQueue[0] ?? startHereItem(tracks, paths, worlds, sd.completedIds))
    : startHereItem(tracks, paths, worlds, sd.completedIds)
  const secondaryFocus = started ? focusQueue.slice(1, 3) : []

  const trackCells = buildTrackCells(tracks, worlds, paths, sd.completedIds, sd.solved, sd.total)
  const cellById = new Map(trackCells.map((c) => [c.id, c]))

  return (
    <div className="pb-14">
      {/* ── Section 1: intro (tagline, what ApexCaliber is for, illustration) ── */}
      <HomeIntro
        name={name}
        started={started}
        reviewsDue={stats?.reviews_due_today ?? 0}
        statsError={Boolean(statsError)}
        onRetryStats={retryStats}
      />

      {/* ── Section 2: glass continue panel (next step, step bar, other items in progress) ── */}
      {primaryFocus && <ContinuePanel item={primaryFocus} others={secondaryFocus} started={started} />}

      {/* ── Section 3: track folder cards, one grid (4 / 2 / 1 columns) ── */}
      <section className="mx-auto max-w-[1200px] px-[var(--shell-px)] pt-8" aria-labelledby="tracks-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 id="tracks-heading" className="ds-display text-[22px] font-[650]" style={{ color: 'var(--ds-text)' }}>
              Curriculum tracks
            </h2>
            <p className="mt-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
              Eight core tracks organized from foundations to distributed systems and GenAI.
            </p>
          </div>
          <Link
            to="/curriculum"
            className="inline-flex items-center gap-1.5 text-[14px] font-[600] no-underline hover:underline min-h-[44px] sm:min-h-[32px]"
            style={{ color: 'var(--ds-accent-text)' }}
          >
            Table of contents <ArrowRight size={14} aria-hidden />
          </Link>
        </div>

        <ul className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-x-[18px] gap-y-7">
          {TRACK_ORDER.map(({ id, stage }) => {
            const cell = cellById.get(id)
            return cell ? <TrackFolderCard key={id} track={cell} stage={stage} /> : null
          })}
        </ul>
      </section>
      <p className="mx-auto max-w-[1200px] px-[var(--shell-px)] mt-12 text-[12px]" style={{ color: 'var(--ds-text-3)' }}>
        Illustrations by{' '}
        <a href="https://storyset.com" target="_blank" rel="noreferrer" className="underline underline-offset-2" style={{ color: 'var(--ds-text-2)' }}>Storyset</a>
      </p>
    </div>
  )
}

const sum = (tracks: TrackProgress[], pick: (t: TrackProgress) => number) => tracks.reduce((n, t) => n + pick(t), 0)

function stripNumberPrefix(title: string): string {
  return title.replace(/^\d+\.\s*/, '')
}

/** First uncompleted System Design topic across SOLID → LLD → HLD, with real deep link. */
function nextSystemDesignTopic(completedIds: string[]): { title: string; to: string } | null {
  const done = new Set(completedIds)
  for (const s of SOLID_PLAYBOOK) {
    if (!done.has(`solid-${s.letter}`)) {
      return { title: s.name, to: `/tracks/system-design/solid-${s.letter.toLowerCase()}` }
    }
  }
  for (const l of LLD_PROBLEMS) {
    if (!done.has(l.id)) {
      return { title: stripNumberPrefix(l.title), to: `/tracks/system-design/${l.id}` }
    }
  }
  for (const h of HLD_PROBLEMS) {
    if (!done.has(h.id)) {
      return { title: stripNumberPrefix(h.title), to: `/tracks/system-design/${h.id}` }
    }
  }
  return null
}

function practiceStepCue(q: QuestionSummary): { done: number; cue: string } {
  const s = stagesDone(q.progress)
  const done = Object.values(s).filter(Boolean).length
  if (q.progress.status === 'review_due') return { done, cue: 'Spaced-repetition review due' }
  if (!s.concept) return { done, cue: 'Next: Problem & complexity check' }
  if (!s.drills) return { done, cue: 'Next: Building blocks' }
  if (!s.arena) return { done, cue: 'Next: Full solution' }
  return { done, cue: 'Next: Interview pitch' }
}

function practiceStages(q: QuestionSummary): FocusItem['stages'] {
  const s = stagesDone(q.progress)
  return [
    { label: 'Problem', done: s.concept },
    { label: 'Blocks', done: s.drills },
    { label: 'Code', done: s.arena },
    { label: 'Interview', done: s.pitch },
  ]
}

function nextQuestionInTrack(track: TrackProgress, worlds: World[]): QuestionSummary | null {
  const qs = track.citadel.worldIds.flatMap((id) => worlds.find((w) => w.id === id)?.questions ?? [])
  return (
    qs.find((q) => q.has_content && q.progress.status === 'review_due') ??
    qs.find((q) => q.has_content && q.progress.status === 'in_progress') ??
    qs.find((q) => q.has_content && !q.progress.solved) ??
    null
  )
}

function startHereItem(
  tracks: TrackProgress[],
  paths: Record<string, LearningPath>,
  worlds: World[],
  sdCompletedIds: string[],
): FocusItem | null {
  const dsa = tracks.find((t) => t.id === 'dsa') ?? tracks[0]
  if (dsa && dsa.next) {
    return lessonFocusItem(dsa, paths, 'Start first lesson')
  }
  for (const t of tracks) {
    if (t.next) return lessonFocusItem(t, paths, 'Start lesson')
  }
  const q = currentQuest(worlds)?.question
  if (q) return practiceFocusItem(q, worlds, 'Start practice')
  const sdNext = nextSystemDesignTopic(sdCompletedIds)
  if (sdNext) {
    return {
      key: 'sd-start',
      to: sdNext.to,
      trackId: 'system_design',
      iconId: 'system_design',
      trackName: 'System Design',
      where: 'SOLID · Topic 1',
      title: sdNext.title,
      step: 0,
      steps: HLD_PROBLEMS.length + LLD_PROBLEMS.length + SOLID_PLAYBOOK.length,
      progressText: `0/${HLD_PROBLEMS.length + LLD_PROBLEMS.length + SOLID_PLAYBOOK.length} topics`,
      ctaLabel: 'Start topic',
    }
  }
  return null
}

function buildFocusQueue(
  tracks: TrackProgress[],
  worlds: World[],
  paths: Record<string, LearningPath>,
  sdCompletedIds: string[],
  sdSolved: number,
  sdTotal: number,
): FocusItem[] {
  const out: FocusItem[] = []
  const seenKeys = new Set<string>()
  const push = (item: FocusItem | null) => {
    if (!item || seenKeys.has(item.key)) return
    seenKeys.add(item.key)
    out.push(item)
  }

  // 1. Due review or active in-progress practice takes top priority.
  const quest = currentQuest(worlds)
  if (quest && quest.reason !== 'next') {
    push(practiceFocusItem(quest.question, worlds, quest.reason === 'review' ? 'Start review' : 'Continue'))
  }

  // 2. Active lesson progress in started tracks.
  for (const t of tracks) {
    if (out.length >= 3) break
    if (t.lessonsDone > 0 && t.next) {
      push(lessonFocusItem(t, paths, 'Continue lesson'))
    }
  }

  // 3. Practice-first fallback if a track has solved practice but all lessons done (or lessonsDone === 0).
  for (const t of tracks) {
    if (out.length >= 3) break
    if (t.practiceSolved > 0 && t.practiceSolved < t.practiceTotal) {
      const q = nextQuestionInTrack(t, worlds)
      if (q) push(practiceFocusItem(q, worlds, 'Continue practice'))
    }
  }

  // 4. Active System Design progress.
  if (out.length < 3 && sdSolved > 0 && sdSolved < sdTotal) {
    const sdNext = nextSystemDesignTopic(sdCompletedIds)
    if (sdNext) {
      push({
        key: `sd-${sdNext.to}`,
        to: sdNext.to,
        trackId: 'system_design',
        iconId: 'system_design',
        trackName: 'System Design',
        where: 'Architecture',
        title: sdNext.title,
        step: sdSolved,
        steps: sdTotal,
        progressText: `${sdSolved}/${sdTotal} topics`,
        ctaLabel: 'Continue',
      })
    }
  }

  return out
}

function practiceFocusItem(q: QuestionSummary, worlds: World[], ctaLabel: string): FocusItem {
  const citadel = citadelForWorld(q.world_id)
  const worldName = worlds.find((w) => w.id === q.world_id)?.name.replace(/ — .*/, '') ?? 'Practice'
  const { done, cue } = practiceStepCue(q)
  return {
    key: `practice-${q.slug}`,
    to: questUrl(q),
    trackId: citadel.id,
    iconId: citadel.id,
    trackName: citadel.shortName,
    where: `${worldName} · Practice`,
    title: q.title,
    step: done,
    steps: 4,
    progressText: `${done}/4 steps`,
    stages: practiceStages(q),
    labelStages: true,
    stepCue: cue,
    ctaLabel,
  }
}

function lessonFocusItem(t: TrackProgress, paths: Record<string, LearningPath>, ctaLabel: string): FocusItem | null {
  if (!t.next) return null
  const module = paths[t.id]?.modules.find((m) => m.lessons.some((l) => l.id === t.next!.id))
  if (!module) return null
  const index = module.lessons.findIndex((l) => l.id === t.next!.id)
  const doneCount = module.lessons.filter((l) => l.mastered).length
  return {
    key: `lesson-${t.next.id}`,
    to: `/tracks/${t.id}/${t.next.id}`,
    trackId: t.id,
    iconId: t.id,
    trackName: t.citadel.shortName,
    where: `${displayTitle(module.title)} · Lesson ${index + 1}`,
    title: displayTitle(t.next.title),
    step: doneCount,
    steps: module.lessons.length,
    progressText: `${doneCount}/${module.lessons.length} lessons`,
    stages: module.lessons.map((l) => ({ label: displayTitle(l.title), done: l.mastered })),
    summary: t.next.summary,
    ctaLabel,
  }
}

function buildTrackCells(
  tracks: TrackProgress[],
  worlds: World[],
  paths: Record<string, LearningPath>,
  sdCompletedIds: string[],
  sdSolved: number,
  sdTotal: number,
): TrackCellData[] {
  const trackMap = new Map(tracks.map((t) => [t.id, t]))
  const allLessonsById = new Map<string, LessonStep & { trackName: string }>()
  for (const t of tracks) {
    for (const m of paths[t.id]?.modules ?? []) {
      for (const l of m.lessons) {
        allLessonsById.set(l.id, { ...l, trackName: t.citadel.shortName })
      }
    }
  }

  return STUDIO_TRACKS.map((meta) => {
    if (meta.id === 'system_design') {
      const nextSd = nextSystemDesignTopic(sdCompletedIds)
      return {
        id: meta.id,
        iconId: 'system_design',
        name: meta.title,
        tag: meta.tag,
        blurb: meta.blurb,
        to: meta.to,
        lessonsDone: 0,
        lessonsTotal: 0,
        practiceDone: sdSolved,
        practiceTotal: sdTotal,
        unitLabel: 'topics',
        nextAction: nextSd
          ? {
              verb: sdSolved > 0 ? 'Continue' : 'Start',
              label: nextSd.title,
              to: nextSd.to,
            }
          : null,
      }
    }

    const t = trackMap.get(meta.id)
    const lessons = paths[meta.id]?.modules.flatMap((m) => m.lessons) ?? []
    const firstUnmastered = lessons.find((l) => !l.mastered) ?? null
    const nextQ = t ? nextQuestionInTrack(t, worlds) : null

    let nextAction: TrackNextAction | null = null
    if (t?.next) {
      nextAction = {
        verb: t.lessonsDone > 0 ? 'Continue' : 'Start',
        label: displayTitle(t.next.title),
        to: `/tracks/${meta.id}/${t.next.id}`,
      }
    } else if (firstUnmastered && t && t.lessonsDone === 0 && t.practiceSolved === 0) {
      // Cross-track prerequisite (e.g. FastAPI & Backend requires Networking lesson 1): show lesson preview + prereq note.
      const unmetId = firstUnmastered.prerequisite_details?.find((p) => !p.mastered)?.id ?? firstUnmastered.prerequisites[0]
      const prereqMeta = unmetId ? allLessonsById.get(unmetId) : undefined
      nextAction = {
        verb: 'Start',
        label: displayTitle(firstUnmastered.title),
        to: `/tracks/${meta.id}/${firstUnmastered.id}`,
        note: prereqMeta ? `Prereq: ${prereqMeta.trackName}` : undefined,
      }
    } else if (nextQ) {
      nextAction = {
        verb: nextQ.progress.status === 'in_progress' || nextQ.progress.status === 'review_due' ? 'Continue' : 'Practice',
        label: nextQ.title,
        to: questUrl(nextQ),
      }
    } else if (firstUnmastered) {
      const unmetId = firstUnmastered.prerequisite_details?.find((p) => !p.mastered)?.id ?? firstUnmastered.prerequisites[0]
      const prereqMeta = unmetId ? allLessonsById.get(unmetId) : undefined
      nextAction = {
        verb: 'Start',
        label: displayTitle(firstUnmastered.title),
        to: `/tracks/${meta.id}/${firstUnmastered.id}`,
        note: prereqMeta ? `Prereq: ${prereqMeta.trackName}` : undefined,
      }
    }

    return {
      id: meta.id,
      iconId: meta.id,
      name: t?.citadel.shortName ?? meta.title,
      tag: meta.tag,
      blurb: meta.blurb,
      to: meta.to,
      lessonsDone: t?.lessonsDone ?? 0,
      lessonsTotal: t?.lessonsTotal ?? 0,
      practiceDone: t?.practiceSolved ?? 0,
      practiceTotal: t?.practiceTotal ?? 0,
      unitLabel: 'practice',
      nextAction,
    }
  })
}

/** Shape-matched loading skeleton (no animate-pulse; uses Route Map .ds-skeleton). */
function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-[var(--shell-px)] pb-14" role="status" aria-label="Loading your study home">
      <div className="pt-8 pb-6 border-b" style={{ borderColor: 'var(--ds-line)' }}>
        <div className="flex justify-between gap-4 pb-5 border-b" style={{ borderColor: 'var(--ds-line)' }}>
          <div className="ds-skeleton h-4 w-40" />
          <div className="ds-skeleton h-4 w-64" />
        </div>
        <div className="pt-6 grid gap-3">
          <div className="ds-skeleton h-9 w-[460px] max-w-full" />
          <div className="ds-skeleton h-4 w-[620px] max-w-full" />
          <div className="ds-skeleton h-4 w-[520px] max-w-full" />
        </div>
      </div>
      <div className="py-6 border-b" style={{ borderColor: 'var(--ds-line)' }}>
        <div className="ds-skeleton h-20 w-full" />
      </div>
      <div className="pt-8 grid gap-6">
        <div className="ds-skeleton h-6 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-x-[18px] gap-y-7">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="ds-skeleton h-[260px] w-full rounded-[16px]" />
          ))}
        </div>
      </div>
    </div>
  )
}
