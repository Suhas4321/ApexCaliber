import * as Popover from '@radix-ui/react-popover'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Progress, QuestionDetail, RunResult, Trace } from '../api/types'
import { AccountCard, ThemeButton } from '../components/AppHeader'
import DifficultyTag from '../components/learn/DifficultyTag'
import { displayTitle } from '../components/learn/format'
import { ErrorNote, Skeleton } from '../components/ui'
import VictoryModal from '../components/VictoryModal'
import LabWorkspace from '../components/lab/LabWorkspace'
import { usePlayback } from '../components/visualizers/stage/usePlayback'
import InterviewAnswerPlaybook from '../components/workspace/InterviewAnswerPlaybook'
import LeetCodeRightPanel from '../components/workspace/LeetCodeRightPanel'
import PersistentVisualAnchor, {
  type LeftAnchorView,
  type RunTraceMeta,
  type TraceTier,
} from '../components/workspace/PersistentVisualAnchor'
import ResizableSplit from '../components/workspace/ResizableSplit'
import Step1ProblemView from '../components/workspace/Step1ProblemView'
import { LessonCard, LessonsChip } from '../components/workspace/LessonCard'
import { isOpenLesson } from '../lib/lessonTags'
import UnifiedRightStage from '../components/workspace/UnifiedRightStage'
import {
  canUnlockReferenceWalkthrough,
  getVisibleWorkspaceSteps,
  restoreWorkspaceState,
  slugFromLegacyStage,
  STEP_SLUG,
  stepFromSlug,
  workspaceStorageKey,
  type WorkspaceStep,
} from '../features/workspace/workspaceState'
import '../features/journey/journey.css'
import { useGrimoire } from '../lib/grimoire'
import { hostedAuthEnabled } from '../lib/auth'
import { runQuestionCode, runnerTypeOf } from '../runner/runQuestionCode'
import { useDraft } from '../lib/useDraft'
import { haptic } from '../lib/haptics'
import { getCitadel, STUDIO_TRACKS, topicPath } from '../lib/citadels'
import { useServerStats } from '../lib/useServerStats'

