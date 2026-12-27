import '@fontsource-variable/source-serif-4'
import * as Dialog from '@radix-ui/react-dialog'
import * as Tabs from '@radix-ui/react-tabs'
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Circle,
  Lightbulb,
  Loader2,
  Play,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Progress, QuestionDetail, RunResult } from '../../api/types'
import { mergeDraftWithStarter } from '../../lib/labSlots'
import DocsDrawer, { DocsCardBody } from './DocsDrawer'
import HttpResultPanel from './HttpResultPanel'
import InlineCodeText from '../ui/InlineCodeText'
import { PrReviewMarksList, PrReviewView } from './PrReviewView'
import {
  buildPrMarksEventProps,
  canPatchOrRun,
  matchMarksToBugs,
  togglePrMark,
  updatePrMarkClass,
  type PrBugClassId,
  type PrMark,
} from './prReview'
import SlotEditor from './SlotEditor'

interface LabWorkspaceProps {
  question: QuestionDetail
  progress: Progress
  code: string
  draftBeforeMount: string | null
  onChangeCode: (nextCode: string) => void
  onRun: (codeOverride?: string) => Promise<RunResult | null>
  running: boolean
  runError: string | null
  result: RunResult | null
  hostedAuthEnabled: boolean
  onQuestionRefresh?: () => void
}

type DesktopTab = 'task' | 'docs' | 'hints'
type MobilePane = 'task' | 'code' | 'results'

function marksStorageKey(slug: string): string {
  return `pr_marks:${slug}`
}

function loadSavedMarks(slug: string): PrMark[] {
  try {
    const raw = localStorage.getItem(marksStorageKey(slug))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is PrMark =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.line === 'number' &&
        typeof item.bugClass === 'string',
    )
  } catch {
    return []
  }
}

function saveMarks(slug: string, marks: readonly PrMark[]): void {
  try {
    localStorage.setItem(marksStorageKey(slug), JSON.stringify(marks))
  } catch {
    // Ignore storage errors cleanly.
  }
}

