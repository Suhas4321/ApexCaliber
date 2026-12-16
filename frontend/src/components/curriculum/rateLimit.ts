/**
 * Rate limiter model for RateLimiterSimulator (Backend Tier A, backend-m6-rate-limit-algorithms).
 *
 * One client, one limit: 5 requests per 5 seconds. Four algorithms see the same arrivals:
 *  - token bucket: 5 tokens, starts full, refills 1 token per second (continuously), 1 token per request;
 *  - fixed window: at most 5 allowed requests in each clock-aligned window [0,5), [5,10), ...;
 *  - sliding window log: at most 5 allowed requests with a time t' where now - 5 s < t' <= now;
 *  - sliding window counter (Cloudflare's estimate): previous window's allowed count, weighted by how
 *    much of it still overlaps the last 5 s, plus this window's allowed count; allow while that is below 5.
 * Only allowed requests are counted. Times are whole milliseconds so the sums stay exact.
 * The counts were checked against an independent Python model (16 Dec 2026, see the tests).
 */

export type Algo = 'token-bucket' | 'fixed-window' | 'sliding-log' | 'sliding-counter'
export type Pattern = 'burst' | 'boundary' | 'steady'

export type RateLimitConfig = { pattern?: Pattern }

export const LIMIT = 5
export const WINDOW_MS = 5000
export const REFILL_PER_S = 1

export const ALGOS: { id: Algo; label: string; rule: string }[] = [
  { id: 'token-bucket', label: 'Token bucket', rule: '5 tokens, +1 each second, 1 per request' },
  { id: 'fixed-window', label: 'Fixed window', rule: '5 per window: 0 to 5 s, 5 to 10 s' },
  { id: 'sliding-log', label: 'Sliding log', rule: '5 in any last 5 s, every time kept' },
  { id: 'sliding-counter', label: 'Sliding counter', rule: 'Last window weighted + this window, under 5' },
]

export const PATTERNS: { id: Pattern; label: string; blurb: string; arrivals: [number, number][] }[] = [
  {
    id: 'burst',
    label: 'Burst of 10',
    blurb: '10 requests arrive at 0 s, then 3 more at 2 s.',
    arrivals: [[0, 10], [2000, 3]],
  },
  {
    id: 'boundary',
    label: 'Window edge',
    blurb: '5 requests arrive at 4.5 s and 5 more at 5.5 s, one second apart, either side of the fixed window edge at 5 s.',
    arrivals: [[4500, 5], [5500, 5]],
  },
  {
    id: 'steady',
    label: 'Steady 2 per second',
    blurb: 'One request every 0.5 s for 10 s: 20 requests, twice the 1 per second that the limit allows on average.',
    arrivals: Array.from({ length: 20 }, (_, i) => [i * 500, 1] as [number, number]),
  },
]

export function normalise(cfg: RateLimitConfig = {}): Required<RateLimitConfig> {
  return { pattern: PATTERNS.some((p) => p.id === cfg.pattern) ? (cfg.pattern as Pattern) : 'burst' }
}

