/**
 * Runs the study timer engine (studyTimer.ts) in the browser for a signed-in learner.
 *
 * Browser APIs used (MDN pages read 17 Dec 2026):
 * - Page Visibility API (visibilitychange, document.visibilityState) and document.hasFocus():
 *   a hidden tab or another focused window pauses the count at once.
 * - performance.now(): monotonic, so durations ignore system clock changes.
 * - fetch with keepalive on visibilitychange "hidden" and pagehide: the last rows still go out as the
 *   tab closes (same pattern as api.event). sendBeacon is not used because it cannot send the
 *   Authorization header a hosted account needs.
 * - localStorage: unsent rows survive a refresh or crash. BroadcastChannel: a pause in one tab
 *   pauses every tab (the sender does not get its own message).
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { accessToken } from './auth'
import { getCitadel, CITADELS } from './citadels'
import { BOOK_TRACK, type Beat, type Snapshot, type TimerState, StudySync, StudyTimer, studyContextFromPath } from './studyTimer'

export const TICK_MS = 1_000
const SAVE_MS = 10_000
const FLUSH_MS = 30_000
const ORPHAN_AFTER_MS = 30_000
const INPUT_EVENTS = ['keydown', 'pointerdown', 'wheel', 'touchstart', 'scroll'] as const
/** Trace players and simulators can dispatch this with detail true/false while something plays. */
export const PLAYING_EVENT = 'apex:study-playing'

export const STATE_WORDS: Record<TimerState, string> = {
  counting: 'Counting',
  paused: 'Paused by you',
  away: 'Paused: away',
  book: 'Reading the book',
  'book-check': 'Still reading?',
}

const rowsKey = (user: string, client: string) => `apex-study-rows:${user}:${client}`
const pausedKey = (user: string) => `apex-study-paused:${user}`

export interface StudySummaryToday {
  date: string
  total_seconds: number
  by_track: Record<string, number>
}

export function studyTrackLabel(track: string): string {
  if (track === 'planning') return 'Planning'
  if (track === BOOK_TRACK) return 'Book'
  if (track === 'system_design') return 'System Design'
  if (track === 'interview_prep') return 'Interview prep'
  return CITADELS.some((c) => c.id === track) ? getCitadel(track).shortName : track
}

