/**
 * TailLatencySimulator (Backend Tier A, backend-m10-percentiles-tail-latency).
 * Three views: percentiles of one service, fan-out odds of a slow page, and merging two servers.
 * Every number is computed in tail.ts from fixed samples.
 */
import { useId, useMemo, useState } from 'react'

import {
  BUCKETS, ONE_SERVICE, SERVER_A, SERVER_B, bucketCounts, bucketPercentile, mean, mergeView, percentile, slowPageChance,
} from './tail'

export type TailConfig = { view?: 'one' | 'fanout' | 'merge'; calls?: number }

const VIEWS = [
  { id: 'one', label: 'One service' },
  { id: 'fanout', label: 'A page calls many services' },
  { id: 'merge', label: 'Two servers on one chart' },
] as const

const pct = (x: number) => `${(x * 100).toFixed(1)}%`

export default function TailLatencySimulator({ config, alt }: { config: TailConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [view, setView] = useState<TailConfig['view']>(config?.view ?? 'one')
  const [p, setP] = useState(99)
  const [calls, setCalls] = useState(config?.calls ?? 10)
  const [slow, setSlow] = useState(0.01)
  const [mp, setMp] = useState<95 | 99>(99)

  const sorted = useMemo(() => [...ONE_SERVICE].sort((a, b) => a - b), [])
  const at = percentile(ONE_SERVICE, p)
  const merge = useMemo(() => mergeView(mp), [mp])
  const hist = useMemo(() => {
    const a = bucketCounts(SERVER_A)
    const b = bucketCounts(SERVER_B)
    const sum = a.map((x, i) => x + b[i])
    return { a, b, sum, est: bucketPercentile(sum, SERVER_A.length + SERVER_B.length, mp) }
  }, [mp])

  return (
    <div className="cv-sim cv-tail" data-zone="night" role="group" aria-label={alt}>
      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">View</legend>
        <div className="cv-win__radios">
          {VIEWS.map((v) => (
            <label key={v.id} className="cv-win__radio" data-checked={view === v.id || undefined}>
              <input type="radio" name={`${id}-v`} checked={view === v.id} onChange={() => setView(v.id)} />
              <span>{v.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {view === 'one' && (
        <>
          <p className="cv-win__intro">100 requests to one service, sorted from fast to slow. Red bars are the slowest {100 - p}%.</p>
          <div className="cv-tail__bars" aria-hidden="true">
            {sorted.map((v, i) => (
              <span key={i} className="cv-tail__bar" data-tail={i >= Math.ceil((p / 100) * 100) || undefined}
                style={{ height: `${Math.max(4, Math.min(100, (v / 1200) * 100))}%` }} />
            ))}
          </div>
          <label className="cv-slider">
            <span className="cv-slider__top"><span>Percentile</span><output className="cv-mono">p{p} = {at} ms</output></span>
            <input type="range" min={50} max={99} step={1} value={p} onChange={(e) => setP(Number(e.target.value))} />
          </label>
          <table className="cv-win__table">
            <thead><tr><th scope="col">mean</th><th scope="col">p50</th><th scope="col">p95</th><th scope="col">p99</th><th scope="col">max</th></tr></thead>
            <tbody><tr className="cv-win__row">
              <td>{mean(ONE_SERVICE)} ms</td><td>{percentile(ONE_SERVICE, 50)} ms</td><td>{percentile(ONE_SERVICE, 95)} ms</td>
              <td>{percentile(ONE_SERVICE, 99)} ms</td><td>{Math.max(...ONE_SERVICE)} ms</td>
            </tr></tbody>
          </table>
          <p className="cv-sim__tally" aria-live="polite">
            {`p${p} = ${at} ms: ${p}% of requests took ${at} ms or less. The mean, ${mean(ONE_SERVICE)} ms, is slower than the typical request and far faster than the slow ones.`}
          </p>
        </>
      )}

      {view === 'fanout' && (
        <>
          <p className="cv-win__intro">A page waits for every backend call it makes. One slow call makes the whole page slow.</p>
          <label className="cv-slider">
            <span className="cv-slider__top"><span>Backend calls per page</span><output className="cv-mono">{calls}</output></span>
            <input type="range" min={1} max={100} step={1} value={calls} onChange={(e) => setCalls(Number(e.target.value))} />
          </label>
          <fieldset className="cv-win__group">
            <legend className="cv-rag__label">Each call is slow</legend>
            <div className="cv-win__radios">
              {[0.01, 0.001].map((s) => (
                <label key={s} className="cv-win__radio" data-checked={slow === s || undefined}>
                  <input type="radio" name={`${id}-s`} checked={slow === s} onChange={() => setSlow(s)} />
                  <span>{s === 0.01 ? '1 in 100 (past its p99)' : '1 in 1,000 (past its p99.9)'}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="cv-sim__tally" aria-live="polite">
            {`Pages that hit at least one slow call: 1 − (1 − ${slow})^${calls} = ${pct(slowPageChance(calls, slow))}.`}
          </p>
        </>
      )}

      {view === 'merge' && (
        <>
          <p className="cv-win__intro">Server A handled 90 quick requests. Server B, busier, handled 10 slower ones. What is the p{mp} of all 100?</p>
          <fieldset className="cv-win__group">
            <legend className="cv-rag__label">Percentile</legend>
            <div className="cv-win__radios">
              {([95, 99] as const).map((q) => (
                <label key={q} className="cv-win__radio" data-checked={mp === q || undefined}>
                  <input type="radio" name={`${id}-p`} checked={mp === q} onChange={() => setMp(q)} />
                  <span>p{q}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <table className="cv-win__table">
            <thead><tr><th scope="col">method</th><th scope="col">p{mp}</th></tr></thead>
            <tbody>
              <tr className="cv-win__row"><td>server A alone</td><td>{merge.a} ms</td></tr>
              <tr className="cv-win__row"><td>server B alone</td><td>{merge.b} ms</td></tr>
              <tr className="cv-win__row" data-role="other"><td>average of the two (wrong)</td><td>{merge.averaged} ms</td></tr>
              <tr className="cv-win__row" data-role="window"><td>all 100 samples together (true)</td><td>{merge.merged} ms</td></tr>
              <tr className="cv-win__row" data-role="window"><td>summed histogram buckets</td><td>≤ {hist.est} ms</td></tr>
            </tbody>
          </table>
          <div className="cv-grid__scroll" tabIndex={0} role="region" aria-label="Histogram bucket counts">
            <table className="cv-win__table">
              <thead><tr><th scope="col">bucket ≤</th>{BUCKETS.map((b) => <th scope="col" key={b}>{b} ms</th>)}</tr></thead>
              <tbody>
                <tr className="cv-win__row"><td>A</td>{hist.a.map((x, i) => <td key={i}>{x}</td>)}</tr>
                <tr className="cv-win__row"><td>B</td>{hist.b.map((x, i) => <td key={i}>{x}</td>)}</tr>
                <tr className="cv-win__row" data-role="window"><td>A + B</td>{hist.sum.map((x, i) => <td key={i}>{x}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="cv-sim__tally" aria-live="polite">
            {`Averaging gives ${merge.averaged} ms, but the true p${mp} is ${merge.merged} ms. Bucket counts add up across servers, so the summed histogram finds the right bucket.`}
          </p>
        </>
      )}
    </div>
  )
}
