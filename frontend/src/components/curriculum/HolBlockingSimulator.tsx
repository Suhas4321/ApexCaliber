/**
 * HolBlockingSimulator (Networking Tier A, 03_NETWORKS § 6): compares HTTP/1.1 (separate
 * connections by default), HTTP/2 (one TCP connection, 3 streams) and HTTP/3 (QUIC, 3 independent
 * streams) when fetching 3 resources, with a toggle to drop one packet on stream 1.
 * Deterministic and user-paced. Each lane is a hairline grid: rows are files, columns are round
 * trips, and every cell names its state in words (no colour-only state).
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { simulateHol, type CellKind, type HolConfig } from './hol'

export type { HolConfig }

type LossMode = 'none' | 'drop1'

const MODES: { id: LossMode; label: string }[] = [
  { id: 'none', label: 'No packet loss' },
  { id: 'drop1', label: 'Lose one packet of file 1' },
]

const CELL_TEXT: Record<CellKind, string> = {
  handshake: 'Handshake',
  send: 'Sending',
  lost: 'Lost',
  retry: 'Resent',
  blocked: 'Held by TCP',
  done: 'Arrives',
  wait: '',
}

const LEGEND: { kind: CellKind; text: string }[] = [
  { kind: 'handshake', text: 'Setting up the connection' },
  { kind: 'done', text: 'File arrives' },
  { kind: 'lost', text: 'A packet is lost' },
  { kind: 'blocked', text: 'Data is here, but TCP holds it until the gap is filled' },
]

export default function HolBlockingSimulator({ config, alt }: { config: HolConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const resources = useMemo(
    () => (config.resources?.length ? config.resources.slice(0, 3) : ['R1', 'R2', 'R3']),
    [config.resources],
  )
  const dropIdx = Math.max(0, Math.min(resources.length - 1, (config.drop_stream ?? 1) - 1))
  const [lossMode, setLossMode] = useState<LossMode>('none')
  const [singleH1, setSingleH1] = useState(false)
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const onRadioKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (idx + step + MODES.length) % MODES.length
    setLossMode(MODES[nextIdx].id)
    radioRefs.current[nextIdx]?.focus()
  }

  const lanes = useMemo(
    () => simulateHol(resources, lossMode === 'drop1' ? dropIdx : null, singleH1),
    [resources, lossMode, dropIdx, singleH1],
  )
  const maxRtt = Math.max(...lanes.map((l) => l.allDoneRtt))
  const rtts = Array.from({ length: maxRtt }, (_, i) => i + 1)
  const h2 = lanes.find((l) => l.version === 'http2')!
  const h3 = lanes.find((l) => l.version === 'http3')!
  const others = resources.filter((_, i) => i !== dropIdx).join(' and ')

  return (
    <div className="cv-sim cv-hol" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Packet loss">
        {MODES.map((m, idx) => (
          <button
            key={m.id}
            ref={(el) => { radioRefs.current[idx] = el }}
            type="button"
            role="radio"
            aria-checked={lossMode === m.id}
            tabIndex={lossMode === m.id ? 0 : -1}
            className="cv-seg__btn"
            onClick={() => setLossMode(m.id)}
            onKeyDown={(e) => onRadioKeyDown(e, idx)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <label className="cv-check">
        <input type="checkbox" checked={singleH1} onChange={() => setSingleH1((v) => !v)} />
        HTTP/1.1 sends every file over one connection
      </label>

      <div className="cv-hol__lanes">
        {lanes.map((lane) => (
          <section key={lane.version} aria-label={lane.label}>
          <div className="cv-hol__head" aria-hidden>
            <span className="cv-hol__name">{lane.label}</span>
            <span className="cv-hol__meta">{lane.transport}</span>
            <span className="cv-hol__done">done by round trip {lane.allDoneRtt}</span>
          </div>
          <table className="cv-hol__lane">
            <caption className="sr-only">{lane.label}: {lane.transport}. All files done by round trip {lane.allDoneRtt}.</caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">File</span></th>
                {rtts.map((r) => (
                  <th key={r} scope="col"><span aria-hidden>RT {r}</span><span className="sr-only">Round trip {r}</span></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lane.streams.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.id}</th>
                  {lane.cells[s.id].map((kind, c) => (
                    <td key={c} data-kind={kind}>
                      {CELL_TEXT[kind] || <span className="sr-only">idle</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          </section>
        ))}
      </div>

      <ul className="cv-hol__legend" aria-label="Legend">
        <li><span className="cv-hol__swatch" aria-hidden>RT</span>one round trip: there and back once</li>
        {LEGEND.map((l) => (
          <li key={l.kind}><span className="cv-hol__swatch" data-kind={l.kind} aria-hidden />{l.text}</li>
        ))}
      </ul>

      <p className="cv-sim__tally" aria-live="polite">
        {lossMode === 'none'
          ? singleH1
            ? `No loss. HTTP/2 and HTTP/3 finish every file by round trip ${h2.allDoneRtt} on one connection. One HTTP/1.1 connection sends the files one after another, so it needs ${lanes[0].allDoneRtt}.`
            : `No loss. Every lane finishes by round trip ${h2.allDoneRtt}, but HTTP/1.1 needed ${lanes[0].handshakes} connections to do it.`
          : `One packet of ${resources[dropIdx]} is lost. On HTTP/2, ${others} are already here, but TCP holds them until round trip ${h2.allDoneRtt}. On HTTP/3 they arrive by round trip ${h3.streams.find((_, i) => i !== dropIdx)!.finishRtt}.`}
      </p>

      <p className="cv-pf__note">
        Separate HTTP/1.1 connections also keep a loss to one file. But each connection costs its own handshake, and browsers allow only about 6 per host.
      </p>
    </div>
  )
}
