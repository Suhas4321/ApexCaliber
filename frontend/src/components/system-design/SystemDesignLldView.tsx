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
  const nextTopic = () =>
    hasNextInTrack
      ? onNavigate({ kind: 'lld', index: index + 1 })
      : onNavigate({ kind: 'hld', index: 0 })

  return (
    <SystemDesignStepper
      eyebrow={`Module 2: Low-Level Design · System 0${index + 1} of ${LLD_PROBLEMS.length}`}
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
      onPrevTopic={() => onNavigate({ kind: 'lld', index: index - 1 })}
      onNextTopic={nextTopic}
      nextTopicLabel={hasNextInTrack ? 'Next LLD System →' : 'Start Module 3 (HLD) →'}
      steps={SYSTEM_DESIGN_STEPS.lld}
      activeStep={activeStep}
      onSelectStep={onSelectStep}
    >
      {/* STEP 1: Core Domain Invariant + Production Stories + Class Responsibilities */}
      {activeStep === 1 && (
        <div className="space-y-6">
          {lld.stories && lld.stories.length > 0 && (
            <StoryDeck
              key={lld.id}
              title="Production Incidents & Concurrency Trade-Offs"
              stories={lld.stories}
            />
          )}

          <div className="rounded-xl border border-line bg-panel-2 p-4 sm:p-5 space-y-2">
            <span className="inline-flex items-center rounded-md bg-[var(--study-accent)]/12 border border-[var(--study-accent)]/30 px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-[var(--study-accent)] font-semibold">
              Core Domain Rule &amp; Concurrency Guard
            </span>
            <p className="font-mono text-xs sm:text-sm leading-relaxed text-chalk pt-1">
              {lld.invariant}
            </p>
          </div>

          <section className="space-y-3">
            <h2 className="font-plate text-base font-semibold text-chalk">
              Class &amp; Interface Responsibilities (Clean Separation)
            </h2>
            <div className="overflow-hidden rounded-xl border border-line bg-panel">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line bg-panel-2 font-semibold text-muted">
                    <th className="py-2.5 px-4 w-52">Class / Interface</th>
                    <th className="py-2.5 px-4">Single Responsibility &amp; Contract</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lld.classes.map((c) => (
                    <tr key={c.name}>
                      <td className="py-2.5 px-4 font-mono text-xs font-semibold text-chalk">
                        {c.name}
                      </td>
                      <td className="py-2.5 px-4 text-muted leading-relaxed">{c.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* STEP 2: Interactive Domain & Concurrency Simulator */}
      {activeStep === 2 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-panel-2 px-4 py-3 text-xs sm:text-sm text-muted leading-relaxed">
            Test concurrency conflicts and domain transitions interactively before inspecting the Python classes.
          </div>
          <LldDomainSimulator problemId={lld.id} problemTitle={lld.title} />
        </div>
      )}

      {/* STEP 3: Production Implementation */}
      {activeStep === 3 && (
        <section className="space-y-3">
          <h2 className="font-plate text-base font-semibold text-chalk">
            Production Python Implementation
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
            <div className="rounded-xl border border-line bg-panel p-6 text-sm text-muted">
              No coding lab attached to this system yet.
            </div>
          )}
        </div>
      )}
    </SystemDesignStepper>
  )
}
