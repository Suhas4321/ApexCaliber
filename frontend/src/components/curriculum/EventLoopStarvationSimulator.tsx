/**
 * EventLoopStarvationSimulator (Backend Tier A, 05_FASTAPI_AND_INFRA § M5, backend-m4-def-vs-async-def).
 * One Uvicorn worker: the event loop lane, the thread pool lanes, slow requests and a health check.
 * Pick how the endpoint is written, how many requests arrive and how big the pool is, then step
 * through the moments. Timings come from running the rules in starvation.ts, which matched real
 * Uvicorn runs. Every bar is also named in words in the log and the results list.
 */
import { useMemo, useState } from 'react'

import SegRadios, { type Option } from './SegRadios'
import {
  HANDLERS,
  formatMs,
  normalise,
  simulateStarvation,
  type Handler,
  type StarvationConfig,
} from './starvation'

export type { StarvationConfig }

const HANDLER_OPTIONS: Option<Handler>[] = HANDLERS.map((h) => ({ id: h.id, label: h.label }))
type Count = '3' | '6'
const COUNT_OPTIONS: Option<Count>[] = [
  { id: '3', label: '3 requests' },
  { id: '6', label: '6 requests' },
]
type Pool = '40' | '2'
const POOL_OPTIONS: Option<Pool>[] = [
  { id: '40', label: '40 (default)' },
  { id: '2', label: '2 (to see the limit)' },
]
const VERDICT_WORD = {
  'loop-blocked': 'Event loop blocked',
  'pool-full': 'Thread pool full',
  'all-overlap': 'All requests overlapped',
} as const

export default function EventLoopStarvationSimulator({ config, alt }: { config: StarvationConfig; alt: string }) {
  const start = normalise(config)
  const [handler, setHandler] = useState<Handler>(start.handler)
  const [count, setCount] = useState<Count>(String(start.requests) === '6' ? '6' : '3')
  const [pool, setPool] = useState<Pool>(start.pool === 2 ? '2' : '40')
  const [step, setStep] = useState(0)

  const run = useMemo(() => simulateStarvation({ handler, requests: Number(count), pool: Number(pool) }), [handler, count, pool])
  const total = run.moments.length
  const now = step === 0 ? -1 : run.moments[step - 1].at
  const done = step >= total
  const span = Math.max(run.end, 1000)
  const pct = (ms: number) => `${(Math.min(ms, span) / span) * 100}%`
  const lanes = ['loop', ...Array.from({ length: run.threadsUsed }, (_, i) => `thread-${i + 1}`)]
  const info = HANDLERS.find((h) => h.id === handler)!
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setStep(0) }
  const ticks = Array.from({ length: Math.floor(span / 1000) + 1 }, (_, i) => i * 1000)

  return (
    <div className="cv-sim cv-loop" data-zone="night" role="group" aria-label={alt}>
      <div className="cv-loop__controls">
        <SegRadios label="Endpoint" options={HANDLER_OPTIONS} value={handler} onChange={reset(setHandler)} />
        <SegRadios label="Slow requests at 0 s" options={COUNT_OPTIONS} value={count} onChange={reset(setCount)} />
        <SegRadios label="Thread pool size" options={POOL_OPTIONS} value={pool} onChange={reset(setPool)} />
      </div>
      <div className="cv-loop__code">
        <pre tabIndex={0} aria-label="The endpoint code"><code>{info.code}</code></pre>
        <p className="cv-win__intro">{info.blurb} A health check, <code>async def health()</code>, arrives at 0.1 s.</p>
      </div>

      <div className="cv-loop__chart" role="group" aria-label="Timeline: what each lane is doing">
        {lanes.map((lane) => (
          <div key={lane} className="cv-loop__lane">
            <span className="cv-loop__lname">{lane === 'loop' ? 'Event loop' : `Thread ${lane.slice(7)}`}</span>
            <div className="cv-loop__track">
              {run.segments
                .filter((s) => s.lane === lane && s.start <= now)
                .map((s, i) => (
                  <span
                    key={i}
                    className="cv-loop__bar"
                    data-kind={s.kind}
                    data-health={s.req === 'health' || undefined}
                    style={{ left: pct(s.start), width: s.kind === 'tick' ? undefined : `calc(${pct(Math.min(s.end, now))} - ${pct(s.start)})` }}
                    title={`${s.req}: ${formatMs(s.start)} to ${formatMs(s.end)}`}
                  >
                    {s.kind !== 'tick' && <span className="cv-loop__blabel">{s.req}</span>}
                  </span>
                ))}
              {now >= 0 && <span className="cv-loop__now" style={{ left: pct(now) }} aria-hidden="true" />}
            </div>
          </div>
        ))}
        <div className="cv-loop__axis" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ left: pct(t) }}>{t / 1000} s</span>
          ))}
        </div>
      </div>

      <ul className="cv-loop__results" aria-label="When each request finished">
        {run.results.map((r) => (
          <li key={r.id} data-health={r.health || undefined} data-done={r.done <= now || undefined}>
            <span className="cv-loop__rid">{r.health ? 'health' : r.id}</span>
            <span>{r.done <= now ? `done at ${formatMs(r.done)}` : r.arrive <= now ? 'waiting' : 'not arrived'}</span>
          </li>
        ))}
      </ul>

      <ol className="cv-loop__log" aria-label="What happened, moment by moment">
        {run.moments.slice(0, step).map((m, i) => (
          <li key={m.at} data-current={i === step - 1 || undefined}>
            <span className="cv-loop__time">{formatMs(m.at)}</span>
            <span>{m.lines.join(' ')}</span>
          </li>
        ))}
      </ol>

      <p className="cv-sim__tally" aria-live="polite" data-bad={(done && run.verdict !== 'all-overlap') || undefined}>
        {step === 0
          ? 'Press Next step to start the clock.'
          : `At ${formatMs(now)}: ${run.moments[step - 1].lines.join(' ')}${done ? ` ${VERDICT_WORD[run.verdict]}. ${run.explanation}` : ''}`}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={done} onClick={() => setStep((s) => Math.min(total, s + 1))}>Next step</button>
          <button type="button" className="cv-btn" disabled={done} onClick={() => setStep(total)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">{step} / {total}</span>
      </div>
    </div>
  )
}
