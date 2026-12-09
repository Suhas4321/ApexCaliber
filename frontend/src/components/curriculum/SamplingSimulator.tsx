/**
 * SamplingSimulator (GenAI Tier A, 01_GENAI § 6): eight candidate next tokens with fixed scores
 * (logits), sliders for temperature and top-p, and a seeded draw. Deterministic: the same seed and the
 * same clicks always give the same picks, so nothing here is fake randomness. User-paced; nothing
 * animates on its own.
 *
 *   temperature T:  p_i = exp(z_i / T) / Σ exp(z_j / T)     (T = 0 → always the top token)
 *   top-p:          keep the smallest set of top tokens whose chances add up to ≥ p, then rescale
 */
import { RotateCcw } from 'lucide-react'
import { useId, useMemo, useState } from 'react'

import { distribution, rng, type SamplingConfig } from './sampling'

export type { SamplingConfig }

export default function SamplingSimulator({ config, alt }: { config: SamplingConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const seed = config.seed ?? 7
  const [temperature, setT] = useState(config.temperature ?? 1)
  const [topP, setP] = useState(config.top_p ?? 1)
  const [draws, setDraws] = useState<number[]>([])
  const [rand, setRand] = useState(() => rng(seed))
  const dist = useMemo(() => distribution(config.candidates, temperature, topP), [config.candidates, temperature, topP])

  const pick = () => {
    const r = rand()
    let acc = 0
    for (let i = 0; i < dist.length; i++) {
      acc += dist[i].after
      if (r < acc) return i
    }
    return dist.findIndex((d) => d.kept)
  }
  // Draw outside the state updater: Strict Mode runs updaters twice, which would burn extra random numbers.
  const drawN = (n: number) => {
    const picks = Array.from({ length: n }, pick)
    setDraws((d) => [...d, ...picks].slice(-60))
  }
  const reset = () => { setRand(() => rng(seed)); setDraws([]) }
  // Changing a slider starts a fresh tally: old picks came from a different set of chances.
  const setTemperature = (v: number) => { setT(v); reset() }
  const setTopP = (v: number) => { setP(v); reset() }

  const last = draws.at(-1)
  const recent = draws.slice(-20)
  const tally = config.candidates.map((c, i) => ({ token: c.token, n: recent.filter((d) => d === i).length })).filter((t) => t.n).sort((a, b) => b.n - a.n)
  const keptCount = dist.filter((d) => d.kept).length
  const pct = (v: number) => (v >= 0.995 ? '100%' : v < 0.0005 ? '0%' : `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`)

  return (
    <div className="cv-sim" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>
      <p className="cv-sim__prompt">
        <span>{config.prompt}</span>{' '}
        <span className="cv-sim__next" data-empty={last === undefined || undefined}>{last === undefined ? '…' : config.candidates[last].token}</span>
      </p>

      <div className="cv-sim__controls">
        <label className="cv-slider">
          <span className="cv-slider__top"><span>Temperature</span><output className="cv-mono">{temperature.toFixed(1)}</output></span>
          <input type="range" min={0} max={2} step={0.1} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))}
            aria-describedby={`${id}-th`} />
          <span id={`${id}-th`} className="cv-slider__hint">{temperature === 0 ? 'Always the top token' : temperature < 0.7 ? 'Sharper: favourites win more' : temperature > 1.3 ? 'Flatter: long shots get a real chance' : 'The model’s own odds'}</span>
        </label>
        <label className="cv-slider">
          <span className="cv-slider__top"><span>Top-p</span><output className="cv-mono">{topP.toFixed(2)}</output></span>
          <input type="range" min={0.1} max={1} step={0.05} value={topP} onChange={(e) => setTopP(Number(e.target.value))}
            aria-describedby={`${id}-ph`} />
          <span id={`${id}-ph`} className="cv-slider__hint">Keeps {keptCount} of {config.candidates.length} tokens</span>
        </label>
      </div>

      <div className="cv-sim__bars" role="table" aria-label="Chance of each next token">
        <div role="row" className="sr-only"><span role="columnheader">Token</span><span role="columnheader">Chance</span></div>
        {config.candidates.map((c, i) => {
          const d = dist[i]
          return (
            <div key={c.token} role="row" className="cv-bar" data-cut={!d.kept || undefined} data-last={last === i || undefined}>
              <span role="cell" className="cv-bar__label cv-mono">{c.token}</span>
              <span className="cv-bar__track" aria-hidden><span className="cv-bar__fill" style={{ transform: `scaleX(${d.after})` }} /></span>
              <span role="cell" className="cv-bar__value">{d.kept ? pct(d.after) : 'cut'}</span>
            </div>
          )
        })}
      </div>

      <div className="cv-sim__actions">
        <button type="button" className="cv-btn cv-btn--key" onClick={() => drawN(1)}>Pick the next token</button>
        <button type="button" className="cv-btn" onClick={() => drawN(20)}>Pick 20 times</button>
        <button type="button" className="cv-btn cv-btn--quiet" onClick={reset} disabled={!draws.length}><RotateCcw size={14} aria-hidden /> Reset</button>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {draws.length === 0 ? 'No picks yet. Same seed, same clicks, same picks: this toy is repeatable on purpose.'
          : <>Last {recent.length} picks: {tally.map((t, i) => <span key={t.token}>{i ? ' · ' : ''}<span className="cv-mono">{t.token}</span> ×{t.n}</span>)}{tally.length === 1 ? ' (every pick the same)' : ` (${tally.length} different tokens)`}</>}
      </p>
    </div>
  )
}
