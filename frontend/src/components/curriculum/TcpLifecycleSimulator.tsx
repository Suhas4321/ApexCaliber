/**
 * TcpLifecycleSimulator (Networking Tier A, 03_NETWORKS § 6): two columns (Client and Server)
 * as a sequence diagram: each row is one segment, with a hairline arrow and both sides' states after it.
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

  return (
    <div className="cv-sim cv-tls cv-tcp" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-tls__toggles">
        <div className="cv-seg" role="radiogroup" aria-label="Who closes first">
          {CLOSE_MODES.map((m, idx) => (
            <button
              key={m.id}
              ref={(el) => { radioRefs.current[idx] = el }}
              type="button"
              role="radio"
              aria-checked={effectiveCloseFirst === m.id}
              tabIndex={effectiveCloseFirst === m.id ? 0 : -1}
              className="cv-seg__btn"
              onClick={() => selectCloseFirst(m.id)}
              onKeyDown={(e) => onRadioKeyDown(e, idx)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="cv-check">
          <input type="checkbox" checked={neverClose} onChange={toggleNeverClose} />
          Server code never calls <code>close()</code>
        </label>
      </div>

      <div className="cv-tcp__now" aria-live="polite">
        <span><span className="cv-rag__label">Client is in</span><strong>{clientState}</strong></span>
        <span><span className="cv-rag__label">Server is in</span><strong data-bad={(done && run.stuckCloseWait) || undefined}>{serverState}</strong></span>
      </div>

      <div className="cv-tls__seq">
        <div className="cv-tls__ends" aria-hidden><span>Client</span><span>Server</span></div>
        <ol aria-label="Segments, in order">
          {run.steps.map((st, idx) => {
            const state = idx < safeSent - 1 ? 'past' : idx === safeSent - 1 ? 'current' : 'future'
            const dir = st.from === 'client' ? 'client-to-server' : 'server-to-client'
            return (
              <li key={idx} className="cv-tcp__row" data-state={state}>
                <span className="cv-tcp__st">{state === 'future' ? '' : st.client.replace('_', '_\u200b')}</span>
                <span className="cv-tls__msg" data-dir={dir} data-state={state}>
                  <span className="cv-tls__label"><span className="cv-tls__n">{idx + 1}</span>{st.segment}</span>
                  <span className="cv-tls__line" aria-hidden />
                  <span className="sr-only">{st.from} to {st.to}</span>
                </span>
                <span className="cv-tcp__st cv-tcp__st--r">{state === 'future' ? '' : st.server.replace('_', '_\u200b')}</span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="cv-sim__actions">
        <button type="button" className="cv-btn cv-btn--key" disabled={done} onClick={() => setSent((n) => Math.min(run.steps.length, n + 1))}>
          Send next segment
        </button>
        <button type="button" className="cv-btn cv-btn--quiet" disabled={safeSent === 0} onClick={() => setSent(0)}>
          Start over
        </button>
      </div>

      <p className="cv-sim__tally" aria-live="polite" data-bad={(done && run.stuckCloseWait) || undefined}>
        {done && run.stuckCloseWait
          ? "The server's app never closed the socket, so the server stays in CLOSE_WAIT for good."
          : current
            ? `Segment ${safeSent} of ${run.steps.length} (${current.segment}). ${current.note}`
            : 'Press "Send next segment" to start the handshake.'}
      </p>
    </div>
  )
}
