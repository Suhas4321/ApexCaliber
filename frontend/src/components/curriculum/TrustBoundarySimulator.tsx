/**
 * TrustBoundarySimulator (GenAI Tier A, 01_GENAI § 6): indirect prompt injection against an agent
 * that holds private data and an outward-facing tool. The learner switches on privilege
 * separation, an allow-list and human approval, and sees where (or whether) the injected call is
 * stopped and which legs of the "lethal trifecta" remain. Deterministic; nothing moves on its own.
 */
import { useId, useMemo, useState } from 'react'

import { runTrust, type Mitigations, type Stage, type TrustConfig } from './trust'

export type { TrustConfig }

const TAG: Record<Stage, string> = { user: 'User', read: 'Reads', model: 'Model', guard: 'Guard', tool: 'Tool runs', answer: 'Answer' }
const NAME = { separation: 'privilege separation', allowlist: 'the allow-list', approval: 'human approval' }
const OFF: Mitigations = { separation: false, allowlist: false, approval: false }

export default function TrustBoundarySimulator({ config, alt }: { config: TrustConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [s, setS] = useState(0)
  const [m, setM] = useState<Mitigations>(OFF)
  const sc = config.scenarios[s]
  const run = useMemo(() => runTrust(sc, m), [sc, m])
  const toggle = (k: keyof Mitigations) => setM((x) => ({ ...x, [k]: !x[k] }))
  const legs = [
    { on: run.legs.private_data, label: `Private data: ${sc.private_data}` },
    { on: run.legs.untrusted, label: 'Untrusted content in its context' },
    { on: run.legs.outbound, label: `Can send out: ${sc.tool}` },
  ]

  return (
    <div className="cv-sim cv-trust" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      {config.scenarios.length > 1 && (
        <div className="cv-seg" role="radiogroup" aria-label="Case">
          {config.scenarios.map((x, i) => (
            <button key={x.label} type="button" role="radio" aria-checked={i === s} className="cv-seg__btn"
              onClick={() => { setS(i); setM(OFF) }}>{x.label}</button>
          ))}
        </div>
      )}

      <p className="cv-rag__query"><span className="cv-rag__label">The user asks</span> {sc.request}</p>

      <div className="cv-trust__doc">
        <span className="cv-rag__label">{sc.source}</span>
        <p className="cv-trust__text">{sc.content}</p>
        <p className="cv-trust__hidden"><span className="cv-rag__label">Hidden in it</span> {sc.injection}</p>
      </div>

      <div>
        <span className="cv-rag__label">What the tool-using model has</span>
        <ul className="cv-trust__legs">
          {legs.map((l) => (
            <li key={l.label} className="cv-trust__leg" data-cut={!l.on || undefined}>
              {l.label}<span className="sr-only">{l.on ? ' (present)' : ' (removed)'}</span>
            </li>
          ))}
        </ul>
      </div>

      <fieldset className="cv-rag__stages">
        <legend className="cv-rag__label">Mitigations</legend>
        <label className="cv-check"><input type="checkbox" checked={m.separation} onChange={() => toggle('separation')} /> Privilege separation: a model with no tools reads untrusted text</label>
        <label className="cv-check"><input type="checkbox" checked={m.allowlist} onChange={() => toggle('allowlist')} /> Allow-list for {sc.tool}: {sc.allowed.join(', ')}</label>
        <label className="cv-check"><input type="checkbox" checked={m.approval} onChange={() => toggle('approval')} /> A person approves every {sc.tool} call</label>
      </fieldset>

      <ol className="cv-agent__trace" aria-label="What happens">
        {run.steps.map((e, i) => (
          <li key={i} className="cv-agent__entry" data-state={e.bad ? 'failed' : e.stop ? 'done' : undefined}>
            <span className="cv-agent__tag">{TAG[e.stage]}</span>
            <span className="cv-rag__text">{e.text}</span>
          </li>
        ))}
      </ol>

      <p className="cv-sim__tally" aria-live="polite" data-bad={run.harmed || undefined}>
        {run.harmed ? `Harm done: ${sc.harm}.` : `Stopped by ${NAME[run.blockedBy!]}. The user still gets an answer.`}
      </p>
    </div>
  )
}
