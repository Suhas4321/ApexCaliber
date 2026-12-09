/**
 * The maths behind RetrievalPipelineSimulator. Each chunk carries its rank in the keyword (BM25)
 * list and in the meaning (dense) list, or null when that search did not return it. Reciprocal
 * rank fusion adds 1 / (k + rank) for every list a chunk appears in (Cormack et al. 2009, k = 60).
 * Then an optional metadata filter drops chunks, an optional re-ranker reorders what is left, and
 * the top few are sent to the model.
 */
export type RChunk = { id: string; text: string; tag: string; bm25: number | null; dense: number | null; rerank: number; gold?: boolean }
export type RScenario = { label: string; query: string; chunks: RChunk[]; filter?: { label: string; tag: string } }
export type RetrievalConfig = { k: number; top_k: number; scenarios: RScenario[] }
export type Stages = { keyword: boolean; meaning: boolean; filter: boolean; rerank: boolean }

export type Part = { list: 'keyword' | 'meaning'; rank: number; value: number }
export type Fused = { chunk: RChunk; parts: Part[]; score: number }
export type LostAt = 'search' | 'filter' | 'cut' | null

export type Pipeline = {
  keyword: RChunk[]
  meaning: RChunk[]
  fused: Fused[]
  filteredOut: Fused[]
  ranked: Fused[]
  sent: Fused[]
  gold: RChunk | undefined
  lostAt: LostAt
}

const ranked = (chunks: RChunk[], key: 'bm25' | 'dense') =>
  chunks.filter((c) => c[key] !== null).sort((a, b) => (a[key] as number) - (b[key] as number))

export function rrf(rank: number, k: number) {
  return 1 / (k + rank)
}

export function runPipeline(sc: RScenario, cfg: { k: number; top_k: number }, st: Stages): Pipeline {
  const keyword = st.keyword ? ranked(sc.chunks, 'bm25') : []
  const meaning = st.meaning ? ranked(sc.chunks, 'dense') : []

  const byId = new Map<string, Fused>()
  const add = (list: Part['list'], items: RChunk[]) =>
    items.forEach((c, i) => {
      const f = byId.get(c.id) ?? { chunk: c, parts: [], score: 0 }
      const value = rrf(i + 1, cfg.k)
      f.parts.push({ list, rank: i + 1, value })
      f.score += value
      byId.set(c.id, f)
    })
  add('keyword', keyword)
  add('meaning', meaning)
  const best = (f: Fused) => Math.min(...f.parts.map((p) => p.rank))
  const fused = [...byId.values()].sort((a, b) => b.score - a.score || best(a) - best(b) || a.chunk.id.localeCompare(b.chunk.id))

  const filtering = st.filter && sc.filter
  const filteredOut = filtering ? fused.filter((f) => f.chunk.tag !== sc.filter!.tag) : []
  const kept = filtering ? fused.filter((f) => f.chunk.tag === sc.filter!.tag) : fused
  const order = st.rerank ? [...kept].sort((a, b) => b.chunk.rerank - a.chunk.rerank) : kept
  const sent = order.slice(0, cfg.top_k)

  const gold = sc.chunks.find((c) => c.gold)
  const has = (list: Fused[]) => !!gold && list.some((f) => f.chunk.id === gold.id)
  const lostAt: LostAt = !gold ? null : !has(fused) ? 'search' : has(filteredOut) ? 'filter' : !has(sent) ? 'cut' : null
  return { keyword, meaning, fused, filteredOut, ranked: order, sent, gold, lostAt }
}
