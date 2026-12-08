/**
 * /home: intro (tagline + illustration) -> continue strip -> 8-track grid.
 * Every count, lesson state, and next-step link comes strictly from live API & syllabus data.
 */
import { ArrowRight, Check, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LearningPath, LessonStep } from '../api/learningTypes'
import type { QuestionSummary, World } from '../api/types'
import { CitadelIcon } from '../components/CitadelIcon'
import { displayTitle } from '../components/learn/format'
import HomeIntro from '../components/learn/HomeIntro'
import { useAuth } from '../lib/auth'
import { citadelForWorld, STUDIO_TRACKS } from '../lib/citadels'
import { currentQuest, questUrl, stagesDone } from '../lib/journey'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../lib/systemDesignData'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useServerStatsState } from '../lib/useServerStats'
import { useTrackProgress, type TrackProgress } from '../lib/useTrackProgress'

interface FocusItem {
  key: string
  to: string
  trackId: string
  iconId: string
  trackName: string
  where: string
  title: string
  step: number
  steps: number
  progressText: string
  stepCue?: string
  summary?: string
  ctaLabel: string
}

interface TrackNextAction {
  verb: 'Start' | 'Continue' | 'Practice'
  label: string
  to: string
  note?: string
}

interface TrackCellData {
  id: string
  iconId: string
  name: string
  tag: string
  blurb: string
  to: string
  lessonsDone: number
  lessonsTotal: number
  practiceDone: number
  practiceTotal: number
  unitLabel: 'practice' | 'topics'
  nextAction: TrackNextAction | null
}