/** 0m, <1m, 12m, 2h, 1h 05m. Minutes only: the chip changes once a minute, not every second. */
export function formatStudyTime(ms: number): string {
  if (ms > 0 && ms < 60_000) return '<1m'
  const m = Math.floor(ms / 60_000)
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m / 60}h`
}

async function postBeats(beats: Beat[], keepalive = false) {
  const token = await accessToken()
  const res = await fetch('/api/study/beats', {
    method: 'POST',
    keepalive,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ beats }),
  })
  if (!res.ok) throw new Error(String(res.status))
  return res.json() as Promise<{ accepted: number; rejected: { index: number }[] }>
}

async function fetchToday(): Promise<StudySummaryToday | null> {
  try {
    const token = await accessToken()
    const res = await fetch('/api/study/summary?days=1', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    return res.ok ? (await res.json()).today : null
  } catch {
    return null
  }
}

/** A new id per page load: a duplicated tab copies sessionStorage, and two tabs sharing an id would
 *  overwrite each other's minutes on the server. A refreshed tab's old rows go out via sendOrphans. */
function newClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID() // secure contexts only
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

const clock = { mono: () => performance.now(), wall: () => Date.now() }

/** Rows a closed tab left behind: send them under that tab's own id, then forget them. */
async function sendOrphans(user: string, self: string) {
  const prefix = `apex-study-rows:${user}:`
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i)
    if (!key?.startsWith(prefix) || key === rowsKey(user, self)) continue
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as { savedAt: number; rows: string } | null
      if (!saved || Date.now() - saved.savedAt < ORPHAN_AFTER_MS) continue // that tab is still open
      const orphan = new StudyTimer(clock, key.slice(prefix.length))
      orphan.restore(saved.rows)
      if (await new StudySync(orphan, { post: postBeats, mono: clock.mono }).flush(true) !== 'failed') localStorage.removeItem(key)
    } catch {
      localStorage.removeItem(key)
    }
  }
}

export interface StudyTimerApi {
  snap: Snapshot | null
  /** Today's total per track: the server's number plus what this tab counted since. */
  today: Record<string, number>
  todayTotal: number
  pause: () => void
  resume: () => void
  startBook: () => void
  stopBook: () => void
  stillReading: () => void
  /** Set once when book mode stopped itself; cleared by reading it. */
  bookTimedOut: boolean
  clearBookTimeout: () => void
  /** Date.now() at the last tick, for countdowns computed from timestamps. */
  wallNow: number
  /** The latest state change in words, for an aria-live region. */
  stateMessage: string
}

export function useStudyTimer(userId: string | null, pathname: string): StudyTimerApi {
  const timer = useRef<StudyTimer | null>(null)
  const channel = useRef<BroadcastChannel | null>(null)
  const [baseline, setBaseline] = useState<{ server: Record<string, number>; localAt: Record<string, number> }>({ server: {}, localAt: {} })
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [wallNow, setWallNow] = useState(0)
  const [stateMessage, setStateMessage] = useState('')
  const [bookTimedOut, setBookTimedOut] = useState(false)

  useEffect(() => {
    if (!userId) return
    const id = newClientId()
    const t = new StudyTimer(clock, id, studyContextFromPath(window.location.pathname))
    timer.current = t
    const sync = new StudySync(t, { post: postBeats, mono: clock.mono })
    // Tracking has no on-screen pause any more (the corner clock is separate), so an old pause is cleared.
    localStorage.removeItem(pausedKey(userId))
    t.setSignals({ visible: document.visibilityState === 'visible', focused: document.hasFocus() })

    const save = () => {
      try {
        localStorage.setItem(rowsKey(userId, id), JSON.stringify({ savedAt: Date.now(), rows: t.serialize() }))
      } catch { /* quota full: the server copy is the backup */ }
    }
    const refreshBaseline = async () => {
      const today = await fetchToday()
      if (today) setBaseline({ server: today.by_track, localAt: { ...t.snapshot().todayByTrack } })
    }
    const flush = async (force = false) => {
      const result = await sync.flush(force)
      if (result === 'sent') save()
      // Refresh only once nothing local is unsent, so the chip never subtracts time the server lacks.
      if (result === 'sent' || result === 'idle') await refreshBaseline()
    }
    const flushOnExit = () => {
      const beats = t.beatsToSend()
      save()
      if (beats.length) postBeats(beats, true).then((r) => t.ack(beats, r.rejected.map((x) => x.index)), () => {})
    }

    const onVisibility = () => {
      const visible = document.visibilityState === 'visible'
      t.setSignals({ visible, focused: document.hasFocus() })
      if (!visible) flushOnExit()
      else void flush(true)
    }
    const onFocus = () => { t.setSignals({ focused: true }); void flush(true) }
    const onBlur = () => t.setSignals({ focused: false })
    let lastInput = 0
    const onInput = () => {
      const now = clock.mono()
      if (now - lastInput < 1_000) return // at most one input per second is plenty
      lastInput = now
      t.input()
    }
    const onPlaying = (e: Event) => t.setSignals({ playing: Boolean((e as CustomEvent).detail) })

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', flushOnExit)
    window.addEventListener(PLAYING_EVENT, onPlaying)
    for (const ev of INPUT_EVENTS) window.addEventListener(ev, onInput, { passive: true, capture: true })

    const ch = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('apex-study')
    channel.current = ch
    if (ch) ch.onmessage = (e: MessageEvent<{ user: string; paused: boolean }>) => {
      if (e.data?.user !== userId) return
      if (e.data.paused) t.pause()
      else t.resume()
      setSnap(t.snapshot())
    }

    let lastState: string | null = null
    const tick = window.setInterval(() => {
      // Re-read focus and visibility each second too, in case an event was missed (embedded panes, OS switches).
      t.setSignals({ visible: document.visibilityState === 'visible', focused: document.hasFocus() })
      if (t.takeBookTimeout()) setBookTimedOut(true)
      const next = t.snapshot()
      // Say a state change once, politely; never read the clock out every second.
      if (lastState && lastState !== next.state) setStateMessage(`Study timer: ${STATE_WORDS[next.state]}.`)
      lastState = next.state
      setSnap(next)
      setWallNow(Date.now())
    }, TICK_MS)
    const saver = window.setInterval(save, SAVE_MS)
    const flusher = window.setInterval(() => void flush(), FLUSH_MS)
    void refreshBaseline()
    void sendOrphans(userId, id)

    return () => {
      flushOnExit()
      window.clearInterval(tick)
      window.clearInterval(saver)
      window.clearInterval(flusher)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', flushOnExit)
      window.removeEventListener(PLAYING_EVENT, onPlaying)
      for (const ev of INPUT_EVENTS) window.removeEventListener(ev, onInput, { capture: true })
      ch?.close()
      channel.current = null
      timer.current = null
      setSnap(null)
    }
  }, [userId])

  // The route decides the track; the server has the last word on lessons and questions.
  useEffect(() => {
    timer.current?.setContext(studyContextFromPath(pathname))
  }, [pathname])

  const setPaused = useCallback((paused: boolean) => {
    const t = timer.current
    if (!t || !userId) return
    if (paused) t.pause()
    else t.resume()
    localStorage.setItem(pausedKey(userId), paused ? '1' : '0')
    channel.current?.postMessage({ user: userId, paused })
    setSnap(t.snapshot())
  }, [userId])

  const act = useCallback((fn: (t: StudyTimer) => void) => {
    const t = timer.current
    if (!t) return
    fn(t)
    setSnap(t.snapshot())
  }, [])

  const today: Record<string, number> = {}
  const { server, localAt } = baseline
  for (const k of new Set([...Object.keys(server), ...Object.keys(snap?.todayByTrack ?? {})])) {
    const ms = (server[k] ?? 0) * 1000 + Math.max(0, (snap?.todayByTrack[k] ?? 0) - (localAt[k] ?? 0))
    if (ms > 0) today[k] = ms
  }

  return {
    snap,
    today,
    todayTotal: Object.entries(today).reduce((a, [k, ms]) => a + (k === BOOK_TRACK ? 0 : ms), 0),
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    startBook: () => act((t) => t.startBook()),
    stopBook: () => act((t) => t.stopBook()),
    stillReading: () => act((t) => t.stillReading()),
    bookTimedOut,
    clearBookTimeout: () => setBookTimedOut(false),
    wallNow,
    stateMessage,
  }
}
