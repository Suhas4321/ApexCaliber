import {
  CheckCircle2,
  Code2,
  Eye,
  FileText,
  Layers,
  Lightbulb,
  Lock,
  Sparkles,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { api } from '../../api/client'
import type { Progress, QuestionDetail, Trace } from '../../api/types'
import { precomputeTraceNarration } from '../../lib/narrator'
import { Button, ErrorNote, Markdown } from '../ui'
import VisualizerHost from '../visualizers/VisualizerHost'
import ProblemStatement from './ProblemStatement'
import SolutionLadder from './SolutionLadder'
import UserExecutionSnapshot from './UserExecutionSnapshot'

export type LeftAnchorView = 'spec' | 'trace' | 'solutions'
export type TraceTier = 'user' | 'reference'

export interface RunTraceMeta {
  passed: boolean
  passedCount: number
  totalCount: number
  target: string
  testIndex: number
  /** The traced test failed: what it should return and what your code returned (or the error). */
  failing?: { expected: string; actual: string }
}

interface PersistentVisualAnchorProps {
  question: QuestionDetail
  progress: Progress
  leftView: LeftAnchorView
  onChangeLeftView: (view: LeftAnchorView) => void
  traceTier: TraceTier
  onSelectTraceTier: (tier: TraceTier) => void
  userTrace: Trace | null
  userTracedCode: string
  runTraceMeta: RunTraceMeta | null
  compileErrorMessage?: string | null
  referenceTrace: Trace | null
  referenceLoading: boolean
  referenceError: string | null
  canUnlockReference: boolean
  insightUnlocked: boolean
  stepIndex: number
  playing: boolean
  speed: number
  onTogglePlay: () => void
  onStepForward: () => void
  onStepBackward: () => void
  onJumpFirst: () => void
  onJumpLast: () => void
  onSeek: (idx: number) => void
  onSpeedChange: (speed: number) => void
  onProgress: (p: Progress) => void
  onOpenInterviewGuide?: () => void
  onJumpToCodeStep?: () => void
  /** Estimated growth of your last passing main run (D3), shown as "yours vs ours". */
  yourEstimate?: string | null
}

export default function PersistentVisualAnchor({
  question,
  progress,
  leftView,
  onChangeLeftView,
  traceTier,
  onSelectTraceTier,
  userTrace,
  userTracedCode,
  runTraceMeta,
  compileErrorMessage,
  referenceTrace,
  referenceLoading,
  referenceError,
  canUnlockReference,
  insightUnlocked,
  stepIndex,
  playing,
  speed,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onJumpFirst,
  onJumpLast,
  onSeek,
  onSpeedChange,
  onProgress,
  onOpenInterviewGuide,
  onJumpToCodeStep,
  yourEstimate,
}: PersistentVisualAnchorProps) {
  const content = question.content!
  const [revealedHints, setRevealedHints] = useState(progress.hints_used)

  // The SQL runner's trace is a table pipeline (steps with a name and tables, no call frames); this player
  // steps through call frames, so it shows only traces that have them. Test results still show for SQL.
  const hasUserTrace = Boolean(userTrace && userTrace.steps.length > 0 && Array.isArray(userTrace.steps[0].frames))
  const refSteps = useMemo(() => referenceTrace?.steps ?? [], [referenceTrace])
  const safeRefIdx = Math.max(0, Math.min(stepIndex, Math.max(0, refSteps.length - 1)))

  const refNarrations = useMemo(
    () =>
      refSteps.length > 0
        ? precomputeTraceNarration(
            refSteps,
            referenceTrace?.line_info,
            content.viz,
            question.visualizer,
          )
        : [],
    [refSteps, referenceTrace?.line_info, content.viz, question.visualizer],
  )

  const currentRefStep = refSteps[safeRefIdx] ?? {
    event: 'call' as const,
    line: 1,
    func: content.function.name,
    depth: 0,
    frames: [],
    heap: {},
  }
  const currentRefNarration = refNarrations[safeRefIdx]

  const revealNextHint = async () => {
    const next = Math.min(content.hints.length, revealedHints + 1)
    setRevealedHints(next)
    try {
      const updated = await api.patchProgress(question.slug, { hints_used: next })
      onProgress(updated)
    } catch {
      /* ignore local increment network failure */
    }
  }

  const traceTabLocked = !hasUserTrace && !canUnlockReference

  return (
    <aside
      aria-label="Problem specification and runtime trace"
      className="flex h-full min-h-0 flex-col bg-panel border-r border-line"
    >
      {/* Left Anchor Header Strip: Flat Underline Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-4 shrink-0">
        <div className="flex items-center gap-5" role="tablist" aria-label="Reference and trace views">
          <button
            type="button"
            role="tab"
            aria-selected={leftView === 'spec'}
            onClick={() => onChangeLeftView('spec')}
            className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[38px] border-b-2 -mb-px px-1 py-2 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              leftView === 'spec'
                ? 'border-[var(--study-accent)] text-chalk font-semibold'
                : 'border-transparent text-muted font-medium hover:text-chalk'
            }`}
          >
            <FileText size={13} aria-hidden="true" />
            <span>Problem</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={leftView === 'trace'}
            onClick={() => onChangeLeftView('trace')}
            className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[38px] border-b-2 -mb-px px-1 py-2 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              leftView === 'trace'
                ? 'border-[var(--study-accent)] text-chalk font-semibold'
                : 'border-transparent text-muted font-medium hover:text-chalk'
            }`}
          >
            {traceTabLocked ? (
              <Lock size={12} aria-hidden="true" />
            ) : (
              <Eye size={13} aria-hidden="true" />
            )}
            <span>Trace</span>
          </button>

          {(content.ladder?.length ?? 0) > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={leftView === 'solutions'}
              onClick={() => onChangeLeftView('solutions')}
              className={`inline-flex items-center gap-1.5 min-h-[44px] md:min-h-[38px] border-b-2 -mb-px px-1 py-2 text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                leftView === 'solutions'
                  ? 'border-[var(--study-accent)] text-chalk font-semibold'
                  : 'border-transparent text-muted font-medium hover:text-chalk'
              }`}
            >
              {progress.solved ? <Layers size={13} aria-hidden="true" /> : <Lock size={11} aria-hidden="true" />}
              <span>Solutions</span>
            </button>
          )}
        </div>

        {/* Status Indicator (No noisy pill border at rest) */}
        {runTraceMeta && leftView === 'trace' && traceTier === 'user' ? (
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-xs ${
              runTraceMeta.passed ? 'text-emerald' : 'text-amber'
            }`}
          >
            {runTraceMeta.passed ? (
              <CheckCircle2 size={12} aria-hidden="true" />
            ) : null}
            <span>
              {runTraceMeta.target === 'main' ? 'Main' : 'Drill'} · Test {runTraceMeta.testIndex + 1} ·{' '}
              {runTraceMeta.passedCount}/{runTraceMeta.totalCount}
            </span>
          </span>
        ) : traceTabLocked && leftView !== 'solutions' ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-faint">
            <Lock size={11} aria-hidden="true" />
            <span>Run code to unlock</span>
          </span>
        ) : null}
      </div>

      {leftView === 'solutions' && (
        <div role="tabpanel" className="flex-1 min-h-0 overflow-y-auto">
          <SolutionLadder content={content} solved={progress.solved} canOpenEarly={canUnlockReference} yourEstimate={yourEstimate} />
        </div>
      )}

      {/* Tab 1: Problem Spec (Default) + Progressive Hints */}
      {leftView === 'spec' && (
        <div role="tabpanel" className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6 space-y-6">
          <ProblemStatement content={content} />

          {/* Hints */}
          <section aria-label="Hints" className="border-t border-line pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-muted">
                <Lightbulb size={13} aria-hidden="true" />
                Hints ({revealedHints}/{content.hints.length})
              </span>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                {revealedHints < content.hints.length && (
                  <button
                    type="button"
                    onClick={revealNextHint}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center font-medium text-[var(--study-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    Reveal Hint {revealedHints + 1}
                  </button>
                )}
              </div>
            </div>

            {content.hints.slice(0, revealedHints).map((hint, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-amber/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-chalk"
              >
                <strong className="mb-1 block font-mono uppercase tracking-wider text-amber">
                  Hint {idx + 1}
                </strong>
                <Markdown>{hint}</Markdown>
              </div>
            ))}

            {onOpenInterviewGuide && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/80 pt-4 text-xs">
                <div>
                  <strong className="font-medium text-chalk">Interview Rehearsal</strong>
                  <span className="ml-2 text-muted">
                    Clarifying prompts, spoken script &amp; proof.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenInterviewGuide}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center font-medium text-[var(--study-accent)] hover:underline shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                >
                  Interview Playbook →
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 2: 2-Tier Runtime Trace (Dark Code Zone) */}
      {leftView === 'trace' && (
        <div
          role="tabpanel"
          data-zone="night"
          className="flex flex-1 min-h-0 flex-col bg-void text-chalk overflow-hidden"
        >
          {/* Tier Switcher Bar */}
          {(hasUserTrace || canUnlockReference) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2 shrink-0">
              <div className="flex items-center gap-1" role="group" aria-label="Trace mode">
                <button
                  type="button"
                  disabled={!hasUserTrace}
                  onClick={() => onSelectTraceTier('user')}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    traceTier === 'user'
                      ? 'border-[var(--study-accent)]/45 bg-[var(--study-accent)]/12 text-chalk'
                      : 'border-line bg-panel-2 text-muted hover:text-chalk disabled:opacity-45 disabled:cursor-not-allowed'
                  }`}
                >
                  <Code2 size={13} aria-hidden="true" />
                  <span>Your Execution</span>
                </button>

                <button
                  type="button"
                  disabled={!canUnlockReference}
                  onClick={() => onSelectTraceTier('reference')}
                  title={
                    canUnlockReference
                      ? 'Inspect the reference solution animation'
                      : 'Unlocks after solving or 2+ failed main attempts'
                  }
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    traceTier === 'reference'
                      ? 'border-[var(--study-accent)]/45 bg-[var(--study-accent)]/12 text-chalk'
                      : canUnlockReference
                        ? 'border-line bg-panel-2 text-muted hover:text-chalk'
                        : 'border-line bg-transparent text-faint cursor-not-allowed opacity-60'
                  }`}
                >
                  {canUnlockReference ? (
                    <Sparkles size={13} aria-hidden="true" />
                  ) : (
                    <Lock size={12} aria-hidden="true" />
                  )}
                  <span>Reference Walkthrough</span>
                </button>
              </div>
            </div>
          )}

          {traceTier === 'user' && runTraceMeta?.failing && (
            <p className="shrink-0 border-b border-line bg-panel px-3 py-2 font-mono text-xs leading-relaxed">
              <span className="font-sans text-muted">Test {runTraceMeta.testIndex + 1} · expected </span>
              <span className="text-chalk">{runTraceMeta.failing.expected}</span>
              <span className="font-sans text-muted"> · yours </span>
              <span className="text-amber">{runTraceMeta.failing.actual}</span>
              <span className="block font-sans text-muted">Step through to find the first line where your values stop matching the idea.</span>
            </p>
          )}

          {/* Tier Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
            {traceTier === 'user' ? (
              hasUserTrace && userTrace ? (
                <UserExecutionSnapshot
                  code={userTracedCode}
                  steps={userTrace.steps}
                  lineInfo={userTrace.line_info}
                  truncated={userTrace.truncated}
                  traceError={userTrace.error}
                  stepIndex={stepIndex}
                  playing={playing}
                  speed={speed}
                  onTogglePlay={onTogglePlay}
                  onStepForward={onStepForward}
                  onStepBackward={onStepBackward}
                  onJumpFirst={onJumpFirst}
                  onJumpLast={onJumpLast}
                  onSeek={onSeek}
                  onSpeedChange={onSpeedChange}
                  kind={question.visualizer}
                  laneLabels={userTrace.lane_labels}
                  output={userTrace.output}
                  stopped={userTrace.stopped}
                />
              ) : (
                <div className="mx-auto max-w-[56ch] rounded-2xl border border-line bg-panel p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-panel-2 text-muted">
                      <Lock size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="font-plate text-sm font-semibold text-chalk">
                        Execution Trace Waits for Your Run
                      </h3>
                      <p className="text-xs text-muted">
                        We keep the reference solution hidden so you build real intuition first.
                      </p>
                    </div>
                  </div>

                  {compileErrorMessage ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-crimson/40 bg-crimson/10 p-3 text-xs leading-relaxed text-chalk"
                    >
                      Your last run hit a syntax/compile error before Python could step through lines. Check the 3-line Diagnosis Card in Test Result, fix it, and Run again.
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed text-muted">
                      Write code in <strong className="text-chalk">Step 2 (Building Blocks)</strong> or <strong className="text-chalk">Step 4 (Full Code)</strong> and click <strong className="text-chalk">Run</strong>. Every variable and call frame from your exact code will appear right here (capped safely at 200 steps).
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {onJumpToCodeStep && (
                      <Button
                        variant="outline"
                        className="min-h-[38px] px-3 text-xs"
                        onClick={onJumpToCodeStep}
                      >
                        Go to Code Editor
                      </Button>
                    )}
                    {canUnlockReference && (
                      <Button
                        variant="primary"
                        className="min-h-[38px] px-3 text-xs"
                        onClick={() => onSelectTraceTier('reference')}
                      >
                        <Sparkles size={13} aria-hidden="true" />
                        <span>Compare with Reference Walkthrough</span>
                      </Button>
                    )}
                  </div>
                </div>
              )
            ) : referenceLoading ? (
              <div className="rounded-xl border border-line bg-panel p-6 text-sm text-muted" role="status">
                Loading reference execution walkthrough…
              </div>
            ) : referenceError ? (
              <ErrorNote message={referenceError} />
            ) : referenceTrace && refSteps.length > 0 ? (
              <div className="stage min-h-full p-2">
                <VisualizerHost
                  kind={question.visualizer}
                  title={
                    insightUnlocked
                      ? content.viz?.title || `${question.title} · Reference Walkthrough`
                      : `${question.title} · Walkthrough`
                  }
                  timeComplexity={
                    insightUnlocked
                      ? content.viz?.complexity?.time || content.solution.time.split(' — ')[0]
                      : undefined
                  }
                  spaceComplexity={
                    insightUnlocked
                      ? content.viz?.complexity?.space || content.solution.space.split(' — ')[0]
                      : undefined
                  }
                  step={currentRefStep}
                  prev={safeRefIdx > 0 ? refSteps[safeRefIdx - 1] : undefined}
                  steps={refSteps}
                  index={safeRefIdx}
                  config={content.viz || {}}
                  code={content.solution.code}
                  narration={currentRefNarration}
                  caption={currentRefNarration?.caption || currentRefStep.description}
                  why={currentRefNarration?.why}
                  comparisons={currentRefNarration?.counters.comparisons}
                  swaps={currentRefNarration?.counters.swaps}
                  writes={currentRefNarration?.counters.writes}
                  playing={playing}
                  onTogglePlay={onTogglePlay}
                  onStepForward={onStepForward}
                  onStepBackward={onStepBackward}
                  onJumpFirst={onJumpFirst}
                  onJumpLast={onJumpLast}
                  onSeek={onSeek}
                  speed={speed}
                  onSpeedChange={onSpeedChange}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-panel p-5 text-sm text-muted">
                No reference trace available for this item.
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}
