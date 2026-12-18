import { ArrowRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Progress, QuestionDetail } from '../../api/types'
import { resolveConstraintExplanation } from '../../features/workspace/constraintExplainer'
import { judgeSpeed } from '../../features/workspace/speed'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'
import ChoiceGroup from '../learn/ChoiceGroup'
import { haptic } from '../../lib/haptics'
import { Markdown } from '../ui'
import { ConstraintPill } from '../ui/ConstraintPopover'
import StoryRibbon from './StoryRibbon'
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
  /** TAG-1 "Before you start" card: at the side from 1024 px, under the title below that. */
  lessonCard?: { side: ReactNode; strip: ReactNode }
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
  lessonCard,
}: Step1ProblemViewProps) {
  const content = question.content!
  // Optional brush-up lessons for this problem (soft links; the lesson page never locks the question).
  const pyLessons = (question.python_lessons ?? []).filter((l) => l.id !== 'dsa-why-production').slice(0, 3)
  const [picked, setPicked] = useState<number | undefined>()
  const [checked, setChecked] = useState<number | null>(null)
  const [naiveRevealed, setNaiveRevealed] = useState(step1Cleared || freeAccess)

  const statement = content.statement
  const story = statement.oa_story && statement.clean ? statement.oa_story : null
  const firstExample = statement.examples?.[0]
  const quiz = content.constraint_quiz
  const hasQuiz = Boolean(quiz && quiz.options?.length > 0)
  const speed = content.speed_check ? judgeSpeed(content.speed_check.steps) : null
  const [speedPick, setSpeedPick] = useState<number | undefined>()
  const isGateDone = step1Cleared || freeAccess || naiveRevealed || checked !== null || speedPick !== undefined
  const right = hasQuiz && checked === quiz.answer

  const hasScaleHint = statement.constraints.some(
    (c, idx) => resolveConstraintExplanation(c, content.complexity_story, idx) !== null,
  )

  const heading = (
    <>
      <p className={label} style={{ color: 'var(--ds-text-3)' }}>Step 1 · Read the problem and size the limit</p>
      <h2 className="mt-1 text-[26px] sm:text-[30px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>{question.title}</h2>
      {lessonCard && <div className="lg:hidden">{lessonCard.strip}</div>}
    </>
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
        <div className={lessonCard ? 'mx-auto flex w-full max-w-[calc(70ch+332px)] items-start gap-8' : 'contents'}>
        <div className="mx-auto w-full max-w-[70ch] min-w-0">
          {/* The story is a ribbon + drop-down (owner-approved 9 Dec 2026): visible, optional, read in place. */}
          {story ? (
            <StoryRibbon slug={question.slug} story={story}>{heading}</StoryRibbon>
          ) : heading}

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

          {pyLessons.length > 0 && (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[14px]" style={{ color: 'var(--ds-text-3)' }}>
              <span className={label}>Python you'll use</span>
              {pyLessons.map((l, i) => (
                <span key={l.id}>
                  <Link to={`/lesson/${l.id}?practice=${encodeURIComponent(question.slug)}`} className="inline-flex min-h-11 items-center sm:inline sm:min-h-0" style={{ color: 'var(--ds-accent-text)' }}>{l.title}</Link>
                  {i < pyLessons.length - 1 && <span aria-hidden> ·</span>}
                </span>
              ))}
            </p>
          )}

          {/* The gate (opens steps 2–4). Step 1 asks only what a beginner can answer from the limits:
              is the simple way fast enough? The exact time/space target is asked in step 3, after the trick. */}
          {speed ? (
            <section className="mt-9 border-t pt-7" style={{ borderColor: 'var(--ds-line)' }} aria-labelledby="speed-h">
              <h3 id="speed-h" className="text-[19px] font-[650]" style={{ fontFamily: 'var(--ds-font-display)' }}>Is the simple way fast enough?</h3>
              <p className={`${label} mt-4`} style={{ color: 'var(--ds-text-3)' }}>The simple way</p>
              <div className="ds-prose mt-1 text-[15.5px]" style={{ color: 'var(--ds-text-2)' }}><Markdown>{content.concept.brute_force}</Markdown></div>
              <p id="speed-q" className="mt-4 text-[16px] leading-relaxed">
                At the biggest input that is about <strong className="ds-num">{speed.stepsText}</strong> steps. Python does about 10 million
                simple steps a second, and the judge stops you after a second or two. <strong>Fast enough?</strong>
              </p>
              <ChoiceGroup labelledBy="speed-q" choices={['Yes, it fits in time', 'No, it is too slow', 'Not sure yet']} picked={speedPick}
                disabled={speedPick !== undefined}
                result={speedPick === undefined || speedPick === 2 ? undefined : (speedPick === 1) === speed.tooSlow ? 'correct' : 'incorrect'}
                onPick={setSpeedPick} />
              {speedPick !== undefined && (
                <div role="status" className="ds-reveal mt-4 max-w-[640px] text-[15.5px] leading-relaxed">
                  <p>
                    {speedPick !== 2 && (speedPick === 1) !== speed.tooSlow && <span style={{ color: 'var(--ds-text-2)' }}>Not quite. </span>}
                    <strong style={{ color: speed.tooSlow ? 'var(--ds-warning)' : 'var(--ds-success)' }}>{speed.tooSlow ? 'Too slow.' : 'It fits in time.'}</strong>{' '}
                    {speed.stepsText} steps ÷ 10 million a second ≈ <strong>{speed.durationText}</strong> in Python.
                    {speed.tooSlow && ' We need an idea that does far fewer steps.'}
                  </p>
                  {content.speed_check?.note && <p className="mt-2" style={{ color: 'var(--ds-text-2)' }}>{content.speed_check.note}</p>}
                  {content.concept.brute_force_complexity && (
                    <p className="mt-2 font-mono text-[12.5px]" style={{ color: 'var(--ds-text-3)' }}>Simple way: {content.concept.brute_force_complexity.split(' — ')[0]}</p>
                  )}
                </div>
              )}
            </section>
          ) : (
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
                    onClick={() => { if (picked !== undefined) { setChecked(picked); setNaiveRevealed(true); haptic(picked === quiz.answer ? 'success' : 'error') } }}>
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
          )}

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {freeAccess ? (
              <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={onJumpToCode} style={{ color: 'var(--ds-text-2)' }}>
                Jump to the code editor
              </button>
            ) : (
              <span className="text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
                {isGateDone ? 'Next: the small building moves, then the full code.' : 'Answer the question above to open the next steps.'}
              </span>
            )}
            <button type="button" className="ds-btn ds-btn--primary" disabled={!isGateDone} onClick={onCompleteStep1}>
              {hasDrills ? 'Continue to building blocks' : 'Continue to the core trick'} <ArrowRight size={16} aria-hidden />
            </button>
          </footer>
        </div>
        {lessonCard && <aside className="hidden lg:block shrink-0 sticky top-0" aria-label="Lessons for this question">{lessonCard.side}</aside>}
        </div>
      </div>
    </div>
  )
}