export default function LabWorkspace({
  question,
  progress,
  code,
  draftBeforeMount,
  onChangeCode,
  onRun,
  running,
  runError,
  result,
  hostedAuthEnabled,
  onQuestionRefresh,
}: LabWorkspaceProps) {
  const lab = question.lab_view!
  const content = question.content!
  const docsCard = question.lab_context?.docs_card ?? null
  const isReview = lab.kind === 'review'

  // On mount, check whether a saved build-lab draft had an older scaffold.
  const [scaffoldChanged, setScaffoldChanged] = useState<boolean>(() => {
    if (isReview || !draftBeforeMount) return false
    return mergeDraftWithStarter(content.starter_code, draftBeforeMount).scaffoldChanged
  })
  const didNormalizeDraft = useRef(false)
  useEffect(() => {
    if (didNormalizeDraft.current || isReview || !draftBeforeMount) return
    didNormalizeDraft.current = true
    const merged = mergeDraftWithStarter(content.starter_code, draftBeforeMount)
    if (merged.scaffoldChanged && merged.code !== code) {
      onChangeCode(merged.code)
    }
  }, [code, content.starter_code, draftBeforeMount, isReview, onChangeCode])

  const [isPhone, setIsPhone] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = (e: MediaQueryListEvent) => setIsPhone(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const [leftTab, setLeftTab] = useState<DesktopTab>('task')
  const [mobilePane, setMobilePane] = useState<MobilePane>('code')
  const [docsModalOpen, setDocsModalOpen] = useState(false)
  const [mobileResultsOpen, setMobileResultsOpen] = useState(false)

  // Help ladder rungs (Docs -> Hint -> Skeleton -> Solution)
  const [hintsShown, setHintsShown] = useState(0)
  const [skeletonShown, setSkeletonShown] = useState(false)
  const [solutionShown, setSolutionShown] = useState(false)
  const [highlightLine, setHighlightLine] = useState<number | null>(null)
  const loggedDocs = useRef(false)

  // Review-lab marking & diff/patch toggle
  const [marks, setMarks] = useState<PrMark[]>(() => (isReview ? loadSavedMarks(question.slug) : []))
  const [prMode, setPrMode] = useState<'diff' | 'patch'>('diff')

  const lessonHref = question.lab_context
    ? `/tracks/${question.citadel_id || 'backend'}/${question.lab_context.lesson_id}`
    : null

  const logDocsOpened = () => {
    if (loggedDocs.current) return
    loggedDocs.current = true
    void api.event('docs_opened', { slug: question.slug.slice(0, 120) })
  }

  const handleOpenDocs = () => {
    if (!docsCard) return
    logDocsOpened()
    if (isPhone) {
      setDocsModalOpen(true)
    } else {
      setLeftTab('docs')
    }
  }

  const handleLeftTabChange = (next: string) => {
    const val = next as DesktopTab
    setLeftTab(val)
    if (val === 'docs') logDocsOpened()
  }

  const handleJumpToLine = (line: number) => {
    setHighlightLine(line)
    if (isReview) {
      setPrMode('patch')
    }
    if (isPhone) {
      setMobileResultsOpen(false)
      setMobilePane('code')
    }
  }

  const handleToggleMark = (line: number) => {
    setMarks((prev) => {
      const next = togglePrMark(prev, line)
      saveMarks(question.slug, next)
      return next
    })
  }

  const handleChangeMarkClass = (line: number, bugClass: PrBugClassId) => {
    setMarks((prev) => {
      const next = updatePrMarkClass(prev, line, bugClass)
      saveMarks(question.slug, next)
      return next
    })
  }

  const handleRunLab = async () => {
    const res = await onRun(code)
    if (res && isReview) {
      if (marks.length > 0) {
        void api.event('pr_marks', buildPrMarksEventProps(question.slug, marks))
      }
      if (res.passed) {
        onQuestionRefresh?.()
      }
    }
    if (isPhone) {
      setMobileResultsOpen(true)
    }
  }

  const totalScenarios = lab.scenarios.length
  const passedScenarios = result?.passed_count ?? 0
  const unlockedLessons = result?.unlocked_lessons ?? []

  const prMatchSummary = useMemo(() => {
    if (!isReview || !progress.solved || !lab.bugs) return null
    return matchMarksToBugs(marks, lab.bugs)
  }, [isReview, lab.bugs, marks, progress.solved])

  const canRunCurrent = !hostedAuthEnabled && !running && (!isReview || canPatchOrRun(marks, progress.solved))

  const revealNextHint = () => {
    const nextCount = Math.min(content.hints.length, hintsShown + 1)
    setHintsShown(nextCount)
    void api.event('ladder_rung', { slug: question.slug.slice(0, 120), rung: `hint_${nextCount}` })
  }

  const revealSkeleton = () => {
    setSkeletonShown(true)
    void api.event('ladder_rung', { slug: question.slug.slice(0, 120), rung: 'skeleton' })
  }

  const revealSolution = () => {
    setSolutionShown(true)
    void api.event('ladder_rung', { slug: question.slug.slice(0, 120), rung: 'solution' })
  }

  const dsContainer = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null

  const leftPanelContent = (
    <Tabs.Root value={leftTab} onValueChange={handleLeftTabChange} className="lab-card lab-left-card">
      <Tabs.List className="lab-tabs" aria-label="Lab guide tabs">
        <Tabs.Trigger value="task" className="lab-tab">
          {isReview ? 'Review' : 'Task'}
        </Tabs.Trigger>
        {docsCard ? (
          <Tabs.Trigger value="docs" className="lab-tab">
            <BookOpen size={14} aria-hidden />
            <span>Docs</span>
          </Tabs.Trigger>
        ) : null}
        <Tabs.Trigger value="hints" className="lab-tab">
          <Lightbulb size={14} aria-hidden />
          <span>Hints</span>
          {hintsShown > 0 || skeletonShown || solutionShown ? (
            <span className="lab-tab-count">
              {(hintsShown > 0 ? 1 : 0) + (skeletonShown ? 1 : 0) + (solutionShown ? 1 : 0)}
            </span>
          ) : null}
        </Tabs.Trigger>
      </Tabs.List>

      <Tabs.Content value="task" className="lab-left-scroll">
        <div className="lab-task-body">
          <h2 className="lab-task-title">
            {isReview ? 'Review this pull request' : question.title}
          </h2>
          <p className="lab-task-lede">
            <InlineCodeText text={content.statement.clean} />
          </p>

          {isReview ? (
            <>
              <div className="lab-subhead-row">
                <h3 className="lab-subhead">Step 1: mark what looks wrong</h3>
                <span className="lab-subnote">{marks.length} of 5 marks</span>
              </div>
              <PrReviewMarksList
                marks={marks}
                onChangeClass={handleChangeMarkClass}
                onRemoveMark={handleToggleMark}
              />

              <h3 className="lab-subhead">Step 2: patch it</h3>
              <p className="lab-step-copy">
                Opens after your first mark. Marks never decide your result: only the checks do.
              </p>

              {progress.solved && lab.bugs && prMatchSummary ? (
                <div className="lab-bugs-revealed" role="status">
                  <p className="lab-bugs-summary">
                    You flagged {prMatchSummary.flaggedCount} of {prMatchSummary.totalBugs} planted{' '}
                    {prMatchSummary.totalBugs === 1 ? 'bug' : 'bugs'} before patching.
                  </p>
                  <ul className="lab-bugs-list">
                    {lab.bugs.map((bug) => (
                      <li key={`${bug.line}-${bug.label}`}>
                        <button
                          type="button"
                          className="lab-bug-line-link"
                          onClick={() => handleJumpToLine(bug.line)}
                        >
                          Line {bug.line}
                        </button>
                        <span>
                          <strong>{bug.label}</strong> — {bug.fails}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : (
            <>
              {content.statement.constraints.length > 0 ? (
                <>
                  <h3 className="lab-subhead">What must be true</h3>
                  <ul className="lab-constraints">
                    {content.statement.constraints.map((c, idx) => (
                      <li key={idx}>
                        <InlineCodeText text={c} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}

              <h3 className="lab-subhead">Scenarios ({totalScenarios})</h3>
              <ul className="lab-scenario-mini">
                {lab.scenarios.map((sc, idx) => {
                  const res = result?.results?.[idx]
                  const status = !result ? 'pending' : res?.passed ? 'pass' : 'fail'
                  return (
                    <li key={`${sc.name}-${idx}`} className={`lab-sc-row is-${status}`}>
                      <span className="lab-sc-ico" aria-hidden>
                        {status === 'pass' ? (
                          <CheckCircle2 size={15} />
                        ) : status === 'fail' ? (
                          <XCircle size={15} />
                        ) : (
                          <Circle size={15} />
                        )}
                      </span>
                      <span className="lab-sc-name">{sc.name}</span>
                      {sc.hidden ? <span className="lab-sc-tag">hidden</span> : null}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>

        <div className="lab-left-foot">
          <BookOpen size={14} aria-hidden />
          <span>
            {docsCard
              ? 'Docs stay closed until you open them. Try first.'
              : 'Use the checks below to narrow down the behaviour.'}
          </span>
        </div>
      </Tabs.Content>

      {docsCard ? (
        <Tabs.Content value="docs" className="lab-left-scroll">
          <div className="lab-task-body">
            <DocsCardBody card={docsCard} />
          </div>
        </Tabs.Content>
      ) : null}

      <Tabs.Content value="hints" className="lab-left-scroll">
        <div className="lab-task-body">
          <h2 className="lab-task-title">Help ladder</h2>
          <p className="lab-task-lede">
            Move down one step only when you are genuinely stuck. Checking docs first counts as independent work.
          </p>

          <div className="lab-ladder">
            <div className="lab-ladder-step">
              <div className="lab-ladder-head">
                <strong>1. Docs</strong>
                {docsCard ? (
                  <button type="button" className="lab-btn" onClick={handleOpenDocs}>
                    Open Docs
                  </button>
                ) : (
                  <span className="lab-subnote">No extra reference needed</span>
                )}
              </div>
              <p className="lab-step-copy">Look up the exact signature and common gotcha before taking a hint.</p>
            </div>

            <div className="lab-ladder-step">
              <div className="lab-ladder-head">
                <strong>2. Hint</strong>
                {hintsShown < content.hints.length ? (
                  <button type="button" className="lab-btn" onClick={revealNextHint}>
                    {hintsShown === 0 ? 'Show hint 1' : `Show hint ${hintsShown + 1}`}
                  </button>
                ) : null}
              </div>
              {hintsShown > 0 ? (
                <ol className="lab-hints-list">
                  {content.hints.slice(0, hintsShown).map((hint, idx) => (
                    <li key={idx}>{hint}</li>
                  ))}
                </ol>
              ) : (
                <p className="lab-step-copy">A short nudge pointing at the mechanism without writing code.</p>
              )}
            </div>

            <div className="lab-ladder-step">
              <div className="lab-ladder-head">
                <strong>3. Skeleton</strong>
                {!skeletonShown ? (
                  <button type="button" className="lab-btn" onClick={revealSkeleton}>
                    Show key idea
                  </button>
                ) : null}
              </div>
              {skeletonShown ? (
                <p className="lab-step-copy">{content.concept.key_insight}</p>
              ) : (
                <p className="lab-step-copy">Reveals the structural approach in plain English.</p>
              )}
            </div>

            <div className="lab-ladder-step">
              <div className="lab-ladder-head">
                <strong>4. Solution</strong>
                {!solutionShown ? (
                  <button type="button" className="lab-btn" onClick={revealSolution}>
                    Reveal solution
                  </button>
                ) : null}
              </div>
              {solutionShown ? (
                <pre className="lab-sol-pre" data-zone="night">
                  <code>{content.solution.code}</code>
                </pre>
              ) : (
                <p className="lab-step-copy">
                  Viewing the solution does not count as solving the lab; rewrite it yourself and run checks.
                </p>
              )}
            </div>
          </div>
        </div>
      </Tabs.Content>
    </Tabs.Root>
  )

  const editorPanel = isReview ? (
    <PrReviewView
      filename="app/main.py"
      baseCode={lab.base_code}
      starterCode={content.starter_code}
      patchCode={code}
      onPatchChange={onChangeCode}
      marks={marks}
      onToggleMark={handleToggleMark}
      onChangeMarkClass={handleChangeMarkClass}
      bugs={progress.solved ? lab.bugs : null}
      solved={progress.solved}
      running={running}
      canRun={!hostedAuthEnabled}
      highlightLine={highlightLine}
      mode={prMode}
      onModeChange={setPrMode}
      onRun={handleRunLab}
    />
  ) : (
    <SlotEditor
      value={code}
      starterCode={content.starter_code}
      onChange={onChangeCode}
      onRun={handleRunLab}
      running={running}
      disabled={hostedAuthEnabled}
      filename="app/main.py"
      scaffoldChanged={scaffoldChanged}
      onDismissNotice={() => setScaffoldChanged(false)}
      highlightLine={highlightLine}
      compact={isPhone}
    />
  )

  const resultsPanel = (
    <HttpResultPanel
      scenarios={lab.scenarios}
      result={result}
      running={running}
      error={runError}
      lessonHref={lessonHref}
      onJumpToLine={handleJumpToLine}
      onOpenDocs={docsCard ? handleOpenDocs : undefined}
    />
  )

  return (
    <div className="lab-workspace">
      <div className="lab-subbar">
        <span className="lab-chip">{lab.domain} · illustrative</span>
        {lessonHref ? (
          <Link to={lessonHref} className="lab-subbar-link">
            <ArrowLeft size={13} aria-hidden />
            <span>Back to lesson</span>
          </Link>
        ) : null}
        <span className="lab-spacer" />
        <span className="lab-ladder-cue">
          Help order: <b>Docs</b> → Hint → Skeleton → Solution
        </span>
        {docsCard && !isPhone ? (
          <DocsDrawer card={docsCard} onOpened={logDocsOpened} />
        ) : null}
      </div>

      {hostedAuthEnabled ? (
        <p className="lab-banner is-warn" role="status">
          <AlertTriangle size={15} aria-hidden />
          <span>Running labs requires the local app. You can inspect the code and draft changes here.</span>
        </p>
      ) : null}

      {unlockedLessons.length > 0 ? (
        <p className="lab-banner is-success" role="status">
          <Sparkles size={15} aria-hidden />
          <span>
            {unlockedLessons.length === 1 ? 'Lesson finished.' : `${unlockedLessons.length} lessons finished.`} Return to
            the track to continue.
          </span>
        </p>
      ) : null}

      {isPhone ? (
        <div className="lab-phone-shell">
          <div role="tablist" aria-label="Lab panes" className="lab-phone-seg">
            <button
              type="button"
              role="tab"
              aria-selected={mobilePane === 'task'}
              onClick={() => setMobilePane('task')}
            >
              {isReview ? 'Review' : 'Task'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePane === 'code'}
              onClick={() => setMobilePane('code')}
            >
              Code
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePane === 'results'}
              onClick={() => setMobilePane('results')}
            >
              Results {result ? `(${passedScenarios}/${totalScenarios})` : ''}
            </button>
          </div>

          <div className="lab-phone-body">
            {mobilePane === 'task' ? leftPanelContent : null}
            {mobilePane === 'code' ? editorPanel : null}
            {mobilePane === 'results' ? resultsPanel : null}
          </div>

          <div className="lab-phone-bar">
            {docsCard ? (
              <DocsDrawer
                card={docsCard}
                open={docsModalOpen}
                onOpenChange={setDocsModalOpen}
                onOpened={logDocsOpened}
                sheetOnPhone
              />
            ) : null}
            <button
              type="button"
              className="lab-btn"
              onClick={() => {
                setLeftTab('hints')
                setMobilePane('task')
              }}
            >
              <Lightbulb size={14} aria-hidden />
              <span>Hint</span>
            </button>
            <button
              type="button"
              className="lab-btn lab-btn-run lab-phone-run"
              disabled={!canRunCurrent}
              onClick={handleRunLab}
            >
              {running ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                  <span>Running…</span>
                </>
              ) : (
                <>
                  <Play size={14} aria-hidden />
                  <span>Run</span>
                </>
              )}
            </button>
          </div>

          <Dialog.Root open={mobileResultsOpen} onOpenChange={setMobileResultsOpen}>
            <Dialog.Portal container={dsContainer}>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
              <Dialog.Content
                aria-describedby={undefined}
                className="lab-results-sheet"
              >
                <div className="lab-docs-dialog-bar">
                  <Dialog.Title className="text-[15px] font-[650]">Check results</Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="lab-icon-close" aria-label="Close results">
                      <X size={18} aria-hidden />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="lab-results-sheet-scroll">{resultsPanel}</div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      ) : (
        <div className="lab-grid">
          <div className="lab-left-col">{leftPanelContent}</div>
          <div className="lab-right-col">
            <div className="lab-editor-col">{editorPanel}</div>
            <div className="lab-results-col">{resultsPanel}</div>
          </div>
        </div>
      )}
    </div>
  )
}