const compactQuery = '(max-width: 760px)'
function subscribeCompactLayout(onChange: () => void) {
  const query = window.matchMedia(compactQuery)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

function saveWorkspaceStorage(
  slug: string,
  state: { step: WorkspaceStep; step1Cleared: boolean; drillsSkipped: boolean },
) {
  try {
    // B-4: localStorage so a new tab (or a reopened browser) resumes the same step.
    localStorage.setItem(workspaceStorageKey(slug), JSON.stringify(state))
  } catch {
    /* storage may be unavailable in restricted contexts */
  }
}

export default function QuestionPage() {
  const { slug = '' } = useParams()
  const [search] = useSearchParams()
  // Remount per question and per review mode only: ?step= changes as you move, and must not reset the workspace.
  return <QuestionWorkspace key={`${slug}:${search.get('mode') ?? ''}`} />
}

function QuestionWorkspace() {
  const compactLayout = useSyncExternalStore(
    subscribeCompactLayout,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  )
  const { slug = '' } = useParams()
  const [search, setSearch] = useSearchParams()
  const navigate = useNavigate()
  const openGrimoire = useGrimoire()
  const blind = search.get('mode') === 'review'
  // ?step= is read once on arrival (old ?stage= links map onto it); afterwards the URL follows the workspace.
  const [arrival] = useState(() => search.get('step') ?? slugFromLegacyStage(search.get('stage')))
  // Set by the lesson page so the top bar can offer the way back.
  const from = search.get('from')
  const fromLesson = from && /^[a-z0-9-]+$/.test(from) ? from : null
  // Opened from Interview sets or Patterns: lessons are offered, never required (owner decision, 11 Dec 2026).
  const viaPrep = search.get('via') === 'prep'
  const [skipLessons, setSkipLessons] = useState(false)
  // TAG-1 "Before you start" card: × hides it for this question until the page is left.
  const [lessonCardHiddenFor, setLessonCardHiddenFor] = useState<string | null>(null)
  const [knowBusy, setKnowBusy] = useState(false)
  const [knowError, setKnowError] = useState<string | null>(null)

  const [question, setQuestion] = useState<QuestionDetail | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [victory, setVictory] = useState<{ review: boolean } | null>(null)
  const progressRef = useRef<Progress | null>(null)
  const [localDrafts, setLocalDrafts] = useState<Record<string, string>>({})

  const [studioMode, setStudioMode] = useState<'studio' | 'interview'>(() => (arrival === 'interview' ? 'interview' : 'studio'))
  const [workspaceStep, setWorkspaceStep] = useState<WorkspaceStep>(() => (blind ? 4 : 1))
  const [step1Cleared, setStep1Cleared] = useState<boolean>(() => blind)
  const [drillsSkipped, setDrillsSkipped] = useState(false)

  // Anti-spoiler default: Problem Spec is pinned first; Runtime Trace waits until user Run.
  const [leftView, setLeftView] = useState<LeftAnchorView>('spec')
  const [traceTier, setTraceTier] = useState<TraceTier>('user')
  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [mobilePane, setMobilePane] = useState<'problem' | 'editor'>('editor')
  const [activeTarget, setActiveTarget] = useState<string>('main')

  // Execution & 2-Tier Trace state (never preloaded from /demo-trace on mount)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [result, setResult] = useState<RunResult | null>(null)
  const [userTrace, setUserTrace] = useState<Trace | null>(null)
  const [userTracedCode, setUserTracedCode] = useState<string>('')
  const [runTraceMeta, setRunTraceMeta] = useState<RunTraceMeta | null>(null)
  const [hasAttemptedInSession, setHasAttemptedInSession] = useState(false)
  const [localFailedRuns, setLocalFailedRuns] = useState(0)

  // Lazy Tier 2 reference walkthrough state
  const [referenceTrace, setReferenceTrace] = useState<Trace | null>(null)
  const [referenceLoading, setReferenceLoading] = useState(false)
  const [referenceError, setReferenceError] = useState<string | null>(null)
  const [fastTracking, setFastTracking] = useState(false)
  const [fastTrackError, setFastTrackError] = useState<string | null>(null)

  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)

  useEffect(() => {
    let active = true
    api
      .question(slug)
      .then((q) => {
        if (!active) return
        setQuestion(q)
        setProgress(q.progress)
        progressRef.current = q.progress

        const drills = q.content?.drills ?? []
        const hasDrills = drills.length > 0
        const freeAccess = Boolean(q.progress.solved || q.progress.quiz_passed || blind)

        let rawSaved: string | null = null
        try {
          rawSaved = localStorage.getItem(workspaceStorageKey(slug))
        } catch {
          rawSaved = null
        }

        const restored = restoreWorkspaceState(rawSaved, {
          hasDrills,
          freeAccess,
          requestedStep: stepFromSlug(arrival),
          blind,
        })

        setWorkspaceStep(restored.step)
        setStep1Cleared(restored.step1Cleared)
        setDrillsSkipped(restored.drillsSkipped)

        if (restored.step === 2 && hasDrills) {
          const nextDrill = drills.findIndex((_, idx) => !q.progress.drills_passed.includes(idx))
          setActiveTarget(`drill:${nextDrill >= 0 ? nextDrill : 0}`)
        } else {
          setActiveTarget('main')
        }
      })
      .catch((e) => {
        if (active) setError(e.message)
      })

    return () => {
      active = false
    }
  }, [slug, blind, arrival])

  // B-4: the address names where you are, so a step can be shared or reopened. Replace, so steps add no history.
  const loaded = question !== null
  useEffect(() => {
    if (!loaded) return
    const want = studioMode === 'interview' ? 'interview' : STEP_SLUG[workspaceStep]
    if (search.get('step') === want && !search.has('stage')) return
    setSearch((prev) => {
      const p = new URLSearchParams(prev)
      p.set('step', want)
      p.delete('stage')
      return p
    }, { replace: true, preventScrollReset: true })
  }, [loaded, studioMode, workspaceStep, search, setSearch])

  const persistState = useCallback(
    (nextStep: WorkspaceStep, nextCleared: boolean, nextSkipped: boolean) => {
      saveWorkspaceStorage(slug, {
        step: nextStep,
        step1Cleared: nextCleared,
        drillsSkipped: nextSkipped,
      })
    },
    [slug],
  )

  const onProgress = useCallback(
    (p: Progress) => {
      const prev = progressRef.current
      if (prev && prev.confidence === null && p.confidence !== null) setVictory({ review: false })
      else if (prev && blind && p.confidence !== null && p.last_practiced_at !== prev.last_practiced_at)
        setVictory({ review: true })
      progressRef.current = p
      setProgress(p)
    },
    [blind],
  )

  const drills = useMemo(() => question?.content?.drills ?? [], [question?.content?.drills])
  const hasDrills = drills.length > 0

  const initialCode = useMemo(() => {
    if (!question?.content) return ''
    if (Object.hasOwn(localDrafts, activeTarget)) return localDrafts[activeTarget]
    if (activeTarget.startsWith('drill:')) {
      const idx = Number(activeTarget.split(':')[1])
      const d = question.content.drills[idx]
      return question.drafts[activeTarget] ?? d?.starter_code ?? ''
    }
    if (blind) return question.content.starter_code
    return question.drafts.main ?? question.content.starter_code
  }, [question, activeTarget, blind, localDrafts])

  const [code, setCode] = useDraft(slug, activeTarget, initialCode)

  const handleChangeCode = useCallback(
    (nextCode: string) => {
      setCode(nextCode)
    },
    [setCode],
  )

  const switchTarget = useCallback(
    (nextTarget: string) => {
      if (nextTarget === activeTarget) return
      setLocalDrafts((prev) => ({ ...prev, [activeTarget]: code }))
      setActiveTarget(nextTarget)
      setResult(null)
      setRunError(null)
    },
    [activeTarget, code],
  )

  const resetCode = () => {
    if (!question?.content) return
    const starter = activeTarget.startsWith('drill:')
      ? question.content.drills[Number(activeTarget.split(':')[1])]?.starter_code ?? ''
      : question.content.starter_code
    setLocalDrafts((prev) => ({ ...prev, [activeTarget]: starter }))
    setCode(starter)
  }

  const canUnlockReference = canUnlockReferenceWalkthrough({
    solved: Boolean(progress?.solved),
    blind,
    hasAttemptedInSession,
    serverAttempts: progress?.attempts ?? 0,
    localFailedRuns,
  })

  const loadReferenceWalkthrough = useCallback(() => {
    if (!canUnlockReference || hostedAuthEnabled) return
    setTraceTier('reference')
    setPlaying(false)
    setStepIndex(0)

    if (referenceTrace) return

    setReferenceLoading(true)
    setReferenceError(null)
    api
      .demoTrace(slug)
      .then((res) => {
        setReferenceTrace(res.trace ?? null)
      })
      .catch((e) => {
        setReferenceError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        setReferenceLoading(false)
      })
  }, [canUnlockReference, referenceTrace, slug])

  const handleSelectTraceTier = useCallback(
    (tier: TraceTier) => {
      setPlaying(false)
      setStepIndex(0)
      if (tier === 'reference') {
        loadReferenceWalkthrough()
      } else {
        setTraceTier('user')
      }
    },
    [loadReferenceWalkthrough],
  )

  const runLabCode = async (codeOverride?: string): Promise<RunResult | null> => {
    if (hostedAuthEnabled) {
      setRunError('Running labs requires the local app.')
      return null
    }
    if (!question?.content) return null
    haptic('tap')
    setRunning(true)
    setRunError(null)
    setHasAttemptedInSession(true)
    try {
      const r = await api.run(slug, {
        code: codeOverride ?? code,
        target: 'main',
      })
      setResult(r)
      onProgress(r.progress)
      haptic(r.passed ? 'success' : 'error')
      return r
    } catch (e) {
      haptic('error')
      setRunError((e as Error).message)
      return null
    } finally {
      setRunning(false)
    }
  }

  const refreshQuestion = useCallback(() => {
    api
      .question(slug)
      .then((q) => {
        setQuestion(q)
        onProgress(q.progress)
      })
      .catch(() => {})
  }, [onProgress, slug])

  const runCode = async (customArgs?: unknown, explicitTraceIndex?: number) => {
    if (hostedAuthEnabled) {
      setRunError('Code execution is paused on the hosted site until the isolated runner is ready.')
      return
    }
    if (!question?.content) return
    haptic('tap')
    setRunning(true)
    setRunError(null)
    setPlaying(false)
    setHasAttemptedInSession(true)

    try {
      const r = await runQuestionCode({
        slug,
        content: question.content,
        runnerType: runnerTypeOf(question),
        hosted: hostedAuthEnabled,
        body: {
          code,
          target: activeTarget,
          visualize: true,
          trace_test_index: explicitTraceIndex,
          custom_args: customArgs,
        },
      })
      setResult(r)
      onProgress(r.progress)
      haptic(r.passed ? 'success' : 'error')

      if (activeTarget === 'main' && customArgs === undefined && !r.passed) {
        setLocalFailedRuns((prev) => prev + 1)
      }

      // An SQL run returns a table pipeline (steps with tables, no call frames). The step player reads frames and
      // crashed on it, so only a call-frame trace goes to the player; the test results above still show.
      if (r.trace && r.trace.steps && r.trace.steps.length > 0 && Array.isArray(r.trace.steps[0].frames)) {
        const crashStep = r.trace.steps.findIndex((s) => s.event === 'exception')
        const startAtCrash = Boolean(r.trace.error || crashStep >= 0)
        const initialIdx =
          crashStep >= 0
            ? crashStep
            : startAtCrash
              ? Math.max(0, r.trace.steps.length - 1)
              : 0

        setUserTrace(r.trace)
        setUserTracedCode(code)
        setTraceTier('user')
        setStepIndex(initialIdx)
        setRunTraceMeta({
          passed: r.passed,
          passedCount: r.passed_count,
          totalCount: r.total_count,
          target: activeTarget,
          testIndex: r.trace.test_index,
          failing: (() => {
            const t = r.results.find((x) => x.index === r.trace!.test_index)
            if (!t || t.passed) return undefined
            const clip = (v: string) => (v.length > 80 ? `${v.slice(0, 77)}…` : v)
            return {
              expected: clip(JSON.stringify(t.expected)),
              actual: clip(t.error ? `${t.error.type}` : JSON.stringify(t.actual)),
            }
          })(),
        })
        setLeftCollapsed(false)
        setLeftView('trace')
        setPlaying(!startAtCrash && r.trace.steps.length > 1 && r.trace.steps.length <= 60)

        if (compactLayout && explicitTraceIndex !== undefined) {
          setMobilePane('problem')
        }
      }
    } catch (e) {
      haptic('error')
      setRunError((e as Error).message)
    } finally {
      setRunning(false)
    }
  }

  const activePlaybackTrace = traceTier === 'reference' ? referenceTrace : userTrace
  const playback = usePlayback({
    trace: activePlaybackTrace,
    index: stepIndex,
    onIndex: setStepIndex,
    playing,
    onPlaying: setPlaying,
    speed,
    onSpeed: setSpeed,
  })

  const handleSelectTarget = useCallback(
    (target: string) => {
      switchTarget(target)
      if (target.startsWith('drill:') && workspaceStep !== 2 && workspaceStep !== 4) {
        setStep1Cleared(true)
        setWorkspaceStep(hasDrills ? 2 : 4)
        persistState(hasDrills ? 2 : 4, true, drillsSkipped)
      }
    },
    [drillsSkipped, hasDrills, persistState, switchTarget, workspaceStep],
  )

  const handleSelectWorkspaceStep = useCallback(
    (nextStep: WorkspaceStep) => {
      const normalizedStep: WorkspaceStep = !hasDrills && nextStep === 2 ? 3 : nextStep
      setWorkspaceStep(normalizedStep)
      setPlaying(false)
      if (normalizedStep >= 2) {
        setStep1Cleared(true)
      }
      persistState(normalizedStep, normalizedStep >= 2 || step1Cleared, drillsSkipped)

      if (normalizedStep === 2 && hasDrills) {
        const nextDrill = drills.findIndex((_, idx) => !progress?.drills_passed.includes(idx))
        const target = `drill:${nextDrill >= 0 ? nextDrill : 0}`
        switchTarget(target)
      } else if (normalizedStep >= 3 && activeTarget.startsWith('drill:')) {
        switchTarget('main')
      }

      if (compactLayout) {
        setMobilePane('editor')
      }
    },
    [
      activeTarget,
      compactLayout,
      drills,
      drillsSkipped,
      hasDrills,
      persistState,
      progress?.drills_passed,
      step1Cleared,
      switchTarget,
    ],
  )

  const handleCompleteStep1 = useCallback(() => {
    const next: WorkspaceStep = hasDrills ? 2 : 3
    setStep1Cleared(true)
    setWorkspaceStep(next)
    persistState(next, true, drillsSkipped)
    if (next === 2 && hasDrills) {
      const firstOpen = drills.findIndex((_, idx) => !progress?.drills_passed.includes(idx))
      switchTarget(`drill:${firstOpen >= 0 ? firstOpen : 0}`)
    } else {
      switchTarget('main')
    }
    if (compactLayout) {
      setMobilePane('editor')
    }
  }, [compactLayout, drills, drillsSkipped, hasDrills, persistState, progress?.drills_passed, switchTarget])

  const handleSkipDrills = useCallback(() => {
    setDrillsSkipped(true)
    setStep1Cleared(true)
    setWorkspaceStep(3)
    switchTarget('main')
    persistState(3, true, true)
  }, [persistState, switchTarget])

  const handleUnlockCodeStep = useCallback(
    (passedQuiz: boolean) => {
      setStep1Cleared(true)
      setWorkspaceStep(4)
      switchTarget('main')
      persistState(4, true, drillsSkipped)
      if (compactLayout) {
        setMobilePane('editor')
      }
      api
        .patchProgress(slug, {
          concept_done: true,
          ...(passedQuiz ? { quiz_passed: true } : {}),
        })
        .then(onProgress)
        .catch(() => {})
    },
    [compactLayout, drillsSkipped, onProgress, persistState, slug, switchTarget],
  )

  if (error) {
    return (
      <div className="p-8">
        <ErrorNote message={error} />
      </div>
    )
  }
  if (!question || !progress) {
    return (
      <div className="h-dvh w-full overflow-hidden" role="status" aria-label="Loading question">
        <div className="flex h-14 items-center gap-4 border-b px-5" style={{ borderColor: 'var(--ds-line)' }}>
          <Skeleton className="h-7 w-28 rounded-md" />
          <Skeleton className="h-5 w-52 max-w-[35vw] rounded-md" />
          <Skeleton className="ml-auto h-8 w-44 rounded-md" />
        </div>
        <div className="mx-auto max-w-[72ch] space-y-5 px-4 py-8">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </div>
        <span className="sr-only">Loading question</span>
      </div>
    )
  }

  const handleSkipFoundations = async () => {
    if (hostedAuthEnabled || !question) return
    setFastTracking(true)
    setFastTrackError(null)
    try {
      await api.fastTrackPath(question.citadel_id || 'dsa')
      const refreshed = await api.question(slug)
      setQuestion(refreshed)
      setProgress(refreshed.progress)
      progressRef.current = refreshed.progress
    } catch (e) {
      setFastTrackError(e instanceof Error ? e.message : 'Could not fast-track prerequisites')
    } finally {
      setFastTracking(false)
    }
  }

  const lessonTags = question.lesson_tags ?? []
  const showLessonCard = lessonTags.some(isOpenLesson) && lessonCardHiddenFor !== slug
  const handleKnowLessons = async () => {
    setKnowBusy(true)
    setKnowError(null)
    try {
      await api.markLessonsKnown(lessonTags.filter(isOpenLesson).map((l) => l.id))
      const refreshed = await api.question(slug)
      setQuestion(refreshed)
    } catch (e) {
      setKnowError(e instanceof Error ? e.message : 'Could not save. Try again.')
    } finally {
      setKnowBusy(false)
    }
  }
  const lessonCardProps = {
    slug, lessons: lessonTags, pythonBasicsStarted: question.python_basics_started ?? true,
    busy: knowBusy, error: knowError, onKnow: handleKnowLessons, onHide: () => setLessonCardHiddenFor(slug),
  }

  const prerequisiteLessons = question.required_lessons
  // Owner decision (18 Dec 2026): DSA questions are never locked; the card above offers the lessons instead.
  const missingLessons = progress.solved || skipLessons || question.citadel_id === 'dsa' ? [] : prerequisiteLessons.filter((lesson) => !lesson.mastered)
  if (missingLessons.length > 0 && viaPrep) {
    const direct = missingLessons[missingLessons.length - 1] // prerequisites come in order; the last is the one this problem uses
    return (
      <div className="flex h-dvh w-full flex-col overflow-hidden">
        <TopBar question={question} fromLesson={fromLesson} />
        <div className="flex-1 overflow-y-auto">
          <section className="mx-auto max-w-[720px] px-[var(--shell-px)] py-10 sm:py-14" aria-labelledby="idea-h">
            <h2 id="idea-h" className="text-[26px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>Quick idea first?</h2>
            <p className="mt-3 max-w-[60ch] text-[16px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
              {question.title} uses the idea in <b style={{ color: 'var(--ds-text)' }}>{displayTitle(direct.title)}</b>. Read it first if the idea is new, or go straight to the problem. Nothing is locked.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={`/lesson/${direct.id}?practice=${encodeURIComponent(slug)}`} className="ds-btn ds-btn--primary no-underline">
                Read: {displayTitle(direct.title)} <ArrowRight size={16} aria-hidden />
              </Link>
              <button type="button" className="ds-btn ds-btn--secondary" onClick={() => setSkipLessons(true)}>Skip to the problem</button>
            </div>
            {missingLessons.length > 1 && <>
              <p className="mt-10 text-[13px] font-[600]" style={{ color: 'var(--ds-text-2)' }}>Starting from zero? It builds on these</p>
              <ol className="ds-index ds-index--dense mt-2">
                {missingLessons.slice(0, -1).map((lesson, index) => (
                  <li key={lesson.id} data-state="next">
                    <span className="ds-index-n" aria-hidden>{String(index + 1).padStart(2, '0')}</span>
                    <Link to={`/lesson/${lesson.id}?practice=${encodeURIComponent(slug)}`} className="ds-index-title">{displayTitle(lesson.title)}</Link>
                  </li>
                ))}
              </ol>
            </>}
          </section>
        </div>
      </div>
    )
  }
  if (missingLessons.length > 0) {
    const first = missingLessons[0]
    return (
      <div className="flex h-dvh w-full flex-col overflow-hidden">
        <TopBar question={question} fromLesson={fromLesson} />
        <div className="flex-1 overflow-y-auto">
          {/* Locked: say why and link to what comes first (UI_UX_PLAN § 6.2), as the lesson page does. */}
          <section className="mx-auto max-w-[720px] px-[var(--shell-px)] py-10 sm:py-14" aria-labelledby="first-h">
            <h2 id="first-h" className="flex items-center gap-2 text-[26px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>
              <Lock size={19} aria-hidden style={{ color: 'var(--ds-text-3)' }} /> Learn these first
            </h2>
            <p className="mt-3 max-w-[60ch] text-[16px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
              {question.title} builds on the ideas below. Each is a short lesson; finish them in order and you come straight back here.
            </p>
            <ol className="ds-index ds-index--dense mt-6">
              {prerequisiteLessons.map((lesson, index) => (
                <li key={lesson.id} data-state={lesson.mastered ? 'done' : 'next'}>
                  <span className="ds-index-n" aria-hidden>{lesson.mastered ? <Check size={16} strokeWidth={2.25} /> : String(index + 1).padStart(2, '0')}</span>
                  <Link to={`/lesson/${lesson.id}?practice=${encodeURIComponent(slug)}`} className="ds-index-title">{displayTitle(lesson.title)}</Link>
                  <span className="ds-index-meta">{lesson.mastered ? 'Done' : lesson.id === first.id ? 'Up next' : 'Later'}</span>
                </li>
              ))}
            </ol>
            {fastTrackError && <div className="mt-4"><ErrorNote message={fastTrackError} /></div>}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to={`/lesson/${first.id}?practice=${encodeURIComponent(slug)}`} className="ds-btn ds-btn--primary no-underline">
                {prerequisiteLessons.length === missingLessons.length ? 'Start' : 'Continue'}: {displayTitle(first.title)} <ArrowRight size={16} aria-hidden />
              </Link>
              {question.citadel_id === 'dsa' && !hostedAuthEnabled && (
                <button type="button" disabled={fastTracking} onClick={handleSkipFoundations} className="ds-btn ds-btn--secondary">
                  {fastTracking ? 'Unlocking…' : 'I already write Python well: unlock this question'}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    )
  }

  const content = question.content
  const isFastApiLab = question.runner_type === 'fastapi_lab' && Boolean(question.lab_view)
  const freeAccess = Boolean(progress.solved || progress.quiz_passed || blind)
  const visibleSteps = getVisibleWorkspaceSteps(hasDrills)
  const insightUnlocked = Boolean(progress.concept_done || progress.solved || workspaceStep >= 3)
  const isBoss = question.position === question.world_total - 1
  const canRunInHeader = !isFastApiLab && studioMode === 'studio' && (workspaceStep === 2 || workspaceStep === 4)

  const steps = playback.steps
  const curStep = steps[stepIndex]
  const prevStep = stepIndex > 0 ? steps[stepIndex - 1] : undefined
  const traceLine = leftView === 'trace' && curStep ? curStep.line : null
  const errorLine =
    result?.compile_error?.line ??
    result?.fatal_error?.line ??
    result?.results.find((r) => r.error?.line)?.error?.line ??
    null

  return (
    <div className="question-workspace flex h-dvh w-full flex-col overflow-hidden">
      <TopBar question={question} fromLesson={fromLesson}>
        {lessonTags.length > 0 && !(showLessonCard && studioMode === 'studio' && workspaceStep === 1) && (
          <LessonsChip slug={slug} lessons={lessonTags} />
        )}
        {!isFastApiLab && (
          <div role="group" aria-label="Workspace mode" className="ds-seg">
            <button type="button" aria-pressed={studioMode === 'studio'} onClick={() => setStudioMode('studio')}>Guided</button>
            <button type="button" aria-pressed={studioMode === 'interview'} onClick={() => setStudioMode('interview')}>Interview</button>
          </div>
        )}
        {canRunInHeader && (
          <button type="button" className="ds-btn ds-btn--primary ds-btn--s hidden md:inline-flex" onClick={() => runCode()} disabled={running || hostedAuthEnabled}>
            <Play size={13} aria-hidden /> {running ? 'Running…' : 'Run'}
          </button>
        )}
        <ToolsMenu>
          {(close) => <>
            {!isFastApiLab && studioMode === 'studio' && workspaceStep >= 2 && !compactLayout && (
              <button type="button" className={menuItem} onClick={() => { setLeftCollapsed((c) => !c); close() }}>
                {leftCollapsed ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
                {leftCollapsed ? 'Show problem panel' : 'Hide problem panel'}
              </button>
            )}
            {!isFastApiLab && (
              <button type="button" className={menuItem} onClick={() => { openGrimoire(question.world_id); close() }}>
                <BookOpen size={16} aria-hidden /> Topic reference sheet
              </button>
            )}
            {!isFastApiLab && (question.prev_slug || question.next_slug) && <span className="my-1 block h-px" style={{ background: 'var(--ds-line)' }} aria-hidden />}
            {question.prev_slug && <Link to={`/practice/${question.prev_slug}`} className={menuItem} onClick={close}><ChevronLeft size={16} aria-hidden /> Previous question</Link>}
            {question.next_slug && <Link to={`/practice/${question.next_slug}`} className={menuItem} onClick={close}><ChevronRight size={16} aria-hidden /> Next question</Link>}
          </>}
        </ToolsMenu>
      </TopBar>

      {!isFastApiLab && hostedAuthEnabled && studioMode === 'studio' && workspaceStep >= 2 && (
        <p className="border-b px-4 py-2 text-[13px]" role="status" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-warning-soft)', color: 'var(--ds-warning)' }}>
          You can read and draft here. Running code is paused on the hosted site until a secure practice worker is ready.
        </p>
      )}

      {!content ? (
        <div className="p-8">
          <ErrorNote message="This question's content is not yet available." />
        </div>
      ) : isFastApiLab ? (
        <LabWorkspace
          question={question}
          progress={progress}
          code={code}
          draftBeforeMount={question.drafts.main ?? null}
          onChangeCode={handleChangeCode}
          onRun={runLabCode}
          running={running}
          runError={runError}
          result={result}
          hostedAuthEnabled={hostedAuthEnabled}
          onQuestionRefresh={refreshQuestion}
        />
      ) : studioMode === 'interview' ? (
        <div className="flex-1 min-h-0 w-full overflow-y-auto bg-void">
          <InterviewAnswerPlaybook
            question={question}
            progress={progress}
            onProgress={onProgress}
            onOpenTerminal={() => {
              setStep1Cleared(true)
              setWorkspaceStep(4)
              setActiveTarget('main')
              setStudioMode('studio')
            }}
          />
        </div>
      ) : workspaceStep === 1 ? (
        /* STATE 1: Single Centered Card (Zero Split Pane, Zero Solution Trace Spoilers) */
        <Step1ProblemView
          question={question}
          progress={progress}
          steps={visibleSteps}
          step1Cleared={step1Cleared}
          freeAccess={freeAccess}
          hasDrills={hasDrills}
          onSelectStep={handleSelectWorkspaceStep}
          onCompleteStep1={handleCompleteStep1}
          onJumpToCode={() => handleSelectWorkspaceStep(4)}
          lessonCard={showLessonCard ? {
            side: <LessonCard {...lessonCardProps} variant="side" />,
            strip: <LessonCard {...lessonCardProps} variant="strip" />,
          } : undefined}
        />
      ) : (
        /* STATE 2 (Steps 2-4): Adaptive Split-Pane Workspace */
        <div className="flex flex-col flex-1 min-h-0 w-full overflow-hidden">
          <div className="mobile-code-nav">
            <button aria-pressed={mobilePane === 'problem'} onClick={() => setMobilePane('problem')}>
              {leftView === 'trace' ? 'Trace' : 'Problem'}
            </button>
            <button aria-pressed={mobilePane === 'editor'} onClick={() => setMobilePane('editor')}>
              Step {workspaceStep}
            </button>
            {(workspaceStep === 2 || workspaceStep === 4) && (
              <button
                disabled={running || hostedAuthEnabled}
                onClick={() => {
                  setMobilePane('editor')
                  runCode()
                }}
              >
                {running ? 'Running…' : 'Run code'}
              </button>
            )}
          </div>

          <ResizableSplit
            className={`question-code-split ${mobilePane}-view`}
            direction="horizontal"
            initialPrimaryPct={43}
            minPrimaryPct={25}
            maxPrimaryPct={65}
            storageKey="pf-lc-split-x"
            primaryCollapsed={leftCollapsed && !compactLayout}
            first={
              <PersistentVisualAnchor
                question={question}
                progress={progress}
                leftView={leftView}
                onChangeLeftView={setLeftView}
                traceTier={traceTier}
                onSelectTraceTier={handleSelectTraceTier}
                userTrace={userTrace}
                userTracedCode={userTracedCode}
                runTraceMeta={runTraceMeta}
                compileErrorMessage={result?.compile_error?.message ?? null}
                referenceTrace={referenceTrace}
                referenceLoading={referenceLoading}
                referenceError={referenceError}
                canUnlockReference={canUnlockReference}
                insightUnlocked={insightUnlocked}
                stepIndex={stepIndex}
                playing={playing}
                speed={speed}
                onTogglePlay={playback.togglePlay}
                onStepForward={playback.stepForward}
                onStepBackward={playback.stepBackward}
                onJumpFirst={playback.jumpFirst}
                onJumpLast={playback.jumpLast}
                onSeek={setStepIndex}
                onSpeedChange={setSpeed}
                onProgress={onProgress}
                onOpenInterviewGuide={() => setStudioMode('interview')}
                onJumpToCodeStep={() => handleSelectWorkspaceStep(hasDrills && activeTarget.startsWith('drill:') ? 2 : 4)}
                yourEstimate={result && result.target === 'main' && !result.custom ? result.scale?.estimate?.label ?? null : null}
              />
            }
            second={
              <UnifiedRightStage
                question={question}
                progress={progress}
                steps={visibleSteps}
                workspaceStep={workspaceStep}
                step1Cleared={step1Cleared}
                freeAccess={freeAccess}
                hasDrills={hasDrills}
                activeTarget={activeTarget}
                onSelectTarget={handleSelectTarget}
                onSelectStep={handleSelectWorkspaceStep}
                onSkipDrills={handleSkipDrills}
                onUnlockCodeStep={handleUnlockCodeStep}
              >
                <LeetCodeRightPanel
                  question={question}
                  activeTarget={activeTarget}
                  onSelectTarget={handleSelectTarget}
                  code={code}
                  onChangeCode={handleChangeCode}
                  onResetCode={resetCode}
                  onRun={(customArgs, traceIdx) => runCode(customArgs, traceIdx)}
                  running={running}
                  result={result}
                  error={runError}
                  traceLine={traceLine}
                  errorLine={errorLine}
                  step={curStep}
                  prevStep={prevStep}
                  tracedTestIndex={runTraceMeta?.target === activeTarget ? runTraceMeta.testIndex : null}
                  hideTargetSelector={workspaceStep === 2}
                  onOpenHints={() => {
                    setLeftView('spec')
                    setLeftCollapsed(false)
                    if (compactLayout) setMobilePane('problem')
                  }}
                />
              </UnifiedRightStage>
            }
          />
        </div>
      )}

      <VictoryModal
        open={victory !== null}
        title={question.title}
        boss={isBoss}
        review={victory?.review ?? false}
        confidence={progress.confidence}
        nextReviewAt={progress.next_review_at}
        onNext={question.next_slug ? () => navigate(`/practice/${question.next_slug}`) : undefined}
        onWorld={() => navigate(topicPath(question.world_id))}
        onClose={() => setVictory(null)}
      />
    </div>
  )
}

const menuItem = 'ds-row-link flex w-full items-center gap-2.5 px-2.5 h-11 sm:h-9 rounded-[var(--ds-radius-s)] no-underline text-[14px] text-left'

/** Slim top bar (UI-4b): where you are, the page's own controls, then theme and account like the app header. */
function TopBar({ question, fromLesson, children }: { question: QuestionDetail; fromLesson: string | null; children?: ReactNode }) {
  const stats = useServerStats()
  const track = question.citadel_id || 'dsa'
  const trackName = STUDIO_TRACKS.find((t) => t.id === track)?.title ?? getCitadel(track).shortName
  const crumb = 'no-underline whitespace-nowrap'
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-4" style={{ borderColor: 'var(--ds-line)', background: 'var(--ds-surface)' }}>
      <nav aria-label="Breadcrumb" className="min-w-0 shrink">
        <ol className="flex items-center gap-1 text-[14px]">
          <li className="hidden md:flex items-center gap-1">
            <Link to={`/tracks/${track}`} className={crumb} style={{ color: 'var(--ds-text-2)' }}>{trackName}</Link>
            <ChevronRight size={14} aria-hidden style={{ color: 'var(--ds-text-3)' }} />
          </li>
          <li className="flex items-center gap-1 min-w-0">
            <Link to={topicPath(question.world_id)} className={`${crumb} flex items-center justify-center sm:justify-start gap-1 min-w-11 min-h-11 sm:min-w-0 sm:min-h-0`} style={{ color: 'var(--ds-text-2)' }} aria-label={`Back to ${question.world_name}`}>
              <ArrowLeft size={16} aria-hidden className="md:hidden shrink-0" />
              <span className="hidden sm:block truncate max-w-[200px]">{question.world_name}</span>
            </Link>
            <ChevronRight size={14} aria-hidden className="hidden sm:block shrink-0" style={{ color: 'var(--ds-text-3)' }} />
          </li>
        </ol>
      </nav>
      <h1 className="min-w-0 truncate text-[14.5px] font-[650]" title={question.title}>{question.title}</h1>
      <span className="hidden sm:inline-flex shrink-0"><DifficultyTag difficulty={question.difficulty} /></span>
      {fromLesson && (
        <Link to={`/lesson/${fromLesson}`} className="ds-btn ds-btn--ghost ds-btn--s hidden lg:inline-flex no-underline shrink-0" style={{ color: 'var(--ds-text-2)' }}>
          <ArrowLeft size={14} aria-hidden /> Back to lesson
        </Link>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {children}
        <span className="hidden sm:contents"><ThemeButton /></span>
        <AccountCard stats={stats} />
      </div>
    </header>
  )
}

/** More tools behind one button. Radix Popover brings focus handling, Esc and outside click. */
function ToolsMenu({ children }: { children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="ds-btn ds-btn--ghost ds-btn--s !px-2 min-w-11 sm:min-w-0" aria-label="More tools" style={{ color: 'var(--ds-text-2)' }}>
        <MoreHorizontal size={18} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
        <Popover.Content align="end" sideOffset={6} className="ds-floating w-[240px] p-1.5 grid"
          // Radix focuses before positioning, which scrolled the page sideways; focus the first item without scrolling.
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true }) }}>
          {children(() => setOpen(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
