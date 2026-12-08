import { HelpCircle, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { ComplexityStory } from '../../api/types'
import { resolveConstraintExplanation } from '../../features/workspace/constraintExplainer'
import InlineCodeText from './InlineCodeText'

interface ConstraintPillProps {
  constraint: string
  complexityStory?: ComplexityStory | null
  constraintIndex?: number
}

export function ConstraintPill({
  constraint,
  complexityStory,
  constraintIndex = 0,
}: ConstraintPillProps) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const dialogId = useId()

  const explained = resolveConstraintExplanation(constraint, complexityStory, constraintIndex)

  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  if (!explained) {
    return (
      <code className="inline-flex min-h-[32px] items-center font-mono text-xs" style={{ color: 'var(--ds-text-2)' }}>
        {constraint}
      </code>
    )
  }

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-md px-1.5 py-0.5 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ds-accent)] ${
          open
            ? 'bg-[var(--ds-accent-soft)] text-[var(--ds-accent-text)] font-semibold'
            : 'text-[var(--ds-text)] underline decoration-dotted decoration-[var(--ds-accent)] underline-offset-4 hover:bg-[var(--ds-sunken)] hover:text-[var(--ds-accent-text)]'
        }`}
      >
        <span>{constraint}</span>
        <HelpCircle
          size={13}
          className="shrink-0 text-[var(--ds-accent-text)]"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label={explained.explainerTitle}
          className="absolute left-0 top-[calc(100%+8px)] z-40 w-[min(320px,calc(100vw-2.5rem))] rounded-xl border border-line-strong bg-panel p-4 shadow-xl space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--study-accent)]">
              <InlineCodeText text={explained.explainerTitle} />
            </span>
            <button
              type="button"
              aria-label="Close constraint explainer"
              onClick={() => {
                setOpen(false)
                triggerRef.current?.focus()
              }}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[28px] shrink-0 items-center justify-center rounded-md text-muted hover:bg-panel-2 hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--study-accent)]"
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
          <p className="text-sm leading-relaxed text-chalk">
            <InlineCodeText text={explained.explainerBody} />
          </p>
          <div className="border-t border-line pt-2.5 text-xs leading-relaxed text-muted">
            <strong className="font-mono text-[var(--study-accent)]">Rule of thumb: </strong>
            <InlineCodeText
              text={explained.timingRule}
              codeClassName="rounded bg-panel-2 px-1.5 py-px font-mono text-[0.88em] text-code"
            />
          </div>
        </div>
      )}
    </div>
  )
}
