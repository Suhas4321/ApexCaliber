/** Pure maths for the SamplingSimulator (tested in tests/sampling.test.mjs). */

export type Candidate = { token: string; logit: number }
export type SamplingConfig = { prompt: string; candidates: Candidate[]; seed?: number; temperature?: number; top_p?: number }

/** mulberry32: a tiny seeded PRNG, so draws are repeatable. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Chances after temperature and top-p, in the candidates' order. Exported for tests. */
export function distribution(cands: Candidate[], temperature: number, topP: number) {
  const best = cands.reduce((b, c, i) => (c.logit > cands[b].logit ? i : b), 0)
  let p: number[]
  if (temperature <= 0) {
    p = cands.map((_, i) => (i === best ? 1 : 0))
  } else {
    const z = cands.map((c) => c.logit / temperature)
    const m = Math.max(...z)
    const e = z.map((v) => Math.exp(v - m))
    const s = e.reduce((a, b) => a + b, 0)
    p = e.map((v) => v / s)
  }
  const order = p.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0])
  const kept = new Set<number>()
  let sum = 0
  for (const [v, i] of order) {
    kept.add(i)
    sum += v
    if (sum >= topP - 1e-9) break
  }
  const keptSum = [...kept].reduce((a, i) => a + p[i], 0)
  return p.map((v, i) => ({ before: v, after: kept.has(i) ? v / keptSum : 0, kept: kept.has(i) }))
}
