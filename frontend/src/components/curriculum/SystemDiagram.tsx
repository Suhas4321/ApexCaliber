/**
 * SystemDiagram: one request followed through a system, step by step (kind: system, 23 Dec 2026).
 *
 * The rules it is built on (docs/curriculum/PEDAGOGY_GUIDE.md § 5):
 *  - The learner sets the pace: Next and Back, or Play to run it. Nothing loops by itself.
 *  - One thing happens at a time. The parts in this step are lit, the others step back.
 *  - The words sit on the message and right under the picture, not in a paragraph elsewhere.
 *  - A part shows its new state when the message has arrived, not before.
 * Under reduced motion the message stands on its line and the new state shows at once.
 */
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { SystemFigure } from '../../api/learningTypes'
import { PART_H, PART_W, isHere, layoutSystem, lineBetween, readMs, viewAt, wordsAt, wordsWidth } from '../../lib/systemFigure'
import SystemPartArt from './SystemParts'
import './systemDiagram.css'
import { useInView, useReduce, useWidth } from './useFigureMotion'

const TRAVEL_MS = 1150
const STATE_WORD = { ok: '', busy: 'busy', down: 'not working' } as const
const ease = (f: number) => (f < 0.5 ? 4 * f * f * f : 1 - (-2 * f + 2) ** 3 / 2)
const NO_STEPS: NonNullable<SystemFigure['steps']> = []

