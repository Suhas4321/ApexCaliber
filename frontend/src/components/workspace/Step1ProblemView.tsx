import { ArrowRight, CheckCircle2, Flame, XCircle } from 'lucide-react'
import { useState } from 'react'
import type { Progress, QuestionDetail } from '../../api/types'
import { resolveConstraintExplanation } from '../../features/workspace/constraintExplainer'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'
import { Markdown } from '../ui'
import { ConstraintPill } from '../ui/ConstraintPopover'
import WorkspaceStepper from './WorkspaceStepper'

interface Step1ProblemViewProps {
  question: QuestionDetail
  progress: Progress
  steps: VisibleStepMeta[]
  step1Cleared: boolean
  freeAccess: boolean
  hasDrills: boolean
  onSelectStep: (step: WorkspaceStep) => void
  onCompleteStep1: () => void
  onJumpToCode: () => void
}

export default function Step1ProblemView({
  question,
  progress,
  steps,
  step1Cleared,
  freeAccess,
  hasDrills,
  onSelectStep,
  onCompleteStep1,
  onJumpToCode,
}: Step1ProblemViewProps) {
  const content = question.content!
  const [showRealWorldStory, setShowRealWorldStory] = useState(false)
  const [pickedOption, setPickedOption] = useState<number | null>(null)
  const [naiveRevealed, setNaiveRevealed] = useState(step1Cleared || freeAccess)

  const firstExample = content.statement.examples?.[0]
  const constraintQuiz = content.constraint_quiz
  const hasQuiz = Boolean(constraintQuiz && constraintQuiz.options?.length > 0)
  const isQuizSolved = pickedOption !== null
  const isGateDone = step1Cleared || freeAccess || naiveRevealed || isQuizSolved

  const hasScaleHint = content.statement.constraints.some(
    (c, idx) => resolveConstraintExplanation(c, content.complexity_story, idx) !== null,
  )

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-void">
      <WorkspaceStepper
        steps={steps}
        currentStep={1}
        step1Cleared={isGateDone}
        freeAccess={freeAccess}
        drillsDoneCount={progress.drills_passed.length}
        totalDrillsCount={content.drills?.length ?? 0}
        onSelectStep={onSelectStep}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto w-full max-w-[72ch] space-y-5">
          {/* Primary Reading Surface Card */}
          <section className="rounded-2xl border border-line bg-panel p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="block font-mono text-xs uppercase tracking-wider text-faint">
                  Step 1 · Read &amp; Size the Limit
                </span>
                <h2 className="font-plate text-xl sm:text-2xl font-semibold tracking-tight text-chalk">
                  {question.title}
                </h2>
              </div>

              {content.statement.oa_story && content.statement.clean && (
                <button
                  type="button"
                  aria-expanded={showRealWorldStory}
                  onClick={() => setShowRealWorldStory((v) => !v)}
                  className="min-h-[44px] sm:min-h-[36px] shrink-0 rounded-lg border border-line bg-panel-2 px-3 py-1.5 font-mono text-xs text-muted hover:text-chalk hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                >
                  {showRealWorldStory ? 'Hide Real-World Story' : 'View Real-World Story'}
                </button>
              )}
            </div>

            <div className="text-base leading-relaxed text-chalk">
              <Markdown>{content.statement.clean || content.statement.oa_story}</Markdown>
            </div>

            {showRealWorldStory && content.statement.oa_story && content.statement.clean && (
              <div className="rounded-xl border border-line bg-panel-2 p-4 space-y-2">
                <span className="block font-mono text-xs uppercase tracking-wider text-faint">
                  Real-World Production Scenario
                </span>
                <div className="text-sm leading-relaxed text-muted">
                  <Markdown>{content.statement.oa_story}</Markdown>
                </div>
              </div>
            )}

            {firstExample && (
              <div className="rounded-xl border border-line bg-panel-2 px-4 py-3 font-mono text-xs space-y-1.5 overflow-x-auto">
                <div className="break-words">
                  <span className="text-faint">Input: </span>
                  <span className="text-chalk">{firstExample.input}</span>
                </div>
                <div className="break-words">
                  <span className="text-faint">Output: </span>
                  <span className="font-semibold text-[var(--study-accent)]">
                    {firstExample.output}
                  </span>
                </div>
                {firstExample.explanation && (
                  <p className="font-sans text-xs text-muted pt-1 leading-relaxed">
                    {firstExample.explanation}
                  </p>
                )}
              </div>
            )}

            {content.statement.constraints.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-faint">Scale Limits:</span>
                  {content.statement.constraints.map((constraint, idx) => (
                    <ConstraintPill
                      key={constraint}
                      constraint={constraint}
                      complexityStory={content.complexity_story}
                      constraintIndex={idx}
                    />
                  ))}
                </div>
                {hasScaleHint && (
                  <p className="text-xs text-faint">
                    Click a highlighted scale pill above to see how that input size behaves in Python.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Interactive Gate: Why Naive Code Freezes (Zero Solution Spoilers) */}
          <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame size={15} className="text-amber shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber">
                  Why Naive Code Freezes
                </span>
              </div>
              {isGateDone && content.concept.brute_force_complexity && (
                <code className="rounded-md border border-amber/30 bg-amber/10 px-2.5 py-0.5 font-mono text-xs text-amber">
                  {content.concept.brute_force_complexity.split(' — ')[0]}
                </code>
              )}
            </div>

            {hasQuiz ? (
              <div className="space-y-3">
                <div className="text-sm font-medium leading-relaxed text-chalk">
                  <Markdown>{constraintQuiz.prompt}</Markdown>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Speed budget check"
                  className="grid gap-2 sm:grid-cols-2"
                >
                  {constraintQuiz.options.map((opt, idx) => {
                    const isPicked = pickedOption === idx
                    const isCorrect = idx === constraintQuiz.answer
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="radio"
                        aria-checked={isPicked}
                        onClick={() => {
                          setPickedOption(idx)
                          setNaiveRevealed(true)
                        }}
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                          isPicked
                            ? isCorrect
                              ? 'border-[var(--study-accent)] bg-[var(--study-accent)]/12 text-chalk'
                              : 'border-crimson/70 bg-crimson/10 text-chalk'
                            : 'border-line bg-panel-2 text-muted hover:border-line-strong hover:text-chalk'
                        }`}
                      >
                        <span>{opt}</span>
                        {isPicked && isCorrect && (
                          <CheckCircle2
                            size={15}
                            className="shrink-0 text-[var(--study-accent)]"
                            aria-hidden="true"
                          />
                        )}
                        {isPicked && !isCorrect && (
                          <XCircle size={15} className="shrink-0 text-crimson" aria-hidden="true" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-chalk">
                  Before touching code, check why writing the first straightforward brute-force approach gets too slow on real scale.
                </p>
                {!isGateDone && (
                  <button
                    type="button"
                    onClick={() => setNaiveRevealed(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-amber/40 bg-amber/10 px-4 py-2 text-xs font-semibold text-amber hover:bg-amber/15 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <span>See Why Naive Code Stalls</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {isGateDone && (
              <div
                role="status"
                className="rounded-xl border border-amber/30 bg-panel-2 p-4 space-y-2 text-sm leading-relaxed"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-mono text-xs uppercase tracking-wider text-amber">
                    {hasQuiz && pickedOption === constraintQuiz.answer
                      ? 'Speed Target Confirmed · Why Brute Force Stalls'
                      : 'Why Brute Force Stalls'}
                  </strong>
                </div>
                <div className="text-muted">
                  <Markdown>{content.concept.brute_force}</Markdown>
                </div>
                {content.concept.brute_force_complexity && (
                  <p className="font-mono text-xs text-faint">
                    {content.concept.brute_force_complexity}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Footer Progression Controls */}
          <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {freeAccess ? (
              <button
                type="button"
                onClick={onJumpToCode}
                className="min-h-[44px] rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-muted hover:text-chalk hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                Jump to Full Code Editor
              </button>
            ) : (
              <span className="text-xs text-muted">
                {isGateDone
                  ? 'Ready — next we practice the small building moves before writing full code.'
                  : 'Complete the speed check above to open the workspace.'}
              </span>
            )}

            <button
              type="button"
              disabled={!isGateDone}
              onClick={onCompleteStep1}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-transform duration-150 hover:bg-action-hi active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <span>
                {hasDrills ? 'Continue to Building Blocks' : 'Continue to Core Trick'}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </footer>
        </div>
      </div>
    </div>
  )
}
