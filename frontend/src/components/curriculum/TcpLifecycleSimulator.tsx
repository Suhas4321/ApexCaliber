/**
 * TcpLifecycleSimulator (Networking Tier A, 03_NETWORKS § 6): two columns (Client and Server)
 * with state badges and downward time arrows for each segment (SYN, SYN-ACK, ACK, FIN, ACK).
 * Supports client-first vs server-first close and "Server code never calls close()".
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { simulateTcpLifecycle, type CloseFirst, type TcpLifecycleConfig } from './tcpLifecycle'

export type { TcpLifecycleConfig }

const CLOSE_MODES: { id: CloseFirst; label: string }[] = [
  { id: 'client', label: 'Client closes first' },
  { id: 'server', label: 'Server closes first' },
]

export default function TcpLifecycleSimulator({ config, alt }: { config: TcpLifecycleConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [closeFirst, setCloseFirst] = useState<CloseFirst>(config.close_first ?? 'client')
  const [neverClose, setNeverClose] = useState<boolean>(Boolean(config.never_close))
  const [sent, setSent] = useState(0)
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const effectiveCloseFirst: CloseFirst = neverClose ? 'client' : closeFirst
  const run = useMemo(
    () => simulateTcpLifecycle({ closeFirst: effectiveCloseFirst, neverClose }),
    [effectiveCloseFirst, neverClose],
  )
  const safeSent = Math.min(sent, run.steps.length)
  const current = safeSent > 0 ? run.steps[safeSent - 1] : null
  const clientState = current ? current.client : run.initial.client
  const serverState = current ? current.server : run.initial.server
  const done = safeSent >= run.steps.length

  const selectCloseFirst = (next: CloseFirst) => {
    setCloseFirst(next)
    if (next === 'server') setNeverClose(false)
    setSent(0)
  }

  const toggleNeverClose = () => {
    setNeverClose((v) => {
      const next = !v
      if (next) setCloseFirst('client')
      return next
    })
    setSent(0)
  }

  const onRadioKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (idx + step + CLOSE_MODES.length) % CLOSE_MODES.length
    selectCloseFirst(CLOSE_MODES[nextIdx].id)
    radioRefs.current[nextIdx]?.focus()
  }

  // Compact responsive SVG geometry (340 px viewBox -> crisp text even on 390 px viewports).
  const W = 340
  const leftX = 46
  const rightX = 294
  const rowH = 34
  const topY = 18
  const svgH = topY + run.steps.length * rowH + 10

  return (
    <div className="cv-sim" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <div className="cv-seg" role="radiogroup" aria-label="Who closes first">
          {CLOSE_MODES.map((m, idx) => {
            const active = effectiveCloseFirst === m.id
            return (
              <button
                key={m.id}
                ref={(el) => { radioRefs.current[idx] = el }}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                className="cv-seg__btn min-h-[44px] sm:min-h-[30px]"
                onClick={() => selectCloseFirst(m.id)}
                onKeyDown={(e) => onRadioKeyDown(e, idx)}
              >
                {m.label}
              </button>
            )
          })}
        </div>

        <label className="cv-check min-h-[44px] sm:min-h-0">
          <input type="checkbox" checked={neverClose} onChange={toggleNeverClose} />
          Server code never calls close()
        </label>
      </div>

      {/* State header row: flat hairline columns, zero nested rounded cards. */}
      <div className="grid grid-cols-2 border-y border-[var(--ds-stage-line)] py-2.5 gap-3">
        <div className="min-w-0">
          <div className="cv-rag__label mb-1">Client state</div>
          <div
            className="cv-mono font-bold text-[14px] tracking-tight border-l-2 pl-2"
            style={{
              borderColor: clientState === 'TIME_WAIT' || clientState === 'ESTABLISHED' ? 'var(--ds-stage-key)' : 'var(--ds-stage-line)',
              color: clientState === 'TIME_WAIT' || clientState === 'ESTABLISHED' ? 'var(--ds-stage-key)' : 'var(--ds-stage-text)',
            }}
          >
            {clientState}
          </div>
        </div>
        <div className="min-w-0 text-right">
          <div className="cv-rag__label mb-1">Server state</div>
          <div
            className="cv-mono font-bold text-[14px] tracking-tight border-r-2 pr-2"
            style={{
              borderColor: serverState === 'TIME_WAIT' || serverState === 'CLOSE_WAIT' || serverState === 'ESTABLISHED' ? 'var(--ds-stage-key)' : 'var(--ds-stage-line)',
              color: serverState === 'CLOSE_WAIT' && neverClose && done
                ? 'var(--ds-stage-danger)'
                : serverState === 'TIME_WAIT' || serverState === 'ESTABLISHED'
                  ? 'var(--ds-stage-key)'
                  : 'var(--ds-stage-text)',
            }}
          >
            {serverState}
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${svgH}`}
        className="block w-full h-auto"
        role="img"
        aria-label={`TCP lifecycle diagram (${safeSent} of ${run.steps.length} segments sent). Client is ${clientState}; Server is ${serverState}.`}
      >
        <defs>
          <marker id={`${id}-arrow-active`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8z" fill="var(--ds-stage-key)" />
          </marker>
          <marker id={`${id}-arrow-sent`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 0 8 4 0 8z" fill="var(--ds-stage-edge)" />
          </marker>
        </defs>

        <text x={leftX} y={13} textAnchor="middle" fill="var(--ds-stage-muted)" fontSize="12" fontWeight="600" fontFamily="var(--ds-font-mono)">
          CLIENT
        </text>
        <text x={rightX} y={13} textAnchor="middle" fill="var(--ds-stage-muted)" fontSize="12" fontWeight="600" fontFamily="var(--ds-font-mono)">
          SERVER
        </text>

        <line x1={leftX} y1={topY} x2={leftX} y2={svgH - 4} stroke="var(--ds-stage-line)" strokeWidth="1" />
        <line x1={rightX} y1={topY} x2={rightX} y2={svgH - 4} stroke="var(--ds-stage-line)" strokeWidth="1" />

        {run.steps.map((s, idx) => {
          const y = topY + idx * rowH
          const isSent = idx < safeSent
          const isCurrent = idx === safeSent - 1
          const x1 = s.from === 'client' ? leftX + 4 : rightX - 4
          const x2 = s.to === 'server' ? rightX - 4 : leftX + 4
          const arrowY = y + 23
          const color = isCurrent ? 'var(--ds-stage-key)' : isSent ? 'var(--ds-stage-text)' : 'var(--ds-stage-line)'

          return (
            <g key={`${s.segment}-${idx}`} opacity={isSent ? 1 : 0.25}>
              <line
                x1={x1}
                y1={arrowY}
                x2={x2}
                y2={arrowY}
                stroke={color}
                strokeWidth={isCurrent ? 2 : 1.25}
                strokeDasharray={isSent ? undefined : '3 3'}
                markerEnd={isSent ? (isCurrent ? `url(#${id}-arrow-active)` : `url(#${id}-arrow-sent)`) : undefined}
              />
              <rect
                x={124}
                y={y + 2}
                width={92}
                height={16}
                fill="var(--ds-stage-bg)"
                stroke={isCurrent ? 'var(--ds-stage-key)' : 'var(--ds-stage-line)'}
                strokeWidth="1"
              />
              <text
                x={170}
                y={y + 13.5}
                textAnchor="middle"
                fill={color}
                fontSize="11.5"
                fontWeight={isCurrent ? '700' : '500'}
                fontFamily="var(--ds-font-mono)"
              >
                {idx + 1}. {s.segment}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="cv-sim__actions">
        <button
          type="button"
          className="cv-btn cv-btn--key min-h-[44px] sm:min-h-[34px]"
          disabled={done}
          onClick={() => setSent((n) => Math.min(run.steps.length, n + 1))}
        >
          Next segment
        </button>
        <button
          type="button"
          className="cv-btn cv-btn--quiet min-h-[44px] sm:min-h-[34px]"
          disabled={safeSent === 0}
          onClick={() => setSent(0)}
        >
          Reset
        </button>
      </div>

      <p
        className="cv-sim__tally"
        aria-live="polite"
        style={{ color: done && run.stuckCloseWait ? 'var(--ds-stage-danger)' : undefined }}
      >
        {done && run.stuckCloseWait
          ? "The server's app never closed the socket."
          : current
            ? `Segment ${safeSent} of ${run.steps.length} (${current.segment}): ${current.note}`
            : 'Press Next segment to send SYN and walk through open and close.'}
      </p>
    </div>
  )
}
