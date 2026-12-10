/**
 * HolBlockingSimulator (Networking Tier A, 03_NETWORKS § 6): compares HTTP/1.1 (separate
 * connections by default), HTTP/2 (one TCP connection, 3 streams) and HTTP/3 (QUIC, 3 independent
 * streams) when fetching 3 resources, with a toggle to drop one packet on Stream 1.
 * Deterministic and user-paced; static SVG with text + shape parity (no colour-only state).
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { simulateHol, type CellKind, type HolConfig } from './hol'

export type { HolConfig }

type LossMode = 'none' | 'drop1'

const MODES: { id: LossMode; label: string }[] = [
  { id: 'none', label: 'No packet loss' },
  { id: 'drop1', label: 'Drop packet on Stream 1' },
]

const CELL_TEXT: Record<CellKind, string> = {
  handshake: 'HS',
  send: 'SEND',
  lost: '✕ LOST',
  retry: '↻ RETRY',
  blocked: '⏸ HOLD',
  done: '✓ OK',
  wait: '·',
}

export default function HolBlockingSimulator({ config, alt }: { config: HolConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const resources = config.resources?.length ? config.resources.slice(0, 3) : ['R1', 'R2', 'R3']
  const dropIdx = Math.max(0, Math.min(resources.length - 1, (config.drop_stream ?? 1) - 1))
  const [lossMode, setLossMode] = useState<LossMode>('none')
  const [singleH1, setSingleH1] = useState(false)
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const onRadioKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return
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

  // Compact responsive SVG geometry (340 px viewBox so labels stay legible even at 390 px viewport).
  const W = 340
  const labelW = 28
  const padR = 4
  const colW = (W - labelW - padR) / maxRtt
  const rowH = 24
  const laneHead = 20
  const laneGap = 12
  const laneTotalH = laneHead + resources.length * rowH + laneGap
  const topAxis = 22
  const svgH = topAxis + lanes.length * laneTotalH

  const h2 = lanes.find((l) => l.version === 'http2')!
  const h3 = lanes.find((l) => l.version === 'http3')!

  return (
    <div className="cv-sim" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Packet loss setting">
        {MODES.map((m, idx) => (
          <button
            key={m.id}
            ref={(el) => { radioRefs.current[idx] = el }}
            type="button"
            role="radio"
            aria-checked={lossMode === m.id}
            tabIndex={lossMode === m.id ? 0 : -1}
            className="cv-seg__btn min-h-[44px] sm:min-h-[30px]"
            onClick={() => setLossMode(m.id)}
            onKeyDown={(e) => onRadioKeyDown(e, idx)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <label className="cv-check min-h-[44px] sm:min-h-0">
        <input type="checkbox" checked={singleH1} onChange={() => setSingleH1((v) => !v)} />
        HTTP/1.1: share 1 TCP connection (shows app-layer blocking)
      </label>

      <div>
        <span className="cv-rag__label">Round-trip timeline (1 cell = 1 round trip)</span>
        <svg
          viewBox={`0 0 ${W} ${svgH}`}
          className="block w-full h-auto"
          role="img"
          aria-label={`Timeline across ${maxRtt} round trips for HTTP/1.1, HTTP/2 and HTTP/3 (${lossMode === 'drop1' ? `1 packet dropped on ${resources[dropIdx]}` : 'no packet loss'}).`}
        >
          {Array.from({ length: maxRtt }, (_, c) => (
            <text
              key={c}
              x={labelW + c * colW + colW / 2}
              y={14}
              textAnchor="middle"
              fill="var(--ds-stage-muted)"
              fontSize="12"
              fontFamily="var(--ds-font-mono)"
            >
              RTT {c + 1}
            </text>
          ))}

          {lanes.map((lane, li) => {
            const y0 = topAxis + li * laneTotalH
            return (
              <g key={lane.version}>
                <text
                  x={2}
                  y={y0 + 13}
                  fill="var(--ds-stage-text)"
                  fontSize="13"
                  fontWeight="700"
                  fontFamily="var(--ds-font-text)"
                >
                  {lane.label}
                </text>
                <text
                  x={W - padR}
                  y={y0 + 13}
                  textAnchor="end"
                  fill="var(--ds-stage-muted)"
                  fontSize="11.5"
                  fontFamily="var(--ds-font-mono)"
                >
                  {lane.transport}
                </text>

                {lane.streams.map((stream, si) => {
                  const ry = y0 + laneHead + si * rowH
                  const cells = lane.cells[stream.id]
                  return (
                    <g key={stream.id}>
                      <text
                        x={2}
                        y={ry + 15.5}
                        fill="var(--ds-stage-muted)"
                        fontSize="12.5"
                        fontFamily="var(--ds-font-mono)"
                      >
                        {stream.id}
                      </text>
                      {cells.map((kind, ci) => {
                        const cx = labelW + ci * colW + 2
                        const cw = colW - 4
                        const ch = rowH - 4
                        const isDone = kind === 'done' || kind === 'retry'
                        const isBad = kind === 'lost' || kind === 'blocked'
                        const fill =
                          isDone
                            ? 'color-mix(in srgb, var(--ds-stage-key) 18%, transparent)'
                            : isBad
                              ? 'color-mix(in srgb, var(--ds-stage-danger) 16%, transparent)'
                              : kind === 'handshake'
                                ? 'var(--ds-stage-raised)'
                                : 'transparent'
                        const stroke =
                          isDone
                            ? 'var(--ds-stage-key)'
                            : isBad
                              ? 'var(--ds-stage-danger)'
                              : 'var(--ds-stage-line)'
                        const textFill =
                          isDone
                            ? 'var(--ds-stage-key)'
                            : isBad
                              ? 'var(--ds-stage-danger)'
                              : 'var(--ds-stage-muted)'
                        return (
                          <g key={ci}>
                            <rect
                              x={cx}
                              y={ry + 2}
                              width={cw}
                              height={ch}
                              rx={4}
                              fill={fill}
                              stroke={stroke}
                              strokeWidth={1}
                              strokeDasharray={kind === 'blocked' ? '3 2' : undefined}
                            />
                            <text
                              x={cx + cw / 2}
                              y={ry + 15.5}
                              textAnchor="middle"
                              fill={textFill}
                              fontSize="12"
                              fontWeight={kind === 'wait' ? '400' : '650'}
                              fontFamily="var(--ds-font-mono)"
                            >
                              {CELL_TEXT[kind]}
                            </text>
                          </g>
                        )
                      })}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>

      <div className="overflow-x-auto">
        <table className="cv-rr__table max-sm:!text-[12px] [&_th]:max-sm:!px-1 [&_td]:max-sm:!px-1 [&_td]:whitespace-nowrap">
          <thead>
            <tr>
              <th scope="col">Lane</th>
              <th scope="col">
                <span className="hidden sm:inline">Handshakes</span>
                <span className="sm:hidden" title="Handshakes">HS</span>
              </th>
              {resources.map((r) => (
                <th key={r} scope="col">{r}</th>
              ))}
              <th scope="col">
                <span className="hidden sm:inline">All done</span>
                <span className="sm:hidden">Done</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lanes.map((lane) => (
              <tr key={lane.version}>
                <th scope="row" className="max-sm:text-[11.5px]">{lane.label}</th>
                <td>{lane.handshakes}</td>
                {lane.streams.map((s) => (
                  <td key={s.id}>{s.finishRtt} RTT</td>
                ))}
                <td>{lane.allDoneRtt} RTT</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {lossMode === 'none'
          ? singleH1
            ? `No loss: HTTP/2 and HTTP/3 finish all 3 streams in ${h2.allDoneRtt} RTTs on 1 connection; a single HTTP/1.1 connection queues them one by one (${lanes[0].allDoneRtt} RTTs).`
            : `No loss: all three lanes finish in ${h2.allDoneRtt} RTTs, but separate HTTP/1.1 opened ${lanes[0].handshakes} connections instead of 1.`
          : `1 packet lost on ${resources[dropIdx]}: HTTP/2 stalls ${resources.filter((_, i) => i !== dropIdx).join(' and ')} until RTT ${h2.allDoneRtt} because TCP delivers one ordered stream. HTTP/3 delivers them at RTT ${h3.streams.find((_, i) => i !== dropIdx)!.finishRtt}.`}
      </p>

      <p className="cv-pf__note">
        Note: separate HTTP/1.1 connections also isolate packet loss, because each resource uses its own TCP connection. Each one costs its own handshake, and browsers cap connections per host (typically 6).
      </p>
    </div>
  )
}
