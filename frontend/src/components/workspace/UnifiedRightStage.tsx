import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import type { Progress, QuestionDetail, Quiz } from '../../api/types'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'
import { QUESTION_STORY_SEEDS } from '../../lib/storySeeds'
import { Markdown } from '../ui'
import InlineCodeText from '../ui/InlineCodeText'
import StoryDeck from '../ui/StoryDeck'
import WorkspaceStepper from './WorkspaceStepper'

interface CheckpointChoice {
  id: string
  label: string
  isCorrect: boolean
  explanation?: string
}

interface CheckpointQuestion {
  title: string
  prompt: string
  choices: CheckpointChoice[]
  revealedExplanation: string
}

function buildCheckpointQuestion(question: QuestionDetail): CheckpointQuestion | null {
  const content = question.content
  if (!content) return null

  const journeyStage = content.journey?.[0]
  if (journeyStage?.prediction && journeyStage.prediction.choices.length > 0) {
    return {
      title: journeyStage.title.replace(/^Transfer Challenge:\s*/, ''),
      prompt: journeyStage.prediction.prompt,
      choices: journeyStage.prediction.choices.map((choice) => ({
        id: choice.id,
        label: choice.label,
        isCorrect: Boolean(choice.is_correct),
        explanation: choice.explanation,
      })),
      revealedExplanation: journeyStage.prediction.revealed_explanation,
    }
  }

  const fallbackQuiz: Quiz | undefined = content.pattern_quiz || content.constraint_quiz
  if (!fallbackQuiz) return null

  return {
    title: 'Quick Dry-Run Check',
    prompt: fallbackQuiz.prompt,
    choices: fallbackQuiz.options.map((label, idx) => ({
      id: String(idx),
      label,
      isCorrect: idx === fallbackQuiz.answer,
    })),
    revealedExplanation: fallbackQuiz.explanation,
  }
}

interface UnifiedRightStageProps {
  question: QuestionDetail
  progress: Progress
  steps: VisibleStepMeta[]
  workspaceStep: 2 | 3 | 4
  step1Cleared: boolean
  freeAccess: boolean
  hasDrills: boolean
  activeTarget: string
  onSelectTarget: (target: string) => void
  onSelectStep: (step: WorkspaceStep) => void
  onSkipDrills: () => void
  onUnlockCodeStep: (passedQuiz: boolean) => void
  children: ReactNode
}

