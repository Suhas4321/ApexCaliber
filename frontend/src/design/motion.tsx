/**
 * Small motion pieces shared by the /design specimen (motion pass, 8 Dec 2026).
 * CSS does the work wherever it can; `motion` is used only for value tweens.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { Loader2 } from 'lucide-react'

/** A check mark that draws itself once (180 ms). Use for a real "correct" or "done" moment. */
export function DrawCheck({ size = 16, color = 'currentColor', label }: { size?: number; color?: string; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
      className="ds-draw shrink-0" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d="M20 6 9 17l-5-5" pathLength="1" />
    </svg>
  )
}

/** Static check for the checkbox card: its stroke is drawn by CSS when the card is checked. */
export function BoxTick() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" pathLength="1" />
    </svg>
  )
}

/**
 * Button that shows its own progress: label → spinner → ✓ done → label.
 * All three labels share one grid cell, so the button never changes width.
 */
export function StatefulButton({ label, busyLabel, doneLabel, run, className = 'ds-btn ds-btn--primary', icon }: {
  label: ReactNode; busyLabel: string; doneLabel: string; run: () => Promise<void>; className?: string; icon?: ReactNode
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const click = async () => {
    if (state !== 'idle') return
    setState('busy')
    await run()
    setState('done')
    timer.current = window.setTimeout(() => setState('idle'), 1200)
  }
  return (
    <button className={`${className} ds-stateful`} onClick={click} aria-busy={state === 'busy'} aria-disabled={state !== 'idle'}>
      <span data-on={state === 'idle'}>{icon}{label}</span>
      <span data-on={state === 'busy'} aria-hidden={state !== 'busy'}><Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />{busyLabel}</span>
      <span data-on={state === 'done'} aria-hidden={state !== 'done'}>{state === 'done' && <DrawCheck size={16} />}{doneLabel}</span>
      <span className="sr-only" aria-live="polite">{state === 'busy' ? busyLabel : state === 'done' ? doneLabel : ''}</span>
    </button>
  )
}

/**
 * A number that counts to its new value only when the value really changes (never on first render).
 * Reduced motion: the new number appears at once.
 */
export function CountUp({ value, format = (n: number) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)
  const reduce = useReducedMotion()
  useEffect(() => {
    const from = prev.current
    prev.current = value
    if (from === value || !ref.current) return
    if (reduce) { ref.current.textContent = format(value); return }
    const controls = animate(from, value, {
      duration: 0.5,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (n) => { if (ref.current) ref.current.textContent = format(n) },
    })
    return () => controls.stop()
  }, [value, reduce, format])
  return <span ref={ref} className="ds-num">{format(value)}</span>
}
