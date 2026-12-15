/**
 * Pure rate limiters for RateLimiterSimulator (backend-m8-rate-limit-algorithms).
 * Three policies run over the same fixed list of request times (in seconds), so the same input always gives the same rows.
 *
 *   fixed   : a counter per window, window = floor(t / WINDOW). Allowed while the counter is below LIMIT. Resets at each edge.
 *   bucket  : holds up to CAPACITY tokens, refilled lazily: tokens = min(CAPACITY, tokens + (t - last) * RATE). A request spends 1.
 *   sliding : keeps the times of allowed requests; only those later than t - WINDOW count. Allowed while fewer than LIMIT are kept.
 *
 * Retry-After is the whole seconds (rounded up) until a retry could succeed. No Math.random(), no clock, no DOM.
 */

export type Policy = 'fixed' | 'bucket' | 'sliding'
export type ScenarioId = 'edge-burst' | 'steady' | 'flood'

export const LIMIT = 3 // requests per window (fixed and sliding)
export const WINDOW = 10 // seconds
export const CAPACITY = 3 // bucket size
export const RATE = 0.5 // tokens per second
const EPS = 1e-9

export type Scenario = { id: ScenarioId; title: string; note: string; times: number[] }

export const SCENARIOS: Scenario[] = [
  { id: 'edge-burst', title: 'Three requests, then three more across a window edge', note: 'Three requests at 9 s, three more at 11 s.', times: [9, 9, 9, 11, 11, 11] },
  { id: 'steady', title: 'One request every 2 seconds', note: 'Ten requests, 0 s to 18 s, one every 2 seconds.', times: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18] },
  { id: 'flood', title: 'One request every second', note: 'Thirteen requests, 0 s to 12 s, one every second.', times: Array.from({ length: 13 }, (_, i) => i) },
]

export const POLICY_TITLES: Record<Policy, string> = { fixed: 'Fixed window', bucket: 'Token bucket', sliding: 'Sliding window log' }
export const POLICY_RULES: Record<Policy, string> = {
  fixed: `${LIMIT} requests per ${WINDOW}-second window; the counter resets at ${WINDOW} s, ${2 * WINDOW} s, and so on.`,
  bucket: `Holds up to ${CAPACITY} tokens, earns ${RATE} a second, a request spends 1.`,
  sliding: `At most ${LIMIT} allowed requests in any trailing ${WINDOW} seconds.`,
}

export type Row = {
  t: number
  allowed: boolean
  /** Whole seconds to wait before a retry could succeed; null when the request was allowed. */
  retryAfter: number | null
  /** Plain text of the limiter's state after this request. */
  state: string
}

const ceilSec = (x: number) => Math.max(1, Math.ceil(x - EPS))
const num = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1))
const tokensLeft = (x: number) => `${num(x)} ${x === 1 ? 'token' : 'tokens'} left`

export function runFixed(times: readonly number[]): Row[] {
  const count = new Map<number, number>()
  return times.map((t) => {
    const w = Math.floor(t / WINDOW)
    const c = count.get(w) ?? 0
    const window = `window ${w * WINDOW} to ${(w + 1) * WINDOW} s`
    if (c < LIMIT) {
      count.set(w, c + 1)
      return { t, allowed: true, retryAfter: null, state: `${c + 1} of ${LIMIT} used, ${window}` }
    }
    return { t, allowed: false, retryAfter: ceilSec((w + 1) * WINDOW - t), state: `${c} of ${LIMIT} used, ${window}` }
  })
}

export function runBucket(times: readonly number[]): Row[] {
  let tokens = CAPACITY
  let last: number | null = null
  return times.map((t) => {
    if (last !== null) tokens = Math.min(CAPACITY, tokens + (t - last) * RATE)
    last = t
    if (tokens >= 1 - EPS) {
      tokens -= 1
      return { t, allowed: true, retryAfter: null, state: tokensLeft(tokens) }
    }
    return { t, allowed: false, retryAfter: ceilSec((1 - tokens) / RATE), state: tokensLeft(tokens) }
  })
}

export function runSliding(times: readonly number[]): Row[] {
  let log: number[] = []
  return times.map((t) => {
    log = log.filter((x) => x > t - WINDOW)
    if (log.length < LIMIT) {
      log.push(t)
      return { t, allowed: true, retryAfter: null, state: `${log.length} of ${LIMIT} in the last ${WINDOW} s` }
    }
    return { t, allowed: false, retryAfter: ceilSec(log[0] + WINDOW - t), state: `${log.length} of ${LIMIT} in the last ${WINDOW} s` }
  })
}

export function run(policy: Policy, times: readonly number[]): Row[] {
  return policy === 'fixed' ? runFixed(times) : policy === 'bucket' ? runBucket(times) : runSliding(times)
}

/** Most allowed requests that fall inside any span of `span` seconds (both ends included). */
export function mostInSpan(rows: readonly Row[], span = 2): number {
  const ok = rows.filter((r) => r.allowed).map((r) => r.t)
  let best = 0
  for (const s of ok) best = Math.max(best, ok.filter((x) => x >= s && x <= s + span).length)
  return best
}

export const allowedCount = (rows: readonly Row[]) => rows.filter((r) => r.allowed).length

export const scenario = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]
