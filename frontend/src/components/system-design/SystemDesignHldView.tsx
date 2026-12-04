import { ExternalLink, Film, Flame, Sliders } from 'lucide-react'
import { useState } from 'react'
import ArchitectureFlowSimulator from './ArchitectureFlowSimulator'
import StoryDeck from '../ui/StoryDeck'
import SystemDesignStepper from './SystemDesignStepper'
import CodeExecutionMotionGraphic from '../../features/system-design/motion/CodeExecutionMotionGraphic'
import RateLimiterMotionGraphic from '../../features/system-design/motion/RateLimiterMotionGraphic'
import TinyUrlMotionGraphic from '../../features/system-design/motion/TinyUrlMotionGraphic'
import CollabDocMotionGraphic from '../../features/system-design/motion/CollabDocMotionGraphic'
import NotificationEngineMotionGraphic from '../../features/system-design/motion/NotificationEngineMotionGraphic'
import ConsistentHashingMotionGraphic from '../../features/system-design/motion/ConsistentHashingMotionGraphic'
import RealtimeChatMotionGraphic from '../../features/system-design/motion/RealtimeChatMotionGraphic'
import VideoStreamingMotionGraphic from '../../features/system-design/motion/VideoStreamingMotionGraphic'
import GeospatialMatchingMotionGraphic from '../../features/system-design/motion/GeospatialMatchingMotionGraphic'
import PaymentLedgerMotionGraphic from '../../features/system-design/motion/PaymentLedgerMotionGraphic'
import SystemDesignAssignment from '../workspace/SystemDesignAssignment'
import { SYSTEM_DESIGN_ASSIGNMENTS } from '../../lib/systemDesignAssignments'
import { HLD_PROBLEMS } from '../../lib/systemDesignData'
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

