import * as Tooltip from '@radix-ui/react-tooltip'
import { Check, Lock } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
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

// Steps 2–4 all open on the same gate: the speed check in step 1 (a question, or "Show why it stalls").
const UNLOCK_HINT = 'Unlocks after the speed check in step 1'

/**
 * The guided steps as one row of tabs (UI-4b). Locked steps keep their names and say what unlocks them
 * (UI_UX_PLAN § 6.3): they stay focusable, with the hint in a tooltip and in the accessible description.
 */
export default function WorkspaceStepper({
  steps,
  currentStep,
  step1Cleared,
  freeAccess,
  drillsDoneCount,
  totalDrillsCount,
  onSelectStep,
}: WorkspaceStepperProps) {
  const navRef = useRef<HTMLElement>(null)

  // On a narrow screen the row scrolls; keep the current step in view without moving the page.
  // Re-run when the row is resized (split dragged, window or phone rotated), not only on a step change.
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const center = () => {
      const cur = nav.querySelector<HTMLElement>('[aria-current="step"]')
      if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2
    }
    center()
    const ro = new ResizeObserver(center)
    ro.observe(nav)
    return () => ro.disconnect()
  }, [currentStep])

  return (
    <Tooltip.Provider delayDuration={200}>
      <nav ref={navRef} aria-label="Problem solving steps" className="ds-steps shrink-0">
        {steps.map((item) => {
          const isCurrent = currentStep === item.step
          const unlocked = item.step === 1 || step1Cleared || freeAccess
          const completed =
            item.step < currentStep ||
            (item.step === 1 && step1Cleared && currentStep > 1) ||
            (item.step === 2 && totalDrillsCount > 0 && drillsDoneCount >= totalDrillsCount && currentStep > 2)

          const button = (
            <button
              key={item.step}
              type="button"
              className="ds-step"
              aria-current={isCurrent ? 'step' : undefined}
              aria-disabled={!unlocked || undefined}
              data-done={(completed && !isCurrent) || undefined}
              onClick={() => unlocked && onSelectStep(item.step)}
            >
              <span className="ds-step__n" aria-hidden>
                {completed && !isCurrent ? <Check size={12} strokeWidth={2.75} /> : !unlocked ? <Lock size={10} strokeWidth={2.5} /> : item.displayNum}
              </span>
              <span className="ds-step__long">{item.label}</span>
              <span className="ds-step__short" aria-hidden>
                {item.short}
              </span>
              {completed && !isCurrent && <span className="sr-only"> (done)</span>}
              {!unlocked && <span className="sr-only">. Locked. {UNLOCK_HINT}.</span>}
            </button>
          )
          if (unlocked) return button
          return (
            <Tooltip.Root key={item.step}>
              <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
              <Tooltip.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
                <Tooltip.Content side="bottom" sideOffset={4} className="ds-floating ds-tooltip" aria-hidden>
                  {UNLOCK_HINT}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )
        })}
      </nav>
    </Tooltip.Provider>
  )
}
