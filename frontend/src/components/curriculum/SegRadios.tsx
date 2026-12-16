/** A labelled row of segmented radio buttons with arrow-key movement, shared by the curriculum simulators. */
import { useRef, type KeyboardEvent } from 'react'

export type Option<T extends string> = { id: T; label: string }

export default function SegRadios<T extends string>({ label, options, value, onChange, disabled }: {
  label: string
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const next = (idx + step + options.length) % options.length
    onChange(options[next].id)
    refs.current[next]?.focus()
  }
  return (
    <div className="cv-radios">
      <span className="cv-rag__label" aria-hidden>{label}</span>
      <div className="cv-seg cv-radios__seg" role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
        {options.map((o, idx) => (
          <button
            key={o.id}
            ref={(el) => { refs.current[idx] = el }}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            tabIndex={value === o.id ? 0 : -1}
            disabled={disabled}
            className="cv-seg__btn"
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, idx)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
