import { useCallback, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { isReducedMotion } from '../../lib/motion'
import './TracksMagicBento.css'

export interface TrackItem {
  index: string
  title: string
  detail: string
  path: string
}

const SPAN_TWO = new Set(['01', '05', '07', '08'])

function TrackMicroDiagram({ index }: { index: string }) {
  switch (index) {
    case '01':
      return (
        <div className="bento-viz bento-viz--dsa" aria-hidden="true">
          <div className="bento-viz-row">
            <span className="bento-mono-tag">TWO POINTERS</span>
            <span className="bento-mono-accent">O(n) time</span>
          </div>
          <div className="bento-array">
            <span className="bento-node is-ptr-l">
              <em>L</em>2
            </span>
            <span className="bento-node">7</span>
            <span className="bento-node is-mid">11</span>
            <span className="bento-node is-ptr-r">
              <em>R</em>15
            </span>
            <span className="bento-node">21</span>
          </div>
        </div>
      )

    case '02':
      return (
        <div className="bento-viz bento-viz--python" aria-hidden="true">
          <div className="bento-pipe">
            <span>df.filter()</span>
            <b>420</b>
          </div>
          <div className="bento-pipe is-accent">
            <span>groupby().agg()</span>
            <b>18</b>
          </div>
        </div>
      )

    case '03':
      return (
        <div className="bento-viz bento-viz--sql" aria-hidden="true">
          <div className="bento-sql-bar">
            <span>INDEX SCAN</span>
            <b>idx_users</b>
          </div>
          <div className="bento-sql-rows">
            <span>leaf #04</span>
            <em>1 row · 0.2ms</em>
          </div>
        </div>
      )

    case '04':
      return (
        <div className="bento-viz bento-viz--os" aria-hidden="true">
          <div className="bento-lane">
            <span>CPU 0</span>
            <i className="bento-seg bento-seg--run" />
            <i className="bento-seg bento-seg--wait" />
          </div>
          <div className="bento-lane">
            <span>MUTEX</span>
            <i className="bento-seg bento-seg--idle" />
            <i className="bento-seg bento-seg--run" />
          </div>
        </div>
      )

    case '05':
      return (
        <div className="bento-viz bento-viz--beam" aria-hidden="true">
          <div className="bento-beam-nodes">
            <span className="bento-pill">Client</span>
            <span className="bento-pill is-hub">Gateway</span>
            <span className="bento-pill is-target">200 OK</span>
          </div>
          <svg className="bento-beam-svg" viewBox="0 0 280 28" fill="none" preserveAspectRatio="none">
            <path d="M24 14 C80 4, 100 24, 140 14 C180 4, 200 24, 256 14" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            <path
              className="bento-beam-pulse"
              d="M24 14 C80 4, 100 24, 140 14 C180 4, 200 24, 256 14"
              stroke="url(#bentoBeamGradApi)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="bentoBeamGradApi" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0, 245, 155, 0)" />
                <stop offset="50%" stopColor="#00F59B" />
                <stop offset="100%" stopColor="rgba(0, 245, 155, 0)" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      )

    case '06':
      return (
        <div className="bento-viz bento-viz--net" aria-hidden="true">
          <div className="bento-handshake">
            <span>SYN</span>
            <span className="bento-arrow">&rarr;</span>
            <span>SYN-ACK</span>
            <span className="bento-arrow">&rarr;</span>
            <em className="bento-ack">ACK</em>
          </div>
        </div>
      )

    case '07':
      return (
        <div className="bento-viz bento-viz--rag" aria-hidden="true">
          <div className="bento-rag-query">
            <span className="bento-mono-tag">TOP-K COSINE</span>
            <strong>query[384d] &rarr; 0.94</strong>
          </div>
          <div className="bento-matrix">
            {[false, true, false, true, true, false, false, false, false].map((hit, i) => (
              <span key={i} className={hit ? 'bento-dot is-hit' : 'bento-dot'} />
            ))}
          </div>
        </div>
      )

    case '08':
    default:
      return (
        <div className="bento-viz bento-viz--sys" aria-hidden="true">
          <div className="bento-sys-topology">
            <span className="bento-pill">Edge</span>
            <span className="bento-pill is-hub">LB</span>
            <div className="bento-sys-branch">
              <span className="bento-pill is-target">Cache</span>
              <span className="bento-pill">Replica</span>
            </div>
          </div>
          <svg className="bento-sys-svg" viewBox="0 0 280 48" fill="none" preserveAspectRatio="none">
            <path d="M36 24 L112 24" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            <path d="M148 24 C180 24, 188 12, 224 12" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            <path d="M148 24 C180 24, 188 36, 224 36" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            <path className="bento-beam-pulse" d="M36 24 L112 24" stroke="#00F59B" strokeWidth="1.8" strokeLinecap="round" />
            <path className="bento-beam-pulse is-delayed" d="M148 24 C180 24, 188 12, 224 12" stroke="#00F59B" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      )
  }
}

export function TracksMagicBento({
  tracks,
  hasSession,
  signInPath,
}: {
  tracks: TrackItem[]
  hasSession: boolean
  signInPath: (path: string) => string
}) {
  const gridRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const pointerRef = useRef<{ x: number; y: number } | null>(null)

  const updateGlow = useCallback(() => {
    rafRef.current = null
    const grid = gridRef.current
    const pointer = pointerRef.current
    if (!grid || !pointer) return

    const cards = grid.querySelectorAll<HTMLElement>('.bento-card')
    const radius = 290

    cards.forEach((card) => {
      const rect = card.getBoundingClientRect()
      const cx = pointer.x - rect.left
      const cy = pointer.y - rect.top

      const clampedX = Math.max(0, Math.min(rect.width, cx))
      const clampedY = Math.max(0, Math.min(rect.height, cy))
      const dist = Math.hypot(cx - clampedX, cy - clampedY)
      const intensity = Math.max(0, 1 - dist / radius)

      card.style.setProperty('--glow-x', `${cx}px`)
      card.style.setProperty('--glow-y', `${cy}px`)
      card.style.setProperty('--glow-alpha', intensity.toFixed(3))
    })
  }, [])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isReducedMotion() || e.pointerType === 'touch') return
      pointerRef.current = { x: e.clientX, y: e.clientY }
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(updateGlow)
      }
    },
    [updateGlow],
  )

  const handlePointerLeave = useCallback(() => {
    pointerRef.current = null
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const grid = gridRef.current
    if (!grid) return
    grid.querySelectorAll<HTMLElement>('.bento-card').forEach((card) => {
      card.style.setProperty('--glow-alpha', '0')
    })
  }, [])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  return (
    <section id="tracks" className="landing-section landing-tracks landing-container">
      <div className="landing-tracks-heading">
        <div>
          <p className="landing-eyebrow">ONE JOURNEY. EIGHT LEARNING AREAS.</p>
          <h2>Build the whole engineering picture.</h2>
        </div>
        <p>
          Begin with algorithms. Connect them to the language, databases, networks, systems, and design decisions behind real software.
        </p>
      </div>

      <div
        ref={gridRef}
        className="bento-grid"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {tracks.map((track) => {
          const isWide = SPAN_TWO.has(track.index)
          return (
            <Link
              key={track.index}
              to={hasSession ? track.path : signInPath(track.path)}
              className={`bento-card${isWide ? ' is-wide' : ''}`}
            >
              <span className="bento-spotlight" aria-hidden="true" />
              <span className="bento-border-glow" aria-hidden="true" />

              <div className="bento-card-top">
                <span className="landing-track-index">{track.index}</span>
                <ChevronRight size={17} className="bento-card-arrow" aria-hidden="true" />
              </div>

              <TrackMicroDiagram index={track.index} />

              <div className="bento-card-copy">
                <h3>{track.title}</h3>
                <p>{track.detail}</p>
              </div>
            </Link>
          )
        })}
      </div>

      <p className="landing-tracks-note">
        Learning routes are growing. Some areas currently have selected foundation lessons followed by deeper challenges.
      </p>
    </section>
  )
}
