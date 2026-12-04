import ChatGPTCodeBlock from '../ChatGPTCodeBlock'
import StoryDeck from '../ui/StoryDeck'
import SolidPrincipleSimulator from './SolidPrincipleSimulator'
import SystemDesignStepper from './SystemDesignStepper'
import SystemDesignAssignment from '../workspace/SystemDesignAssignment'
import { SYSTEM_DESIGN_ASSIGNMENTS } from '../../lib/systemDesignAssignments'
import { SOLID_PLAYBOOK } from '../../lib/systemDesignData'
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

export default function SystemDesignSolidView({
  index,
  activeStep,
  onSelectStep,
  onNavigate,
  completedIds,
  onCompleted,
}: Props) {
  const solid = SOLID_PLAYBOOK[index] ?? SOLID_PLAYBOOK[0]
  const isDone = completedIds.includes(`solid-${solid.letter}`)
  const hasNextInTrack = index < SOLID_PLAYBOOK.length - 1
  const nextTopic = () =>
    hasNextInTrack
      ? onNavigate({ kind: 'solid', index: index + 1 })
      : onNavigate({ kind: 'lld', index: 0 })

  return (
    <SystemDesignStepper
      eyebrow={`Module 1: OOP & SOLID · Lesson 0${index + 1} of ${SOLID_PLAYBOOK.length}`}
      title={solid.name}
      summary={solid.tagline}
      isCompleted={isDone}
      hasPrevTopic={index > 0}
      hasNextTopic
      onPrevTopic={() => onNavigate({ kind: 'solid', index: index - 1 })}
      onNextTopic={nextTopic}
      nextTopicLabel={hasNextInTrack ? 'Next Principle →' : 'Start Module 2 (LLD) →'}
      steps={SYSTEM_DESIGN_STEPS.solid}
      activeStep={activeStep}
      onSelectStep={onSelectStep}
    >
      {/* STEP 1: Production Story + Core Mental Model */}
      {activeStep === 1 && (
        <div className="space-y-6">
          <StoryDeck
            key={solid.letter}
            title={`Where ${solid.letter} Breaks & Scales in Production`}
            stories={solid.stories}
          />

          <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6 space-y-4">
            <h2 className="font-plate text-base font-semibold text-chalk">
              Core Mental Model
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-chalk">
              <strong className="font-semibold">Analogy: </strong>
              <span className="text-muted">{solid.analogy}</span>
            </p>

            <div className="rounded-xl border border-line bg-panel-2 p-4 space-y-1.5">
              <span className="inline-flex items-center rounded-md border border-[var(--study-accent)]/30 bg-[var(--study-accent)]/10 px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--study-accent)]">
                Production Scenario
              </span>
              <p className="text-sm leading-relaxed text-chalk pt-1">
                {solid.companyScenario}
              </p>
            </div>
          </section>
        </div>
      )}

      {/* STEP 2: Interactive Simulator */}
      {activeStep === 2 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-panel-2 px-4 py-3 text-xs sm:text-sm text-muted leading-relaxed">
            Experiment with the interactive scenario below to observe what breaks under tight coupling versus clean interface separation.
          </div>
          <SolidPrincipleSimulator letter={solid.letter} name={solid.name} />
        </div>
      )}

      {/* STEP 3: When to Apply (YAGNI) + Messy vs Clean Refactor */}
      {activeStep === 3 && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-plate text-base font-semibold text-chalk">
              When to Apply vs. When NOT to Apply (YAGNI)
            </h2>
            <div className="overflow-hidden rounded-xl border border-line bg-panel">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line bg-panel-2 font-semibold text-muted">
                    <th className="py-2.5 px-4 w-1/2">When to Apply {solid.letter}</th>
                    <th className="py-2.5 px-4 w-1/2">When NOT to Apply (YAGNI)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr>
                    <td className="py-3 px-4 align-top text-chalk">
                      <ul className="list-disc list-inside space-y-1.5 text-muted">
                        {solid.whenToUse.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-3 px-4 align-top text-chalk">
                      <ul className="list-disc list-inside space-y-1.5 text-muted">
                        {solid.whenNotToUse.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-plate text-base font-semibold text-chalk">
              Production Python Refactor: Before vs. After
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ChatGPTCodeBlock
                code={solid.badCode}
                language="python"
                title="Before: Brittle Coupling"
              />
              <ChatGPTCodeBlock
                code={solid.goodCode}
                language="python"
                title="After: Clean Architecture Refactor"
              />
            </div>
          </section>
        </div>
      )}

      {/* STEP 4: Hands-On Coding Lab */}
      {activeStep === 4 && (
        <div>
          {SYSTEM_DESIGN_ASSIGNMENTS[`solid-${solid.letter}`] ? (
            <SystemDesignAssignment
              key={`solid-${solid.letter}`}
              spec={SYSTEM_DESIGN_ASSIGNMENTS[`solid-${solid.letter}`]}
              stepNumber={4}
              isCompleted={isDone}
              onCompleted={onCompleted}
              onNextLesson={nextTopic}
            />
          ) : (
            <div className="rounded-xl border border-line bg-panel p-6 text-sm text-muted">
              No coding lab attached to this principle yet.
            </div>
          )}
        </div>
      )}
    </SystemDesignStepper>
  )
}
