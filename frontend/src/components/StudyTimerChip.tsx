/**
 * Study timer chip in the header (plan § 5): today's active time and the current track. Click opens a
 * small panel: pause/resume, today per track, a focus timer and the "Reading the book" timer.
 * Signed-in only. State is always said in words, never by colour alone.
 */
import * as Popover from '@radix-ui/react-popover'
import { BookOpen, Pause, Play, Timer } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { BOOK_TRACK } from '../lib/studyTimer'
import { formatStudyTime, STATE_WORDS, studyTrackLabel, useStudyTimer } from '../lib/useStudyTimer'

const FOCUS_CHOICES = [15, 25, 50]
const btn = 'ds-btn ds-btn--secondary ds-btn--s min-h-[44px] sm:min-h-[32px]'

export default function StudyTimerChip() {
  const { session } = useAuth()
  const { pathname } = useLocation()
  const t = useStudyTimer(session?.user.id ?? null, pathname)
  const [open, setOpen] = useState(false)
  const [focusMin, setFocusMin] = useState(25)
  const [focusEndsAt, setFocusEndsAt] = useState<number | null>(null) // wall ms; remaining comes from timestamps

  const snap = t.snap
  const state = snap?.state ?? 'paused'
  const focusLeft = focusEndsAt === null ? null : Math.max(0, focusEndsAt - t.wallNow)
  const focusDone = focusLeft === 0
  const announce = t.bookTimedOut
    ? 'Book timer stopped: no answer to "Still reading?". The unanswered time was not counted.'
    : focusDone ? 'Focus block done.' : t.stateMessage

  if (!session || !snap) return null

  const track = snap.context.track
  const inBook = state === 'book' || state === 'book-check'
  const shownTrack = inBook ? BOOK_TRACK : track
  const dim = state === 'away' || state === 'paused'
  const needsAnswer = state === 'book-check'
  const total = formatStudyTime(t.todayTotal)
  const label = `Study time today ${total}, ${studyTrackLabel(shownTrack)}, ${STATE_WORDS[state]}. Open study timer.`
  const rows = Object.entries(t.today).sort((a, b) => b[1] - a[1])

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{announce}</span>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button type="button" aria-label={label} title={STATE_WORDS[state]}
            className="study-chip ds-badge inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] px-2.5 cursor-pointer"
            data-state={state}
            style={{ opacity: dim ? 0.62 : 1, borderColor: needsAnswer ? 'var(--ds-warning)' : undefined }}>
            {inBook ? <BookOpen size={14} aria-hidden /> : state === 'paused' ? <Pause size={14} aria-hidden /> : <Timer size={14} aria-hidden />}
            <span className="ds-num">{needsAnswer ? 'Still reading?' : total}</span>
            {!needsAnswer && <span className="hidden sm:inline" style={{ color: 'var(--ds-text-2)' }}>· {studyTrackLabel(shownTrack)}</span>}
          </button>
        </Popover.Trigger>
        <Popover.Portal container={document.querySelector<HTMLElement>('[data-ds]')}>
          <Popover.Content side="bottom" align="end" sideOffset={8} collisionPadding={12} aria-label="Study timer"
            className="ds-floating w-[min(320px,calc(100vw-1.5rem))] p-3 grid gap-3 text-[14px]">
            <div className="flex items-center justify-between gap-2">
              <span className="grid leading-tight">
                <span className="font-[650]">{total} today</span>
                <span style={{ color: 'var(--ds-text-2)' }}>{STATE_WORDS[state]}{state === 'counting' ? ` · ${studyTrackLabel(track)}` : ''}</span>
              </span>
              {!inBook && (state === 'paused'
                ? <button type="button" className={btn} onClick={t.resume}><Play size={15} aria-hidden /> Resume</button>
                : <button type="button" className={btn} onClick={t.pause}><Pause size={15} aria-hidden /> Pause</button>)}
            </div>

            {needsAnswer && (
              <div className="grid gap-2 rounded-[var(--ds-radius-s)] border p-2.5" style={{ borderColor: 'var(--ds-warning)' }}>
                <span>Still reading? If nobody answers within 5 minutes, the book timer stops and that time is not counted.</span>
                <button type="button" className="ds-btn ds-btn--primary ds-btn--s min-h-[44px] sm:min-h-[32px]" onClick={t.stillReading}>Yes, still reading</button>
              </div>
            )}
            {snap.offerResume && (
              <div className="flex items-center justify-between gap-2">
                <span>You look busy. Resume the timer?</span>
                <button type="button" className={btn} onClick={t.resume}>Resume</button>
              </div>
            )}
            {snap.offerBreak && <p className="m-0" style={{ color: 'var(--ds-text-2)' }}>90 minutes in a row. A short break helps it stick.</p>}
            {t.bookTimedOut && (
              <div className="flex items-center justify-between gap-2">
                <span>The book timer stopped: no answer to “Still reading?”.</span>
                <button type="button" className={btn} onClick={t.clearBookTimeout}>OK</button>
              </div>
            )}

            <section aria-label="Today per track" className="grid gap-1">
              {rows.length === 0 && <span style={{ color: 'var(--ds-text-2)' }}>Nothing yet today.</span>}
              {rows.map(([k, ms]) => (
                <div key={k} className="flex justify-between gap-2">
                  <span>{studyTrackLabel(k)}{k === BOOK_TRACK ? ' (manual)' : ''}</span>
                  <span className="ds-num">{formatStudyTime(ms)}</span>
                </div>
              ))}
            </section>

            <section aria-label="Focus timer" className="grid gap-2 border-t pt-3" style={{ borderColor: 'var(--ds-line)' }}>
              {focusDone ? (
                <div className="flex items-center justify-between gap-2">
                  <span>Focus block done.</span>
                  <button type="button" className={btn} onClick={() => setFocusEndsAt(null)}>OK</button>
                </div>
              ) : focusLeft === null ? (
                <div className="flex items-center gap-2">
                  <label htmlFor="focus-min" className="shrink-0">Focus block</label>
                  <select id="focus-min" className="ds-input min-h-[44px] sm:min-h-[32px]" value={focusMin} onChange={(e) => setFocusMin(Number(e.target.value))}>
                    {FOCUS_CHOICES.map((m) => <option key={m} value={m}>{m} min</option>)}
                  </select>
                  <button type="button" className={btn} onClick={() => setFocusEndsAt(Date.now() + focusMin * 60_000)}>Start</button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span>Focus: <span className="ds-num">{Math.ceil(focusLeft / 60_000)} min</span> left</span>
                  <button type="button" className={btn} onClick={() => setFocusEndsAt(null)}>Stop</button>
                </div>
              )}
            </section>

            <section aria-label="Reading the book" className="grid gap-1.5 border-t pt-3" style={{ borderColor: 'var(--ds-line)' }}>
              {inBook ? (
                <div className="flex items-center justify-between gap-2">
                  <span>Reading the book. Counts without the mouse; asks every 45 min.</span>
                  <button type="button" className={btn} onClick={t.stopBook}>Stop</button>
                </div>
              ) : (
                <button type="button" className={btn} onClick={t.startBook}><BookOpen size={15} aria-hidden /> Reading the book</button>
              )}
            </section>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
