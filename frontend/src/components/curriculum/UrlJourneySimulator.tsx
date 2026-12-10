/**
 * UrlJourneySimulator (Networking Tier A, 03_NETWORKS § 6): traces all 7 hops of opening a URL
 * (DNS -> TCP -> TLS -> HTTP request -> reverse proxy -> app -> response), showing network RTTs
 * and an illustrative time-to-first-byte bar across 20 ms vs 150 ms round trips, with toggles
 * for a second visit 30 s later and HTTP/3 (QUIC).
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { simulateUrlJourney, type UrlJourneyConfig } from './urlJourney'

export type { UrlJourneyConfig }

const RTTS: { ms: 20 | 150; label: string }[] = [
  { ms: 20, label: '20 ms (nearby)' },
  { ms: 150, label: '150 ms (across the world)' },
]

export default function UrlJourneySimulator({ config, alt }: { config: UrlJourneyConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const initialRtt: 20 | 150 = config.default_rtt_ms === 150 ? 150 : 20
  const [rttMs, setRttMs] = useState<20 | 150>(initialRtt)
  const [secondVisit, setSecondVisit] = useState(false)
  const [http3, setHttp3] = useState(false)
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const onRadioKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const nextIdx = (idx + step + RTTS.length) % RTTS.length
    setRttMs(RTTS[nextIdx].ms)
    radioRefs.current[nextIdx]?.focus()
  }

  const run = useMemo(() => simulateUrlJourney({ rttMs, secondVisit, http3 }), [rttMs, secondVisit, http3])
  const baselineMaxMs = 4 * 150 // Max network baseline: 4 RTTs * 150 ms
  const barPercent = Math.max(3.5, Math.min(100, (run.networkTtfbMs / baselineMaxMs) * 100))

  return (
    <div className="cv-sim" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Illustrative network distance">
        {RTTS.map((r, idx) => (
          <button
            key={r.ms}
            ref={(el) => { radioRefs.current[idx] = el }}
            type="button"
            role="radio"
            aria-checked={rttMs === r.ms}
            tabIndex={rttMs === r.ms ? 0 : -1}
            className="cv-seg__btn min-h-[44px] sm:min-h-[30px]"
            onClick={() => setRttMs(r.ms)}
            onKeyDown={(e) => onRadioKeyDown(e, idx)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <label className="cv-check min-h-[44px] sm:min-h-0">
          <input type="checkbox" checked={secondVisit} onChange={() => setSecondVisit((v) => !v)} />
          Second visit 30 s later (DNS cached, connection reused)
        </label>
        <label className="cv-check min-h-[44px] sm:min-h-0">
          <input type="checkbox" checked={http3} onChange={() => setHttp3((v) => !v)} />
          HTTP/3 (QUIC combines transport and TLS handshakes)
        </label>
      </div>

      <div className="cv-rag__panel" data-on="true">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
          <span className="cv-rag__label mb-0">Network time to first byte (illustrative · {rttMs} ms/RTT)</span>
          <span className="cv-mono font-bold text-[14px] text-[var(--ds-stage-key)]">
            {run.totalRtts} RTT · {run.networkTtfbMs} ms
          </span>
        </div>
        <div
          className="h-3 w-full rounded-full overflow-hidden bg-[var(--ds-stage-bg)] border border-[var(--ds-stage-line)]"
          role="progressbar"
          aria-label="Illustrative time to first byte compared against 600 ms cross-continent first visit"
          aria-valuemin={0}
          aria-valuemax={baselineMaxMs}
          aria-valuenow={run.networkTtfbMs}
        >
          <span
            className="block h-full rounded-full bg-[var(--ds-stage-key)] transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${barPercent}%` }}
          />
        </div>
        <div className="flex justify-between mt-1.5 text-[11.5px] cv-mono text-[var(--ds-stage-muted)]">
          <span>0 ms</span>
          <span>600 ms (4 RTT @ 150 ms)</span>
        </div>
      </div>

      <div>
        <span className="cv-rag__label">Hops from address bar to first byte (7 stops)</span>
        <div className="cv-bars">
          {run.hops.map((hop, idx) => {
            const widthPct = hop.skipped ? 0 : hop.rtts > 0 ? Math.min(100, hop.rtts * 100) : 8
            return (
              <div
                key={hop.id}
                className="cv-bar !grid-cols-[minmax(98px,auto)_1fr_auto] sm:!grid-cols-[minmax(155px,auto)_1fr_150px] max-sm:!gap-2"
                data-cut={hop.skipped || undefined}
                data-last={idx === run.hops.length - 1 || undefined}
              >
                <span className="cv-bar__label">{idx + 1}. {hop.label}</span>
                <div className="cv-bar__track" aria-hidden="true">
                  <span
                    className="cv-bar__fill"
                    style={{ transform: `scaleX(${widthPct / 100})` }}
                  />
                </div>
                <span className="cv-bar__value whitespace-nowrap">
                  {hop.skipped
                    ? '0 ms (skipped)'
                    : hop.rtts > 0
                      ? `${hop.ms} ms (${hop.rtts} RTT)`
                      : 'on server (<1 ms)'}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <p className="cv-sim__tally" aria-live="polite">
        {secondVisit
          ? `Second visit: DNS is cached and the TLS connection stays open, skipping handshakes so first byte finishes in 1 RTT (${run.networkTtfbMs} ms illustrative + server work).`
          : http3
            ? `HTTP/3 first visit: QUIC merges transport and TLS 1.3 into one 1-RTT handshake, cutting startup from 4 RTTs to 3 RTTs (${run.networkTtfbMs} ms illustrative + server work).`
            : `First visit over TCP + TLS 1.3: DNS (1) + TCP (1) + TLS (1) + HTTP trip (1) = 4 RTTs (${run.networkTtfbMs} ms illustrative + server work).`}
      </p>

      <p className="cv-pf__note">
        Illustrative network timing only ({rttMs} ms per round trip). Actual page loads also include server query time and response body download.
      </p>
    </div>
  )
}
