/**
 * PageFaultSimulator (OS Tier A, 02_OS_AND_LINUX § 6): a reference string, a frame count and a
 * FIFO / LRU / Optimal switch. The learner reveals one reference at a time; a small chart shows
 * faults for 1 to 5 frames, which is where Belady's anomaly and thrashing show up.
 * Deterministic and user-paced; nothing moves on its own.
 */
import { useId, useMemo, useState } from 'react'

import { simulate, type PAlgo, type PageFaultConfig } from './pagefault'

export type { PageFaultConfig }

const ALGOS: { id: PAlgo; label: string }[] = [
  { id: 'fifo', label: 'FIFO' },
  { id: 'lru', label: 'LRU' },
  { id: 'opt', label: 'Optimal' },
]
const SIZES = [1, 2, 3, 4, 5]

export default function PageFaultSimulator({ config, alt }: { config: PageFaultConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [algo, setAlgo] = useState<PAlgo>('fifo')
  const [frames, setFrames] = useState(config.frames)
  const [shown, setShown] = useState(0)
  const { refs } = config
  const run = useMemo(() => simulate(refs, frames, algo), [refs, frames, algo])
  const curve = useMemo(() => SIZES.map((n) => simulate(refs, n, algo).faults), [refs, algo])
  const faultsSoFar = run.steps.slice(0, shown).filter((s) => !s.hit).length
  const done = shown === refs.length
  const anomaly = curve.some((f, i) => i > 0 && f > curve[i - 1])
  const last = shown > 0 ? run.steps[shown - 1] : null

  return (
    <div className="cv-sim cv-pf" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Replacement policy">
        {ALGOS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={algo === a.id} className="cv-seg__btn" onClick={() => setAlgo(a.id)}>{a.label}</button>
        ))}
      </div>

      <label className="cv-slider">
        <span className="cv-slider__top"><span>Frames in memory</span><output className="cv-mono">{frames}</output></span>
        <input type="range" min={1} max={5} step={1} value={frames} onChange={(e) => setFrames(Number(e.target.value))} />
      </label>

      <div className="cv-pf__scroll" tabIndex={0} aria-label="Frames after each reference">
        <table className="cv-pf__grid">
          <thead>
            <tr><th scope="row">Page</th>{refs.map((p, i) => <th key={i} scope="col" data-now={i === shown - 1 || undefined}>{p}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: frames }, (_, f) => (
              <tr key={f}>
                <th scope="row">Frame {f + 1}</th>
                {run.steps.map((s, i) => {
                  const v = i < shown ? s.frames[f] : null
                  const fresh = i < shown && !s.hit && s.frames[f] === s.page
                  return <td key={i} data-new={fresh || undefined}>{v ?? ''}</td>
                })}
              </tr>
            ))}
            <tr className="cv-pf__marks">
              <th scope="row">Fault?</th>
              {run.steps.map((s, i) => <td key={i}>{i < shown ? (s.hit ? 'hit' : 'F') : ''}</td>)}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="cv-sim__actions">
        <button type="button" className="cv-btn" disabled={done} onClick={() => setShown((n) => n + 1)}>Next reference</button>
        <button type="button" className="cv-btn" disabled={done} onClick={() => setShown(refs.length)}>Show all</button>
        <button type="button" className="cv-btn cv-btn--quiet" disabled={shown === 0} onClick={() => setShown(0)}>Reset</button>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {shown === 0 ? `${refs.length} references to run. Step through, or show them all.`
          : done ? `${run.faults} faults in ${refs.length} references (${Math.round(100 * (1 - run.faults / refs.length))}% hits).`
          : `Page ${last!.page}: ${last!.hit ? 'already in memory' : last!.evicted == null ? 'fault, loaded into a free frame' : `fault, replaces page ${last!.evicted}`}. Faults so far: ${faultsSoFar}.`}
      </p>

      <div>
        <span className="cv-rag__label">{ALGOS.find((a) => a.id === algo)!.label}: faults for each frame count</span>
        <ol className="cv-pf__curve">
          {curve.map((f, i) => (
            <li key={i} data-on={SIZES[i] === frames || undefined}>
              <span className="cv-pf__bar" style={{ height: `${(f / refs.length) * 100}%` }} />
              <span className="cv-pf__num">{f}</span>
              <span className="cv-pf__n">{SIZES[i]} frame{SIZES[i] === 1 ? '' : 's'}</span>
            </li>
          ))}
        </ol>
        <p className="cv-pf__note">
          {anomaly ? "More frames gave more faults here. That's Belady's anomaly, and only FIFO can do it."
            : 'More frames never cost faults here. With very few frames, almost every reference faults: that is thrashing.'}
        </p>
      </div>
    </div>
  )
}
