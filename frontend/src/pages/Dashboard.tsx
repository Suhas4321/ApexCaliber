import { safeReturnPath } from '../lib/authNavigation'
import {
  ArrowRight,
  Clock,
  ScanSearch,
  Terminal,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { LearningPath, LessonStep } from '../api/learningTypes'
import type { QuestionSummary, World } from '../api/types'
import { CitadelIcon } from '../components/CitadelIcon'
import ConceptPreview from '../components/ConceptPreview'
import SubjectArtwork from '../components/SubjectArtwork'
import { ErrorNote, Skeleton } from '../components/ui'
import InlineCodeText from '../components/ui/InlineCodeText'
import { hostedAuthEnabled } from '../lib/auth'
import {
  CITADELS,
  STUDIO_TRACKS,
  citadelForWorld,
  getCitadel,
  type Citadel,
  type StudioTrackMeta,
} from '../lib/citadels'
import { currentQuest, questUrl, stagesDone } from '../lib/journey'
import { computePrepBalance } from '../features/dashboard/prepBalance'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import './StudyPages.css'

function lessonCount(path: LearningPath | undefined) {
  return path?.modules.reduce((sum, module) => sum + module.lessons.length, 0) ?? 0
}

function nextLesson(path: LearningPath | undefined): LessonStep | undefined {
  return path?.modules.flatMap((module) => module.lessons).find((lesson) => lesson.ready && !lesson.mastered)
}

function trackMetrics(citadel: Citadel, path: LearningPath | undefined, worlds: World[]) {
  const topics = worlds.filter((world) => citadel.worldIds.includes(world.id))
  const totalQuestions = topics.reduce((sum, world) => sum + world.questions.length, 0)
  const solvedQuestions = topics.reduce((sum, world) => sum + world.solved, 0)
  const dueQuestions = topics.reduce((sum, world) => sum + world.due, 0)
  const lessonsTotal = lessonCount(path)
  const lessonsDone =
    path?.modules.flatMap((module) => module.lessons).filter((lesson) => lesson.mastered).length ?? 0

  // B-9 / § 7: one model everywhere. Lessons and practice are counted separately, never mixed.
  const totalItems = lessonsTotal + totalQuestions
  const pct = totalItems > 0 ? Math.min(100, Math.round(((lessonsDone + solvedQuestions) / totalItems) * 100)) : 0
  const parts = [
    lessonsTotal > 0 && `${lessonsDone}/${lessonsTotal} lessons`,
    totalQuestions > 0 && `${solvedQuestions}/${totalQuestions} practice`,
  ].filter(Boolean)
  const unitLabel = parts.length ? parts.join(' · ') : 'Practice coming soon'

  return { unitLabel, totalItems, dueQuestions, pct }
}

interface TrackCardModel {
  id: string
  to: string
  tag: string
  title: string
  blurb: string
  pct: number
  summary: string
  due: number
  showPct: boolean
}

function UniformTrackCard({ track }: { track: TrackCardModel }) {
  const isComplete = track.pct >= 100

  return (
    <Link
      to={track.to}
      className="study-path-card achilles-track-card group w-full min-w-0 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch min-h-[236px] hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
    >
      <div className="md:col-span-7 flex flex-col justify-between gap-4 min-w-0">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="study-path-icon shrink-0">
                <CitadelIcon id={track.id} size={18} strokeWidth={1.75} />
              </span>
              <span className="truncate font-mono text-xs uppercase tracking-wider text-faint">
                {track.tag}
              </span>
            </div>
            <ArrowRight
              size={17}
              className="shrink-0 text-faint transition-[transform,color] duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--study-accent)]"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-1.5">
            <h3 className="font-plate text-lg font-semibold leading-snug text-chalk">
              {track.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted">
              {track.blurb}
            </p>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-line">
          <div className="h-1 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                isComplete ? 'bg-emerald' : 'bg-[var(--study-accent)]'
              }`}
              style={{ width: `${track.pct}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-faint">
            <span>{track.summary}</span>
            {track.due > 0 ? (
              <span className="rounded border border-[var(--study-accent)]/30 bg-[var(--study-accent)]/10 px-2 py-0.5 text-[var(--study-accent)] font-semibold tabular-nums">
                {track.due} due
              </span>
            ) : (
              track.showPct && <span className="text-muted tabular-nums">{track.pct}%</span>
            )}
          </div>
        </div>
      </div>

      <div className="md:col-span-5 h-[132px] md:h-full min-h-[132px] overflow-hidden rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line flex items-stretch">
        <SubjectArtwork subject={track.id} />
      </div>
    </Link>
  )
}

type HeroFocus =
  | {
      kind: 'question'
      eyebrow: string
      title: string
      description: string
      actionLabel: string
      url: string
      citadel: Citadel
      question: QuestionSummary
      world: World | null
    }
  | {
      kind: 'lesson'
      eyebrow: string
      title: string
      description: string
      actionLabel: string
      url: string
      citadel: Citadel
      lesson: LessonStep
    }
  | {
      kind: 'fallback'
      eyebrow: string
      title: string
      description: string
      actionLabel: string
      url: string
      citadel: Citadel
    }

function resolveHeroFocus(worlds: World[], paths: Record<string, LearningPath>): HeroFocus {
  const quest = currentQuest(worlds)
  const orderedPaths = CITADELS.map((citadel) => paths[citadel.id]).filter(Boolean)
  const pathWithProgress = orderedPaths.find(
    (path) => path.modules.some((module) => module.lessons.some((lesson) => lesson.mastered)) && nextLesson(path),
  )
  const firstPath = pathWithProgress ?? orderedPaths.find((path) => nextLesson(path))

  const questionWorld = (q: QuestionSummary) => worlds.find((w) => w.id === q.world_id) ?? null

  if (quest?.reason === 'review') {
    const world = questionWorld(quest.question)
    return {
      kind: 'question',
      eyebrow: 'Review Due',
      title: quest.question.title,
      description: world?.core_idea ?? 'Re-solve from memory to keep this pattern fresh.',
      actionLabel: 'Review Trace',
      url: questUrl(quest.question),
      citadel: citadelForWorld(quest.question.world_id),
      question: quest.question,
      world,
    }
  }

  if (quest?.reason === 'continue') {
    const world = questionWorld(quest.question)
    return {
      kind: 'question',
      eyebrow: 'Current Trace · In Progress',
      title: quest.question.title,
      description: world?.core_idea ?? 'Step through live bindings and edge-case assertions inside the trace runner.',
      actionLabel: 'Resume Trace',
      url: questUrl(quest.question),
      citadel: citadelForWorld(quest.question.world_id),
      question: quest.question,
      world,
    }
  }

  const activeLesson = nextLesson(pathWithProgress)
  if (pathWithProgress && activeLesson) {
    return {
      kind: 'lesson',
      eyebrow: 'Current Lab · In Progress',
      title: activeLesson.title,
      description: activeLesson.summary,
      actionLabel: 'Continue Lab',
      url:
        pathWithProgress.citadel_id === 'dsa'
          ? `/lesson/${activeLesson.id}?practice=contains-duplicate`
          : `/lesson/${activeLesson.id}`,
      citadel: getCitadel(pathWithProgress.citadel_id),
      lesson: activeLesson,
    }
  }

  const dsaNext = nextLesson(paths.dsa)
  const totalSolvedAny = worlds.reduce((sum, w) => sum + w.solved, 0)
  if (dsaNext && totalSolvedAny === 0 && (!quest || quest.reason === 'next')) {
    return {
      kind: 'lesson',
      eyebrow: 'Guided start · one lesson at a time',
      title: dsaNext.title,
      description: dsaNext.summary,
      actionLabel: 'Start Foundations',
      url: `/lesson/${dsaNext.id}?practice=contains-duplicate`,
      citadel: getCitadel('dsa'),
      lesson: dsaNext,
    }
  }

  if (quest) {
    const world = questionWorld(quest.question)
    return {
      kind: 'question',
      eyebrow: 'Recommended Next Trace',
      title: quest.question.title,
      description: world?.core_idea ?? 'Step through live bindings and edge-case assertions inside the trace runner.',
      actionLabel: 'Start Trace',
      url: questUrl(quest.question),
      citadel: citadelForWorld(quest.question.world_id),
      question: quest.question,
      world,
    }
  }

  const starterLesson = nextLesson(firstPath)
  if (firstPath && starterLesson) {
    return {
      kind: 'lesson',
      eyebrow: 'Recommended Next Lab',
      title: starterLesson.title,
      description: starterLesson.summary,
      actionLabel: 'Start Lab',
      url: `/lesson/${starterLesson.id}`,
      citadel: getCitadel(firstPath.citadel_id),
      lesson: starterLesson,
    }
  }

  return {
    kind: 'fallback',
    eyebrow: 'Engineering tracks',
    title: 'Launch your next trace',
    description: 'Pick an engineering track below to step through memory, concurrency, queries, and system topology.',
    actionLabel: 'Open DSA Track',
    url: '/tracks/dsa',
    citadel: getCitadel('dsa'),
  }
}

export default function Dashboard() {
  const { citadelId } = useParams<{ citadelId?: string }>()
  const navigate = useNavigate()
  const selected = citadelId ? getCitadel(citadelId) : null
  const [worlds, setWorlds] = useState<World[] | null>(null)
  const [paths, setPaths] = useState<Record<string, LearningPath>>({})
  const [error, setError] = useState<string | null>(null)
  const [fastTracking, setFastTracking] = useState(false)
  const [fastTrackError, setFastTrackError] = useState<string | null>(null)
  const { solved: designSolved, total: designTotal } = useSystemDesignProgress()

  useEffect(() => {
    let active = true
    Promise.all([api.worlds(), Promise.allSettled(CITADELS.map((citadel) => api.learningPath(citadel.id)))])
      .then(([items, results]) => {
        if (!active) return
        const available: Record<string, LearningPath> = {}
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') available[CITADELS[index].id] = result.value
        })
        setPaths(available)
        setWorlds(items)
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load engineering tracks')
      })
    return () => {
      active = false
    }
  }, [])

  const activeWorlds = useMemo(
    () => worlds?.filter((world) => selected?.worldIds.includes(world.id)) ?? [],
    [worlds, selected],
  )

  if (error) return <div className="study-page"><ErrorNote message={error} /></div>

  if (!worlds) {
    return (
      <div className="study-page space-y-8" role="status" aria-label="Loading Engineering Studio">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-32 rounded" />
            <Skeleton className="h-8 w-56 rounded-md" />
          </div>
          <Skeleton className="h-8 w-44 rounded-lg" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-xl border border-line bg-panel p-4 sm:p-6">
          <div className="lg:col-span-7 space-y-4 py-2">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-8 w-2/3 rounded-md" />
            <Skeleton className="h-4 w-5/6 rounded" />
            <Skeleton className="h-11 w-48 rounded-lg" />
          </div>
          <Skeleton className="lg:col-span-5 h-60 w-full rounded-lg" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="w-full min-w-0 rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel p-5 grid grid-cols-1 md:grid-cols-12 gap-5 min-h-[236px]">
              <div className="md:col-span-7 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-32 rounded" />
                  <Skeleton className="h-6 w-2/3 rounded" />
                  <Skeleton className="h-4 w-full rounded" />
                </div>
                <Skeleton className="h-3 w-1/2 rounded" />
              </div>
              <Skeleton className="md:col-span-5 h-32 md:h-full w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const handleFastTrackDsa = async () => {
    if (hostedAuthEnabled) return
    setFastTracking(true)
    setFastTrackError(null)
    try {
      await api.fastTrackPath('dsa')
      const updatedDsa = await api.learningPath('dsa').catch(() => null)
      if (updatedDsa) {
        setPaths((prev) => ({ ...prev, dsa: updatedDsa }))
      }
      // B-6: go back to where the learner was headed (?next=), else W01's first question.
      navigate(safeReturnPath(new URLSearchParams(window.location.search).get('next') ?? '/practice/contains-duplicate'))
    } catch (e) {
      setFastTrackError(e instanceof Error ? e.message : 'Could not fast-track foundations')
    } finally {
      setFastTracking(false)
    }
  }

  if (selected) {
    const path = paths[selected.id]
    const readyLesson = nextLesson(path)
    const firstTopic = activeWorlds.find((world) => world.questions.length > 0 && world.status !== 'coming_soon')
    const trackMeta = STUDIO_TRACKS.find((track) => track.id === selected.id)
    const primaryUrl = readyLesson
      ? selected.id === 'dsa'
        ? `/lesson/${readyLesson.id}?practice=contains-duplicate`
        : `/lesson/${readyLesson.id}`
      : firstTopic
      ? `/world/${firstTopic.id}`
      : `/tracks/${selected.id}/lessons`
    const primaryLabel = readyLesson
      ? `Start lesson: ${readyLesson.title}`
      : firstTopic
      ? 'Open track labs'
      : 'View track syllabus'

    return (
      <div className="study-page">
        <Link to="/home" className="study-back">← All engineering tracks</Link>
        <div
          className="study-category-hero"
          style={{ '--category-accent': selected.themeColor } as React.CSSProperties}
        >
          <header className="study-heading study-heading-category">
            <span className="study-eyebrow">{trackMeta?.tag ?? 'Engineering Track'}</span>
            <h1>{trackMeta?.title ?? selected.shortName}</h1>
            <p>{trackMeta?.blurb ?? selected.description}</p>
            <div className="study-topic-actions">
              <Link
                className="study-button"
                to={primaryUrl}
                state={readyLesson ? { citadelId: selected.id } : undefined}
              >
                {primaryLabel}
                <ArrowRight size={17} />
              </Link>
              {selected.id === 'dsa' && readyLesson && !hostedAuthEnabled && (
                <button
                  type="button"
                  disabled={fastTracking}
                  onClick={handleFastTrackDsa}
                  className="study-outline-button disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                >
                  {fastTracking ? 'Unlocking W01…' : 'I already know Python — skip to W01'}
                </button>
              )}
            </div>
            {fastTrackError && <div className="mt-3"><ErrorNote message={fastTrackError} /></div>}
          </header>
          <SubjectArtwork subject={selected.id} />
        </div>

        {path?.modules.length > 0 && (
          <section className="study-section" aria-labelledby="foundation-title">
            <div className="study-section-header">
              <div>
                <span className="study-eyebrow">Reference Modules</span>
                <h2 id="foundation-title">Foundations &amp; Walkthroughs</h2>
              </div>
              <Link to={`/tracks/${selected.id}/lessons`} className="study-text-link">
                Open full curriculum <ArrowRight size={16} />
              </Link>
            </div>
            <div className="study-module-list">
              {path.modules.map((module) => (
                <Link to={`/tracks/${selected.id}/lessons`} className="study-module-row" key={module.id}>
                  <span className="study-module-number">{String(module.position).padStart(2, '0')}</span>
                  <span className="study-module-copy">
                    <strong>{module.title}</strong>
                    <span>{module.summary}</span>
                  </span>
                  <span className="study-module-count">
                    {module.lessons.filter((lesson) => lesson.mastered).length}/{module.lessons.length} labs
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="study-section" aria-labelledby="topics-title">
          <div className="study-section-header">
            <div>
              <span className="study-eyebrow">Hands-On Practice</span>
              <h2 id="topics-title">Practice topics</h2>
            </div>
            <span className="study-section-note">Isolated runner traces &amp; verification suites</span>
          </div>
          {activeWorlds.length ? (
            <div className="study-topic-list">
              {activeWorlds.map((world) => (
                <Link to={`/world/${world.id}`} state={{ world }} className="study-topic-row" key={world.id}>
                  <span className="study-topic-title">
                    <strong>{world.name.replace(/ — .*/, '')}</strong>
                    <small>{world.tagline}</small>
                  </span>
                  <span className="study-topic-progress">
                    {world.status === 'coming_soon' || !world.questions.length
                      ? 'Coming soon'
                      : `${world.solved}/${world.total} solved`}
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="study-empty">Practice for this track is in progress. Start with the reference modules above.</p>
          )}
        </section>
      </div>
    )
  }

  const hero = resolveHeroFocus(worlds, paths)
  const heroQuestion = hero.kind === 'question' ? hero.question : null
  const qStages = heroQuestion ? stagesDone(heroQuestion.progress) : null

  const totalQuestions = worlds.reduce((sum, w) => sum + w.questions.length, 0) + designTotal
  const totalSolved = worlds.reduce((sum, w) => sum + w.solved, 0) + designSolved
  const totalDue = worlds.reduce((sum, w) => sum + w.due, 0)
  const designPct = designTotal > 0 ? Math.min(100, Math.round((designSolved / designTotal) * 100)) : 0

  const toTrackCard = (track: StudioTrackMeta): TrackCardModel => {
    if (track.id === 'system_design') {
      return {
        id: track.id,
        to: track.to,
        tag: track.tag,
        title: track.title,
        blurb: track.blurb,
        pct: designPct,
        summary: `${designTotal} assignments · ${designSolved}/${designTotal} solved`,
        due: 0,
        showPct: true,
      }
    }

    const citadel = track.citadel ?? getCitadel(track.id)
    const { unitLabel, totalItems, dueQuestions, pct } = trackMetrics(citadel, paths[citadel.id], worlds)
    return {
      id: citadel.id,
      to: track.to,
      tag: track.tag,
      title: track.title || citadel.shortName,
      blurb: track.blurb,
      pct,
      summary: unitLabel,
      due: dueQuestions,
      showPct: totalItems > 0,
    }
  }

  const uniformTracks: TrackCardModel[] = STUDIO_TRACKS.map(toTrackCard)
  const prepBalance = computePrepBalance(worlds, paths, designSolved, designTotal)

  return (
    <div className="study-page">
      {/* Inverted Pyramid Tier 0: Compact Studio Header + Real Telemetry */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <span className="study-eyebrow">Engineering tracks</span>
          <h1 className="font-plate text-[28px] sm:text-[32px] font-semibold tracking-tight text-chalk leading-tight">
            Engineering tracks
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <Link
            to="/progress"
            className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-2 rounded-lg border border-line bg-panel px-3 py-1.5 text-muted transition-colors hover:border-line-strong hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <span className="text-chalk font-semibold tabular-nums">{totalSolved}/{totalQuestions}</span>
            <span>practice solved</span>
          </Link>
          {totalDue > 0 && (
            <Link
              to={heroQuestion && heroQuestion.progress.status === 'review_due' ? questUrl(heroQuestion) : '/progress'}
              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--study-accent)]/30 bg-[var(--study-accent)]/10 px-3 py-1.5 font-semibold text-[var(--study-accent)] tabular-nums transition-colors hover:bg-[var(--study-accent)]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <Clock size={13} aria-hidden="true" />
              <span>{totalDue} due</span>
            </Link>
          )}
        </div>
      </header>

      {/* Inverted Pyramid Tier 1: Hero Resume / Due Review Cockpit (7 / 5 split) */}
      <section
        className="study-focus-cockpit achilles-card-shell grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-xl p-4 sm:p-6"
        aria-labelledby="study-focus-title"
      >
        <div className="lg:col-span-7 flex flex-col justify-between gap-6 p-1 sm:p-2 min-w-0">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="study-eyebrow">{hero.eyebrow}</span>
              <span className="rounded border border-line bg-panel-2 px-2 py-0.5 font-mono text-2xs text-muted">
                {hero.citadel.shortName}
              </span>
              {heroQuestion && (
                <span className="rounded border border-line bg-panel-2 px-2 py-0.5 font-mono text-2xs text-faint">
                  {heroQuestion.difficulty}
                </span>
              )}
            </div>

            <h2
              id="study-focus-title"
              className="font-plate text-xl sm:text-2xl font-semibold tracking-tight text-chalk leading-tight"
            >
              {hero.title}
            </h2>

            <p className="text-base leading-relaxed text-muted max-w-[54ch]">
              <InlineCodeText text={hero.description} />
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={hero.url}
                state={hero.kind === 'lesson' ? { citadelId: hero.citadel.id } : undefined}
                className="study-button active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                <span>{hero.actionLabel}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>

              {!hostedAuthEnabled ? (
                hero.kind === 'lesson' && hero.citadel.id === 'dsa' ? (
                  <button
                    type="button"
                    disabled={fastTracking}
                    onClick={handleFastTrackDsa}
                    className="study-outline-button active:scale-[0.985] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <span>{fastTracking ? 'Unlocking W01…' : 'I already know Python — skip to W01'}</span>
                  </button>
                ) : (
                  <Link
                    to="/playground"
                    className="study-outline-button active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <Terminal size={15} aria-hidden="true" />
                    <span>Open playground</span>
                  </Link>
                )
              ) : (
                <Link
                  to="/finder"
                  className="study-outline-button active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                >
                  <ScanSearch size={15} aria-hidden="true" />
                  <span>Pattern Finder</span>
                </Link>
              )}
            </div>
            {fastTrackError && <ErrorNote message={fastTrackError} />}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line font-mono text-2xs">
              {qStages ? (
                <>
                  <span className={qStages.concept ? 'text-emerald font-semibold' : 'text-faint'}>
                    01 Concept {qStages.concept ? '✓' : ''}
                  </span>
                  <span className="text-line-strong" aria-hidden="true">/</span>
                  <span className={qStages.drills ? 'text-emerald font-semibold' : 'text-faint'}>
                    02 Trace Drills {qStages.drills ? '✓' : ''}
                  </span>
                  <span className="text-line-strong" aria-hidden="true">/</span>
                  <span className={qStages.arena ? 'text-emerald font-semibold' : 'text-[var(--study-accent)]'}>
                    03 Verified Code {qStages.arena ? '✓' : ''}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[var(--study-accent)] font-semibold">01 Situation</span>
                  <span className="text-line-strong" aria-hidden="true">/</span>
                  <span className="text-faint">02 Walkthrough</span>
                  <span className="text-line-strong" aria-hidden="true">/</span>
                  <span className="text-faint">03 Check</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-center min-w-0">
          <ConceptPreview
            question={heroQuestion}
            world={hero.kind === 'question' ? hero.world : null}
            lesson={hero.kind === 'lesson' ? hero.lesson : null}
            citadel={hero.citadel}
          />
        </div>
      </section>

      {/* Inverted Pyramid Tier 1.5: Calm 4-Pillar Prep Balance & Cross-Track Nudge */}
      <section aria-label="Interview prep balance" className="mt-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="study-eyebrow">Interview Prep Balance</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-muted">
              Rotate across all 4 pillars so DSA never crowds out Core CS, LLD, or AI/System Design.
            </span>
            <Link
              to="/curriculum"
              className="font-semibold text-[var(--study-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              Table of Contents →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line border-t border-b border-line">
          {prepBalance.pillars.map((pillar) => {
            const radius = 6
            const circumference = 2 * Math.PI * radius
            const offset = circumference - (pillar.pct / 100) * circumference
            return (
              <Link
                key={pillar.id}
                to={pillar.nextUrl}
                state={pillar.nextState}
                className="group flex flex-col justify-between gap-2 py-3.5 sm:px-4 first:sm:pl-0 last:sm:pr-0 transition-colors hover:bg-panel-2/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <svg width="16" height="16" viewBox="0 0 16 16" className="shrink-0 -rotate-90" aria-hidden="true">
                      <circle
                        cx="8"
                        cy="8"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-surface-3"
                      />
                      <circle
                        cx="8"
                        cy="8"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={circumference}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        className="text-[var(--study-accent)]"
                      />
                    </svg>
                    <span className="text-xs font-semibold text-chalk leading-snug">{pillar.label}</span>
                  </div>
                  <span className="font-mono text-xs text-muted tabular-nums shrink-0">
                    {pillar.solved}/{pillar.total}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="truncate group-hover:text-chalk transition-colors">Next: {pillar.nextLabel}</span>
                  <ArrowRight size={13} className="shrink-0 text-faint group-hover:text-[var(--study-accent)] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </div>
              </Link>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs border-b border-line pb-3">
          <span className="text-muted">
            <strong className="font-semibold text-chalk">Daily Mix:</strong> {prepBalance.dailyMix.pacingNote}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={prepBalance.dailyMix.coreTarget.nextUrl}
              state={prepBalance.dailyMix.coreTarget.nextState}
              className="font-semibold text-[var(--study-accent)] hover:underline"
            >
              2–3 Core: {prepBalance.dailyMix.coreTarget.nextLabel}
            </Link>
            <span className="text-faint" aria-hidden="true">·</span>
            <Link
              to={prepBalance.dailyMix.breadthTarget.nextUrl}
              state={prepBalance.dailyMix.breadthTarget.nextState}
              className="font-semibold text-[var(--study-accent)] hover:underline"
            >
              1 Breadth: {prepBalance.dailyMix.breadthTarget.nextLabel}
            </Link>
          </div>
        </div>

        {prepBalance.nudge && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
            <p className="text-muted">
              <strong className="font-semibold text-chalk">Balance nudge:</strong> {prepBalance.nudge.reason}
            </p>
            <Link
              to={prepBalance.nudge.targetPillar.nextUrl}
              state={prepBalance.nudge.targetPillar.nextState}
              className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[var(--study-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <span>Switch to {prepBalance.nudge.targetPillar.nextLabel}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      {/* Inverted Pyramid Tier 2: Unified Engineering Tracks Grid */}
      <section id="learning-paths" className="study-section !mt-10" aria-labelledby="paths-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">Curriculum &amp; Mastery</span>
            <h2 id="paths-title">Engineering Tracks</h2>
          </div>
          <p className="study-section-note">Live progress telemetry synced across labs and sandboxes.</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {uniformTracks.map((track) => (
            <UniformTrackCard key={track.id} track={track} />
          ))}
        </div>
      </section>

      <div className="study-bottom-link">
        <Link to="/progress" className="study-text-link">
          Inspect full activity &amp; telemetry <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
