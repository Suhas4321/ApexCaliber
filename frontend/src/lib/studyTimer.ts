/**
 * Study timer engine: pure logic, no DOM, no network. The header chip (A4) feeds it signals and a
 * clock; tests drive it with a fake clock.
 *
 * Time is measured from timestamps, never by counting ticks:
 * - `mono()` is a monotonic clock (performance.now() in the browser). Durations come only from it,
 *   so a changed system clock never adds or removes study time.
 *   https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
 * - `wall()` (Date.now()) only names the UTC minute a slice of time belongs to.
 * - A gap longer than MAX_GAP_MS between two looks at the clock (laptop asleep, frozen tab) counts
 *   as a pause. Browsers throttle hidden-tab timers to once a second or once a minute
 *   (https://developer.chrome.com/blog/timer-throttling-in-chrome-88), and performance.now() may or
 *   may not tick during sleep depending on the browser, so the engine never trusts a long gap.
 *
 * A second counts only while the tab is visible, the window has focus, you haven't paused, and there
 * was input in the last 5 minutes (or something you're watching is playing). Time after the last
 * input plus 60 s of grace is held back; it is kept if you act again within 5 minutes and dropped if
 * you don't. The manual "Reading the book" mode uses the same rule with a 45-minute check-in instead
 * of input, and needs neither focus nor visibility.
 */

export const MINUTE_MS = 60_000
export const MAX_GAP_MS = 5_000
export const IDLE_MS = 5 * MINUTE_MS
export const GRACE_MS = MINUTE_MS
export const BOOK_CHECK_MS = 45 * MINUTE_MS
export const BOOK_ANSWER_MS = 5 * MINUTE_MS
export const BREAK_AFTER_MS = 90 * MINUTE_MS
export const RESUME_HINT_MS = 2 * MINUTE_MS
export const MAX_ROWS = 3_000 // about two days of minutes per tab
export const MAX_ROW_AGE_MS = 7 * 24 * 60 * MINUTE_MS // the server refuses older rows
export const BOOK_TRACK = 'book'

export interface StudyContext {
  track: string
  lessonId?: string
  questionSlug?: string
}

export interface Signals {
  visible: boolean
  focused: boolean
  /** A trace stepping, a simulator or code running: counts as watching without input. */
  playing: boolean
}

export type TimerState = 'counting' | 'paused' | 'away' | 'book' | 'book-check'

/** One row as the server takes it (POST /api/study/beats). */
export interface Beat {
  minute_start: string
  active_seconds: number
  client_id: string
  track: string
  lesson_id?: string
  question_slug?: string
}

interface Row {
  minute: number // epoch ms of the UTC minute start
  track: string
  lessonId?: string
  questionSlug?: string
  ms: number
  sent: number // seconds the server has acknowledged
}

interface Slice {
  key: string
  row: Omit<Row, 'ms' | 'sent'>
  ms: number
}

export interface Clock {
  mono: () => number
  wall: () => number
}

export interface Snapshot {
  state: TimerState
  /** Committed ms this engine credited, by track, for the IST day of `wall()`. */
  todayByTrack: Record<string, number>
  /** Continuous counting without a pause, for the break hint. */
  continuousMs: number
  offerBreak: boolean
  /** Input while paused by you: the chip asks "Resume?" (never resumes by itself). */
  offerResume: boolean
  /** Book mode: the "Still reading?" question is showing. */
  askStillReading: boolean
  context: StudyContext
}

const istDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })

const rowKey = (minute: number, c: StudyContext) => `${minute}|${c.track}|${c.lessonId ?? ''}|${c.questionSlug ?? ''}`

const seconds = (ms: number) => Math.min(60, Math.round(ms / 1000))

export class StudyTimer {
  private rows = new Map<string, Row>()
  private pending: Slice[] = [] // held back after the grace period, until input or idle cut-off
  private credited = new Map<string, number>() // `${istDay}|${track}` -> ms
  private lastMono: number
  private lastInput: number
  private signals: Signals = { visible: true, focused: true, playing: false }
  private paused = false
  private book = false
  private bookStoppedUnanswered = false
  private continuousFrom: number | null = null
  private activeWhilePausedMs = 0
  private lastPausedInput: number | null = null
  private ctx: StudyContext
  private readonly clock: Clock
  readonly clientId: string

