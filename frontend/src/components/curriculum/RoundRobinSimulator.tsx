/**
 * RoundRobinSimulator (OS Tier B + simulator, 02_OS_AND_LINUX § 6): a few processes, a choice of
 * FCFS / SJF / Round Robin, a quantum slider and a context-switch cost toggle. Shows a Gantt strip
 * and the waiting and turnaround times. Deterministic and user-paced; nothing moves on its own.
 */
import { useId, useMemo, useState } from 'react'

import { schedule, type Algo, type RRConfig } from './rr'

export type { RRConfig }

const ALGOS: { id: Algo; label: string }[] = [
  { id: 'fcfs', label: 'First come' },
  { id: 'sjf', label: 'Shortest first' },
  { id: 'rr', label: 'Round Robin' },
]
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

export default function RoundRobinSimulator({ config, alt }: { config: RRConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [algo, setAlgo] = useState<Algo>('rr')
  const [quantum, setQuantum] = useState(config.quantum ?? 2)
  const [switching, setSwitching] = useState(false)
  const cost = config.switch_cost ?? 1
  const s = useMemo(() => schedule(config.processes, algo, quantum, switching ? cost : 0), [config.processes, algo, quantum, switching, cost])
  const total = s.segments.at(-1)?.end ?? 1
  const maxBurst = Math.max(...config.processes.map((p) => p.burst))

  return (
    <div className="cv-sim cv-rr" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Scheduling algorithm">
        {ALGOS.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={algo === a.id} className="cv-seg__btn" onClick={() => setAlgo(a.id)}>{a.label}</button>
        ))}
      </div>

      <div className="cv-sim__controls">
        <label className="cv-slider">
          <span className="cv-slider__top"><span>Time slice (quantum)</span><output className="cv-mono">{algo === 'rr' ? quantum : 'Not used'}</output></span>
          <input type="range" min={1} max={maxBurst + 2} step={1} value={algo === 'rr' ? quantum : 1} disabled={algo !== 'rr'}
            onChange={(e) => setQuantum(Number(e.target.value))} aria-describedby={`${id}-qh`} />
          <span id={`${id}-qh`} className="cv-slider__hint">{algo !== 'rr' ? 'Only Round Robin uses a time slice' : quantum >= maxBurst ? 'Every job fits in one slice' : 'A job runs at most this long, then waits its turn again'}</span>
        </label>
        <label className="cv-check">
          <input type="checkbox" checked={switching} onChange={() => setSwitching((v) => !v)} />
          Each context switch costs {cost} time unit{cost === 1 ? '' : 's'}
        </label>
      </div>

      <div>
        <span className="cv-rag__label">CPU timeline</span>
        <ol className="cv-rr__strip" aria-label="CPU timeline, in order">
          {s.segments.map((g, i) => (
            <li key={i} className="cv-rr__seg" data-kind={g.kind} style={{ flexGrow: g.end - g.start }}>
              <span className="cv-rr__name">{g.kind === 'run' ? g.name : g.kind === 'switch' ? '' : '·'}</span>
              <span className="sr-only">{g.kind === 'run' ? g.name : g.kind}: {g.start} to {g.end}</span>
            </li>
          ))}
        </ol>
        <div className="cv-rr__axis cv-mono" aria-hidden><span>0</span><span>{total}</span></div>
      </div>

      <table className="cv-rr__table">
        <thead><tr><th scope="col">Process</th><th scope="col">Arrives</th><th scope="col">Needs</th><th scope="col">Done at</th><th scope="col">Waited</th></tr></thead>
        <tbody>
          {config.processes.map((p, i) => (
            <tr key={p.name}><th scope="row">{p.name}</th><td>{p.arrival}</td><td>{p.burst}</td><td>{s.stats[i].finish}</td><td>{s.stats[i].waiting}</td></tr>
          ))}
        </tbody>
      </table>

      <p className="cv-sim__tally" aria-live="polite">
        Average wait {fmt(s.avgWaiting)} · average turnaround {fmt(s.avgTurnaround)} · {s.switches} switch{s.switches === 1 ? '' : 'es'}
      </p>
    </div>
  )
}
