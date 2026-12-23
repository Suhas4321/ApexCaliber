/**
 * LiftSimulator (sysdesign-m3-elevator): call floors and send the lift, with two rules for the next floor.
 * "Floors 1 and 2 stay busy" shows starving: with "nearest first" the person on the top floor waits forever.
 */
import { useId, useState } from 'react'
import SegRadios from './SegRadios'
import { call, goNext, newLift, waited, type LiftConfig, type LiftRule } from './lift'
import './systemPlay.css'

const BUSY = 2
const LONG = 5 // stops; from here on the wait is marked
const RULES: { id: LiftRule; label: string }[] = [{ id: 'nearest', label: 'Nearest first' }, { id: 'direction', label: 'Keep direction' }]
const stops = (n: number) => `${n} ${n === 1 ? 'stop' : 'stops'}`

export default function LiftSimulator({ config, alt }: { config: LiftConfig; alt: string }) {
  const { floors = 9, start = 4, wanted = [2, 3, 6, 9] } = config
  const id = useId()
  const fresh = () => newLift(start, wanted)
  const [rule, setRule] = useState<LiftRule>('nearest')
  const [busy, setBusy] = useState(false)
  const [lift, setLift] = useState(fresh)
  const [runs, setRuns] = useState<Partial<Record<LiftRule, readonly number[]>>>({})

  const restart = () => setLift(fresh())
  const go = () => {
    const next = goNext(lift, rule, busy ? BUSY : 0)
    setLift(next)
    setRuns({ ...runs, [rule]: next.stops })
  }
  const waits = [...lift.wanted.keys()].map((f) => ({ f, n: waited(lift, f) })).sort((a, b) => b.n - a.n || b.f - a.f)
  const worst = waits[0]

  let say: string
  if (!lift.wanted.size) say = 'Nobody waits. The lift stands still until you call a floor.'
  else if (!lift.stops.length) say = `The lift is on ${lift.floor} and goes up. Press Next stop.`
  else if (worst.n >= LONG) say = `Floor ${worst.f} has waited ${stops(worst.n)}. ${rule === 'nearest' && busy ? 'Someone lower down is always nearer.' : 'It is still on the way.'}`
  else say = `Stop ${lift.stops.length}: floor ${lift.floor}.`

  return (
    <div className="cv-sim play play-lift" data-zone="night" role="group" aria-label={alt}>
      <div className="play-shaft" style={{ '--floors': floors, '--at': floors - lift.floor } as React.CSSProperties}>
        <div className="play-car" aria-hidden><i /><svg viewBox="0 0 12 12">{lift.wanted.size > 0 && <path d={lift.up ? 'M6 2.500L10 8.500H2z' : 'M6 9.500L10 3.500H2z'} />}</svg><i /></div>
        {Array.from({ length: floors }, (_, i) => floors - i).map((f) => {
          const on = lift.wanted.has(f), n = waited(lift, f)
          return (
            <button key={f} type="button" className="play-floor" onClick={() => setLift(call(lift, f))} aria-disabled={f === lift.floor || on || undefined}
              data-on={on || undefined} data-long={(on && n >= LONG) || undefined}
              aria-label={`Floor ${f}: ${f === lift.floor ? 'the lift is here' : on ? `wanted, waits ${stops(n)}` : 'call the lift'}`}>
              <b>{f}</b>
              <span>{f === lift.floor ? '' : on ? (n ? `waits ${stops(n)}` : 'waits') : 'call'}</span>
            </button>
          )
        })}
      </div>

      <div className="play-side">
        <SegRadios label="Rule for the next floor" options={RULES} value={rule} onChange={(r) => { setRule(r); restart() }} />
        <label className="cv-check">
          <input type="checkbox" checked={busy} onChange={() => { setBusy(!busy); setRuns({}); restart() }} />
          Floors 1 and {BUSY} stay busy
        </label>
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn cv-btn--key" onClick={go} disabled={!lift.wanted.size}>Next stop</button>
          <button type="button" className="cv-btn" onClick={restart}>Start again</button>
        </div>
        <p id={id} className="play-say" data-bad={worst?.n >= LONG || undefined} aria-live="polite">{say}</p>
        <dl className="play-runs">
          {RULES.map((r) => (
            <div key={r.id} data-now={r.id === rule || undefined}>
              <dt>{r.label}</dt>
              <dd>{runs[r.id]?.length ? <>{runs[r.id]!.length > 8 && '… '}{runs[r.id]!.slice(-8).join(', ')}</> : 'not tried yet'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