  constructor(clock: Clock, clientId: string, context: StudyContext = { track: 'planning' }) {
    this.clock = clock
    this.clientId = clientId
    this.lastMono = clock.mono()
    this.lastInput = this.lastMono
    this.ctx = context
  }

  // --- inputs -----------------------------------------------------------------------------

  /** Call about once a second, and before reading a snapshot. Cheap and safe to call any time. */
  tick(): void {
    this.advance()
  }

  input(): void {
    this.advance()
    const now = this.lastMono
    if (this.paused) {
      if (this.lastPausedInput !== null && now - this.lastPausedInput <= IDLE_MS) this.activeWhilePausedMs += now - this.lastPausedInput
      this.lastPausedInput = now
      return
    }
    if (this.book) return // only the "Still reading?" answer counts in book mode
    this.commitPending()
    this.lastInput = now
  }

  setSignals(next: Partial<Signals>): void {
    this.advance()
    const gainedFocus = (next.focused === true && !this.signals.focused) || (next.visible === true && !this.signals.visible)
    this.signals = { ...this.signals, ...next }
    if (!this.countsNow()) this.continuousFrom = null
    if (gainedFocus && !this.book) this.input() // coming back to the window is an action
  }

  setContext(next: StudyContext): void {
    this.advance() // close the old track's slice at this instant
    this.ctx = next
  }

  pause(): void {
    this.advance()
    this.pending = [] // an unconfirmed stretch is never kept through a pause
    this.paused = true
    this.continuousFrom = null
    this.activeWhilePausedMs = 0
    this.lastPausedInput = null
  }

  resume(): void {
    this.advance()
    this.paused = false
    this.activeWhilePausedMs = 0
    this.lastPausedInput = null
    this.lastInput = this.lastMono
  }

  startBook(): void {
    this.advance()
    this.commitPending()
    this.book = true
    this.bookStoppedUnanswered = false
    this.paused = false
    this.lastInput = this.lastMono
    this.continuousFrom = null
  }

  /** Answer to "Still reading?". */
  stillReading(): void {
    this.advance()
    if (!this.book) return
    this.commitPending()
    this.lastInput = this.lastMono
  }

  stopBook(): void {
    this.advance()
    this.commitPending()
    this.book = false
    this.lastInput = this.lastMono
  }

  /** True once after book mode stopped itself because "Still reading?" went unanswered. */
  takeBookTimeout(): boolean {
    const v = this.bookStoppedUnanswered
    this.bookStoppedUnanswered = false
    return v
  }

  // --- outputs ----------------------------------------------------------------------------

  snapshot(): Snapshot {
    this.advance()
    const now = this.lastMono
    const day = istDay.format(this.clock.wall())
    const todayByTrack: Record<string, number> = {}
    for (const [k, ms] of this.credited) {
      const [d, track] = k.split('|')
      if (d === day) todayByTrack[track] = (todayByTrack[track] ?? 0) + ms
    }
    const continuousMs = this.continuousFrom === null ? 0 : now - this.continuousFrom
    return {
      state: this.state(),
      todayByTrack,
      continuousMs,
      offerBreak: !this.book && continuousMs >= BREAK_AFTER_MS,
      offerResume: this.paused && this.activeWhilePausedMs >= RESUME_HINT_MS,
      askStillReading: this.book && now - this.lastInput >= BOOK_CHECK_MS,
      context: this.ctx,
    }
  }

  /** Rows whose value grew since the server last acknowledged them. Values are minute totals. */
  beatsToSend(limit = 500): Beat[] {
    this.advance()
    const out: Beat[] = []
    for (const r of this.rows.values()) {
      const s = seconds(r.ms)
      if (s <= r.sent) continue
      out.push({
        minute_start: new Date(r.minute).toISOString(),
        active_seconds: s,
        client_id: this.clientId,
        track: r.track,
        ...(r.lessonId ? { lesson_id: r.lessonId } : {}),
        ...(r.questionSlug ? { question_slug: r.questionSlug } : {}),
      })
      if (out.length >= limit) break
    }
    return out
  }

