import { X } from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'
import { DrawCheck } from '../../design/motion'
import InlineCodeText from '../ui/InlineCodeText'

/** Radio cards (ds-choice) with one tab stop and arrow keys, as a native radio group behaves. */
export default function ChoiceGroup({ labelledBy, choices, picked, disabled, result, onPick }: {
  labelledBy: string; choices: string[]; picked?: number; disabled: boolean; result?: 'correct' | 'incorrect'; onPick: (i: number) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const to = (i + d + choices.length) % choices.length
    onPick(to)
    refs.current[to]?.focus()
  }
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="mt-4 grid max-w-[640px] gap-2">
      {choices.map((choice, i) => {
        const on = picked === i
        return (
          <button key={i} ref={(el) => { refs.current[i] = el }} type="button" role="radio" aria-checked={on} disabled={disabled}
            tabIndex={on || (picked === undefined && i === 0) ? 0 : -1} className="ds-choice text-left" data-result={on ? result : undefined}
            onClick={() => onPick(i)} onKeyDown={(e) => onKey(e, i)}>
            <span className="ds-choice__dot" aria-hidden /><span className="min-w-0"><InlineCodeText text={choice} /></span>
            {on && result === 'correct' && <span className="ml-auto"><DrawCheck size={16} color="var(--ds-success)" label="correct" /></span>}
            {on && result === 'incorrect' && <X size={16} className="ml-auto shrink-0" style={{ color: 'var(--ds-danger)' }} aria-label="incorrect" />}
          </button>
        )
      })}
    </div>
  )
}
