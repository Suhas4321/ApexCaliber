import * as Accordion from '@radix-ui/react-accordion'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { Progress, QuestionDetail } from '../../api/types'
import { resolveConstraintExplanation } from '../../features/workspace/constraintExplainer'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'
import ChoiceGroup from '../learn/ChoiceGroup'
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

const label = 'text-[13px] font-[600]'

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
  const [picked, setPicked] = useState<number | undefined>()
  const [checked, setChecked] = useState<number | null>(null)
  const [naiveRevealed, setNaiveRevealed] = useState(step1Cleared || freeAccess)

  const statement = content.statement
  const story = statement.oa_story && statement.clean ? statement.oa_story : null
  const firstExample = statement.examples?.[0]
  const quiz = content.constraint_quiz
  const hasQuiz = Boolean(quiz && quiz.options?.length > 0)
  const isGateDone = step1Cleared || freeAccess || naiveRevealed || checked !== null
  const right = hasQuiz && checked === quiz.answer

  const hasScaleHint = statement.constraints.some(
    (c, idx) => resolveConstraintExplanation(c, content.complexity_story, idx) !== null,
  )

  return (
    <div className="flex flex-1 min-h-0 flex-col">
      <WorkspaceStepper
        steps={steps}
        currentStep={1}
        step1Cleared={isGateDone}
        freeAccess={freeAccess}
        drillsDoneCount={progress.drills_passed.length}
        totalDrillsCount={content.drills?.length ?? 0}
        onSelectStep={onSelectStep}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-7 sm:px-8 sm:py-10">
        <div className="mx-auto w-full max-w-[70ch]">
          <p className={label} style={{ color: 'var(--ds-text-3)' }}>Step 1 · Read the problem and size the limit</p>
          <h2 className="mt-1 text-[26px] sm:text-[30px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>{question.title}</h2>

          {/* The story comes first and is visible without a click until step 1 is done (UI_UX_PLAN § 3.5, § 6.4). */}
          {story && (
            <Accordion.Root type="single" collapsible defaultValue={step1Cleared || freeAccess ? undefined : 'story'}
              className="mt-6 rounded-[var(--ds-radius-m)] border" style={{ borderColor: 'var(--ds-line)' }}>
              <Accordion.Item value="story">
                <Accordion.Header>
                  <Accordion.Trigger className="flex w-full items-center gap-2 px-4 min-h-11 text-left text-[14.5px] font-[600]">
                    Story <span className="ds-badge">Illustrative scenario</span>
                    <ChevronDown size={16} aria-hidden className="ds-accordion-chevron ml-auto" style={{ color: 'var(--ds-text-3)' }} />
                  </Accordion.Trigger>
                </Accordion.Header>
                <Accordion.Content className="ds-accordion-content">
                  <div className="ds-prose px-4 pb-4 text-[15.5px]" style={{ color: 'var(--ds-text-2)' }}>
                    <Markdown>{story}</Markdown>
                  </div>
                </Accordion.Content>
              </Accordion.Item>
            </Accordion.Root>
          )}

          <div className="ds-prose mt-6 text-[16.5px]">
            <Markdown>{statement.clean || statement.oa_story}</Markdown>
          </div>

          {firstExample && (
            <dl className="mt-5 grid gap-1.5 border-y py-3 font-mono text-[13px] overflow-x-auto" style={{ borderColor: 'var(--ds-line)' }}>
              <div className="grid grid-cols-[64px_1fr] gap-2 break-words">
                <dt style={{ color: 'var(--ds-text-3)' }}>Input</dt>
                <dd>{firstExample.input}</dd>
              </div>
              <div className="grid grid-cols-[64px_1fr] gap-2 break-words">
                <dt style={{ color: 'var(--ds-text-3)' }}>Output</dt>
                <dd className="font-[600]" style={{ color: 'var(--ds-accent-text)' }}>{firstExample.output}</dd>
              </div>
              {firstExample.explanation && (
                <p className="pt-1 font-sans text-[13.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>{firstExample.explanation}</p>
              )}
            </dl>
          )}

          {statement.constraints.length > 0 && (
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <span className={label} style={{ color: 'var(--ds-text-3)' }}>Limits</span>
                {statement.constraints.map((constraint, idx) => (
                  <ConstraintPill key={constraint} constraint={constraint} complexityStory={content.complexity_story} constraintIndex={idx} />
                ))}
              </div>
              {hasScaleHint && (
                <p className="mt-1.5 text-[13px]" style={{ color: 'var(--ds-text-3)' }}>Select an underlined limit to see how that input size behaves in Python.</p>
              )}
            </div>
          )}

          {/* The gate: size the target speed before any code (opens steps 2–4). */}
          <section className="mt-9 border-t pt-7" style={{ borderColor: 'var(--ds-line)' }} aria-labelledby="speed-h">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="speed-h" className="text-[19px] font-[650]" style={{ fontFamily: 'var(--ds-font-display)' }}>Why the simple version is too slow</h3>
              {isGateDone && content.concept.brute_force_complexity && (
                <code className="font-mono text-[13px] font-[600]" style={{ color: 'var(--ds-warning)' }}>{content.concept.brute_force_complexity.split(' — ')[0]}</code>
              )}
            </div>

            {hasQuiz ? (
              <>
                <div id="speed-q" className="ds-prose mt-3 text-[16px] font-[550]"><Markdown>{quiz.prompt}</Markdown></div>
                <ChoiceGroup labelledBy="speed-q" choices={quiz.options} picked={picked} disabled={right}
                  result={checked !== null && checked === picked ? (right ? 'correct' : 'incorrect') : undefined}
                  onPick={(i) => { setPicked(i); if (i !== checked) setChecked(null) }} />
                <div className="mt-3 flex items-center gap-3">
                  <button type="button" className="ds-btn ds-btn--primary ds-btn--s" disabled={picked === undefined || right || picked === checked}
                    onClick={() => { if (picked !== undefined) { setChecked(picked); setNaiveRevealed(true) } }}>
                    {right ? 'Understood' : 'Check answer'}
                  </button>
                </div>
                {checked !== null && (
                  <p role="status" className="ds-reveal mt-3 text-[15.5px] leading-relaxed" style={{ color: right ? 'var(--ds-text)' : 'var(--ds-text-2)' }}>
                    <strong style={{ color: right ? 'var(--ds-success)' : 'var(--ds-warning)' }}>{right ? 'Yes. ' : 'Not quite. '}</strong>
                    {right ? quiz.explanation : 'Look at the largest limit above and try another speed.'}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="mt-3 text-[15.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>
                  Before touching code, see why the first straightforward approach gets too slow at these limits.
                </p>
                {!isGateDone && (
                  <button type="button" className="ds-btn ds-btn--secondary ds-btn--s mt-3" onClick={() => setNaiveRevealed(true)}>
                    Show why it stalls <ArrowRight size={14} aria-hidden />
                  </button>
                )}
              </>
            )}

            {isGateDone && (
              <div className="ds-reveal mt-5 rounded-[var(--ds-radius-m)] border-l-2 px-4 py-3" style={{ background: 'var(--ds-sunken)', borderColor: 'var(--ds-warning)' }}>
                <p className={label} style={{ color: 'var(--ds-text-2)' }}>Why brute force stalls</p>
                <div className="ds-prose mt-1 text-[15px]" style={{ color: 'var(--ds-text-2)' }}><Markdown>{content.concept.brute_force}</Markdown></div>
                {content.concept.brute_force_complexity && (
                  <p className="mt-1 font-mono text-[12.5px]" style={{ color: 'var(--ds-text-3)' }}>{content.concept.brute_force_complexity}</p>
                )}
              </div>
            )}
          </section>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {freeAccess ? (
              <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={onJumpToCode} style={{ color: 'var(--ds-text-2)' }}>
                Jump to the code editor
              </button>
            ) : (
              <span className="text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
                {isGateDone ? 'Next: the small building moves, then the full code.' : 'Answer the speed question above to open the next steps.'}
              </span>
            )}
            <button type="button" className="ds-btn ds-btn--primary" disabled={!isGateDone} onClick={onCompleteStep1}>
              {hasDrills ? 'Continue to building blocks' : 'Continue to the core trick'} <ArrowRight size={16} aria-hidden />
            </button>
          </footer>
        </div>
      </div>
    </div>
  )
}
