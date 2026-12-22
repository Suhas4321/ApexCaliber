/**
 * RollingUpdateFlow (Infra Tier A, infra-m2-rolling-update).
 * Three v1 pods are replaced by v2, one at a time. Turn the readiness check off, make old pods exit
 * at once, or ship a broken version, and count the requests that fail. Rules live in rollout.ts.
 * Every cell has a symbol and hidden words, so nothing depends on colour.
 */
import { useMemo, useState } from 'react'

import SegRadios, { type Option } from './SegRadios'
import { normalise, PODS, simulateRollout, type Cell, type RolloutConfig, type Settings } from './rollout'

export type { RolloutConfig }

const READINESS: Option<'on' | 'off'>[] = [
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
]
const SHUTDOWN: Option<Settings['shutdown']>[] = [
  { id: 'finish', label: 'Finish work, then exit' },
  { id: 'abrupt', label: 'Exit at once' },
]
const VERSION: Option<Settings['version']>[] = [
  { id: 'good', label: 'Works' },
  { id: 'broken', label: 'Broken' },
]
const CELLS: Record<Cell, { mark: string; words: string }> = {
  serving: { mark: '✓', words: 'answering' },
  starting: { mark: '…', words: 'starting, no requests yet' },
  finishing: { mark: '↓', words: 'finishing its work, then leaving' },
  failing: { mark: '✗', words: "gets requests, can't answer" },
  cut: { mark: '!', words: 'exited at once, dropped requests' },
  none: { mark: '', words: 'not running' },
}
const LEGEND: Cell[] = ['serving', 'starting', 'finishing', 'failing', 'cut']
const VERDICT = { smooth: 'No user saw an error.', stuck: 'The update is waiting.', errors: 'Some users saw errors.', outage: 'The app is down.' } as const

export default function RollingUpdateFlow({ config, alt }: { config: RolloutConfig; alt: string }) {
  const [settings, setSettings] = useState<Settings>(() => normalise(config))
  const [step, setStep] = useState(0)
  const run = useMemo(() => simulateRollout(settings), [settings])
  const total = run.steps.length
  const done = step >= total
  const change = (patch: Partial<Settings>) => { setSettings((s) => ({ ...s, ...patch })); setStep(0) }

  const shown = run.steps.slice(0, step)
  const failed = shown.reduce((s, x) => s + x.failed, 0)
  const sent = shown.reduce((s, x) => s + x.ok + x.failed, 0)
  const now = shown[step - 1]
  const bad = done && (run.verdict === 'errors' || run.verdict === 'outage')

  return (
    <div className="cv-sim cv-roll" data-zone="night" role="group" aria-label={alt}>
      <div className="cv-roll__controls">
        <SegRadios label="Readiness check" options={READINESS} value={settings.readiness ? 'on' : 'off'} onChange={(v) => change({ readiness: v === 'on' })} />
        <SegRadios label="When told to stop, old pods" options={SHUTDOWN} value={settings.shutdown} onChange={(v) => change({ shutdown: v })} />
        <SegRadios label="New version (v2)" options={VERSION} value={settings.version} onChange={(v) => change({ version: v })} />
      </div>

      <table className="cv-roll__table">
        <caption className="sr-only">What each pod does in each step</caption>
        <thead>
          <tr>
            <th scope="col">Pod</th>
            {run.steps.map((_, i) => <th key={i} scope="col" data-now={i === step - 1 || undefined}>{i + 1}</th>)}
          </tr>
        </thead>
        <tbody>
          {PODS.map((pod) => (
            <tr key={pod}>
              <th scope="row">{pod}</th>
              {run.steps.map((s, i) => {
                const cell: Cell = i < step ? s.cells[pod] : 'none'
                return (
                  <td key={i} className="cv-roll__cell" data-cell={cell}>
                    {i < step && <><span aria-hidden="true">{CELLS[cell].mark}</span><span className="sr-only">{CELLS[cell].words}</span></>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="cv-roll__legend" aria-hidden="true">
        {LEGEND.map((c) => (
          <li key={c}><span className="cv-roll__cell cv-roll__key" data-cell={c}>{CELLS[c].mark}</span>{CELLS[c].words}</li>
        ))}
      </ul>

      <p className="cv-roll__score">
        Failed requests: <span data-bad={failed > 0 || undefined}>{failed}</span> of {sent}
      </p>
      <p className="cv-sim__tally" aria-live="polite" data-bad={bad || undefined}>
        {now
          ? `Step ${step}: ${now.line} ${now.failed} of ${now.ok + now.failed} requests failed.${done ? ` In total, ${run.failed} of ${run.ok + run.failed} failed. ${VERDICT[run.verdict]} ${run.explanation}` : ''}`
          : 'Three v1 pods are running. Press Next step to start the update.'}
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
