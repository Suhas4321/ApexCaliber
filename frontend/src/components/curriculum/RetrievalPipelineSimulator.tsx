/**
 * RetrievalPipelineSimulator (GenAI Tier A, 01_GENAI § 6): about eight chunks, a keyword (BM25)
 * list and a meaning (dense) list, a reciprocal rank fusion merge with 1 / (k + rank) shown for
 * each chunk, a metadata filter and a re-ranker. The learner switches stages on and off and sees
 * whether the answer chunk reaches the model, and if not, which stage lost it. The ranks and
 * re-rank scores are hand-picked, illustrative numbers; the fusion maths is real.
 */
import { useId, useMemo, useState } from 'react'

import { runPipeline, type Fused, type RChunk, type RetrievalConfig, type Stages } from './retrieval'

export type { RetrievalConfig }

const ALL_ON: Stages = { keyword: true, meaning: true, filter: true, rerank: true }

function Chunk({ c, rank }: { c: RChunk; rank?: number }) {
  return (
    <li className="cv-rag__item" data-gold={c.gold || undefined}>
      {rank !== undefined && <span className="cv-rag__rank" aria-label={`rank ${rank}`}>{rank}</span>}
      <span className="cv-rag__id">{c.id}</span>
      <span className="cv-rag__text">{c.text}</span>
      {c.gold && <span className="cv-rag__gold">answer</span>}
    </li>
  )
}

const formula = (f: Fused, k: number) =>
  `${f.parts.map((p) => `1/(${k}+${p.rank})`).join(' + ')} = ${f.score.toFixed(4)}`

export default function RetrievalPipelineSimulator({ config, alt }: { config: RetrievalConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [s, setS] = useState(0)
  const [st, setSt] = useState<Stages>(ALL_ON)
  const sc = config.scenarios[s]
  const p = useMemo(() => runPipeline(sc, config, st), [sc, config, st])
  const toggle = (key: keyof Stages) => setSt((x) => ({ ...x, [key]: !x[key] }))
  const filtered = new Set(p.filteredOut.map((f) => f.chunk.id))
  const gold = p.gold
  const goldAt = gold ? p.ranked.findIndex((f) => f.chunk.id === gold.id) + 1 : 0

  const status = !st.keyword && !st.meaning
    ? 'Switch on at least one search to find anything.'
    : !gold ? `${p.sent.length} chunks reach the model.`
    : p.lostAt === null ? `The answer chunk ${gold.id} reaches the model at #${goldAt}.`
    : p.lostAt === 'search' ? `No search that is switched on finds the answer chunk ${gold.id}.`
    : p.lostAt === 'filter' ? `The filter drops the answer chunk ${gold.id}: it is tagged "${gold.tag}", not "${sc.filter?.tag}".`
    : `The answer chunk ${gold.id} is found, but ranks #${goldAt}, below the top ${config.top_k} sent to the model.`

  return (
    <div className="cv-sim cv-rag" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      {config.scenarios.length > 1 && (
        <div className="cv-seg" role="radiogroup" aria-label="Case">
          {config.scenarios.map((x, i) => (
            <button key={x.label} type="button" role="radio" aria-checked={i === s} className="cv-seg__btn"
              onClick={() => { setS(i); setSt(ALL_ON) }}>{x.label}</button>
          ))}
        </div>
      )}

      <p className="cv-rag__query"><span className="cv-rag__label">Question</span> {sc.query}</p>

      <fieldset className="cv-rag__stages">
        <legend className="cv-rag__label">Stages</legend>
        <label className="cv-check"><input type="checkbox" checked={st.keyword} onChange={() => toggle('keyword')} /> Keyword search (BM25)</label>
        <label className="cv-check"><input type="checkbox" checked={st.meaning} onChange={() => toggle('meaning')} /> Meaning search (vectors)</label>
        {sc.filter && <label className="cv-check"><input type="checkbox" checked={st.filter} onChange={() => toggle('filter')} /> Filter: {sc.filter.label}</label>}
        <label className="cv-check"><input type="checkbox" checked={st.rerank} onChange={() => toggle('rerank')} /> Re-ranker</label>
      </fieldset>

      <div className="cv-rag__lists">
        <section className="cv-rag__panel" aria-label="Keyword search results" data-off={!st.keyword || undefined}>
          <p className="cv-rag__h">Keyword (BM25)</p>
          {st.keyword ? <ol className="cv-rag__ol">{p.keyword.map((c, i) => <Chunk key={c.id} c={c} rank={i + 1} />)}</ol> : <p className="cv-rag__off">Off</p>}
        </section>
        <section className="cv-rag__panel" aria-label="Meaning search results" data-off={!st.meaning || undefined}>
          <p className="cv-rag__h">Meaning (vectors)</p>
          {st.meaning ? <ol className="cv-rag__ol">{p.meaning.map((c, i) => <Chunk key={c.id} c={c} rank={i + 1} />)}</ol> : <p className="cv-rag__off">Off</p>}
        </section>
      </div>

      <section className="cv-rag__panel" aria-label="Fused ranking">
        <p className="cv-rag__h">Fused with RRF, k = {config.k}</p>
        <ol className="cv-rag__ol">
          {p.fused.map((f) => (
            <li key={f.chunk.id} className="cv-rag__fused" data-gold={f.chunk.gold || undefined} data-out={filtered.has(f.chunk.id) || undefined}>
              <span className="cv-rag__id">{f.chunk.id}</span>
              <span className="cv-rag__math">{formula(f, config.k)}</span>
              {filtered.has(f.chunk.id) && <span className="cv-rag__note">filtered out: {f.chunk.tag}</span>}
              {f.chunk.gold && <span className="cv-rag__gold">answer</span>}
            </li>
          ))}
        </ol>
      </section>

      <section className="cv-rag__panel cv-rag__panel--out" aria-label="Sent to the model">
        <p className="cv-rag__h">Sent to the model: top {config.top_k}{st.rerank ? ', after re-ranking' : ''}</p>
        {p.sent.length ? <ol className="cv-rag__ol">{p.sent.map((f, i) => <Chunk key={f.chunk.id} c={f.chunk} rank={i + 1} />)}</ol> : <p className="cv-rag__off">Nothing</p>}
      </section>

      <p className="cv-sim__tally" aria-live="polite">{status}</p>
    </div>
  )
}