export default function UnifiedRightStage({
  question,
  progress,
  steps,
  workspaceStep,
  step1Cleared,
  freeAccess,
  hasDrills,
  activeTarget,
  onSelectTarget,
  onSelectStep,
  onSkipDrills,
  onUnlockCodeStep,
  children,
}: UnifiedRightStageProps) {
  const content = question.content!
  const drills = content.drills ?? []

  const [pickedChoiceId, setPickedChoiceId] = useState<string | null>(null)
  const [extraQuizPicked, setExtraQuizPicked] = useState<number | null>(null)
  const [showDrillHint, setShowDrillHint] = useState(false)

  const checkpoint = useMemo(() => buildCheckpointQuestion(question), [question])
  const secondaryQuiz =
    content.journey?.[0]?.prediction && content.pattern_quiz ? content.pattern_quiz : null

  const selectedChoice = checkpoint?.choices.find((c) => c.id === pickedChoiceId) ?? null
  const isChoiceCorrect = Boolean(selectedChoice?.isCorrect)
  const canProceedToCode = pickedChoiceId !== null || progress.quiz_passed || progress.solved || freeAccess

  const timeComplexity = content.viz?.complexity?.time || content.solution.time.split(' — ')[0]
  const spaceComplexity = content.viz?.complexity?.space || content.solution.space.split(' — ')[0]

  const productionStories =
    content.stories && content.stories.length > 0
      ? content.stories
      : QUESTION_STORY_SEEDS[question.slug]

  // Active drill index when Step 2 is open
  const rawDrillIdx = activeTarget.startsWith('drill:') ? Number(activeTarget.split(':')[1]) : 0
  const activeDrillIdx = Number.isInteger(rawDrillIdx) && rawDrillIdx >= 0 && rawDrillIdx < drills.length ? rawDrillIdx : 0
  const currentDrill = drills[activeDrillIdx]

  return (
    <section
      aria-label="Guided workspace"
      className="flex h-full min-h-0 flex-col bg-void text-chalk"
    >
      <WorkspaceStepper
        steps={steps}
        currentStep={workspaceStep}
        step1Cleared={step1Cleared}
        freeAccess={freeAccess}
        drillsDoneCount={progress.drills_passed.length}
        totalDrillsCount={drills.length}
        onSelectStep={onSelectStep}
      />

      {/* STEP 2: Inline Spoiler-Free Building-Block Micro-Drills */}
      {workspaceStep === 2 && currentDrill && (
        <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
          <div className="shrink-0 border-b border-line bg-panel px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Building block drills">
                {drills.map((d, idx) => {
                  const passed = progress.drills_passed.includes(idx)
                  const active = idx === activeDrillIdx
                  return (
                    <button
                      key={d.title}
                      type="button"
                      onClick={() => {
                        setShowDrillHint(false)
                        onSelectTarget(`drill:${idx}`)
                      }}
                      className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                        active
                          ? 'border-[var(--study-accent)]/50 bg-[var(--study-accent)]/12 text-chalk font-semibold'
                          : 'border-line bg-panel-2 text-muted hover:text-chalk'
                      }`}
                    >
                      {passed ? (
                        <CheckCircle2 size={12} className="text-emerald" aria-hidden="true" />
                      ) : (
                        <FlaskConical size={12} aria-hidden="true" />
                      )}
                      <span>Block {idx + 1}</span>
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                {currentDrill.hint && (
                  <button
                    type="button"
                    aria-expanded={showDrillHint}
                    onClick={() => setShowDrillHint((v) => !v)}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md border border-line bg-panel-2 px-2 py-0.5 text-xs text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <HelpCircle size={12} aria-hidden="true" />
                    <span>{showDrillHint ? 'Hide Hint' : 'Hint'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipDrills}
                  className="min-h-[44px] sm:min-h-[32px] rounded-md px-2 py-0.5 text-xs font-medium text-muted hover:text-chalk hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                >
                  Skip drills →
                </button>
              </div>
            </div>

            <div className="max-w-[72ch] space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-plate text-sm font-semibold text-chalk">{currentDrill.title}</h2>
                <span className="font-mono text-xs text-amber">
                  <InlineCodeText text={currentDrill.goal} />
                </span>
              </div>
              <div className="max-h-24 overflow-y-auto text-xs leading-relaxed text-muted pr-1">
                <Markdown>{currentDrill.instructions}</Markdown>
              </div>
              {showDrillHint && currentDrill.hint && (
                <div className="rounded-lg border border-amber/30 bg-amber/[0.06] px-3 py-1.5 text-xs text-chalk">
                  <strong className="text-amber">Hint: </strong>
                  <InlineCodeText text={currentDrill.hint} />
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col">{children}</div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line bg-panel px-4 py-2.5">
            <button
              type="button"
              onClick={() => onSelectStep(1)}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <ArrowLeft size={13} aria-hidden="true" />
              <span>Problem &amp; Limit</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectStep(3)}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg bg-action px-4 py-1.5 text-xs font-semibold text-[var(--study-on-accent)] hover:bg-action-hi active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <span>Continue to Core Trick</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </footer>
        </div>
      )}

      {/* STEP 3: Core Trick + Production Stories + Quick Dry-Run Check */}
      {workspaceStep === 3 && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-7">
          <div className="mx-auto max-w-[70ch] space-y-5">
            <section className="rounded-2xl border border-[var(--study-accent)]/35 bg-panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={15} className="text-[var(--study-accent)]" aria-hidden="true" />
                  <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--study-accent)]">
                    The Core Trick
                  </h2>
                </div>
                <span className="font-mono text-xs text-muted">
                  Target: {timeComplexity} · {spaceComplexity}
                </span>
              </div>

              <div className="text-sm sm:text-base leading-relaxed text-chalk">
                <Markdown>{content.concept.key_insight}</Markdown>
              </div>

              {question.patterns.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
                  <span className="font-mono text-xs text-faint">Pattern Tools:</span>
                  {question.patterns.slice(0, 3).map((pattern) => (
                    <span
                      key={pattern}
                      className="rounded-md border border-[var(--study-accent)]/30 bg-[var(--study-accent)]/10 px-2.5 py-0.5 font-mono text-xs text-[var(--study-accent)]"
                    >
                      {pattern}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <StoryDeck
              key={question.slug}
              title="Where This Pattern Lives in Real Systems"
              stories={productionStories}
            />

            {checkpoint && (
              <section className="rounded-2xl border border-line bg-panel p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="font-mono text-xs uppercase tracking-wider text-faint">
                    Quick Dry-Run Check
                  </span>
                  <div className="text-base font-medium leading-relaxed text-chalk">
                    <Markdown>{checkpoint.prompt}</Markdown>
                  </div>
                </div>

                <div className="space-y-2" role="radiogroup" aria-label="Dry-run prediction">
                  {checkpoint.choices.map((choice, idx) => {
                    const isPicked = pickedChoiceId === choice.id
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        role="radio"
                        aria-checked={isPicked}
                        onClick={() => setPickedChoiceId(choice.id)}
                        className={`flex w-full min-h-[46px] items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                          isPicked
                            ? choice.isCorrect
                              ? 'border-[var(--study-accent)] bg-[var(--study-accent)]/10 text-chalk'
                              : 'border-crimson/70 bg-crimson/10 text-chalk'
                            : 'border-line bg-panel-2 text-muted hover:border-line-strong hover:text-chalk'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs ${
                            isPicked && choice.isCorrect
                              ? 'border-[var(--study-accent)] bg-[var(--study-accent)] text-[var(--study-on-accent)] font-bold'
                              : isPicked && !choice.isCorrect
                                ? 'border-crimson bg-crimson text-white font-bold'
                                : 'border-line-strong text-faint'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1 leading-relaxed">{choice.label}</span>
                        {isPicked && choice.isCorrect && (
                          <CheckCircle2
                            size={18}
                            className="mt-0.5 shrink-0 text-[var(--study-accent)]"
                            aria-hidden="true"
                          />
                        )}
                        {isPicked && !choice.isCorrect && (
                          <XCircle
                            size={18}
                            className="mt-0.5 shrink-0 text-crimson"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    )
                  })}
                </div>

                {selectedChoice && (
                  <div
                    role="status"
                    className={`rounded-xl border p-4 text-sm leading-relaxed space-y-2 ${
                      isChoiceCorrect
                        ? 'border-[var(--study-accent)]/40 bg-[var(--study-accent)]/[0.06] text-chalk'
                        : 'border-amber/40 bg-amber/[0.06] text-chalk'
                    }`}
                  >
                    <strong
                      className={`block font-mono text-xs uppercase tracking-wider ${
                        isChoiceCorrect ? 'text-[var(--study-accent)]' : 'text-amber'
                      }`}
                    >
                      {isChoiceCorrect ? 'Confirmed' : 'Inspect the Distinction'}
                    </strong>
                    {selectedChoice.explanation && <Markdown>{selectedChoice.explanation}</Markdown>}
                    {checkpoint.revealedExplanation &&
                      checkpoint.revealedExplanation !== selectedChoice.explanation && (
                        <div className="text-xs text-muted pt-1">
                          <Markdown>{checkpoint.revealedExplanation}</Markdown>
                        </div>
                      )}
                  </div>
                )}
              </section>
            )}

            {secondaryQuiz && (
              <details className="rounded-xl border border-line bg-panel px-5 py-3.5 text-sm">
                <summary className="cursor-pointer font-medium text-chalk select-none">
                  Optional Pattern Recognition Check
                </summary>
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-muted">
                    <InlineCodeText text={secondaryQuiz.prompt} />
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {secondaryQuiz.options.map((opt, idx) => {
                      const picked = extraQuizPicked === idx
                      const right = picked && idx === secondaryQuiz.answer
                      const wrong = picked && idx !== secondaryQuiz.answer
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setExtraQuizPicked(idx)}
                          className={`min-h-[44px] rounded-lg border px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--study-accent)] ${
                            right
                              ? 'border-[var(--study-accent)] bg-[var(--study-accent)]/10 text-chalk'
                              : wrong
                                ? 'border-crimson bg-crimson/10 text-chalk'
                                : 'border-line bg-panel-2 text-muted hover:text-chalk'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {extraQuizPicked !== null && (
                    <p className="text-xs text-muted">
                      <InlineCodeText text={secondaryQuiz.explanation} />
                    </p>
                  )}
                </div>
              </details>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => onSelectStep(hasDrills ? 2 : 1)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{hasDrills ? 'Back to Building Blocks' : 'Back to Problem'}</span>
              </button>

              <button
                type="button"
                disabled={!canProceedToCode}
                onClick={() => onUnlockCodeStep(isChoiceCorrect)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-transform duration-150 hover:bg-action-hi active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                <span>Write Full Code</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* STEP 4: Write Full Code & Verify */}
      {workspaceStep === 4 && <div className="flex-1 min-h-0 flex flex-col">{children}</div>}
    </section>
  )
}