export function formatS(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`
}

/** One algorithm's verdict for one request, and its state just after deciding. */
export type Decision = { req: number; at: number; allowed: boolean; state: string }

export type Moment = {
  at: number
  arrived: number
  /** Allowed count per algorithm at this moment. */
  allowed: Record<Algo, number>
  /** Each algorithm's state after this moment, in words. */
  state: Record<Algo, string>
  line: string
}

export type RateLimitRun = {
  pattern: Pattern
  total: number
  decisions: Record<Algo, Decision[]>
  moments: Moment[]
  totals: Record<Algo, number>
  /** The most requests each algorithm allowed within any 1 s span (both ends included). */
  peakPerSecond: Record<Algo, number>
  explanation: string
}

type Limiter = { decide: (at: number) => boolean; state: (at: number) => string }

function round1(n: number): string {
  return (Math.round(n * 10) / 10).toString()
}

function tokenBucket(): Limiter {
  // Tokens kept in thousandths so refill (1 per 1000 ms) stays exact.
  let milli = LIMIT * 1000
  let last = 0
  const refill = (at: number) => {
    milli = Math.min(LIMIT * 1000, milli + (at - last) * REFILL_PER_S)
    last = at
  }
  return {
    decide(at) {
      refill(at)
      if (milli >= 1000) {
        milli -= 1000
        return true
      }
      return false
    },
    state(at) {
      refill(at)
      const left = round1(milli / 1000)
      return `${left} ${left === '1' ? 'token' : 'tokens'} left`
    },
  }
}

function fixedWindow(): Limiter {
  let start = 0
  let count = 0
  const roll = (at: number) => {
    const s = Math.floor(at / WINDOW_MS) * WINDOW_MS
    if (s !== start) {
      start = s
      count = 0
    }
  }
  return {
    decide(at) {
      roll(at)
      if (count < LIMIT) {
        count += 1
        return true
      }
      return false
    },
    state(at) {
      roll(at)
      return `${count} of 5 in the ${formatS(start)} to ${formatS(start + WINDOW_MS)} window`
    },
  }
}

function slidingLog(): Limiter {
  let log: number[] = []
  const trim = (at: number) => {
    log = log.filter((t) => t > at - WINDOW_MS)
  }
  return {
    decide(at) {
      trim(at)
      if (log.length < LIMIT) {
        log.push(at)
        return true
      }
      return false
    },
    state(at) {
      trim(at)
      return `${log.length} of 5 in the last 5 s`
    },
  }
}

function slidingCounter(): Limiter {
  const counts = new Map<number, number>()
  // estimate * WINDOW_MS, as an integer: prev * (WINDOW_MS - elapsed) + curr * WINDOW_MS.
  const scaled = (at: number) => {
    const w = Math.floor(at / WINDOW_MS)
    const elapsed = at - w * WINDOW_MS
    return (counts.get(w - 1) ?? 0) * (WINDOW_MS - elapsed) + (counts.get(w) ?? 0) * WINDOW_MS
  }
  return {
    decide(at) {
      if (scaled(at) < LIMIT * WINDOW_MS) {
        const w = Math.floor(at / WINDOW_MS)
        counts.set(w, (counts.get(w) ?? 0) + 1)
        return true
      }
      return false
    },
    state(at) {
      return `estimate ${round1(scaled(at) / WINDOW_MS)} of 5`
    },
  }
}

const MAKERS: Record<Algo, () => Limiter> = {
  'token-bucket': tokenBucket,
  'fixed-window': fixedWindow,
  'sliding-log': slidingLog,
  'sliding-counter': slidingCounter,
}

function peak(times: number[]): number {
  let best = 0
  for (const t of times) best = Math.max(best, times.filter((u) => u >= t && u <= t + 1000).length)
  return best
}

const EXPLAIN: Record<Pattern, string> = {
  burst:
    'Every algorithm lets the first 5 through, because 5 is the limit. At 2 s only the token bucket has refilled, by 2 tokens; the windows still hold the 5 from 0 s.',
  boundary:
    'The fixed window let 10 through in one second, because the counter reset at 5 s. The sliding log saw 5 in the last 5 s and let none of the second group through. The bucket and the sliding counter each let 1 more through.',
  steady:
    'Over 10 s the token bucket let 14 through: its 5 saved tokens, then about 1 a second. The other three let 10 through, 5 per 5 s. The fixed window and the log let 5 through at once and then nothing for a while; the sliding counter let every other request through after 5 s.',
}

export function simulateRateLimit(cfg: RateLimitConfig = {}): RateLimitRun {
  const { pattern } = normalise(cfg)
  const spec = PATTERNS.find((p) => p.id === pattern)!
  const limiters = Object.fromEntries(ALGOS.map((a) => [a.id, MAKERS[a.id]()])) as Record<Algo, Limiter>
  const decisions = Object.fromEntries(ALGOS.map((a) => [a.id, [] as Decision[]])) as Record<Algo, Decision[]>
  const moments: Moment[] = []
  let req = 0
  for (const [at, n] of spec.arrivals) {
    const allowed = Object.fromEntries(ALGOS.map((a) => [a.id, 0])) as Record<Algo, number>
    for (let i = 0; i < n; i++) {
      req += 1
      for (const a of ALGOS) {
        const ok = limiters[a.id].decide(at)
        if (ok) allowed[a.id] += 1
        decisions[a.id].push({ req, at, allowed: ok, state: '' })
      }
    }
    const state = Object.fromEntries(ALGOS.map((a) => [a.id, limiters[a.id].state(at)])) as Record<Algo, string>
    for (const a of ALGOS) for (const d of decisions[a.id].slice(-n)) d.state = state[a.id]
    const who = n === 1 ? '1 request arrives' : `${n} requests arrive`
    const parts = ALGOS.map((a, i) => `${i === 0 ? a.label : a.label.toLowerCase()} allows ${allowed[a.id]} (${state[a.id]})`)
    moments.push({ at, arrived: n, allowed, state, line: `${who}. ${parts.join('; ')}.` })
  }
  const totals = Object.fromEntries(ALGOS.map((a) => [a.id, decisions[a.id].filter((d) => d.allowed).length])) as Record<Algo, number>
  const peakPerSecond = Object.fromEntries(
    ALGOS.map((a) => [a.id, peak(decisions[a.id].filter((d) => d.allowed).map((d) => d.at))]),
  ) as Record<Algo, number>
  return { pattern, total: req, decisions, moments, totals, peakPerSecond, explanation: EXPLAIN[pattern] }
}
