/** Pure maths for the AttentionSimulator (tested in tests/attention.test.mjs). */

export type AttnToken = { text: string; q: number[]; k: number[] }
export type AttnSentence = { label: string; tokens: AttnToken[] }
export type AttentionConfig = { features: string[]; focus: string; sentences: AttnSentence[] }

const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0)

/**
 * Scaled dot-product attention for one token, as in "Attention Is All You Need":
 *   score_j = q_i · k_j / √d,   weights = softmax(scores),   output = Σ weight_j · v_j
 * Causal, like a GPT-style model: token i sees tokens 0..i only; later tokens get no weight.
 * In this toy the value of each token is its key (real models learn a separate value matrix).
 */
export function attend(tokens: AttnToken[], i: number) {
  const d = tokens[i].q.length
  const scores = tokens.map((t, j) => (j <= i ? dot(tokens[i].q, t.k) / Math.sqrt(d) : null))
  const seen = scores.filter((s): s is number => s !== null)
  const m = Math.max(...seen)
  const e = scores.map((s) => (s === null ? 0 : Math.exp(s - m)))
  const sum = e.reduce((a, b) => a + b, 0)
  const weights = e.map((v) => v / sum)
  const output = tokens[i].k.map((_, f) => tokens.reduce((s, t, j) => s + weights[j] * t.k[f], 0))
  return { scores, weights, output }
}
