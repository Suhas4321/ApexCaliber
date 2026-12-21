/**
 * Pure model for TailLatencySimulator (backend-m10-percentiles-tail-latency).
 * Fixed, made-up latency samples (no Math.random), nearest-rank percentiles, fan-out odds,
 * and why averaging two servers' p99 is wrong while merging their raw samples (or histograms) is right.
 */

/** Nearest-rank percentile: the smallest value with at least p% of samples at or below it. */
export function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length))
  return sorted[rank - 1]
}

export const mean = (values: readonly number[]) => Math.round(values.reduce((s, v) => s + v, 0) / values.length)

/**
 * 100 requests to one service, in ms. Most take 20 to 60 ms; four are slow (GC pause, cold cache, a retry).
 * Deterministic so the lesson's numbers never drift.
 */
export const ONE_SERVICE: readonly number[] = Array.from({ length: 100 }, (_, i) => {
  if (i === 13) return 1200
  if (i === 41) return 900
  if (i === 67) return 450
  if (i === 88) return 300
  return 20 + ((i * 37) % 41)
})

/** Chance that a page calling `calls` services in parallel waits on at least one slow call. */
export function slowPageChance(calls: number, slowChance: number): number {
  return 1 - Math.pow(1 - slowChance, calls)
}

/** Two servers behind one load balancer. A is quiet; B is busy and has a heavier tail. */
export const SERVER_A: readonly number[] = Array.from({ length: 90 }, (_, i) => 20 + ((i * 7) % 30))
export const SERVER_B: readonly number[] = Array.from({ length: 10 }, (_, i) => [80, 95, 110, 130, 150, 400, 600, 800, 950, 1100][i])

export type MergeView = { a: number; b: number; averaged: number; merged: number }

export function mergeView(p = 99): MergeView {
  const a = percentile(SERVER_A, p)
  const b = percentile(SERVER_B, p)
  return { a, b, averaged: Math.round((a + b) / 2), merged: percentile([...SERVER_A, ...SERVER_B], p) }
}

/** Histogram buckets (upper bounds, ms), Prometheus style. Counts add across servers; quantiles don't. */
export const BUCKETS: readonly number[] = [50, 100, 250, 500, 1000, 2000]

export function bucketCounts(values: readonly number[]): number[] {
  return BUCKETS.map((le) => values.filter((v) => v <= le).length)
}

/** Upper bound of the bucket that holds the p-th percentile, from cumulative counts. */
export function bucketPercentile(cumulative: readonly number[], total: number, p: number): number {
  const rank = Math.max(1, Math.ceil((p / 100) * total))
  const i = cumulative.findIndex((c) => c >= rank)
  return BUCKETS[i]
}
