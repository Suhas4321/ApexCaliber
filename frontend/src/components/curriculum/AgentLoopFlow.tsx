/**
 * AgentLoopFlow (GenAI Tier A, 01_GENAI § 6): the tool-calling loop as a bounded state machine.
 * A scripted model plans, calls tools, returns broken JSON or answers; the learner sets the guards
 * (step limit, repair budget, human approval for risky tools) and steps through the run one state
 * at a time. User-paced: nothing moves on its own.
 */
import { useId, useMemo, useState } from 'react'

import { runAgent, type AgentConfig, type AgentSettings, type State } from './agent'

export type { AgentConfig }

const STATES: { id: State; label: string }[] = [
  { id: 'model', label: 'Model decides' },
  { id: 'repair', label: 'Repair' },
  { id: 'approval', label: 'Human approval' },
  { id: 'tool', label: 'Run tool' },
  { id: 'done', label: 'Done' },
  { id: 'limit', label: 'Step limit' },
  { id: 'failed', label: 'Failed' },
]
const LABEL = Object.fromEntries(STATES.map((s) => [s.id, s.label])) as Record<State, string>
const TERMINAL = new Set<State>(['done', 'limit', 'failed'])

export default function AgentLoopFlow({ config, alt }: { config: AgentConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const fresh = (): AgentSettings => ({ ...config.defaults, approve: true })
  const [s, setS] = useState(0)
  const [set, setSet] = useState<AgentSettings>(fresh)
  const [shown, setShown] = useState(0)
  const sc = config.scenarios[s]
  const run = useMemo(() => runAgent(sc, set), [sc, set])
  const visible = run.trace.slice(0, shown)
  const current = visible.at(-1)
  const finished = shown >= run.trace.length
  const change = (patch: Partial<AgentSettings>) => { setSet((x) => ({ ...x, ...patch })); setShown(0) }

  return (
    <div className="cv-sim cv-agent" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      {config.scenarios.length > 1 && (
        <div className="cv-seg" role="radiogroup" aria-label="Task">
          {config.scenarios.map((x, i) => (
            <button key={x.label} type="button" role="radio" aria-checked={i === s} className="cv-seg__btn"
              onClick={() => { setS(i); setSet(fresh()); setShown(0) }}>{x.label}</button>
          ))}
        </div>
      )}

      <p className="cv-rag__query"><span className="cv-rag__label">Task</span> {sc.task}</p>

      <fieldset className="cv-agent__guards">
        <legend className="cv-rag__label">Guards</legend>
        <label className="cv-agent__field">
          <span>Step limit</span>
          <select value={set.max_steps} onChange={(e) => change({ max_steps: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="cv-agent__field">
          <span>Repairs allowed</span>
          <select value={set.max_repairs} onChange={(e) => change({ max_repairs: Number(e.target.value) })}>
            {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="cv-check"><input type="checkbox" checked={set.approval} onChange={(e) => change({ approval: e.target.checked })} /> Ask a person before risky tools</label>
        <label className="cv-agent__field">
          <span>The person says</span>
          <select value={set.approval ? (set.approve ? 'yes' : 'no') : 'none'} disabled={!set.approval} onChange={(e) => change({ approve: e.target.value === 'yes' })}>
            {!set.approval && <option value="none">Nobody is asked</option>}
            <option value="yes">Approve</option>
            <option value="no">Deny</option>
          </select>
        </label>
      </fieldset>

      <ol className="cv-agent__states" aria-label="Loop states">
        {STATES.map((x) => (
          <li key={x.id} className="cv-agent__state" data-terminal={TERMINAL.has(x.id) || undefined}
            data-on={current?.state === x.id || undefined} aria-current={current?.state === x.id ? 'step' : undefined}>{x.label}</li>
        ))}
      </ol>

      <div className="cv-sim__actions">
        <button type="button" className="cv-btn" disabled={finished} onClick={() => setShown((n) => n + 1)}>Next step</button>
        <button type="button" className="cv-btn" disabled={finished} onClick={() => setShown(run.trace.length)}>Run to the end</button>
        <button type="button" className="cv-btn" disabled={shown === 0} onClick={() => setShown(0)}>Reset</button>
      </div>

      <ol className="cv-agent__trace" aria-label="What happened">
        {visible.length === 0 && <li className="cv-rag__off">Press Next step to start the loop.</li>}
        {visible.map((e, i) => (
          <li key={i} className="cv-agent__entry" data-state={e.state}>
            <span className="cv-rag__rank">{e.step}</span>
            <span className="cv-agent__tag">{LABEL[e.state]}</span>
            <span className="cv-rag__text">{e.text}</span>
          </li>
        ))}
      </ol>

      <p className="cv-sim__tally" aria-live="polite">
        {current ? (TERMINAL.has(current.state) ? current.text : `${LABEL[current.state]}. ${current.text}`) : ''}
        {finished && current ? ` Model turns used: ${run.steps} of ${set.max_steps}.` : ''}
      </p>
    </div>
  )
}
