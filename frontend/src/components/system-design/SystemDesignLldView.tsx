import { useState } from 'react'
import ChatGPTCodeBlock from '../ChatGPTCodeBlock'
import StoryDeck from '../ui/StoryDeck'
import LldDomainSimulator from './LldDomainSimulator'
import SystemDesignStepper from './SystemDesignStepper'
import SystemDesignAssignment from '../workspace/SystemDesignAssignment'
import { SYSTEM_DESIGN_ASSIGNMENTS } from '../../lib/systemDesignAssignments'
import { LLD_PROBLEMS } from '../../lib/systemDesignData'
import { SYSTEM_DESIGN_STEPS, type SystemDesignStep } from '../../features/system-design/stepperState'
import type { SelectedItem } from './SystemDesignSidebar'

interface Props {
  index: number
  activeStep: SystemDesignStep
  onSelectStep: (step: SystemDesignStep) => void
  onNavigate: (next: SelectedItem) => void
  completedIds: string[]
  onCompleted: (id: string) => void
}

export default function SystemDesignLldView({
  index,
  activeStep,
  onSelectStep,
  onNavigate,
  completedIds,
  onCompleted,
}: Props) {
  const lld = LLD_PROBLEMS[index] ?? LLD_PROBLEMS[0]
  const isDone = completedIds.includes(lld.id)
  const hasNextInTrack = index < LLD_PROBLEMS.length - 1
  const [scopeTab, setScopeTab] = useState<'base' | 'twist'>('base')

  const nextTopic = () =>
    hasNextInTrack
      ? onNavigate({ kind: 'lld', index: index + 1 })
      : onNavigate({ kind: 'hld', index: 0 })

  const tierLabel = lld.tier === 'A' ? 'Tier A · Classic Game' : 'Tier B · Company System'

  return (
    <SystemDesignStepper
      eyebrow={`Module 2: Low-Level Design · ${tierLabel}${lld.timeBudget ? ` · ${lld.timeBudget}` : ''} · ${String(index + 1).padStart(2, '0')} of ${LLD_PROBLEMS.length}`}
      title={lld.title}
      summary={lld.coreChallenge}
      badges={
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs text-[var(--study-accent)]">
          {lld.patterns.map((p) => (
            <span
              key={p}
              className="rounded-md bg-[var(--study-accent)]/10 border border-[var(--study-accent)]/25 px-2.5 py-0.5"
            >
              {p}
            </span>
          ))}
        </div>
      }
      isCompleted={isDone}
      hasPrevTopic={index > 0}
      hasNextTopic
      onPrevTopic={() => {
        setScopeTab('base')
        onNavigate({ kind: 'lld', index: index - 1 })
      }}
      onNextTopic={() => {
        setScopeTab('base')
        nextTopic()
      }}
      nextTopicLabel={hasNextInTrack ? 'Next LLD System →' : 'Start Module 3 (HLD) →'}
      steps={SYSTEM_DESIGN_STEPS.lld}
      activeStep={activeStep}
      onSelectStep={onSelectStep}
    >
      {/* STEP 1: Analogy + Stories + Progressive Base vs. 60-Min Twist */}
      {activeStep === 1 && (
        <div className="space-y-7">
          {lld.analogy && (
            <section className="max-w-[72ch] space-y-1.5">
              <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[var(--study-accent)]">
                Plain-English Mental Model
              </span>
              <p className="text-base leading-relaxed text-chalk">{lld.analogy}</p>
            </section>
          )}

          {lld.stories && lld.stories.length > 0 && (
            <StoryDeck
              key={lld.id}
              title="Production Incidents & Design Trade-Offs"
              stories={lld.stories}
            />
          )}

          {/* Progressive Disclosure: Nail Base Scope first, then reveal 60-Min Twist */}
          <section className="border-t border-line pt-6 space-y-5">
            {lld.twist ? (
              <div role="tablist" aria-label="Scope progression" className="flex items-center gap-6 border-b border-line">
                <button
                  type="button"
                  role="tab"
                  aria-selected={scopeTab === 'base'}
                  onClick={() => setScopeTab('base')}
                  className={`min-h-[44px] border-b-2 -mb-px pb-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    scopeTab === 'base'
                      ? 'border-[var(--study-accent)] text-chalk'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  Base Scope (0–60 min)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={scopeTab === 'twist'}
                  onClick={() => setScopeTab('twist')}
                  className={`min-h-[44px] border-b-2 -mb-px pb-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    scopeTab === 'twist'
                      ? 'border-amber text-amber'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  60-Min Interview Twist
                </button>
              </div>
            ) : null}

            {scopeTab === 'base' || !lld.twist ? (
              <div className="space-y-6">
                <div className="space-y-1.5 max-w-[72ch]">
                  <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-[var(--study-accent)]">
                    Core Domain Rule &amp; Concurrency Guard
                  </span>
                  <p className="font-mono text-xs sm:text-sm leading-relaxed text-chalk">
                    {lld.invariant}
                  </p>
                </div>

                <div className="space-y-3">
                  <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                    Class &amp; Interface Responsibilities
                  </h2>
                  <div className="overflow-x-auto border-t border-b border-line">
                    <table className="w-full border-collapse text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                          <th className="py-2.5 pr-4 w-56 font-semibold">Class / Interface</th>
                          <th className="py-2.5 pl-4 font-semibold">Single Responsibility &amp; Contract</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {lld.classes.map((c) => (
                          <tr key={c.name}>
                            <td className="py-3 pr-4 font-mono text-xs font-semibold text-chalk align-top">
                              {c.name}
                            </td>
                            <td className="py-3 pl-4 text-muted leading-relaxed">{c.role}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5 max-w-[72ch]">
                <div className="space-y-1.5">
                  <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-amber">
                    Interviewer Curveball
                  </span>
                  <p className="text-base leading-relaxed text-chalk">{lld.twist.prompt}</p>
                </div>
                <div className="border-t border-line pt-4 space-y-1.5">
                  <span className="block font-mono text-xs font-semibold uppercase tracking-wider text-emerald">
                    Clean Extension Without Rewrites
                  </span>
                  <p className="text-sm sm:text-base leading-relaxed text-muted">{lld.twist.solution}</p>
                </div>
              </div>
            )}

            {lld.rubricChecklist && lld.rubricChecklist.length > 0 && (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer font-mono text-xs font-semibold uppercase tracking-wider text-muted hover:text-chalk">
                  90-Minute Machine-Coding Clock &amp; Grader Rubric ({lld.rubricChecklist.length} checks)
                </summary>
                <div className="mt-4 space-y-4 text-sm">
                  <p className="font-mono text-xs text-muted">
                    Clock split: 0–10m Clarify MVP · 10–25m Entities &amp; Interfaces · 25–65m Working Driver · 65–85m Edge Cases &amp; Tests · 85–90m Extensibility Twist
                  </p>
                  <ul className="divide-y divide-line border-t border-b border-line">
                    {lld.rubricChecklist.map((check, i) => (
                      <li key={i} className="py-2.5 text-chalk leading-relaxed flex items-start gap-2.5">
                        <span className="font-mono text-xs text-cyan mt-0.5">0{i + 1}</span>
                        <span>{check}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
          </section>
        </div>
      )}

      {/* STEP 2: Interactive Domain & Concurrency Simulator */}
      {activeStep === 2 && (
        <div className="space-y-4">
          <p className="text-sm text-muted leading-relaxed max-w-[72ch]">
            Test concurrency conflicts and domain transitions interactively before inspecting the Python classes.
          </p>
          <LldDomainSimulator problemId={lld.id} problemTitle={lld.title} />
        </div>
      )}

      {/* STEP 3: Production Implementation */}
      {activeStep === 3 && (
        <section className="space-y-3">
          <h2 className="font-plate text-base font-semibold text-chalk">
            Core Python Interface &amp; Pattern Skeleton
          </h2>
          <ChatGPTCodeBlock
            code={lld.codeSnippet}
            language="python"
            title={`${lld.title} · Core Implementation`}
          />
        </section>
      )}

      {/* STEP 4: Hands-On Coding Lab */}
      {activeStep === 4 && (
        <div>
          {SYSTEM_DESIGN_ASSIGNMENTS[lld.id] ? (
            <SystemDesignAssignment
              key={lld.id}
              spec={SYSTEM_DESIGN_ASSIGNMENTS[lld.id]}
              stepNumber={4}
              isCompleted={isDone}
              onCompleted={onCompleted}
              onNextLesson={nextTopic}
            />
          ) : (
            <div className="border-t border-b border-line py-6 text-sm text-muted">
              No coding lab attached to this system yet.
            </div>
          )}
        </div>
      )}
    </SystemDesignStepper>
  )
}
