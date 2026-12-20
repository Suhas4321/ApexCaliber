import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  XCircle,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import type { Progress, QuestionDetail, Quiz } from '../../api/types'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'
import { QUESTION_STORY_SEEDS, deckProvenanceBadge } from '../../lib/storySeeds'
import { haptic } from '../../lib/haptics'
import { Markdown } from '../ui'
import InlineCodeText from '../ui/InlineCodeText'
import StoryHand from './StoryHand'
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
  const [costPicked, setCostPicked] = useState<number | null>(null)
  // Questions with a step 1 speed check ask the exact time/space target here, after the trick (06_DSA_UPGRADE § 5.4).
  const costQuiz = content.speed_check && content.pattern_quiz && content.constraint_quiz?.options?.length ? content.constraint_quiz : null
  const [showDrillHint, setShowDrillHint] = useState(false)
  const [beatBySlug, setBeatBySlug] = useState<Record<string, 'trick' | 'check'>>({})

  const checkpoint = useMemo(() => buildCheckpointQuestion(question), [question])
  const secondaryQuiz =
    content.journey?.[0]?.prediction && content.pattern_quiz ? content.pattern_quiz : null

  const activeBeat = checkpoint ? (beatBySlug[question.slug] ?? 'trick') : 'trick'
  const setStep3Beat = (beat: 'trick' | 'check') =>
    setBeatBySlug((prev) => ({ ...prev, [question.slug]: beat }))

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
          <div className="shrink-0 border-b border-line bg-panel px-4 pt-2 pb-3 sm:px-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line">
              <div className="flex flex-wrap items-center gap-4" role="group" aria-label="Building block drills">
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
                      className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 border-b-2 -mb-px px-1 py-1.5 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                        active
                          ? 'border-[var(--study-accent)] text-chalk font-semibold'
                          : 'border-transparent text-muted hover:text-chalk'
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

              <div className="flex items-center gap-3 pb-1">
                {currentDrill.hint && (
                  <button
                    type="button"
                    aria-expanded={showDrillHint}
                    onClick={() => setShowDrillHint((v) => !v)}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 px-1.5 py-0.5 text-xs text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <HelpCircle size={12} aria-hidden="true" />
                    <span>{showDrillHint ? 'Hide Hint' : 'Hint'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipDrills}
                  className="min-h-[44px] sm:min-h-[32px] px-1.5 py-0.5 text-xs font-medium text-muted hover:text-chalk hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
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
                <div className="rounded-lg bg-amber/[0.08] px-3 py-2 text-xs text-chalk">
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

      {/* STEP 3: Split cleanly into 2 Progressive Beats (Trick & Stories -> Quick Dry-Run Check) */}
      {workspaceStep === 3 && (
        <div className="flex-1 min-h-0 overflow-y-auto bg-panel px-5 py-6 sm:px-8 sm:py-7">
          <div className="mx-auto max-w-[68ch] space-y-6">
            {checkpoint && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b border-line"
                role="tablist"
                aria-label="Core trick and dry-run phases"
              >
                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeBeat === 'trick'}
                    onClick={() => setStep3Beat('trick')}
                    className={`min-h-[44px] sm:min-h-[36px] border-b-2 -mb-px pb-2.5 pt-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                      activeBeat === 'trick'
                        ? 'border-[var(--study-accent)] font-semibold text-chalk'
                        : 'border-transparent font-medium text-muted hover:text-chalk'
                    }`}
                  >
                    1. Core Trick &amp; Field Cases
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeBeat === 'check'}
                    onClick={() => setStep3Beat('check')}
                    className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 border-b-2 -mb-px pb-2.5 pt-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                      activeBeat === 'check'
                        ? 'border-[var(--study-accent)] font-semibold text-chalk'
                        : 'border-transparent font-medium text-muted hover:text-chalk'
                    }`}
                  >
                    <span>2. Quick Dry-Run Check</span>
                    {(pickedChoiceId !== null || progress.quiz_passed) && (
                      <CheckCircle2
                        size={13}
                        className="text-[var(--study-accent)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>

                {canProceedToCode && activeBeat === 'trick' && (
                  <button
                    type="button"
                    onClick={() => onUnlockCodeStep(isChoiceCorrect)}
                    className="pb-2 text-xs font-medium text-[var(--study-accent)] hover:underline"
                  >
                    Write Full Code →
                  </button>
                )}
              </div>
            )}

            {/* Beat 3A: Core Trick + Field Cases (Single Focused View) */}
            {activeBeat === 'trick' && (
              <>
                <section className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="ds-display text-[18px] font-[650]" style={{ color: 'var(--ds-text)' }}>
                      The core trick
                    </h2>
                    <span className="ds-num text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                      {timeComplexity} · {spaceComplexity}
                    </span>
                  </div>

                  <div className="text-sm sm:text-base leading-[1.65] text-chalk">
                    <Markdown>{content.concept.key_insight}</Markdown>
                  </div>

                  {question.patterns.length > 0 && (
                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5 font-mono text-xs text-faint">
                      <span>Tools:</span>
                      <span className="text-muted">
                        {question.patterns.slice(0, 3).join(' · ')}
                      </span>
                    </div>
                  )}
                </section>

                {productionStories && productionStories.length > 0 && (
                  <section className="border-t border-line pt-6" aria-labelledby="field-notes-heading">
                    <h2 id="field-notes-heading" className="ds-display text-[18px] font-[650]" style={{ color: 'var(--ds-text)' }}>
                      Where this pattern lives in real systems
                    </h2>
                    <p className="mt-1.5 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>
                      {productionStories.length === 1 ? 'A short story' : `${productionStories.length} short stories`}. Pick a card to read it. <span className="ds-badge ml-1">{deckProvenanceBadge(productionStories)}</span>
                    </p>
                    <StoryHand key={question.slug} slug={question.slug} stories={productionStories} />
                  </section>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
                  <button
                    type="button"
                    onClick={() => onSelectStep(hasDrills ? 2 : 1)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-muted hover:text-chalk hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>{hasDrills ? 'Back to Building Blocks' : 'Back to Problem'}</span>
                  </button>

                  {checkpoint ? (
                    <button
                      type="button"
                      onClick={() => setStep3Beat('check')}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-transform duration-150 hover:bg-action-hi active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                    >
                      <span>Continue to Dry-Run Check</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canProceedToCode}
                      onClick={() => onUnlockCodeStep(isChoiceCorrect)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-transform duration-150 hover:bg-action-hi active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                    >
                      <span>Write Full Code</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </footer>
              </>
            )}

            {/* Beat 3B: Quick Dry-Run Check (Single Focused View) */}
            {activeBeat === 'check' && checkpoint && (
              <>
                <section className="space-y-4">
                  <div className="space-y-1.5">
                    <span className="font-mono text-xs uppercase tracking-wider text-faint">
                      Quick Dry-Run Check
                    </span>
                    <div className="text-base font-medium leading-relaxed text-chalk">
                      <Markdown>{checkpoint.prompt}</Markdown>
                    </div>
                  </div>

                  <div
                    className="divide-y divide-line border-t border-b border-line"
                    role="radiogroup"
                    aria-label="Dry-run prediction"
                  >
                    {checkpoint.choices.map((choice, idx) => {
                      const isPicked = pickedChoiceId === choice.id
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="radio"
                          aria-checked={isPicked}
                          onClick={() => { setPickedChoiceId(choice.id); haptic(choice.isCorrect ? 'success' : 'error') }}
                          className={`flex w-full min-h-[46px] items-start gap-3 px-3 py-3 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                            isPicked
                              ? choice.isCorrect
                                ? 'bg-[var(--study-accent)]/[0.08] text-chalk font-medium'
                                : 'bg-crimson/[0.08] text-chalk font-medium'
                              : 'text-muted hover:bg-panel-2/60 hover:text-chalk'
                          }`}
                        >
                          <span
                            className={`mt-0.5 shrink-0 font-mono text-xs font-semibold ${
                              isPicked && choice.isCorrect
                                ? 'text-[var(--study-accent)]'
                                : isPicked && !choice.isCorrect
                                  ? 'text-crimson'
                                  : 'text-faint'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <span className="flex-1 leading-relaxed">
                            <InlineCodeText text={choice.label} />
                          </span>
                          {isPicked && choice.isCorrect && (
                            <CheckCircle2
                              size={17}
                              className="mt-0.5 shrink-0 text-[var(--study-accent)]"
                              aria-hidden="true"
                            />
                          )}
                          {isPicked && !choice.isCorrect && (
                            <XCircle
                              size={17}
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
                      className={`rounded-lg px-4 py-3 text-sm leading-relaxed space-y-1.5 ${
                        isChoiceCorrect
                          ? 'bg-[var(--study-accent)]/[0.08] text-chalk'
                          : 'bg-amber/[0.08] text-chalk'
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

                {costQuiz && (
                  <section className="space-y-3 border-t border-line pt-5" aria-labelledby="cost-h">
                    <h3 id="cost-h" className="ds-display text-[17px] font-[650]" style={{ color: 'var(--ds-text)' }}>What does the trick cost?</h3>
                    <div className="text-sm leading-relaxed text-chalk"><Markdown>{costQuiz.prompt}</Markdown></div>
                    <div className="divide-y divide-line border-t border-b border-line" role="radiogroup" aria-labelledby="cost-h">
                      {costQuiz.options.map((opt, idx) => {
                        const picked = costPicked === idx
                        const good = picked && idx === costQuiz.answer
                        return (
                          <button key={opt} type="button" role="radio" aria-checked={picked} onClick={() => { setCostPicked(idx); haptic(idx === costQuiz.answer ? 'success' : 'error') }}
                            className={`flex w-full min-h-[44px] items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                              good ? 'bg-[var(--study-accent)]/[0.08] font-medium text-chalk' : picked ? 'bg-crimson/[0.08] font-medium text-chalk' : 'text-muted hover:bg-panel-2/60 hover:text-chalk'
                            }`}>
                            <span className="flex-1"><InlineCodeText text={opt} /></span>
                            {good && <CheckCircle2 size={16} className="shrink-0 text-[var(--study-accent)]" aria-hidden="true" />}
                            {picked && !good && <XCircle size={16} className="shrink-0 text-crimson" aria-hidden="true" />}
                          </button>
                        )
                      })}
                    </div>
                    {costPicked !== null && (
                      <p role="status" className="text-sm leading-relaxed text-chalk">
                        <strong className={costPicked === costQuiz.answer ? 'text-[var(--study-accent)]' : 'text-amber'}>{costPicked === costQuiz.answer ? 'Yes. ' : 'Not quite. '}</strong>
                        {costPicked === costQuiz.answer ? <InlineCodeText text={costQuiz.explanation} /> : 'Think about how many times the trick touches each item, and what it keeps on the side.'}
                      </p>
                    )}
                  </section>
                )}

                {secondaryQuiz && (
                  <details className="border-t border-line pt-4 text-sm">
                    <summary className="cursor-pointer py-1 font-medium text-chalk select-none hover:text-[var(--study-accent)]">
                      Optional Pattern Recognition Check
                    </summary>
                    <div className="mt-3 space-y-3">
                      <p className="text-xs text-muted">
                        <InlineCodeText text={secondaryQuiz.prompt} />
                      </p>
                      <div className="divide-y divide-line border-t border-b border-line">
                        {secondaryQuiz.options.map((opt, idx) => {
                          const picked = extraQuizPicked === idx
                          const right = picked && idx === secondaryQuiz.answer
                          const wrong = picked && idx !== secondaryQuiz.answer
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => { setExtraQuizPicked(idx); haptic(idx === secondaryQuiz.answer ? 'success' : 'error') }}
                              className={`flex w-full min-h-[44px] items-center px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--study-accent)] ${
                                right
                                  ? 'bg-[var(--study-accent)]/10 text-chalk font-semibold'
                                  : wrong
                                    ? 'bg-crimson/10 text-chalk font-semibold'
                                    : 'text-muted hover:bg-panel-2/60 hover:text-chalk'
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

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
                  <button
                    type="button"
                    onClick={() => setStep3Beat('trick')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-muted hover:text-chalk hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Back to Core Trick &amp; Cases</span>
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
              </>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: Write Full Code & Verify */}
      {workspaceStep === 4 && <div className="flex-1 min-h-0 flex flex-col">{children}</div>}
    </section>
  )
}
