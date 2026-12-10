/**
 * DeadlockSimulator (OS Tier A, 02_OS_AND_LINUX § 6). A resource-allocation graph: processes on the
 * left, resources on the right; a solid line means "holds", a dashed line means "waits for". The
 * learner moves one process at a time. A cycle lights up as a deadlock and Coffman's four conditions
 * tick on. "Lock ordering" makes everyone take resources in one global order. User-paced; static SVG.
 */
import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'

import { conditions, cycle, done, dStart, dStep, plan, type DeadlockConfig } from './deadlock'

export type { DeadlockConfig }

const W = 320, ROW = 64, PX = 60, RX = 260

export default function DeadlockSimulator({ config, alt }: { config: DeadlockConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [ordered, setOrdered] = useState(false)
  const [s, setS] = useState(() => dStart(config))
  const reset = () => setS(dStart(config))
  const loop = cycle(config, s)
  const k = conditions(config, s, ordered)
  const rows = Math.max(config.processes.length, config.resources.length)
  const y = (i: number, n: number) => 32 + i * ROW + ((rows - n) * ROW) / 2
  const py = (name: string) => y(config.processes.findIndex((p) => p.name === name), config.processes.length)
  const ry = (r: string) => y(config.resources.indexOf(r), config.resources.length)
  const allDone = config.processes.every((p) => done(config, s, p.name))

  const step = (name: string) => {
    const steps = plan(config.processes.find((p) => p.name === name)!, config.resources, ordered)
    const i = s.pc[name]
    return i === steps.length ? 'finish' : `take ${steps[i]}`
  }

  return (
    <div className="cv-sim cv-dl" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>
      <label className="cv-check"><input type="checkbox" checked={ordered} onChange={() => { setOrdered((v) => !v); reset() }} /> Lock ordering: everyone takes {config.resources.join(' before ')}</label>

      <svg className="cv-dl__graph" viewBox={`0 0 ${W} ${rows * ROW + 8}`} role="img" aria-label={`Holds: ${Object.entries(s.holder).filter(([, p]) => p).map(([r, p]) => `${p} holds ${r}`).join(', ') || 'nothing held'}. Waits: ${Object.entries(s.waiting).filter(([, r]) => r).map(([p, r]) => `${p} waits for ${r}`).join(', ') || 'nobody waiting'}.`}>
        <defs>
          <marker id={`${id}-a`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="currentColor" /></marker>
        </defs>
        {Object.entries(s.holder).map(([r, p]) => p && (
          <line key={`h-${r}`} className="cv-dl__edge" data-loop={loop?.includes(p) || undefined} x1={RX - 22} y1={ry(r)} x2={PX + 24} y2={py(p)} markerEnd={`url(#${id}-a)`} />
        ))}
        {Object.entries(s.waiting).map(([p, r]) => r && (
          <line key={`w-${p}`} className="cv-dl__edge cv-dl__edge--wait" data-loop={loop?.includes(p) || undefined} x1={PX + 24} y1={py(p)} x2={RX - 22} y2={ry(r)} markerEnd={`url(#${id}-a)`} />
        ))}
        {config.processes.map((p) => (
          <g key={p.name} className="cv-dl__node" data-loop={loop?.includes(p.name) || undefined}>
            <circle cx={PX} cy={py(p.name)} r={22} /><text x={PX} y={py(p.name)} dy="0.35em" textAnchor="middle">{p.name}</text>
          </g>
        ))}
        {config.resources.map((r) => (
          <g key={r} className="cv-dl__node cv-dl__node--res">
            <rect x={RX - 20} y={ry(r) - 20} width={40} height={40} rx={6} /><text x={RX} y={ry(r)} dy="0.35em" textAnchor="middle">{r}</text>
          </g>
        ))}
      </svg>
      <p className="cv-slider__hint">Solid arrow: resource is held by that process. Dashed arrow: process waits for that resource.</p>

      <div className="cv-sim__actions">
        {config.processes.map((p) => (
          <button key={p.name} type="button" className="cv-btn" disabled={done(config, s, p.name) || !!loop} onClick={() => setS((x) => dStep(config, x, p.name, ordered))}>
            {done(config, s, p.name) ? `${p.name} is done` : `${p.name}: ${step(p.name)}`}
          </button>
        ))}
        <button type="button" className="cv-btn cv-btn--quiet" onClick={reset} disabled={!s.log.length}><RotateCcw size={14} aria-hidden /> Reset</button>
      </div>

      <ul className="cv-dl__conds" aria-label="Coffman's four conditions">
        <li data-on={k.mutualExclusion || undefined}>Mutual exclusion</li>
        <li data-on={k.holdAndWait || undefined}>Hold and wait</li>
        <li data-on={k.noPreemption || undefined}>No preemption</li>
        <li data-on={k.circularWait || undefined}>Circular wait</li>
      </ul>

      {s.log.length > 0 && <ol className="cv-race__log" aria-label="What happened, in order">{s.log.slice(-5).map((l, i) => <li key={s.log.length - 5 + i}>{l}</li>)}</ol>}

      <p className="cv-sim__tally" aria-live="polite" data-bad={loop ? true : undefined}>
        {loop ? `Deadlock: ${loop.join(' and ')} each wait for the other. No move can ever help. Reset and try again.`
          : allDone ? (ordered ? 'Everyone finished. With one lock order, no sequence of moves can form a cycle.' : 'Everyone finished. Try an order where each process takes its first lock before the other moves.')
          : 'Move the processes in any order. Can you make them get stuck?'}
      </p>
    </div>
  )
}
