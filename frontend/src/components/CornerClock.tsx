/**
 * Corner clock (owner's mockup, 17 Dec): a small pill in the bottom-right corner. Tap it for a
 * stopwatch or a countdown of any length. Motivation only: it never feeds the dashboard.
 */
import * as Popover from '@radix-ui/react-popover'
import { Clock, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  elapsed, formatClock, isDone, isRunning, isStarted, MAX_MINUTES, MIN_MINUTES, parseClock, pause, QUICK_MINUTES,
  remaining, reset, setMinutes, setMode, speakClock, start, type ClockMode, type ClockState,
} from '../lib/cornerClock'

const KEY = 'apex-corner-clock'
const R = 52
const RING = 2 * Math.PI * R
const btn = 'ds-btn ds-btn--secondary ds-btn--s min-h-[44px] sm:min-h-[36px] flex-1 justify-center'

/** Read in event handlers and timers only, never to draw. */
const wallNow = () => Date.now()

function load(): ClockState {
  try { return parseClock(localStorage.getItem(KEY)) } catch { return parseClock(null) }
}

export default function CornerClock() {
  const [clock, setClock] = useState<ClockState>(load)
  const [now, setNow] = useState(wallNow)
  const [open, setOpen] = useState(false)
  const [minutesText, setMinutesText] = useState(() => String(load().durationMs / 60_000))
  const done = isDone(clock, now)
  // A finished countdown counts as stopped (elapsed is capped at its length).
  const running = isRunning(clock) && !done

  const update = (next: ClockState) => {
    setClock(next)
    setNow(wallNow())
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage full: the clock still runs */ }
  }

  // Redraw once a second while running; the time itself comes from timestamps.
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(wallNow()), 1000)
    return () => window.clearInterval(id)
  }, [running])

  // Another tab changed the clock: follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY) return
      const next = parseClock(e.newValue)
      setClock(next)
      setMinutesText(String(next.durationMs / 60_000))
      setNow(wallNow())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const isTimer = clock.mode === 'timer'
  const shown = isTimer ? remaining(clock, now) : elapsed(clock, now)
  const started = isStarted(clock)
  const progress = isTimer ? elapsed(clock, now) / clock.durationMs : 0
  const status = done ? 'Time is up' : running ? 'Running' : started ? 'Paused' : 'Not started'
  const pillText = done ? 'Done' : started ? formatClock(shown) : null
  const label = `Study clock, ${isTimer ? 'timer' : 'stopwatch'}, ${status}${started && !done ? `, ${speakClock(shown)}${isTimer ? ' left' : ''}` : ''}. Open clock.`

  const chooseMode = (m: ClockMode) => update(setMode(clock, m))
  const chooseMinutes = (m: number) => {
    const next = setMinutes(clock, m)
    setMinutesText(String(next.durationMs / 60_000))
    update(next)
  }

  return (
    <div className="corner-clock fixed z-40 right-3 bottom-20 sm:right-5 sm:bottom-5 print:hidden">
      <span className="sr-only" role="status" aria-live="polite">{done ? 'Study timer: time is up.' : ''}</span>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button type="button" aria-label={label} title={status}
            className="corner-clock__pill ds-floating inline-flex items-center justify-center gap-2 h-11 min-w-11 px-3 rounded-full cursor-pointer"
            data-state={done ? 'done' : running ? 'running' : started ? 'paused' : 'idle'}>
            {running
              ? <span aria-hidden className="corner-clock__dot w-2 h-2 rounded-full" style={{ background: 'var(--ds-success)' }} />
              : <Clock size={18} aria-hidden style={{ color: done ? 'var(--ds-success)' : 'var(--ds-text-2)' }} />}
            {pillText && <span className="ds-num text-[14px]" style={{ fontFamily: 'var(--ds-font-mono)' }}>{pillText}</span>}
          </button>
        </Popover.Trigger>
        <Popover.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
          <Popover.Content side="top" align="end" sideOffset={10} collisionPadding={12} aria-label="Study clock"
            className="ds-floating w-[min(280px,calc(100vw-1.5rem))] p-3.5 grid gap-3 text-[14px]">
            <div role="radiogroup" aria-label="Clock type" className="grid grid-cols-2 gap-1 p-1 rounded-[var(--ds-radius-m)]" style={{ background: 'var(--ds-sunken)' }}>
              {(['stopwatch', 'timer'] as const).map((m) => {
                const on = clock.mode === m
                return (
                  <button key={m} type="button" role="radio" aria-checked={on} disabled={started && !on}
                    title={started && !on ? 'Reset first to switch' : undefined}
                    className="min-h-[44px] sm:min-h-[32px] rounded-[var(--ds-radius-s)] text-[13px] cursor-pointer disabled:cursor-not-allowed"
                    style={{ background: on ? 'var(--ds-surface)' : 'transparent', color: on ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: on ? 600 : 400 }}
                    onClick={() => chooseMode(m)}>
                    {m === 'stopwatch' ? 'Stopwatch' : 'Timer'}
                  </button>
                )
              })}
            </div>

            {isTimer ? (
              <div className="relative mx-auto w-[124px] h-[124px]">
                <svg viewBox="0 0 120 120" width="124" height="124" aria-hidden>
                  <circle cx="60" cy="60" r={R} fill="none" stroke="var(--ds-line)" strokeWidth="6" />
                  <circle cx="60" cy="60" r={R} fill="none" stroke="var(--ds-success)" strokeWidth="6" strokeLinecap="round"
                    strokeDasharray={RING} strokeDashoffset={RING * (1 - progress)} transform="rotate(-90 60 60)"
                    className="corner-clock__ring" />
                </svg>
                <span className="absolute inset-0 grid place-items-center text-[24px] font-[600]" style={{ fontFamily: 'var(--ds-font-mono)' }}>
                  {done ? 'Done' : formatClock(shown)}
                </span>
              </div>
            ) : (
              <span className="text-center text-[34px] font-[600] leading-none py-2" style={{ fontFamily: 'var(--ds-font-mono)' }}>{formatClock(shown)}</span>
            )}

            {isTimer && !started && (
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_MINUTES.map((m) => {
                  const on = clock.durationMs === m * 60_000
                  return (
                    <button key={m} type="button" aria-pressed={on} onClick={() => chooseMinutes(m)}
                      className="min-h-[44px] sm:min-h-[30px] px-3 rounded-full border text-[13px] cursor-pointer"
                      style={{ borderColor: on ? 'var(--ds-success)' : 'var(--ds-line-strong)', color: on ? 'var(--ds-text)' : 'var(--ds-text-2)', fontWeight: on ? 600 : 400 }}>
                      {m}
                    </button>
                  )
                })}
                <label className="inline-flex items-center gap-1.5 ml-auto text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
                  <input type="number" inputMode="numeric" min={MIN_MINUTES} max={MAX_MINUTES} step={1} value={minutesText}
                    aria-label="Minutes" className="ds-input w-[64px] min-h-[44px] sm:min-h-[30px] text-center"
                    onChange={(e) => {
                      setMinutesText(e.target.value)
                      const m = Number(e.target.value)
                      if (e.target.value !== '' && m >= MIN_MINUTES && m <= MAX_MINUTES) update(setMinutes(clock, m))
                    }}
                    onBlur={() => chooseMinutes(Number(minutesText))}
                    onKeyDown={(e) => { if (e.key === 'Enter') chooseMinutes(Number(minutesText)) }} />
                  min
                </label>
              </div>
            )}

            <div className="flex gap-2">
              {done ? null : running ? (
                <button type="button" className={btn} onClick={() => update(pause(clock, wallNow()))}><Pause size={15} aria-hidden /> Pause</button>
              ) : (
                <button type="button" className={btn} onClick={() => {
                  const base = isTimer && !started ? setMinutes(clock, Number(minutesText)) : clock
                  setMinutesText(String(base.durationMs / 60_000))
                  update(start(base, wallNow()))
                }}><Play size={15} aria-hidden /> {started ? 'Resume' : 'Start'}</button>
              )}
              {started && (
                <button type="button" className={btn} onClick={() => update(reset(clock))}><RotateCcw size={15} aria-hidden /> {done ? 'Again' : 'Reset'}</button>
              )}
            </div>
            <p className="m-0 text-[12px]" style={{ color: 'var(--ds-text-3)' }}>Just for you. Study time on Progress is counted on its own.</p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
