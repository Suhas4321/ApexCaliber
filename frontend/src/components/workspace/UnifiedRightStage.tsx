import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FlaskConical,
  Lock,
  PauseCircle,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import type { Progress, QuestionDetail, Quiz } from '../../api/types'
import { QUESTION_STORY_SEEDS } from '../../lib/storySeeds'
import { Markdown } from '../ui'
import StoryDeck from '../ui/StoryDeck'
import type { StudioStage } from './PersistentVisualAnchor'

export type IntuitionBeat = 1 | 2 | 3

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
    title: 'State & Strategy Prediction',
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
  studioStage: StudioStage
  intuitionBeat: IntuitionBeat
  allowFreeBeatNav: boolean
  checkpointUnlocked: boolean
  arenaUnlocked: boolean
  freeAccess: boolean
  pausedStepIndex: number
  totalSteps: number
  onSelectStage: (stage: StudioStage) => void
  onChangeIntuitionBeat: (beat: IntuitionBeat) => void
  onJumpToDrill: (drillIndex: number) => void
  onProceedToCheckpoint: () => void
  onFocusCheckpointTrace: () => void
  onReplayToCheckpoint: () => void
  onUnlockArena: (passedQuiz: boolean) => void
  children: ReactNode
}

export default function UnifiedRightStage({
  question,
  progress,
  studioStage,
  intuitionBeat,
  allowFreeBeatNav,
  checkpointUnlocked,
  arenaUnlocked,
  freeAccess,
  pausedStepIndex,
  totalSteps,
  onSelectStage,
  onChangeIntuitionBeat,
  onJumpToDrill,
  onProceedToCheckpoint,
  onFocusCheckpointTrace,
  onReplayToCheckpoint,
  onUnlockArena,
  children,
}: UnifiedRightStageProps) {
  const content = question.content!
  const [showOaStory, setShowOaStory] = useState(false)
  const [constraintPickedIdx, setConstraintPickedIdx] = useState<number | null>(null)
  const [bottleneckRevealed, setBottleneckRevealed] = useState(false)
  const [pickedChoiceId, setPickedChoiceId] = useState<string | null>(null)
  const [extraQuizPicked, setExtraQuizPicked] = useState<number | null>(null)

  const checkpoint = useMemo(() => buildCheckpointQuestion(question), [question])
  const secondaryQuiz =
    content.journey?.[0]?.prediction && content.pattern_quiz ? content.pattern_quiz : null

  const selectedChoice = checkpoint?.choices.find((c) => c.id === pickedChoiceId) ?? null
  const isChoiceCorrect = Boolean(selectedChoice?.isCorrect)
  const canProceedToArena = arenaUnlocked || pickedChoiceId !== null || freeAccess

  const firstExample = content.statement.examples?.[0]
  const timeComplexity = content.viz?.complexity?.time || content.solution.time.split(' — ')[0]
  const spaceComplexity = content.viz?.complexity?.space || content.solution.space.split(' — ')[0]

  const constraintQuiz = content.constraint_quiz
  const hasConstraintQuiz = Boolean(constraintQuiz && constraintQuiz.options?.length > 0)
  const isBottleneckRevealed =
    allowFreeBeatNav || bottleneckRevealed || constraintPickedIdx !== null
  const isConstraintCorrect =
    hasConstraintQuiz && constraintPickedIdx === constraintQuiz.answer

  const drills = content.drills ?? []
  const drillsDone = progress.drills_passed.length
  const firstIncompleteDrillIdx = drills.findIndex(
    (_, idx) => !progress.drills_passed.includes(idx),
  )
  const targetDrillIdx = firstIncompleteDrillIdx >= 0 ? firstIncompleteDrillIdx : 0
  const productionStories =
    content.stories && content.stories.length > 0
      ? content.stories
      : QUESTION_STORY_SEEDS[question.slug]

  const beats: Array<{
    id: IntuitionBeat
    label: string
    unlocked: boolean
    completed: boolean
  }> = [
    {
      id: 1,
      label: '1. Problem',
      unlocked: true,
      completed: intuitionBeat > 1 || allowFreeBeatNav,
    },
    {
      id: 2,
      label: '2. Bottleneck',
      unlocked: true,
      completed: intuitionBeat > 2 || isBottleneckRevealed,
    },
    {
      id: 3,
      label: '3. Invariant',
      unlocked: allowFreeBeatNav || isBottleneckRevealed,
      completed: allowFreeBeatNav,
    },
  ]

  const stages: Array<{
    id: StudioStage
    num: string
    label: string
    unlocked: boolean
    completed: boolean
  }> = [
    {
      id: 1,
      num: '01',
      label: 'Intuition Blueprint',
      unlocked: true,
      completed: studioStage > 1 || progress.concept_done || progress.solved,
    },
    {
      id: 2,
      num: '02',
      label: 'Mental Checkpoint',
      unlocked: checkpointUnlocked || freeAccess,
      completed: arenaUnlocked || progress.quiz_passed || progress.solved,
    },
    {
      id: 3,
      num: '03',
      label: 'Verification Arena',
      unlocked: arenaUnlocked || freeAccess,
      completed: progress.solved,
    },
  ]

  return (
    <section
      aria-label="Guided Verification Workspace"
      className="flex h-full min-h-0 flex-col bg-[#080808] [html[data-theme='light']_&]:bg-void"
    >
      {/* Persistent Top 3-Stage Milestone Stepper */}
      <nav
        aria-label="Studio progression milestones"
        className="flex items-stretch gap-1.5 overflow-x-auto border-b border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel px-3 py-2 shrink-0"
      >
        {stages.map((item) => {
          const isCurrent = studioStage === item.id
          return (
            <button
              key={item.id}
              type="button"
              disabled={!item.unlocked}
              aria-current={isCurrent ? 'step' : undefined}
              onClick={() => item.unlocked && onSelectStage(item.id)}
              className={`flex flex-1 min-w-[144px] min-h-[44px] md:min-h-[38px] items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88] ${
                isCurrent
                  ? 'border-[#00FF88]/45 bg-[#00FF88]/10 text-chalk [html[data-theme=\'light\']_&]:border-[var(--study-accent)]/45 [html[data-theme=\'light\']_&]:bg-[var(--study-accent)]/10'
                  : item.unlocked
                    ? 'border-[#1a1a1a] [html[data-theme=\'light\']_&]:border-line bg-[#0f1311]/70 [html[data-theme=\'light\']_&]:bg-panel-2 text-muted hover:text-chalk hover:border-white/20'
                    : 'border-[#1a1a1a]/60 [html[data-theme=\'light\']_&]:border-line/60 bg-transparent text-faint cursor-not-allowed opacity-65'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                  isCurrent
                    ? 'bg-[#00FF88] text-[#050806] [html[data-theme=\'light\']_&]:bg-[var(--study-accent)] [html[data-theme=\'light\']_&]:text-white font-semibold'
                    : item.completed
                      ? 'bg-[#00FF88]/15 text-[#00FF88] [html[data-theme=\'light\']_&]:text-[var(--study-accent)]'
                      : 'border border-white/15 [html[data-theme=\'light\']_&]:border-line text-faint'
                }`}
              >
                {item.completed && !isCurrent ? (
                  <Check size={11} strokeWidth={2.75} aria-hidden="true" />
                ) : !item.unlocked ? (
                  <Lock size={10} aria-hidden="true" />
                ) : (
                  item.num
                )}
              </span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* STAGE 1: 3-Beat Progressive Intuition Gate */}
      {studioStage === 1 && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-7">
          <div className="mx-auto max-w-[68ch] space-y-4">
            <header className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-faint">
                  {question.world_name}
                </span>
                <span className="font-mono text-xs text-faint tabular-nums">
                  Beat {intuitionBeat} / 3
                </span>
              </div>

              {/* In-place 3-Beat Sub-Stepper */}
              <nav
                aria-label="Intuition steps"
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel-2 p-1"
              >
                {beats.map((beat) => {
                  const isCurrent = intuitionBeat === beat.id
                  return (
                    <button
                      key={beat.id}
                      type="button"
                      aria-current={isCurrent ? 'step' : undefined}
                      disabled={!beat.unlocked}
                      onClick={() => beat.unlocked && onChangeIntuitionBeat(beat.id)}
                      className={`inline-flex min-h-[44px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88] ${
                        isCurrent
                          ? 'bg-[#141A17] text-[#00FF88] border border-[#00FF88]/35 [html[data-theme=\'light\']_&]:bg-panel [html[data-theme=\'light\']_&]:text-[var(--study-accent)] [html[data-theme=\'light\']_&]:border-[var(--study-accent)]/40 font-semibold'
                          : beat.unlocked
                            ? 'border border-transparent text-muted hover:text-chalk hover:bg-white/[0.03]'
                            : 'border border-transparent text-faint opacity-55 cursor-not-allowed'
                      }`}
                    >
                      {!beat.unlocked ? (
                        <Lock size={11} aria-hidden="true" />
                      ) : beat.completed && !isCurrent ? (
                        <Check size={11} className="text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]" aria-hidden="true" />
                      ) : null}
                      <span className="truncate">{beat.label}</span>
                    </button>
                  )
                })}
              </nav>
            </header>

            {/* BEAT 1: Problem (Formal Core + 1 Example + Constraints + optional OA Story toggle) */}
            {intuitionBeat === 1 && (
              <div className="space-y-4">
                <section className="rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-plate text-lg font-semibold tracking-tight text-chalk">
                      {question.title}
                    </h2>
                    {content.statement.oa_story && content.statement.clean && (
                      <button
                        type="button"
                        aria-expanded={showOaStory}
                        onClick={() => setShowOaStory((prev) => !prev)}
                        className="min-h-[36px] rounded-md border border-[#1a1a1a] [html[data-theme='light']_&]:border-line px-2.5 py-1 font-mono text-xs text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                      >
                        {showOaStory ? 'Hide OA Story' : 'View OA Story'}
                      </button>
                    )}
                  </div>

                  <div className="text-sm leading-relaxed text-chalk">
                    <Markdown>{content.statement.clean || content.statement.oa_story}</Markdown>
                  </div>

                  {showOaStory && content.statement.oa_story && content.statement.clean && (
                    <div className="rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#080808] [html[data-theme='light']_&]:bg-panel-2 p-4 space-y-2">
                      <span className="block font-mono text-xs uppercase tracking-wider text-faint">
                        OA Incident Context
                      </span>
                      <div className="text-sm leading-relaxed text-muted">
                        <Markdown>{content.statement.oa_story}</Markdown>
                      </div>
                    </div>
                  )}

                  {firstExample && (
                    <div className="rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#080808] [html[data-theme='light']_&]:bg-panel-2 px-3.5 py-3 font-mono text-xs space-y-1.5">
                      <div>
                        <span className="text-faint">Input: </span>
                        <span className="text-chalk">{firstExample.input}</span>
                      </div>
                      <div>
                        <span className="text-faint">Output: </span>
                        <span className="text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]">
                          {firstExample.output}
                        </span>
                      </div>
                      {firstExample.explanation && (
                        <p className="font-sans text-xs text-muted pt-0.5 leading-relaxed">
                          {firstExample.explanation}
                        </p>
                      )}
                    </div>
                  )}

                  {content.statement.constraints.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-mono text-xs text-faint">Constraints:</span>
                      {content.statement.constraints.slice(0, 3).map((constraint) => (
                        <code
                          key={constraint}
                          className="rounded border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#080808] [html[data-theme='light']_&]:bg-panel-2 px-2 py-0.5 font-mono text-xs text-muted"
                        >
                          {constraint}
                        </code>
                      ))}
                    </div>
                  )}
                </section>

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-faint">
                    Step 1 of 3 · Read the spec before choosing a strategy.
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeIntuitionBeat(2)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#00FF88] px-5 py-2.5 text-sm font-semibold text-[#050806] transition-transform duration-150 hover:bg-[#00e67a] active:scale-[0.985] [html[data-theme='light']_&]:bg-[var(--study-accent)] [html[data-theme='light']_&]:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                  >
                    <span>Next: Analyze Bottleneck</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </footer>
              </div>
            )}

            {/* BEAT 2: Bottleneck (Constraint Quiz or Reveal Gate -> Naive Failure Mode) */}
            {intuitionBeat === 2 && (
              <div className="space-y-4">
                <section className="rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber">
                      Bottleneck Check
                    </span>
                    {content.statement.constraints[0] && (
                      <code className="rounded border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#080808] [html[data-theme='light']_&]:bg-panel-2 px-2 py-0.5 font-mono text-xs text-muted">
                        {content.statement.constraints[0]}
                      </code>
                    )}
                  </div>

                  {hasConstraintQuiz ? (
                    <div className="space-y-3">
                      <div className="text-sm font-medium leading-relaxed text-chalk">
                        <Markdown>{constraintQuiz.prompt}</Markdown>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Bottleneck complexity check"
                        className="grid gap-2 sm:grid-cols-2"
                      >
                        {constraintQuiz.options.map((opt, idx) => {
                          const isPicked = constraintPickedIdx === idx
                          const isCorrect = idx === constraintQuiz.answer
                          const optionClass = isPicked
                            ? isCorrect
                              ? 'border-[#00FF88] bg-[#00FF88]/10 text-chalk [html[data-theme=\'light\']_&]:border-[var(--study-accent)] [html[data-theme=\'light\']_&]:bg-[var(--study-accent)]/10'
                              : 'border-crimson/70 bg-crimson/10 text-chalk'
                            : 'border-[#1a1a1a] [html[data-theme=\'light\']_&]:border-line bg-[#080808] [html[data-theme=\'light\']_&]:bg-panel-2 text-muted hover:border-white/25 hover:text-chalk'

                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={isPicked}
                              onClick={() => setConstraintPickedIdx(idx)}
                              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88] ${optionClass}`}
                            >
                              <span>{opt}</span>
                              {isPicked && isCorrect && (
                                <CheckCircle2
                                  size={15}
                                  className="shrink-0 text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]"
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

                      {constraintPickedIdx !== null && (
                        <div
                          role="status"
                          className={`rounded-lg border p-3.5 text-xs leading-relaxed space-y-1 ${
                            isConstraintCorrect
                              ? 'border-[#00FF88]/35 bg-[#00FF88]/[0.06] text-chalk [html[data-theme=\'light\']_&]:border-[var(--study-accent)]/35 [html[data-theme=\'light\']_&]:bg-[var(--study-accent)]/[0.06]'
                              : 'border-amber/40 bg-amber/[0.06] text-chalk'
                          }`}
                        >
                          <strong
                            className={`block font-mono text-xs uppercase tracking-wider ${
                              isConstraintCorrect
                                ? 'text-[#00FF88] [html[data-theme=\'light\']_&]:text-[var(--study-accent)]'
                                : 'text-amber'
                            }`}
                          >
                            {isConstraintCorrect ? 'Target Confirmed' : 'Check Constraint Ceiling'}
                          </strong>
                          <p className="text-muted leading-relaxed">{constraintQuiz.explanation}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm leading-relaxed text-chalk">
                        Why does a straightforward nested scan hit the time limit under these constraints?
                      </p>
                      {!isBottleneckRevealed && (
                        <button
                          type="button"
                          onClick={() => setBottleneckRevealed(true)}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-amber/40 bg-amber/10 px-4 py-2 text-xs font-semibold text-amber hover:bg-amber/15 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                        >
                          <span>Reveal Naive Bottleneck</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}

                  {isBottleneckRevealed && (
                    <div className="rounded-lg border border-amber/30 bg-amber/[0.04] p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber">
                          Why Naive Fails
                        </span>
                        <code className="rounded border border-amber/30 bg-amber/10 px-2 py-0.5 font-mono text-xs text-amber">
                          {content.concept.brute_force_complexity}
                        </code>
                      </div>
                      <div className="text-sm leading-relaxed text-muted">
                        <Markdown>{content.concept.brute_force}</Markdown>
                      </div>
                    </div>
                  )}
                </section>

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onChangeIntuitionBeat(1)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line px-4 py-2 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isBottleneckRevealed}
                    onClick={() => onChangeIntuitionBeat(3)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#00FF88] px-5 py-2.5 text-sm font-semibold text-[#050806] transition-transform duration-150 hover:bg-[#00e67a] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 [html[data-theme='light']_&]:bg-[var(--study-accent)] [html[data-theme='light']_&]:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                  >
                    <span>Next: Unlock Invariant</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </footer>
              </div>
            )}

            {/* BEAT 3: Invariant (Key Insight + Patterns + Target Complexity + Warm-up Drills) */}
            {intuitionBeat === 3 && (
              <div className="space-y-4">
                <section className="rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/[0.04] [html[data-theme='light']_&]:border-[var(--study-accent)]/35 [html[data-theme='light']_&]:bg-[var(--study-accent)]/[0.05] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]">
                      Core Invariant
                    </h2>
                    <span className="font-mono text-xs text-muted">
                      Target: {timeComplexity} · {spaceComplexity}
                    </span>
                  </div>

                  <div className="text-sm leading-relaxed text-chalk">
                    <Markdown>{content.concept.key_insight}</Markdown>
                  </div>

                  {question.patterns.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#00FF88]/20 [html[data-theme='light']_&]:border-[var(--study-accent)]/20">
                      <span className="font-mono text-xs text-faint">Patterns:</span>
                      {question.patterns.slice(0, 3).map((pattern) => (
                        <span
                          key={pattern}
                          className="rounded border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-xs text-[#00FF88] [html[data-theme='light']_&]:border-[var(--study-accent)]/30 [html[data-theme='light']_&]:bg-[var(--study-accent)]/10 [html[data-theme='light']_&]:text-[var(--study-accent)]"
                        >
                          {pattern}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <StoryDeck
                  key={question.slug}
                  title="Where This Pattern Lives in Production"
                  stories={productionStories}
                />

                {drills.length > 0 && (
                  <section className="rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 font-mono text-xs font-semibold text-chalk">
                        <FlaskConical
                          size={14}
                          className="shrink-0 text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]"
                          aria-hidden="true"
                        />
                        <span className="tabular-nums">
                          Warm-up Drills: {drillsDone}/{drills.length}
                        </span>
                      </div>
                      <p className="text-xs text-muted truncate max-w-[44ch]">
                        {firstIncompleteDrillIdx >= 0
                          ? `Next: ${drills[firstIncompleteDrillIdx].title}`
                          : 'All warm-up drills completed — review anytime.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onJumpToDrill(targetDrillIdx)}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0f1311] [html[data-theme='light']_&]:bg-panel-2 px-3.5 py-2 font-mono text-xs font-semibold text-chalk hover:border-[#00FF88]/45 hover:text-[#00FF88] [html[data-theme='light']_&]:hover:border-[var(--study-accent)]/45 [html[data-theme='light']_&]:hover:text-[var(--study-accent)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                    >
                      <span>
                        {firstIncompleteDrillIdx >= 0
                          ? `Jump to Drill ${targetDrillIdx + 1}`
                          : 'Open Drills'}
                      </span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </section>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1a1a1a] [html[data-theme='light']_&]:border-line">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeIntuitionBeat(2)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line px-4 py-2 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      <span>Back</span>
                    </button>

                    {freeAccess && (
                      <button
                        type="button"
                        onClick={() => onSelectStage(3)}
                        className="min-h-[44px] rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line px-4 py-2 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                      >
                        Open Verification Arena
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onProceedToCheckpoint}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#00FF88] px-5 py-2.5 text-sm font-semibold text-[#050806] transition-transform duration-150 hover:bg-[#00e67a] active:scale-[0.985] [html[data-theme='light']_&]:bg-[var(--study-accent)] [html[data-theme='light']_&]:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                  >
                    <span>Proceed to Mental Checkpoint</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </footer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2: Mental Checkpoint */}
      {studioStage === 2 && (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6 sm:px-7">
          <div className="mx-auto max-w-[68ch] space-y-5">
            <header className="space-y-2">
              <h2 className="font-plate text-2xl font-semibold tracking-tight text-chalk">
                Mental Checkpoint
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Inspect the paused execution state on the left pane, then predict what the invariant requires next.
              </p>
            </header>

            {/* Sync Banner Linked to Left Paused Frame */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/[0.05] [html[data-theme='light']_&]:border-[var(--study-accent)]/30 [html[data-theme='light']_&]:bg-[var(--study-accent)]/[0.06] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-mono text-[#00FF88] [html[data-theme='light']_&]:text-[var(--study-accent)]">
                <PauseCircle size={15} aria-hidden="true" />
                <span>
                  Left Visual Anchor paused at Step {pausedStepIndex + 1} of{' '}
                  {Math.max(1, totalSteps)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onFocusCheckpointTrace}
                  className="min-h-[36px] rounded-md border border-[#00FF88]/35 px-3 py-1 text-xs font-medium text-[#00FF88] hover:bg-[#00FF88]/10 [html[data-theme='light']_&]:border-[var(--study-accent)]/40 [html[data-theme='light']_&]:text-[var(--study-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                >
                  Focus Frame
                </button>
                <button
                  type="button"
                  onClick={onReplayToCheckpoint}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel px-3 py-1 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
                >
                  <Play size={12} aria-hidden="true" />
                  <span>Replay</span>
                </button>
              </div>
            </div>

            {/* Interactive Prediction Quiz */}
            {checkpoint ? (
              <section className="rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel p-5 space-y-4">
                <div className="space-y-1.5">
                  <span className="font-mono text-xs uppercase tracking-wider text-faint">
                    {checkpoint.title}
                  </span>
                  <div className="text-base font-medium leading-relaxed text-chalk">
                    <Markdown>{checkpoint.prompt}</Markdown>
                  </div>
                </div>

                <div className="space-y-2.5" role="radiogroup" aria-label="Checkpoint prediction">
                  {checkpoint.choices.map((choice, idx) => {
                    const isPicked = pickedChoiceId === choice.id
                    const stateClass = isPicked
                      ? choice.isCorrect
                        ? 'border-[#00FF88] bg-[#00FF88]/10 text-chalk'
                        : 'border-crimson/70 bg-crimson/10 text-chalk'
                      : 'border-[#1a1a1a] [html[data-theme=\'light\']_&]:border-line bg-[#080808] [html[data-theme=\'light\']_&]:bg-panel-2 text-muted hover:border-white/25 hover:text-chalk'

                    return (
                      <button
                        key={choice.id}
                        type="button"
                        role="radio"
                        aria-checked={isPicked}
                        onClick={() => setPickedChoiceId(choice.id)}
                        className={`flex w-full min-h-[48px] items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88] ${stateClass}`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs ${
                            isPicked && choice.isCorrect
                              ? 'border-[#00FF88] bg-[#00FF88] text-[#050806] font-bold'
                              : isPicked && !choice.isCorrect
                                ? 'border-crimson bg-crimson text-white font-bold'
                                : 'border-white/15 [html[data-theme=\'light\']_&]:border-line text-faint'
                          }`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1 leading-relaxed">{choice.label}</span>
                        {isPicked && choice.isCorrect && (
                          <CheckCircle2
                            size={18}
                            className="mt-0.5 shrink-0 text-[#00FF88]"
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
                    className={`rounded-lg border p-4 text-sm leading-relaxed space-y-2 ${
                      isChoiceCorrect
                        ? 'border-[#00FF88]/40 bg-[#00FF88]/[0.06] text-chalk'
                        : 'border-amber/40 bg-amber/[0.06] text-chalk'
                    }`}
                  >
                    <strong
                      className={`block font-mono text-xs uppercase tracking-wider ${
                        isChoiceCorrect ? 'text-[#00FF88]' : 'text-amber'
                      }`}
                    >
                      {isChoiceCorrect ? 'Invariant Confirmed' : 'Inspect the Distinction'}
                    </strong>
                    {selectedChoice.explanation && (
                      <Markdown>{selectedChoice.explanation}</Markdown>
                    )}
                    {checkpoint.revealedExplanation &&
                      checkpoint.revealedExplanation !== selectedChoice.explanation && (
                        <div className="text-xs text-muted pt-1">
                          <Markdown>{checkpoint.revealedExplanation}</Markdown>
                        </div>
                      )}
                  </div>
                )}
              </section>
            ) : null}

            {/* Optional Pattern Sanity Check (only when journey[0] handled prediction) */}
            {secondaryQuiz && (
              <details className="rounded-xl border border-[#1a1a1a] [html[data-theme='light']_&]:border-line bg-[#0a0a0a] [html[data-theme='light']_&]:bg-panel px-5 py-3.5 text-sm">
                <summary className="cursor-pointer font-medium text-chalk select-none">
                  Optional Pattern Recognition Check
                </summary>
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-muted">{secondaryQuiz.prompt}</p>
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
                          className={`min-h-[44px] rounded-md border px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#00FF88] ${
                            right
                              ? 'border-[#00FF88] bg-[#00FF88]/10 text-chalk'
                              : wrong
                                ? 'border-crimson bg-crimson/10 text-chalk'
                                : 'border-[#1a1a1a] [html[data-theme=\'light\']_&]:border-line text-muted hover:text-chalk'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {extraQuizPicked !== null && (
                    <p className="text-xs text-muted">{secondaryQuiz.explanation}</p>
                  )}
                </div>
              </details>
            )}

            {/* Unlock Editor CTA */}
            <footer className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1a1a1a] [html[data-theme='light']_&]:border-line">
              <button
                type="button"
                onClick={() => onSelectStage(1)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#1a1a1a] [html[data-theme='light']_&]:border-line px-4 py-2 text-xs font-medium text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Revisit Blueprint</span>
              </button>

              <button
                type="button"
                disabled={!canProceedToArena}
                onClick={() => onUnlockArena(isChoiceCorrect)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#00FF88] px-5 py-2.5 text-sm font-semibold text-[#050806] transition-transform duration-150 hover:bg-[#00e67a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 [html[data-theme='light']_&]:bg-[var(--study-accent)] [html[data-theme='light']_&]:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00FF88]"
              >
                <span>
                  {arenaUnlocked || freeAccess
                    ? 'Enter Verification Arena'
                    : 'Unlock Verification Arena'}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* STAGE 3: Verification Arena (Monaco + Assert Test Runners) */}
      {studioStage === 3 && <div className="flex-1 min-h-0 flex flex-col">{children}</div>}
    </section>
  )
}
