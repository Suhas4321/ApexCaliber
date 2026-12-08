/**
 * System design diagram for lessons: nodes, request lanes and a numbered request path you step
 * through yourself. Sits on the dark stage in both themes (night-zone invariant). Nothing plays
 * on its own: the path advances only on Next or Play, and the step list below is the text version.
 *
 * Coordinates are a fixed 640 px canvas so lanes meet nodes exactly; narrow screens scroll the
 * canvas inside its own container (PEDAGOGY_GUIDE § 7).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, Gauge, Play, RotateCcw } from 'lucide-react'

export type DiagramNode = { id: string; label: string; sub: string; icon: ComponentType<{ size?: number }>; x: number; y: number; tone?: 'accent' }
export type DiagramEdge = { id: string; from: string; to: string; d: string; lx: number; ly: number; danger?: boolean }
export type DiagramStep = { edge: string; text: string; danger?: boolean }
export type Scenario = { name: string; steps: DiagramStep[] }

/** A stacked layout for narrow screens: same nodes and edges, new positions. */
export type CompactLayout = { width: number; height: number; nodes: Record<string, [number, number]>; edges: Record<string, { d: string; lx: number; ly: number }> }
type Props = { title: string; height: number; nodes: DiagramNode[]; edges: DiagramEdge[]; scenarios: Scenario[]; footnote?: string; compact?: CompactLayout }

const W = 640
const STEP_MS = 900
const SPEEDS = [0.5, 1, 2] as const
const SPEED_KEY = 'ds-diagram-speed'

/** One playback speed for every diagram, remembered on this device. */
function useSpeed() {
  const [speed, setSpeedState] = useState<number>(() => {
    const v = Number(typeof localStorage !== 'undefined' ? localStorage.getItem(SPEED_KEY) : NaN)
    return (SPEEDS as readonly number[]).includes(v) ? v : 1
  })
  const setSpeed = (v: number) => { setSpeedState(v); try { localStorage.setItem(SPEED_KEY, String(v)) } catch { /* private mode */ } }
  return [speed, setSpeed] as const
}

/**
 * Speed control: a small gauge icon. Hovering it (or focusing / tapping it) pops a 0.5× · 1× · 2×
 * picker; otherwise it stays out of the way.
 */
function SpeedControl({ speed, onChange }: { speed: number; onChange: (v: number) => void }) {
  return (
    <span className="ds-speed">
      <button className="ds-speed__trigger" aria-label={`Playback speed, ${speed}×`}><Gauge size={15} aria-hidden /></button>
      <span className="ds-speed__menu" role="radiogroup" aria-label="Playback speed">
        <span className="ds-speed__title">Speed</span>
        <span className="ds-stage-seg">
          {SPEEDS.map((v) => (
            <button key={v} role="radio" aria-checked={speed === v} onClick={() => onChange(v)}>{v}×</button>
          ))}
        </span>
      </span>
    </span>
  )
}

