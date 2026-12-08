import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  ScrollText,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Progress, QuestionDetail, RunResult, Trace } from '../api/types'
import { ThemeToggle } from '../components/effects'
import AccountMenu from '../components/AccountMenu'
import { Button, DifficultyBadge, ErrorNote, Skeleton } from '../components/ui'
import VictoryModal from '../components/VictoryModal'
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
import UnifiedRightStage from '../components/workspace/UnifiedRightStage'
import {
  canUnlockReferenceWalkthrough,
  getVisibleWorkspaceSteps,
  restoreWorkspaceState,
  workspaceStorageKey,
  type WorkspaceStep,
} from '../features/workspace/workspaceState'
import '../features/journey/journey.css'
import { useGrimoire } from '../lib/grimoire'
import { hostedAuthEnabled } from '../lib/auth'
import { useDraft } from '../lib/useDraft'
import { topicPath } from '../lib/citadels'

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
  return <QuestionWorkspace key={`${slug}:${search.toString()}`} />
}

function QuestionWorkspace() {
  const compactLayout = useSyncExternalStore(
    subscribeCompactLayout,
    () => window.matchMedia(compactQuery).matches,
    () => false,
  )
  const { slug = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const openGrimoire = useGrimoire()
  const blind = search.get('mode') === 'review'
  const requestedStage = search.get('stage')

  const [question, setQuestion] = useState<QuestionDetail | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [victory, setVictory] = useState<{ review: boolean } | null>(null)
  const progressRef = useRef<Progress | null>(null)
  const [localDrafts, setLocalDrafts] = useState<Record<string, string>>({})

  const [studioMode, setStudioMode] = useState<'studio' | 'interview'>(() =>
    requestedStage === '4' ? 'interview' : 'studio',
  )
  const [workspaceStep, setWorkspaceStep] = useState<WorkspaceStep>(() => {
    if (blind || requestedStage === '3') return 4
    if (requestedStage === '2') return 2
    return 1
  })
  const [step1Cleared, setStep1Cleared] = useState<boolean>(
    () => blind || requestedStage === '2' || requestedStage === '3',
  )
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
        const freeAccess = Boolean(
          q.progress.solved ||
            q.progress.quiz_passed ||
            blind ||
            requestedStage === '2' ||
            requestedStage === '3',
        )

        let rawSaved: string | null = null
        try {
          rawSaved = localStorage.getItem(workspaceStorageKey(slug))
        } catch {
          rawSaved = null
        }

        const restored = restoreWorkspaceState(rawSaved, {
          hasDrills,
          freeAccess,
          requestedStage,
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
  }, [slug, blind, requestedStage])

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

  const runCode = async (customArgs?: unknown, explicitTraceIndex?: number) => {
    if (hostedAuthEnabled) {
      setRunError('Code execution is paused on the hosted site until the isolated runner is ready.')
      return
    }
    if (!question?.content) return
    setRunning(true)
    setRunError(null)
    setPlaying(false)
    setHasAttemptedInSession(true)

    try {
      const r = await api.run(slug, {
        code,
        target: activeTarget,
        visualize: true,
        trace_test_index: explicitTraceIndex,
        custom_args: customArgs,
      })
      setResult(r)
      onProgress(r.progress)

      if (activeTarget === 'main' && customArgs === undefined && !r.passed) {
        setLocalFailedRuns((prev) => prev + 1)
      }

      if (r.trace && r.trace.steps && r.trace.steps.length > 0) {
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
        })
        setLeftCollapsed(false)
        setLeftView('trace')
        setPlaying(!startAtCrash && r.trace.steps.length > 1 && r.trace.steps.length <= 60)

        if (compactLayout && explicitTraceIndex !== undefined) {
          setMobilePane('problem')
        }
      }
    } catch (e) {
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
      <div className="h-dvh w-full overflow-hidden bg-void text-chalk" role="status" aria-label="Loading lesson">
        <div className="flex h-14 items-center gap-4 border-b border-line px-5">
          <Skeleton className="h-7 w-28 rounded-md" />
          <Skeleton className="h-5 w-52 max-w-[35vw] rounded-md" />
          <Skeleton className="ml-auto h-8 w-44 rounded-md" />
        </div>
        <div className="mx-auto max-w-[72ch] space-y-5 px-4 py-8">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </div>
        <span className="sr-only">Loading lesson</span>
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

  const prerequisiteLessons = question.required_lessons
  const missingLessons = progress.solved ? [] : prerequisiteLessons.filter((lesson) => !lesson.mastered)
  if (missingLessons.length > 0) {
    return (
      <div className="shell max-w-3xl py-10 space-y-6">
        <Link to={topicPath(question.world_id)} className="inline-flex items-center gap-2 text-sm text-muted hover:text-chalk">
          <ArrowLeft size={16} /> Back to {question.world_name}
        </Link>
        <div className="rounded-3xl border border-line bg-panel p-7 sm:p-9 space-y-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-cyan">Your route to this question</div>
            <h1 className="mt-2 font-plate text-3xl font-semibold text-chalk">Start with the first idea</h1>
            <p className="mt-3 leading-7 text-muted">
              Before {question.title}, learn these ideas drop by drop. Each short module pairs a production reason with Python memory reality, then drops you straight back here.
            </p>
          </div>
          <ol className="space-y-3">
            {prerequisiteLessons.map((lesson, index) => (
              <li
                key={lesson.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel-2 p-4"
              >
                <span className="flex items-center gap-3 text-chalk">
                  <span className="font-mono text-xs text-muted">{String(index + 1).padStart(2, '0')}</span>
                  {lesson.title}
                </span>
                <span className="shrink-0 text-sm text-cyan">
                  {lesson.mastered ? 'Done' : lesson.id === missingLessons[0].id ? 'Up next' : 'Later'}
                </span>
              </li>
            ))}
          </ol>
          {fastTrackError && <ErrorNote message={fastTrackError} />}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={`/lesson/${missingLessons[0].id}?practice=${encodeURIComponent(slug)}`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-action px-5 py-3 text-sm font-semibold text-[var(--study-on-accent)] hover:bg-action-hi focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              {prerequisiteLessons.length === missingLessons.length ? 'Start' : 'Continue'}: {missingLessons[0].title} →
            </Link>
            {question.citadel_id === 'dsa' && !hostedAuthEnabled && (
              <button
                type="button"
                disabled={fastTracking}
                onClick={handleSkipFoundations}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-line-strong bg-panel-2 px-4 py-2.5 text-xs font-medium text-muted hover:text-chalk disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                {fastTracking ? 'Unlocking…' : 'I already write Python fluently — unlock question'}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  const content = question.content
  const freeAccess = Boolean(
    progress.solved || progress.quiz_passed || blind || requestedStage === '2' || requestedStage === '3',
  )
  const visibleSteps = getVisibleWorkspaceSteps(hasDrills)
  const insightUnlocked = Boolean(progress.concept_done || progress.solved || workspaceStep >= 3)
  const isBoss = question.position === question.world_total - 1
  const canRunInHeader = studioMode === 'studio' && (workspaceStep === 2 || workspaceStep === 4)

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
    <div className="question-workspace flex h-dvh w-full flex-col overflow-hidden bg-void text-chalk">
      <header className="question-header">
        <div className="question-identity">
          <Link
            to={topicPath(question.world_id)}
            className="question-back"
            aria-label={`Back to ${question.world_name}`}
            title={`Back to ${question.world_name}`}
          >
            <ArrowLeft size={16} />
            <span>{question.world_name}</span>
          </Link>
          <h1 title={question.title}>{question.title}</h1>
          <span className="question-difficulty">
            <DifficultyBadge difficulty={question.difficulty} />
          </span>
        </div>

        <nav className="question-modes" aria-label="Question workspace mode">
          <button aria-pressed={studioMode === 'studio'} onClick={() => setStudioMode('studio')}>
            Guided Studio
          </button>
          <button aria-pressed={studioMode === 'interview'} onClick={() => setStudioMode('interview')}>
            Interview
          </button>
        </nav>

        <div className="question-tools">
          {canRunInHeader && (
            <div className="question-code-tools flex items-center gap-2">
              <Button
                className="h-7 px-3 text-xs"
                onClick={() => runCode()}
                disabled={running || hostedAuthEnabled}
              >
                <Play size={12} />
                {running ? 'Running…' : 'Run'}
              </Button>
            </div>
          )}
          <details className="question-resource-menu">
            <summary aria-label="More question tools and resources" title="More tools">
              <ScrollText size={16} />
            </summary>
            <div>
              {canRunInHeader && (
                <button type="button" onClick={() => runCode()} disabled={running || hostedAuthEnabled}>
                  <Eye size={15} /> Run &amp; stream trace
                </button>
              )}
              {studioMode === 'studio' && workspaceStep >= 2 && (
                <button type="button" onClick={() => setLeftCollapsed((c) => !c)}>
                  {leftCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
                  {leftCollapsed ? 'Show Problem / Trace' : 'Expand Editor'}
                </button>
              )}
              <button type="button" onClick={() => openGrimoire(question.world_id)}>
                Topic reference sheet
              </button>
              {question.prev_slug && (
                <Link to={`/practice/${question.prev_slug}`}>
                  <ChevronLeft size={13} /> Previous question
                </Link>
              )}
              {question.next_slug && (
                <Link to={`/practice/${question.next_slug}`}>
                  Next question <ChevronRight size={13} />
                </Link>
              )}
            </div>
          </details>
          <ThemeToggle compact />
          <AccountMenu />
        </div>
      </header>

      {hostedAuthEnabled && studioMode === 'studio' && workspaceStep >= 2 && (
        <p className="border-b border-amber/30 bg-amber/10 px-4 py-2 text-xs text-amber" role="status">
          You can read and draft here. Running code is paused on the hosted site until a secure practice worker is ready.
        </p>
      )}

      {!content ? (
        <div className="p-8">
          <ErrorNote message="This question's content is not yet available." />
        </div>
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
        />
      ) : (
        /* STATE 2 (Steps 2-4): Adaptive Split-Pane Workspace */
        <div className="flex flex-col flex-1 min-h-0 w-full overflow-hidden">
          <div className="mobile-code-nav">
            <button aria-pressed={mobilePane === 'problem'} onClick={() => setMobilePane('problem')}>
              {leftView === 'trace' ? 'Runtime Trace' : 'Problem Spec'}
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
                activeCode={code}
                onProgress={onProgress}
                onOpenInterviewGuide={() => setStudioMode('interview')}
                onJumpToCodeStep={() => handleSelectWorkspaceStep(hasDrills && activeTarget.startsWith('drill:') ? 2 : 4)}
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
