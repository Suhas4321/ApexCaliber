import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight } from 'lucide-react'
import { DrawCheck } from '../design/motion'
import { ConfidenceStars, formatRelative } from './ui'

interface Props {
  open: boolean
  title: string
  boss: boolean
  review: boolean
  confidence: number | null
  nextReviewAt: string | null
  onNext?: () => void
  onWorld: () => void
  onClose: () => void
}

/**
 * Shown once when a question is solved. Radix Dialog owns focus, Esc and outside click (AGENTS.md invariant 4);
 * the one moment is the drawn check, as in the lesson page.
 */
export default function VictoryModal({ open, title, boss, review, confidence, nextReviewAt, onNext, onWorld, onClose }: Props) {
  const heading = review ? 'Solved again from memory' : boss ? 'Topic challenge solved' : 'Solved'
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <Dialog.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
        <Dialog.Overlay className="ds-overlay fixed inset-0 z-50" style={{ background: 'rgb(0 0 0 / 0.5)' }} />
        <Dialog.Content aria-describedby={undefined}
          className="ds-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-[var(--ds-radius-l)] border p-7 text-center"
          style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-line)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <span className="mx-auto grid size-12 place-items-center rounded-full" style={{ background: 'var(--ds-success-soft)' }}>
            {open && <DrawCheck size={24} color="var(--ds-success)" />}
          </span>
          <Dialog.Title className="mt-4 text-[24px] font-[650] leading-tight" style={{ fontFamily: 'var(--ds-font-display)' }}>{heading}</Dialog.Title>
          <p className="mt-1 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>{title}</p>
          <div className="mt-3 flex justify-center"><ConfidenceStars value={confidence} /></div>
          {nextReviewAt && (
            <p className="mt-3 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Next review from memory {formatRelative(nextReviewAt)}.</p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {onNext && <button type="button" className="ds-btn ds-btn--primary" onClick={onNext}>Next question <ArrowRight size={16} aria-hidden /></button>}
            <button type="button" className="ds-btn ds-btn--secondary" onClick={onWorld}>Back to the topic</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