export function SystemDiagram({ title, height: wideH, nodes: wideNodes, edges: wideEdges, scenarios, footnote, compact }: Props) {
  const reduce = useReducedMotion()
  // Below the wide canvas width, switch to the stacked layout so every node stays on screen.
  const boxRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el || !compact) return
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [compact])
  const stacked = narrow && compact
  const width = stacked ? compact.width : W
  const height = stacked ? compact.height : wideH
  const nodes = stacked ? wideNodes.map((nd) => ({ ...nd, x: compact.nodes[nd.id][0], y: compact.nodes[nd.id][1] })) : wideNodes
  const edges = stacked ? wideEdges.map((e) => ({ ...e, ...compact.edges[e.id] })) : wideEdges
  const [si, setSi] = useState(0)
  const [step, setStep] = useState(0) // 0 = nothing sent yet; k = steps 1..k shown
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useSpeed()
  const steps = scenarios[si].steps
  const at = steps[step - 1]

  const running = playing && step < steps.length
  useEffect(() => {
    if (!running) return
    const t = window.setTimeout(() => setStep((s) => s + 1), step === 0 ? 120 : STEP_MS / speed)
    return () => window.clearTimeout(t)
  }, [running, step, speed])

  const pick = (i: number) => { setSi(i); setStep(0); setPlaying(false) }
  const inScenario = new Set(steps.map((s) => s.edge))
  const visited = new Map(steps.slice(0, step).map((s, i) => [s.edge, i + 1 === step ? 'now' : 'done']))
  const edgeOf = (id: string) => edges.find((e) => e.id === id)
  const target = at ? edgeOf(at.edge)?.to : undefined
  const source = at ? edgeOf(at.edge)?.from : undefined

  return (
    <figure className="mt-6 ds-stage overflow-hidden">
      <figcaption className="flex flex-wrap items-center gap-3 px-4 py-2.5 border-b text-[13px]" style={{ borderColor: 'var(--ds-stage-line)' }}>
        <span className="font-[600]" style={{ color: 'var(--ds-stage-text)' }}>{title}</span>
        <span className="ml-auto flex items-center gap-2">
        {scenarios.length > 1 && (
          <span role="radiogroup" aria-label="Scenario" className="ds-stage-seg">
            {scenarios.map((s, i) => (
              <button key={s.name} role="radio" aria-checked={si === i} onClick={() => pick(i)}>{s.name}</button>
            ))}
          </span>
        )}
        <SpeedControl speed={speed} onChange={setSpeed} />
        </span>
      </figcaption>

      <div ref={boxRef} className="ds-scroll-quiet overflow-x-auto">
        <div className="ds-stage-grid relative mx-auto" style={{ width, height }}>
          <svg width={width} height={height} className="absolute inset-0" aria-hidden>
            <defs>
              {(['idle', 'live', 'danger'] as const).map((k) => (
                <marker key={k} id={`sd-arrow-${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={k === 'idle' ? 'var(--ds-stage-edge)' : k === 'danger' ? 'var(--ds-stage-danger)' : 'var(--ds-stage-key)'} />
                </marker>
              ))}
            </defs>
            {edges.map((e) => {
              const v = visited.get(e.id)
              const off = !inScenario.has(e.id)
              const live = e.danger ? 'var(--ds-stage-danger)' : 'var(--ds-stage-key)'
              return (
                <g key={e.id} opacity={off ? 0.3 : 1}>
                  <path d={e.d} fill="none" stroke="var(--ds-stage-edge)" strokeWidth="1.5" strokeDasharray={off ? '4 5' : undefined}
                    markerEnd={v ? undefined : 'url(#sd-arrow-idle)'} />
                  {v && (
                    <motion.path d={e.d} fill="none" stroke={live} strokeWidth="2.25" strokeLinecap="round"
                      markerEnd={`url(#sd-arrow-${e.danger ? 'danger' : 'live'})`}
                      initial={v === 'now' && !reduce ? { pathLength: 0 } : false} animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45 / speed, ease: [0.65, 0, 0.35, 1] }} />
                  )}
                </g>
              )
            })}
          </svg>

          {edges.map((e) => {
            const v = visited.get(e.id)
            return (
              <span key={e.id} aria-hidden className="ds-stage-badge" data-state={v ?? (inScenario.has(e.id) ? 'idle' : 'off')} data-danger={e.danger || undefined}
                style={{ left: e.lx, top: e.ly }}>{scenarioNumber(steps, e.id)}</span>
            )
          })}

          {nodes.map((nd) => {
            const Icon = nd.icon
            const lit = nd.id === target ? 'target' : nd.id === source ? 'source' : undefined
            return (
              <div key={nd.id} className="ds-stage-node" data-compact={stacked || undefined} data-lit={lit} data-tone={nd.tone} style={{ left: nd.x, top: nd.y }}>
                <span className="ds-stage-node__icon"><Icon size={17} /></span>
                <span className="grid min-w-0">
                  <span className="text-[14px] font-[650] leading-tight" style={{ color: 'var(--ds-stage-text)' }}>{nd.label}</span>
                  <span className="text-[12px] font-mono truncate" style={{ color: 'var(--ds-stage-muted)' }}>{nd.sub}</span>
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="border-t px-4 py-3 grid gap-3" style={{ borderColor: 'var(--ds-stage-line)' }}>
        <ol className="grid gap-1 text-[13.5px]" aria-label="Request path">
          {steps.map((s, i) => {
            const k = i + 1
            const state = k < step ? 'done' : k === step ? 'now' : 'todo'
            return (
              <li key={k} className="ds-stage-step" data-state={state} data-danger={s.danger || undefined} aria-current={state === 'now' ? 'step' : undefined}>
                <span className="ds-stage-step__n">{state === 'done' ? <Check size={11} strokeWidth={3} /> : k}</span>
                <span>{s.text}</span>
              </li>
            )
          })}
        </ol>
        <p className="sr-only" aria-live="polite">{at ? `Step ${step} of ${steps.length}: ${at.text}` : ''}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className="ds-stage-btn" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)) }} disabled={step === 0} aria-label="Previous step"><ChevronLeft size={15} aria-hidden /></button>
          <button className="ds-stage-btn" onClick={() => { setPlaying(false); setStep((s) => Math.min(steps.length, s + 1)) }} disabled={step === steps.length}>
            Next step <ChevronRight size={15} aria-hidden />
          </button>
          {step === steps.length
            ? <button className="ds-stage-btn" onClick={() => { setStep(0); setPlaying(false) }}><RotateCcw size={14} aria-hidden /> Reset</button>
            : <button className="ds-stage-btn" data-primary onClick={() => { if (step >= steps.length) setStep(0); setPlaying(true) }} disabled={running}><Play size={14} aria-hidden /> Play request</button>}
          <span className="ml-auto text-[12.5px] tabular-nums" style={{ color: 'var(--ds-stage-muted)' }}>Step {step} of {steps.length}</span>
        </div>
        {footnote && <p className="text-[12.5px]" style={{ color: 'var(--ds-stage-muted)' }}>{footnote}</p>}
      </div>
    </figure>
  )
}

/** Badges show the order inside the chosen scenario; an edge the scenario skips keeps no number. */
function scenarioNumber(steps: DiagramStep[], edge: string) {
  const i = steps.findIndex((s) => s.edge === edge)
  return i >= 0 ? i + 1 : '–'
}