export default function SystemDesignHldView({
  index,
  activeStep,
  onSelectStep,
  onNavigate,
  completedIds,
  onCompleted,
}: Props) {
  const hld = HLD_PROBLEMS[index] ?? HLD_PROBLEMS[0]
  const [activeHop, setActiveHop] = useState(0)
  const [simViewMode, setSimViewMode] = useState<'motion' | 'hop'>('motion')
  const isDone = completedIds.includes(hld.id)
  const hasNextInTrack = index < HLD_PROBLEMS.length - 1

  const nextTopic = () => {
    setActiveHop(0)
    if (hasNextInTrack) {
      onNavigate({ kind: 'hld', index: index + 1 })
    } else {
      onNavigate(null)
    }
  }

  const prevTopic = () => {
    setActiveHop(0)
    onNavigate({ kind: 'hld', index: index - 1 })
  }

  return (
    <SystemDesignStepper
      eyebrow={`Module 3: Distributed HLD · System ${String(index + 1).padStart(2, '0')} of ${HLD_PROBLEMS.length}`}
      title={hld.title}
      badges={
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs">
          <span className="rounded-md bg-amber/15 border border-amber/30 text-amber px-2.5 py-0.5 font-semibold">
            {hld.difficulty}
          </span>
          {hld.companies.map((c) => (
            <span
              key={c}
              className="rounded-md bg-panel-2 border border-line text-muted px-2.5 py-0.5"
            >
              {c}
            </span>
          ))}
        </div>
      }
      isCompleted={isDone}
      hasPrevTopic={index > 0}
      hasNextTopic={hasNextInTrack}
      onPrevTopic={prevTopic}
      onNextTopic={nextTopic}
      nextTopicLabel={hasNextInTrack ? 'Next HLD System →' : 'Course Overview →'}
      steps={SYSTEM_DESIGN_STEPS.hld}
      activeStep={activeStep}
      onSelectStep={onSelectStep}
    >
      {/* STEP 1: Scale Targets + Production Stories + Why Single-Server Monolith Breaks */}
      {activeStep === 1 && (
        <div className="space-y-6">
          {hld.stories && hld.stories.length > 0 && (
            <StoryDeck
              key={hld.id}
              title="Real-World Outages & Architecture Choices"
              stories={hld.stories}
            />
          )}

          <section className="border-t border-line pt-6 space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
              Scale Targets &amp; Latency Budget
            </h2>
            <div className="overflow-x-auto border-t border-b border-line">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4 font-semibold">Daily Active Scale</th>
                    <th className="py-2.5 px-4 font-semibold">Peak Concurrency</th>
                    <th className="py-2.5 px-4 font-semibold">Latency Target</th>
                    <th className="py-2.5 pl-4 font-semibold">Workload Profile</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-3 pr-4 font-mono text-xs text-chalk">{hld.scale.dau}</td>
                    <td className="py-3 px-4 font-mono text-xs text-chalk">{hld.scale.peakRps}</td>
                    <td className="py-3 px-4 font-mono text-xs text-chalk">{hld.scale.latency}</td>
                    <td className="py-3 pl-4 font-mono text-xs text-muted">{hld.scale.ratio}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="border-t border-line pt-6 space-y-3.5">
            <div className="flex items-center gap-2">
              <Flame size={15} className="text-amber shrink-0" aria-hidden="true" />
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber">
                Why the Single-Server Version Breaks First
              </h2>
            </div>

            <dl className="divide-y divide-line border-t border-b border-line text-sm">
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                  Day-Zero Setup
                </dt>
                <dd className="leading-relaxed text-chalk">{hld.naiveFailure.setup}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-amber pt-0.5">
                  Breaking Point
                </dt>
                <dd className="leading-relaxed space-y-2">
                  <p className="font-medium text-chalk">{hld.naiveFailure.breakingPoint}</p>
                  <ul className="list-disc list-inside space-y-1 text-muted">
                    {hld.naiveFailure.crashes.map((cr, idx) => (
                      <li key={idx}>{cr}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* STEP 2: Left-to-Right Progressive Architecture Simulation */}
      {activeStep === 2 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-1">
            <div className="space-y-1 pb-2">
              <h2 className="font-plate text-base font-semibold text-chalk">
                Progressive Request Flow (Left to Right)
              </h2>
              <p className="text-xs text-muted">
                Inspect each layer introduced to absorb the bottleneck from Step 1.
              </p>
            </div>

            {index >= 0 && index < 10 && (
              <div className="flex items-center gap-5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setSimViewMode('motion')}
                  className={`flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] border-b-2 -mb-px pb-2 pt-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    simViewMode === 'motion'
                      ? 'border-[var(--study-accent)] text-chalk font-semibold'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  <Film size={13} aria-hidden="true" />
                  <span>Cinematic Motion Graphic</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSimViewMode('hop')}
                  className={`flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] border-b-2 -mb-px pb-2 pt-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                    simViewMode === 'hop'
                      ? 'border-[var(--study-accent)] text-chalk font-semibold'
                      : 'border-transparent text-muted hover:text-chalk'
                  }`}
                >
                  <Sliders size={13} aria-hidden="true" />
                  <span>Hop-by-Hop Flow</span>
                </button>
              </div>
            )}
          </div>

          {simViewMode === 'motion' && index === 0 ? (
            <CodeExecutionMotionGraphic />
          ) : simViewMode === 'motion' && index === 1 ? (
            <RateLimiterMotionGraphic />
          ) : simViewMode === 'motion' && index === 2 ? (
            <TinyUrlMotionGraphic />
          ) : simViewMode === 'motion' && index === 3 ? (
            <CollabDocMotionGraphic />
          ) : simViewMode === 'motion' && index === 4 ? (
            <NotificationEngineMotionGraphic />
          ) : simViewMode === 'motion' && index === 5 ? (
            <ConsistentHashingMotionGraphic />
          ) : simViewMode === 'motion' && index === 6 ? (
            <RealtimeChatMotionGraphic />
          ) : simViewMode === 'motion' && index === 7 ? (
            <VideoStreamingMotionGraphic />
          ) : simViewMode === 'motion' && index === 8 ? (
            <GeospatialMatchingMotionGraphic />
          ) : simViewMode === 'motion' && index === 9 ? (
            <PaymentLedgerMotionGraphic />
          ) : (
            <ArchitectureFlowSimulator
              systemTitle={hld.title}
              nodes={hld.architectureNodes}
              peakRps={hld.scale.peakRps}
              latencySla={hld.scale.latency}
              activeHop={activeHop}
              onHopChange={setActiveHop}
            />
          )}
        </section>
      )}

      {/* STEP 3: Failure Defenses + Senior Architecture Thesis */}
      {activeStep === 3 && (
        <div className="space-y-7">
          <section className="space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
              Failure Modes &amp; Production Defenses
            </h2>
            <div className="overflow-x-auto border-t border-b border-line">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4 w-44 font-semibold">Failure Scenario</th>
                    <th className="py-2.5 px-4 font-semibold">What Breaks</th>
                    <th className="py-2.5 pl-4 font-semibold">Production Mitigation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {hld.chaosScenarios.map((cs) => (
                    <tr key={cs.id}>
                      <td className="py-3 pr-4 align-top font-medium text-chalk">{cs.name}</td>
                      <td className="py-3 px-4 align-top text-muted">
                        {cs.brokenWithoutDefense}
                      </td>
                      <td className="py-3 pl-4 align-top text-chalk font-mono text-xs">
                        {cs.defenseMechanism}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--study-accent)]">
              Senior Interview Architecture Thesis
            </h2>
            <dl className="divide-y divide-line border-t border-b border-line text-sm">
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                  1. Core Hook
                </dt>
                <dd className="leading-relaxed text-chalk">{hld.seniorPitch.hook}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                  2. Request Flow
                </dt>
                <dd className="leading-relaxed text-muted">{hld.seniorPitch.flow}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                  3. Trade-Offs
                </dt>
                <dd className="leading-relaxed text-muted">{hld.seniorPitch.tradeoffs}</dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4">
                <dt className="font-mono text-xs font-semibold uppercase tracking-wider text-muted pt-0.5">
                  4. Resilience
                </dt>
                <dd className="leading-relaxed text-muted">{hld.seniorPitch.defense}</dd>
              </div>
            </dl>

            {hld.references && hld.references.length > 0 && (
              <div className="pt-3 space-y-2">
                <span className="font-mono text-xs uppercase text-faint font-semibold block">
                  Further Architecture References
                </span>
                <div className="divide-y divide-line border-t border-b border-line text-xs">
                  {hld.references.map((ref) => (
                    <a
                      key={ref.title}
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between py-3 px-2 transition-colors hover:bg-panel-2/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)]"
                    >
                      <div>
                        <span className="font-medium text-chalk block">
                          {ref.title} · {ref.author}
                        </span>
                        <span className="text-xs text-muted">{ref.takeaway}</span>
                      </div>
                      <ExternalLink size={13} className="text-muted shrink-0 ml-2" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* STEP 4: Hands-On Coding Lab */}
      {activeStep === 4 && (
        <div>
          {SYSTEM_DESIGN_ASSIGNMENTS[hld.id] ? (
            <SystemDesignAssignment
              key={hld.id}
              spec={SYSTEM_DESIGN_ASSIGNMENTS[hld.id]}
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
