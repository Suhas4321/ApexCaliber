import { Check, Lock } from 'lucide-react'
import type { VisibleStepMeta, WorkspaceStep } from '../../features/workspace/workspaceState'

interface WorkspaceStepperProps {
  steps: VisibleStepMeta[]
  currentStep: WorkspaceStep
  step1Cleared: boolean
  freeAccess: boolean
  drillsDoneCount: number
  totalDrillsCount: number
  onSelectStep: (step: WorkspaceStep) => void
}

export default function WorkspaceStepper({
  steps,
  currentStep,
  step1Cleared,
  freeAccess,
  drillsDoneCount,
  totalDrillsCount,
  onSelectStep,
}: WorkspaceStepperProps) {
  return (
    <nav
      aria-label="Problem solving steps"
      className="flex items-stretch gap-1 overflow-x-auto border-b border-line bg-panel px-3 sm:px-5 shrink-0"
    >
      {steps.map((item) => {
        const isCurrent = currentStep === item.step
        const unlocked = item.step === 1 || step1Cleared || freeAccess
        const completed =
          item.step < currentStep ||
          (item.step === 1 && step1Cleared && currentStep > 1) ||
          (item.step === 2 && totalDrillsCount > 0 && drillsDoneCount >= totalDrillsCount && currentStep > 2)

        return (
          <button
            key={item.step}
            type="button"
            disabled={!unlocked}
            aria-current={isCurrent ? 'step' : undefined}
            onClick={() => unlocked && onSelectStep(item.step)}
            className={`inline-flex shrink-0 flex-1 min-w-max min-h-[44px] items-center justify-center gap-2 border-b-2 -mb-px px-3.5 py-2.5 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              isCurrent
                ? 'border-[var(--study-accent)] text-chalk font-semibold'
                : unlocked
                  ? 'border-transparent text-muted font-medium hover:text-chalk'
                  : 'border-transparent text-faint font-medium cursor-not-allowed opacity-55'
            }`}
          >
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                isCurrent
                  ? 'bg-[var(--study-accent)] text-[var(--study-on-accent)] font-semibold'
                  : completed
                    ? 'bg-[var(--study-accent)]/15 text-[var(--study-accent)]'
                    : 'text-faint'
              }`}
            >
              {completed && !isCurrent ? (
                <Check size={12} strokeWidth={2.5} aria-hidden="true" />
              ) : !unlocked ? (
                <Lock size={11} aria-hidden="true" />
              ) : (
                item.displayNum
              )}
            </span>
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