  /** The server took `sent` (except the `rejected` indexes): remember it and drop finished rows. */
  ack(sent: Beat[], rejected: number[] = []): void {
    const bad = new Set(rejected)
    sent.forEach((b, i) => {
      const key = rowKey(Date.parse(b.minute_start), { track: b.track, lessonId: b.lesson_id, questionSlug: b.question_slug })
      const r = this.rows.get(key)
      if (!r) return
      if (bad.has(i)) this.rows.delete(key)
      else r.sent = Math.max(r.sent, b.active_seconds)
    })
    this.prune()
  }

  /** For localStorage: survives a refresh or a crash. Held-back time is not saved. */
  serialize(): string {
    this.advance()
    return JSON.stringify([...this.rows.values()])
  }

  restore(json: string | null): void {
    if (!json) return
    let saved: unknown
    try {
      saved = JSON.parse(json)
    } catch {
      return
    }
    if (!Array.isArray(saved)) return
    for (const r of saved as Row[]) {
      if (typeof r?.minute !== 'number' || typeof r.track !== 'string' || typeof r.ms !== 'number') continue
      const key = rowKey(r.minute, r)
      const cur = this.rows.get(key)
      if (!cur || cur.ms < r.ms) this.rows.set(key, { ...r, sent: Math.max(0, Number(r.sent) || 0), ms: Math.min(MINUTE_MS, Math.max(0, r.ms)) })
    }
    this.prune()
  }

  get rowCount(): number {
    return this.rows.size
  }

  // --- internals --------------------------------------------------------------------------

  private state(): TimerState {
    if (this.book) return this.lastMono - this.lastInput >= BOOK_CHECK_MS ? 'book-check' : 'book'
    if (this.paused) return 'paused'
    if (!this.signals.visible || !this.signals.focused) return 'away'
    if (!this.signals.playing && this.lastMono - this.lastInput >= IDLE_MS) return 'away'
    return 'counting'
  }

  private countsNow(): boolean {
    if (this.book) return true
    return !this.paused && this.signals.visible && this.signals.focused
  }

  /** Credit [lastMono, now] under the signals that held during it, then move lastMono to now. */
  private advance(): void {
    const b = this.clock.mono()
    const a = this.lastMono
    if (b <= a) return
    this.lastMono = b
    const wallOffset = this.clock.wall() - b

    if (!this.countsNow()) return
    if (!this.book && b - a > MAX_GAP_MS) {
      // Asleep or frozen: not study time, and the run of continuous counting ends.
      this.continuousFrom = null
      return
    }
    if (!this.book && this.signals.playing) this.lastInput = b

    const keepUntil = this.lastInput + (this.book ? BOOK_CHECK_MS : GRACE_MS)
    const dropAt = this.lastInput + (this.book ? BOOK_CHECK_MS + BOOK_ANSWER_MS : IDLE_MS)
    const track = this.book ? { track: BOOK_TRACK } : this.ctx

    const commitEnd = Math.min(b, keepUntil)
    if (commitEnd > a) this.addSlices(a, commitEnd, wallOffset, track, true)
    const holdStart = Math.max(a, keepUntil)
    const holdEnd = Math.min(b, dropAt)
    if (holdEnd > holdStart) this.addSlices(holdStart, holdEnd, wallOffset, track, false)

    if (b >= dropAt) {
      this.pending = []
      this.continuousFrom = null
      if (this.book) {
        this.book = false
        this.bookStoppedUnanswered = true
        this.lastInput = b - IDLE_MS // nobody answered: away until the next real input
      }
    } else if (this.continuousFrom === null) {
      this.continuousFrom = a
    }
  }

  private addSlices(a: number, b: number, wallOffset: number, ctx: StudyContext, commit: boolean): void {
    let t = a
    while (t < b) {
      const wall = t + wallOffset
      const minute = Math.floor(wall / MINUTE_MS) * MINUTE_MS
      const end = Math.min(b, minute + MINUTE_MS - wallOffset)
      const ms = Math.max(0, end - t)
      if (ms > 0) {
        const slice: Slice = { key: rowKey(minute, ctx), row: { minute, track: ctx.track, lessonId: ctx.lessonId, questionSlug: ctx.questionSlug }, ms }
        if (commit) this.commit(slice)
        else this.pending.push(slice)
      }
      if (end <= t) break
      t = end
    }
  }

