import * as Popover from '@radix-ui/react-popover'
import { HelpCircle, X } from 'lucide-react'
import { useState } from 'react'
import type { ComplexityStory } from '../../api/types'
import { resolveConstraintExplanation } from '../../features/workspace/constraintExplainer'
import InlineCodeText from './InlineCodeText'

interface ConstraintPillProps {
  constraint: string
  complexityStory?: ComplexityStory | null
  constraintIndex?: number
}

/**
 * A problem limit that explains itself: click it for what the limit means and the timing rule it implies.
 * Radix Popover owns focus, Escape, outside clicks and collision handling (UX-CONTRACT: no hand-built popups).
 */
export function ConstraintPill({ constraint, complexityStory, constraintIndex = 0 }: ConstraintPillProps) {
  const [open, setOpen] = useState(false)
  const explained = resolveConstraintExplanation(constraint, complexityStory, constraintIndex)

  if (!explained) {
    return (
      <code className="inline-flex min-h-[32px] items-center font-mono text-xs" style={{ color: 'var(--ds-text-2)' }}>
        {constraint}
      </code>
    )
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-accent)] ${
            open
              ? 'bg-[var(--ds-accent-soft)] text-[var(--ds-accent-text)] font-semibold'
              : 'text-[var(--ds-text)] underline decoration-dotted decoration-[var(--ds-accent)] underline-offset-4 hover:bg-[var(--ds-sunken)] hover:text-[var(--ds-accent-text)]'
          }`}
        >
          <span>{constraint}</span>
          <HelpCircle size={13} className="shrink-0 text-[var(--ds-accent-text)]" aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          aria-label={explained.explainerTitle}
          tabIndex={-1}
          className="ds-floating w-[min(340px,calc(100vw-2rem))] p-4 grid gap-2.5"
          // Radix focuses before positioning, which can scroll the page; focus the panel without scrolling.
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus({ preventScroll: true })
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-mono text-[13px] font-[600] pt-1" style={{ color: 'var(--ds-accent-text)' }}>
              <InlineCodeText text={explained.explainerTitle} />
            </p>
            <Popover.Close
              aria-label="Close limit explainer"
              className="inline-grid place-items-center size-11 sm:size-8 shrink-0 rounded-md hover:bg-[var(--ds-sunken)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ds-accent)]"
              style={{ color: 'var(--ds-text-2)' }}
            >
              <X size={14} aria-hidden="true" />
            </Popover.Close>
          </div>
          <p className="text-[14px] leading-[1.6]" style={{ color: 'var(--ds-text)' }}>
            <InlineCodeText text={explained.explainerBody} />
          </p>
          <p className="border-t pt-2.5 text-[13px] leading-[1.55]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
            <strong className="font-[600]" style={{ color: 'var(--ds-text)' }}>Rule of thumb: </strong>
            <InlineCodeText text={explained.timingRule} />
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