export default function SystemDiagram({ fig }: { fig: SystemFigure }) {
  const wrap = useRef<HTMLDivElement>(null)
  const width = useWidth(wrap)
  const [, seen] = useInView(wrap, '-20% 0px')
  const reduce = useReduce()
  const geo = useMemo(() => layoutSystem(fig, width), [fig, width])
  const uid = useId().replace(/:/g, '')

  const steps = fig.steps ?? NO_STEPS
  const [step, setStep] = useState(0)
  const [run, setRun] = useState(0) // counts up, so the same step can play again
  const [arrivedRun, setArrivedRun] = useState(-1)
  const [auto, setAuto] = useState(false)
  const now = steps[step]
  const moves = now?.moves ?? []
  const still = reduce || !moves.length
  const arrived = still || arrivedRun === run
  const last = step === steps.length - 1

  const go = (to: number) => { setStep(to); setRun((n) => n + 1) }

  // The messages travel once. Moved by ref, so React does not render on every frame.
  const paths = useRef<(SVGPathElement | null)[]>([])
  const letters = useRef<(SVGGElement | null)[]>([])
  useEffect(() => {
    if (!seen || still) return
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const f = Math.min(1, Math.max(0, (t - start) / TRAVEL_MS))
      paths.current.forEach((p, i) => {
        const el = letters.current[i]
        if (!p || !el) return
        const at = p.getPointAtLength(ease(f) * p.getTotalLength())
        el.setAttribute('transform', `translate(${at.x} ${at.y})`)
        el.style.opacity = f >= 1 ? '0' : '1'
      })
      if (f < 1) raf = requestAnimationFrame(tick)
      else setArrivedRun(run)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [seen, still, run, geo])

  // Play: wait until this step can be read, then take the next one.
  useEffect(() => {
    if (!auto || !arrived) return
    const id = setTimeout(() => {
      if (last) setAuto(false)
      else { setStep(step + 1); setRun((n) => n + 1) }
    }, readMs(now?.say ?? ''))
    return () => clearTimeout(id)
  }, [auto, arrived, last, step, now])

  const view = viewAt(fig, arrived ? step : step - 1)
  const lit = new Set([...(now?.look ?? []), ...moves.flatMap((m) => (arrived ? [m.from, m.to] : [m.from]))])
  const lines = moves.map((m) => ({ ...m, ...lineBetween(geo, m.from, m.to) }))
  const active = (a: string, b: string) => moves.some((m) => (m.from === a && m.to === b) || (m.from === b && m.to === a))
  const shade = `${uid}-drum`
  const hasLater = fig.links.some((l) => l.later && [l.from, l.to].every((id) => isHere(fig, fig.parts.find((p) => p.id === id)!, step)))

  return (
    <div className="cv-sys" data-zone="night">
      <div ref={wrap} className="cv-sys__canvas">
        <svg viewBox={`0 0 ${geo.width} ${geo.height}`} width={geo.width} height={geo.height} role="img" aria-label={fig.alt}>
          <defs>
            <linearGradient id={shade}>
              <stop offset="0" className="sp-drum-a" /><stop offset="0.35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" />
            </linearGradient>
            <marker id={`${uid}-a`} viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0.5 0.800L7 4L0.5 7.200z" className="cv-sys__head" />
            </marker>
          </defs>

          {fig.links.map((l) => {
            const here = [l.from, l.to].every((id) => isHere(fig, fig.parts.find((p) => p.id === id)!, step))
            return <path key={`${l.from}-${l.to}`} d={lineBetween(geo, l.from, l.to).d} className="cv-sys__link" data-later={l.later || undefined} data-here={here || undefined} data-active={active(l.from, l.to) || undefined} />
          })}
          {lines.map((m, i) => (
            <path key={`${run}-${m.from}-${m.to}`} ref={(el) => { paths.current[i] = el }} d={m.d} className="cv-sys__path" markerEnd={`url(#${uid}-a)`} />
          ))}

          {fig.parts.map((p) => {
            const at = geo.at.get(p.id)!, v = view[p.id]
            const word = v.tag || STATE_WORD[v.state]
            return (
              <g key={p.id} className="cv-sys__part" data-here={isHere(fig, p, step) || undefined} data-lit={lit.has(p.id) || undefined}
                data-quiet={(lit.size > 0 && v.state === 'ok' && !lit.has(p.id) && !moves.some((m) => m.to === p.id)) || undefined} data-state={v.state}>
                <ellipse className="cv-sys__floor" cx={at.x} cy={at.y + PART_H - 5} rx={46} ry={9} />
                <g transform={`translate(${at.x - PART_W / 2} ${at.y})`}>
                  <SystemPartArt type={p.type} state={v.state} fill={v.fill} crowd={p.crowd} shade={shade} />
                  {v.state !== 'ok' && (
                    <g className="cv-sys__badge" transform="translate(76 12)">
                      <circle r={9} />
                      {v.state === 'down' ? <path d="M-3.2 -3.200l6.4 6.400m0 -6.400l-6.4 6.4" /> : <path d="M-3.5 -4h7l-7 8h7z" />}
                    </g>
                  )}
                </g>
                <text x={at.x} y={at.y + PART_H + 12} className="cv-sys__label">{p.label}</text>
                {word && <text x={at.x} y={at.y + PART_H + 29} className="cv-sys__tag">{word}</text>}
              </g>
            )
          })}

          {lines.map((m, i) => {
            if (!m.carry) return null
            const at = wordsAt(geo, m.from, m.to, m.carry), w = wordsWidth(m.carry)
            return (
              <g key={`c${run}-${i}`} className="cv-sys__words" transform={`translate(${at.x} ${at.y})`}>
                <rect x={-w / 2} y={-11} width={w} height={22} rx={5} />
                <text>{m.carry}</text>
              </g>
            )
          })}
          {!reduce && lines.map((_, i) => (
            <g key={`l${run}-${i}`} ref={(el) => { letters.current[i] = el }} className="cv-sys__letter" style={{ opacity: 0 }}>
              <rect x={-10} y={-7} width={20} height={14} rx={2} />
              <path d="M-9 -5.500L0 1.500L9 -5.5" />
            </g>
          ))}
        </svg>
      </div>

      {hasLater && <p className="cv-sys__key"><svg width="26" height="6" aria-hidden><path d="M1 3h24" /></svg> happens later, after the answer</p>}

      {steps.length > 0 && (
        <div className="cv-sys__panel">
          {/* Every step takes the same cell, so the panel keeps its height and the page does not jump. */}
          <div className="cv-sys__says">
            {steps.map((s, i) => <p key={i} aria-hidden className="cv-sys__ghost">{s.say}</p>)}
            <p className="cv-sys__say" aria-live="polite"><span className="cv-sys__count">{step + 1}/{steps.length}<span className="sr-only">: </span></span>{now.say}</p>
          </div>
          {steps.length > 1 && (
            <div className="cv-sys__ctl">
              <button type="button" className="cv-sys__btn" onClick={() => { setAuto(!auto); if (!auto && last) go(0) }} aria-label={auto ? 'Pause' : 'Play all steps'}>
                {auto ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              </button>
              <button type="button" className="cv-sys__btn" disabled={step === 0} onClick={() => { setAuto(false); go(step - 1) }} aria-label="Previous step"><ChevronLeft size={18} aria-hidden /></button>
              <button type="button" className="cv-sys__btn cv-sys__btn--next" onClick={() => { setAuto(false); go(last ? 0 : step + 1) }}>
                {last ? <><RotateCcw size={15} aria-hidden /> Again</> : <>Next <ChevronRight size={17} aria-hidden /></>}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