  private commitPending(): void {
    for (const s of this.pending) this.commit(s)
    this.pending = []
  }

  private commit(s: Slice): void {
    const r = this.rows.get(s.key) ?? { ...s.row, ms: 0, sent: 0 }
    const before = r.ms
    r.ms = Math.min(MINUTE_MS, r.ms + s.ms)
    this.rows.set(s.key, r)
    const day = istDay.format(s.row.minute)
    const k = `${day}|${s.row.track}`
    this.credited.set(k, (this.credited.get(k) ?? 0) + (r.ms - before))
    if (this.rows.size > MAX_ROWS) this.prune()
  }

  private prune(): void {
    const current = Math.floor(this.clock.wall() / MINUTE_MS) * MINUTE_MS
    for (const [k, r] of this.rows) {
      const closed = r.minute < current - MINUTE_MS
      if ((closed && r.sent >= seconds(r.ms)) || r.minute < current - MAX_ROW_AGE_MS) this.rows.delete(k)
    }
    // Offline for days: keep the newest rows, drop the oldest first.
    if (this.rows.size > MAX_ROWS) {
      const sorted = [...this.rows.entries()].sort((x, y) => x[1].minute - y[1].minute)
      for (const [k] of sorted.slice(0, this.rows.size - MAX_ROWS)) this.rows.delete(k)
    }
  }
}

// --- sync: the offline queue ------------------------------------------------------------------

export interface SyncDeps {
  post: (beats: Beat[]) => Promise<{ accepted: number; rejected: { index: number }[] }>
  /** Monotonic ms, for backoff. */
  mono: () => number
}

export const BACKOFF_FIRST_MS = 5_000
export const BACKOFF_MAX_MS = 5 * MINUTE_MS

/** Sends what changed; after a failure waits 5 s, 10 s, 20 s ... up to 5 min. Retries are safe:
 *  the server keeps the larger value for a row it has seen. */
export class StudySync {
  private failures = 0
  private notBefore = 0
  private inFlight = false

  private readonly timer: StudyTimer
  private readonly deps: SyncDeps

  constructor(timer: StudyTimer, deps: SyncDeps) {
    this.timer = timer
    this.deps = deps
  }

  get nextAttemptAt(): number {
    return this.notBefore
  }

  async flush(force = false): Promise<'sent' | 'idle' | 'waiting' | 'failed'> {
    if (this.inFlight) return 'waiting'
    if (!force && this.deps.mono() < this.notBefore) return 'waiting'
    const beats = this.timer.beatsToSend()
    if (!beats.length) return 'idle'
    this.inFlight = true
    try {
      const res = await this.deps.post(beats)
      this.timer.ack(beats, res.rejected.map((r) => r.index))
      this.failures = 0
      this.notBefore = 0
      return 'sent'
    } catch {
      this.failures++
      this.notBefore = this.deps.mono() + Math.min(BACKOFF_MAX_MS, BACKOFF_FIRST_MS * 2 ** (this.failures - 1))
      return 'failed'
    } finally {
      this.inFlight = false
    }
  }
}

// --- which track gets the time ----------------------------------------------------------------

/** What's open, from the URL. The server has the last word on lessons and questions. */
const decode = (segment: string) => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment // a malformed escape such as %E0 must never crash the page
  }
}

export function studyContextFromPath(pathname: string): StudyContext {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (/^\/tracks\/system-design(?:\/|$)/.test(path)) return { track: 'system_design' }
  let m = /^\/tracks\/([^/]+)\/([^/]+)$/.exec(path)
  if (m && m[2] !== 'lessons') return { track: m[1], lessonId: decode(m[2]) }
  m = /^\/tracks\/([^/]+)/.exec(path)
  if (m) return { track: m[1] }
  m = /^\/practice\/([^/]+)$/.exec(path)
  if (m) return { track: 'dsa', questionSlug: decode(m[1]) }
  m = /^\/lesson\/([^/]+)$/.exec(path)
  if (m) return { track: 'planning', lessonId: decode(m[1]) }
  m = /^\/mixed-review\/([^/]+)$/.exec(path)
  if (m) return { track: m[1] }
  if (path === '/private/resume') return { track: 'interview_prep' }
  return { track: 'planning' }
}
