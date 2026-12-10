/**
 * InterleavingSimulator (OS Tier A, 02_OS_AND_LINUX § 6). The learner is the scheduler: each button
 * runs one step of one thread. Mode "counter" shows a lost update and the lock that prevents it;
 * mode "buffer" is producer–consumer with a mutex and two semaphores that can be switched off.
 * Deterministic and user-paced; nothing moves on its own.
 */
import { RotateCcw } from 'lucide-react'
import { useId, useState } from 'react'

import {
  bufferBlocked, bufferStart, bufferStep, counterBlocked, counterStart, counterStep, COUNTER_STEPS,
  type Actor, type Guards, type Thread,
} from './interleave'

export type InterleavingConfig = { mode: 'counter'; start: number } | { mode: 'buffer'; size: number }

export default function InterleavingSimulator({ config, alt }: { config: InterleavingConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="cv-sim cv-race" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>
      {config.mode === 'counter' ? <Counter start={config.start} /> : <Buffer size={config.size} />}
    </div>
  )
}

function Counter({ start }: { start: number }) {
  const [lock, setLock] = useState(false)
  const [s, setS] = useState(() => counterStart(start))
  const reset = () => setS(counterStart(start))
  const finished = s.pc.A === 3 && s.pc.B === 3
  const expected = start + 2

  return (
    <>
      <label className="cv-check"><input type="checkbox" checked={lock} onChange={() => { setLock((v) => !v); reset() }} /> Protect the update with a lock</label>
      <div className="cv-race__board">
        <div className="cv-race__shared"><span className="cv-rag__label">Shared counter</span><output className="cv-race__value cv-mono" aria-live="polite">{s.shared}</output></div>
        {(['A', 'B'] as Thread[]).map((t) => {
          const why = counterBlocked(s, t, lock)
          return (
            <div key={t} className="cv-race__thread" data-active={s.holder === t || undefined}>
              <span className="cv-rag__label">Thread {t}{s.holder === t ? ' · holds the lock' : ''}</span>
              <ol className="cv-race__steps">
                {COUNTER_STEPS.map((name, i) => <li key={name} data-state={i < s.pc[t] ? 'done' : i === s.pc[t] ? 'next' : undefined}>{name}</li>)}
              </ol>
              <p className="cv-race__local">Its copy: <span className="cv-mono">{s.local[t] ?? '–'}</span></p>
              <button type="button" className="cv-btn" disabled={!!why} onClick={() => setS((x) => counterStep(x, t, lock))}>
                {why === 'done' ? `${t} is done` : why ? `${t} waits` : `Run ${t}: ${COUNTER_STEPS[s.pc[t]]}`}
              </button>
              {why && why !== 'done' && <p className="cv-slider__hint">{why}</p>}
            </div>
          )
        })}
      </div>
      <Log lines={s.log} />
      <div className="cv-sim__actions"><button type="button" className="cv-btn cv-btn--quiet" onClick={reset} disabled={!s.log.length}><RotateCcw size={14} aria-hidden /> Reset</button></div>
      <p className="cv-sim__tally" aria-live="polite" data-bad={(finished && s.shared < expected) || undefined}>
        {!finished ? `Both threads add 1, so the counter should end at ${expected}. Choose the order.`
          : s.shared === expected ? `${s.shared}: correct. Try an order where both read before either writes${lock ? ', if the lock lets you' : ''}.`
          : `${s.shared}, not ${expected}: one update was lost. Both read ${start} before either wrote.`}
      </p>
    </>
  )
}

const ACTORS: { id: Actor; label: string }[] = [{ id: 'P1', label: 'Producer 1' }, { id: 'P2', label: 'Producer 2' }, { id: 'C', label: 'Consumer' }]

function Buffer({ size }: { size: number }) {
  const [g, setG] = useState<Guards>({ mutex: true, semaphores: true })
  const [s, setS] = useState(() => bufferStart(size))
  const reset = () => setS(bufferStart(size))
  const toggle = (k: keyof Guards) => { setG((x) => ({ ...x, [k]: !x[k] })); reset() }
  const next = (a: Actor) => (a === 'C' ? 'take' : s.claim[a] === null ? 'claim a slot' : 'write')

  return (
    <>
      <fieldset className="cv-rag__stages">
        <legend className="cv-rag__label">Guards</legend>
        <label className="cv-check"><input type="checkbox" checked={g.mutex} onChange={() => toggle('mutex')} /> Mutex: one producer at a time between claim and write</label>
        <label className="cv-check"><input type="checkbox" checked={g.semaphores} onChange={() => toggle('semaphores')} /> Semaphores: wait when the buffer is full or empty</label>
      </fieldset>
      <div>
        <span className="cv-rag__label">Buffer ({size} slots){g.semaphores ? ` · empty = ${s.empty}, full = ${s.full}` : ''}</span>
        <ol className="cv-race__slots">
          {s.slots.map((x, i) => (
            <li key={i} className="cv-race__slot" data-filled={x !== null || undefined}>
              <span className="cv-mono">{x ?? '·'}</span>
              <span className="cv-race__marks">{i === s.inIdx ? 'in' : ''}{i === s.inIdx && i === s.outIdx ? ' ' : ''}{i === s.outIdx ? 'out' : ''}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="cv-sim__actions">
        {ACTORS.map((a) => {
          const why = bufferBlocked(s, a.id, g)
          return <button key={a.id} type="button" className="cv-btn" disabled={!!why} title={why ?? undefined} onClick={() => setS((x) => bufferStep(x, a.id, g))}>{why ? `${a.label} waits` : `${a.label}: ${next(a.id)}`}</button>
        })}
        <button type="button" className="cv-btn cv-btn--quiet" onClick={reset} disabled={!s.log.length}><RotateCcw size={14} aria-hidden /> Reset</button>
      </div>
      <Log lines={s.log} />
      <p className="cv-sim__tally" aria-live="polite" data-bad={(s.lost + s.emptyTakes > 0) || undefined}>
        Taken: {s.taken.length ? s.taken.join(', ') : 'nothing yet'} · lost items: {s.lost} · empty takes: {s.emptyTakes}
      </p>
    </>
  )
}

function Log({ lines }: { lines: string[] }) {
  if (!lines.length) return null
  return (
    <ol className="cv-race__log" aria-label="What happened, in order">
      {lines.slice(-6).map((l, i) => <li key={lines.length - 6 + i}>{l}</li>)}
    </ol>
  )
}
