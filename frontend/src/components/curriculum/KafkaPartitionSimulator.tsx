/**
 * KafkaPartitionSimulator (Infra Tier A, infra-m3-consumer-groups).
 * One topic and one consumer group. Change the partitions, the readers and the keys, then step
 * through and watch each partition's lag. Rules live in lag.ts. Every bar also has its number.
 */
import { useId, useMemo, useState } from 'react'

import SegRadios, { type Option } from './SegRadios'
import { EVENTS, MAX_READERS, normalise, PARTITIONS, simulateLag, SPEED, STEPS, type LagConfig, type Settings } from './lag'

export type { LagConfig }

const COUNTS: Option<string>[] = PARTITIONS.map((p) => ({ id: String(p), label: String(p) }))
const TRAFFIC: Option<Settings['traffic']>[] = [
  { id: 'even', label: 'Spread evenly' },
  { id: 'busy', label: 'Half have one key' },
]

export default function KafkaPartitionSimulator({ config, alt }: { config: LagConfig; alt: string }) {
  const id = useId()
  const [settings, setSettings] = useState<Settings>(() => normalise(config))
  const [step, setStep] = useState(0)
  const run = useMemo(() => simulateLag(settings), [settings])
  const change = (patch: Partial<Settings>) => { setSettings((s) => ({ ...s, ...patch })); setStep(0) }

  const done = step >= STEPS
  const now = step > 0 ? run.steps[step - 1] : null
  const worst = Math.max(1, ...run.steps[STEPS - 1].partitions.map((p) => p.lag))
  const bad = done && run.cause !== 'ok'

  return (
    <div className="cv-sim cv-lag" data-zone="night" role="group" aria-label={alt}>
      <div className="cv-lag__controls">
        <SegRadios label="Partitions" options={COUNTS} value={String(settings.partitions)} onChange={(v) => change({ partitions: Number(v) })} />
        <div className="cv-slider">
          <span className="cv-slider__top"><label htmlFor={id}>Readers in the group</label><output className="cv-mono" htmlFor={id}>{settings.readers}</output></span>
          <input id={id} type="range" min={1} max={MAX_READERS} step={1} value={settings.readers} onChange={(e) => change({ readers: Number(e.target.value) })} />
        </div>
        <SegRadios label="Events" options={TRAFFIC} value={settings.traffic} onChange={(v) => change({ traffic: v })} />
      </div>
      <p className="cv-win__intro">In every step, {EVENTS} events arrive. One reader can handle {SPEED} of them.</p>

      <ul className="cv-lag__readers" aria-label="What each reader does">
        {Array.from({ length: settings.readers }, (_, r) => {
          const mine = run.owner.flatMap((o, p) => (o === r ? [p] : []))
          return (
            <li key={r} data-idle={mine.length === 0 || undefined}>
              <strong>Reader {r + 1}</strong>
              <span>{mine.length === 0 ? 'nothing to do' : `partition${mine.length > 1 ? 's' : ''} ${mine.join(', ')}`}</span>
            </li>
          )
        })}
      </ul>

      <table className="cv-lag__table">
        <caption className="sr-only">Newest event, bookmark and lag of each partition</caption>
        <thead>
          <tr><th scope="col">Partition</th><th scope="col">Newest</th><th scope="col">Bookmark</th><th scope="col">Lag</th></tr>
        </thead>
        <tbody>
          {run.owner.map((_, p) => {
            const s = now?.partitions[p] ?? { newest: 0, bookmark: 0, lag: 0 }
            return (
              <tr key={p}>
                <th scope="row">{p}</th>
                <td>{s.newest}</td>
                <td>{s.bookmark}</td>
                <td>
                  <span className="cv-lag__lag">
                    <span>{s.lag}</span>
                    <span className="cv-lag__bar" style={{ width: `${(s.lag / worst) * 100}%` }} aria-hidden="true" />
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className="cv-sim__tally" aria-live="polite" data-bad={bad || undefined}>
        {now
          ? `Step ${step}: total lag is ${now.lag}.${done ? ` ${run.explanation}` : ''}`
          : 'Nothing has arrived yet. Press Next step.'}
      </p>

      <div className="cv-pipe__controls">
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Prev</button>
          <button type="button" className="cv-btn cv-btn--key" disabled={done} onClick={() => setStep((s) => Math.min(STEPS, s + 1))}>Next step</button>
          <button type="button" className="cv-btn" disabled={done} onClick={() => setStep(STEPS)}>Run all</button>
          <button type="button" className="cv-btn cv-btn--quiet" disabled={step === 0} onClick={() => setStep(0)}>Start over</button>
        </div>
        <span className="cv-pipe__counter" aria-hidden="true">{step} / {STEPS}</span>
      </div>
    </div>
  )
}