const STAGE_GROUPS: Array<{ id: string; label: string; trackIds: string[] }> = [
  { id: 'foundations', label: 'Foundations', trackIds: ['dsa', 'python_data'] },
  { id: 'systems', label: 'Systems & Backend', trackIds: ['sql_dbms', 'os_concurrency', 'backend_apis', 'computer_networking'] },
  { id: 'architecture', label: 'Architecture & GenAI', trackIds: ['system_design', 'ai_resume'] },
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

      {/* ── Section 2: Horizontal Resume / Start-Here Strip ── */}
      {primaryFocus && (
        <section
          aria-labelledby="focus-heading"
          className="border-b"
          style={{
            borderColor: 'var(--ds-line)',
            background: 'color-mix(in srgb, var(--ds-accent) 4%, var(--ds-surface))',
          }}
        >
          <div className="mx-auto max-w-[1200px] px-[var(--shell-px)] py-6">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4 min-w-0 flex-1">
                <span
                  className="grid place-items-center size-11 rounded-[var(--ds-radius-m)] shrink-0 mt-0.5"
                  style={{ background: 'var(--ds-accent-soft)', color: 'var(--ds-accent-text)' }}
                  aria-hidden
                >
                  <CitadelIcon id={primaryFocus.iconId} size={20} />
                </span>

                <div className="min-w-0 flex-1">
                  <p id="focus-heading" className="text-[13px] font-[550]" style={{ color: 'var(--ds-text-2)' }}>
                    {started ? 'Continue where you left off' : 'Start here'} · {primaryFocus.trackName} · {primaryFocus.where}
                  </p>
                  <h2 className="ds-display mt-0.5 text-[21px] sm:text-[23px] font-[650] leading-snug" style={{ color: 'var(--ds-text)' }}>
                    {primaryFocus.title}
                  </h2>
                  {primaryFocus.summary && (
                    <p className="mt-1 text-[14px] leading-[1.5] max-w-[62ch]" style={{ color: 'var(--ds-text-2)' }}>
                      {primaryFocus.summary}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span
                      className="ds-progress w-[180px] sm:w-[220px]"
                      style={{ background: 'color-mix(in srgb, var(--ds-text) 14%, transparent)' }}
                      role="progressbar"
                      aria-valuenow={primaryFocus.step}
                      aria-valuemin={0}
                      aria-valuemax={primaryFocus.steps}
                      aria-label={`${primaryFocus.title}: ${primaryFocus.progressText}`}
                    >
                      <span style={{ transform: `scaleX(${primaryFocus.steps ? primaryFocus.step / primaryFocus.steps : 0})` }} />
                    </span>
                    <span className="font-mono ds-num text-[12px] font-[500]" style={{ color: 'var(--ds-text-2)' }}>
                      {primaryFocus.progressText}
                    </span>
                    {primaryFocus.stepCue && (
                      <span className="text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                        {primaryFocus.stepCue}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 md:pl-4">
                <Link to={primaryFocus.to} className="ds-btn ds-btn--primary min-h-[44px] px-5 no-underline">
                  {primaryFocus.ctaLabel} <ArrowRight size={16} aria-hidden />
                </Link>
                {!started && (
                  <Link
                    to="/tracks/dsa"
                    className="inline-flex items-center min-h-[44px] text-[13.5px] font-[550] no-underline hover:underline"
                    style={{ color: 'var(--ds-text-2)' }}
                  >
                    Already know Python? Skip to practice →
                  </Link>
                )}
              </div>
            </div>

            {secondaryFocus.length > 0 && (
              <div
                className="mt-5 pt-3 border-t grid gap-1 sm:grid-cols-2 sm:gap-4"
                style={{ borderColor: 'var(--ds-line)' }}
              >
                {secondaryFocus.map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className="ds-row-link flex items-center justify-between gap-3 px-2 py-2 -mx-2 rounded-[var(--ds-radius-s)] no-underline min-h-[44px] sm:min-h-[36px]"
                    style={{ color: 'var(--ds-text)' }}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 text-[13.5px]">
                      <span style={{ color: 'var(--ds-accent-text)' }} className="shrink-0">
                        <CitadelIcon id={item.iconId} size={15} />
                      </span>
                      <span className="font-[600] shrink-0" style={{ color: 'var(--ds-text-2)' }}>
                        {item.trackName}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0 text-[12px] font-mono ds-num" style={{ color: 'var(--ds-text-3)' }}>
                      <span>{item.progressText}</span>
                      <ArrowRight size={13} style={{ color: 'var(--ds-accent-text)' }} aria-hidden />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Section 3: Curriculum Centerpiece (Grouped 2-Col Architectural Hairline Grid) ── */}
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

        <div className="mt-6 grid gap-8">
          {STAGE_GROUPS.map((group) => {
            const cells = group.trackIds.map((id) => cellById.get(id)).filter((c): c is TrackCellData => Boolean(c))
            if (!cells.length) return null
            return (
              <div key={group.id}>
                <h3 className="text-[14px] font-[600] pb-2.5" style={{ color: 'var(--ds-text-2)' }}>
                  {group.label}
                </h3>
                <ul
                  className="grid grid-cols-1 md:grid-cols-2 gap-px border-y"
                  style={{ background: 'var(--ds-line)', borderColor: 'var(--ds-line)' }}
                >
                  {cells.map((track) => {
                    const totalItems = track.lessonsTotal + track.practiceTotal
                    const doneItems = track.lessonsDone + track.practiceDone
                    const pct = totalItems > 0 ? doneItems / totalItems : 0
                    const allComplete = totalItems > 0 && doneItems >= totalItems
                    const hasProgress = doneItems > 0

                    return (
                      <li
                        key={track.id}
                        className="group relative flex flex-col justify-between gap-4 p-5 sm:p-6 transition-colors duration-150"
                        style={{ background: 'var(--ds-surface)' }}
                      >
                        {/* Subtle hover fill without nested borders */}
                        <div
                          aria-hidden
                          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                          style={{ background: 'var(--ds-sunken)' }}
                        />

                        <div className="relative z-[1] flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <span
                              className="grid place-items-center size-10 rounded-[var(--ds-radius-s)] shrink-0 mt-0.5"
                              style={{
                                background: hasProgress ? 'var(--ds-accent-soft)' : 'var(--ds-sunken)',
                                color: hasProgress ? 'var(--ds-accent-text)' : 'var(--ds-text-2)',
                              }}
                              aria-hidden
                            >
                              <CitadelIcon id={track.iconId} size={19} />
                            </span>
                            <div className="min-w-0">
                              <Link
                                to={track.to}
                                className="ds-display text-[17px] font-[650] leading-snug no-underline text-left block after:content-[''] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                                style={{ color: 'var(--ds-text)' }}
                              >
                                {track.name}
                              </Link>
                              <p className="mt-0.5 text-[12px] font-mono" style={{ color: 'var(--ds-text-3)' }}>
                                {track.tag}
                              </p>
                            </div>
                          </div>

                          <div className="font-mono ds-num text-[12px] leading-[1.45] text-right shrink-0">
                            {track.lessonsTotal > 0 && (
                              <div
                                style={{
                                  color:
                                    track.lessonsDone >= track.lessonsTotal
                                      ? 'var(--ds-accent-text)'
                                      : 'var(--ds-text-2)',
                                }}
                              >
                                {track.lessonsDone}/{track.lessonsTotal} lessons
                              </div>
                            )}
                            {track.practiceTotal > 0 && (
                              <div style={{ color: 'var(--ds-text-2)' }}>
                                {track.practiceDone}/{track.practiceTotal} {track.unitLabel}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="relative z-[1] flex-1 flex flex-col justify-end gap-3.5">
                          <p className="text-[14px] leading-[1.55] max-w-[54ch]" style={{ color: 'var(--ds-text-2)' }}>
                            {track.blurb}
                          </p>
                          <div
                            className="h-[2px] w-full rounded-full overflow-hidden"
                            style={{ background: 'var(--ds-line)' }}
                            role="progressbar"
                            aria-valuenow={doneItems}
                            aria-valuemin={0}
                            aria-valuemax={totalItems}
                            aria-label={`${track.name}: ${doneItems} of ${totalItems} completed`}
                          >
                            <span
                              className="block h-full origin-left rounded-full"
                              style={{
                                width: '100%',
                                background: 'var(--ds-accent)',
                                transform: `scaleX(${Math.min(1, pct)})`,
                              }}
                            />
                          </div>
                        </div>

                        <div
                          className="relative z-[2] pt-3 border-t flex items-center justify-between gap-3 text-[13.5px]"
                          style={{ borderColor: 'var(--ds-line)' }}
                        >
                          {allComplete ? (
                            <span
                              className="inline-flex items-center gap-1.5 font-[600]"
                              style={{ color: 'var(--ds-accent-text)' }}
                            >
                              <Check size={15} aria-hidden /> All done
                            </span>
                          ) : track.nextAction ? (
                            <Link
                              to={track.nextAction.to}
                              className="inline-flex items-center justify-between gap-2 w-full min-w-0 min-h-[44px] sm:min-h-[28px] font-[550] no-underline hover:underline"
                              style={{ color: 'var(--ds-text)' }}
                            >
                              <span className="truncate min-w-0">
                                <span style={{ color: 'var(--ds-text-2)' }}>{track.nextAction.verb}: </span>
                                {track.nextAction.label}
                                {track.nextAction.note ? (
                                  <span className="ml-2 text-[12px] font-normal" style={{ color: 'var(--ds-text-3)' }}>
                                    ({track.nextAction.note})
                                  </span>
                                ) : null}
                              </span>
                              <ArrowRight
                                size={14}
                                className="shrink-0 transition-transform duration-150 group-hover:translate-x-[2px]"
                                style={{ color: 'var(--ds-accent-text)' }}
                                aria-hidden
                              />
                            </Link>
                          ) : (
                            <Link
                              to={track.to}
                              className="inline-flex items-center justify-between gap-2 w-full min-h-[44px] sm:min-h-[28px] font-[550] no-underline hover:underline"
                              style={{ color: 'var(--ds-accent-text)' }}
                            >
                              <span>Explore track</span>
                              <ArrowRight size={14} aria-hidden />
                            </Link>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ds-skeleton h-40 w-full" />
          ))}
        </div>
      </div>
    </div>
  )
}
