/**
 * FlowDiagram: boxes in reading order joined by lines that show what moves where (01_GENAI § 6b,
 * owner-approved 9 Dec 2026). Data-driven SVG on the dark stage; no layout library.
 *
 * Three motion styles, chosen per figure in the lesson file:
 *  - dashes: the lines flow continuously (data keeps moving: a pipeline, a loop).
 *  - dot:    one dot travels the edges in order (one request, step by step).
 *  - draw:   the lines draw themselves in once, in order, when the figure scrolls into view.
 * Loops pause off screen and have a Pause button. Under reduced motion nothing moves: the lines are
 * static and numbered, and the numbered list under the picture says the same in words.
 *
 * Layout: a row when the container is wide enough, otherwise a column (phones, the right-side slot).
 */
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FlowFigure } from '../../api/learningTypes'
import { useInView, useReduce, useWidth } from './useFigureMotion'

const NW = 128
const NH = 50
const PAD = 16
const LOOP = 40
const CHAR = 6.9 // approx. px per character of a 12px label

type Pt = { x: number; y: number }
type Box = { x: number; y: number }
type Anchor = 'start' | 'middle' | 'end'
type EdgeGeo = { d: string; label: Pt; anchor: Anchor; badge: Pt; text?: string; from: string; to: string }

function layout(fig: FlowFigure, row: boolean) {
  const index = new Map(fig.nodes.map((n, i) => [n.id, i]))
  const back = fig.edges.some((e) => index.get(e.to)! <= index.get(e.from)!)
  const skip = fig.edges.some((e) => index.get(e.to)! > index.get(e.from)! + 1)
  const labelW = Math.max(0, ...fig.edges.map((e) => (e.label ? e.label.length * CHAR + 14 : 0)))
  const boxes: Box[] = []
  let width: number, height: number
  if (row) {
    const gap = Math.max(44, labelW + 12)
    const top = PAD + (skip ? LOOP : 0)
    fig.nodes.forEach((_, i) => boxes.push({ x: PAD + i * (NW + gap), y: top }))
    width = PAD * 2 + fig.nodes.length * NW + (fig.nodes.length - 1) * gap
    height = top + NH + PAD + (back ? LOOP : 0)
  } else {
    const gap = 40
    const left = PAD + (skip ? LOOP : 0)
    fig.nodes.forEach((_, i) => boxes.push({ x: left, y: PAD + i * (NH + gap) }))
    width = Math.max(left + NW + PAD + (back ? LOOP + 4 : 0), left + NW / 2 + 10 + labelW + PAD)
    height = PAD * 2 + fig.nodes.length * NH + (fig.nodes.length - 1) * gap
  }
  const edges: EdgeGeo[] = fig.edges.map((e) => {
    const i = index.get(e.from)!, j = index.get(e.to)!
    const a = boxes[i], b = boxes[j]
    let p0: Pt, p1: Pt, p2: Pt, p3: Pt
    if (j === i + 1) {
      p0 = row ? { x: a.x + NW, y: a.y + NH / 2 } : { x: a.x + NW / 2, y: a.y + NH }
      p3 = row ? { x: b.x, y: b.y + NH / 2 } : { x: b.x + NW / 2, y: b.y }
      const mid = { x: (p0.x + p3.x) / 2, y: (p0.y + p3.y) / 2 }
      const label = row ? { x: mid.x, y: mid.y - 13 } : { x: mid.x + 14, y: mid.y }
      const anchor: Anchor = row ? 'middle' : 'start'
      return { d: `M${p0.x} ${p0.y}L${p3.x} ${p3.y}`, label, anchor, badge: mid, text: e.label, from: e.from, to: e.to }
    }
    const below = j <= i // a loop back runs under the row / right of the column; a skip runs over / left
    const k = LOOP * 1.35
    if (row) {
      const y0 = below ? a.y + NH : a.y, y3 = below ? b.y + NH : b.y
      const dy = below ? k : -k
      p0 = { x: a.x + NW / 2, y: y0 }; p1 = { x: p0.x, y: y0 + dy }; p3 = { x: b.x + NW / 2, y: y3 }; p2 = { x: p3.x, y: y3 + dy }
    } else {
      const x0 = below ? a.x + NW : a.x, x3 = below ? b.x + NW : b.x
      const dx = below ? k : -k
      p0 = { x: x0, y: a.y + NH / 2 }; p1 = { x: x0 + dx, y: p0.y }; p3 = { x: x3, y: b.y + NH / 2 }; p2 = { x: x3 + dx, y: p3.y }
    }
    const mid = { x: (p0.x + 3 * p1.x + 3 * p2.x + p3.x) / 8, y: (p0.y + 3 * p1.y + 3 * p2.y + p3.y) / 8 }
    const label = row ? { x: mid.x, y: mid.y + (below ? 16 : -12) } : { x: mid.x + (below ? 12 : -12), y: mid.y - 14 }
    const anchor: Anchor = row ? 'middle' : below ? 'start' : 'end'
    return { d: `M${p0.x} ${p0.y}C${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`, label, anchor, badge: mid, text: e.label, from: e.from, to: e.to }
  })
  // Grow the picture so no edge label is clipped at the sides.
  let minX = 0, maxX = width
  for (const e of edges) {
    if (!e.text) continue
    const w = e.text.length * CHAR
    const x0 = e.anchor === 'start' ? e.label.x : e.anchor === 'end' ? e.label.x - w : e.label.x - w / 2
    minX = Math.min(minX, x0 - PAD / 2)
    maxX = Math.max(maxX, x0 + w + PAD / 2)
  }
  return { boxes, edges, x: minX, width: maxX - minX, height } as const
}

export default function FlowDiagram({ fig }: { fig: FlowFigure }) {
  const wrap = useRef<HTMLDivElement>(null)
  const width = useWidth(wrap)
  const [inView, seen] = useInView(wrap, '-10% 0px')
  const reduce = useReduce()
  const wide = useMemo(() => layout(fig, true), [fig])
  const row = width === 0 || width >= wide.width * 0.92
  const geo = useMemo(() => (row ? wide : layout(fig, false)), [fig, row, wide])
  const uid = useId().replace(/:/g, '')
  const [paused, setPaused] = useState(false)
  // draw: lines draw in once, the first time the figure is on screen; Replay redraws them.
  const [replaying, setReplaying] = useState(false)
  const [drawKey, setDrawKey] = useState(0)
  const drawn = fig.motion === 'draw' && seen && !replaying
  const loop = fig.motion !== 'draw'
  const running = !reduce && loop && inView && !paused

  // dot: one dot walks the edges in order. Moved by ref, so React does not re-render per frame.
  const dot = useRef<SVGRectElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const [lit, setLit] = useState(-1)
  useEffect(() => {
    if (fig.motion !== 'dot' || !running) return
    const EDGE_MS = 1100, REST_MS = 350
    let raf = 0, start = performance.now(), last = -1
    const tick = (now: number) => {
      const slot = EDGE_MS + REST_MS
      const t = (now - start) % (slot * geo.edges.length)
      const i = Math.floor(t / slot)
      const f = Math.min(1, (t - i * slot) / EDGE_MS)
      const eased = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2
      const p = paths.current[i]
      if (p && dot.current) {
        const pt = p.getPointAtLength(eased * p.getTotalLength())
        dot.current.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
      }
      if (i !== last) { last = i; setLit(i) }
      raf = requestAnimationFrame(tick)
    }
    start = performance.now()
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [fig.motion, running, geo])

  const nodeLit = (id: string) => fig.motion === 'dot' && running && lit >= 0 && geo.edges[lit]?.to === id
  const title = `${uid}-t`
  return (
    <div className="cv-flow" data-zone="night">
      <div ref={wrap} className="cv-flow__canvas">
        <svg viewBox={`${geo.x} 0 ${geo.width} ${geo.height}`} width={geo.width} height={geo.height} role="img" aria-labelledby={title}
          data-motion={fig.motion} data-reduce={reduce || undefined} data-running={running || undefined} data-drawn={drawn || undefined}>
          <title id={title}>{fig.alt}</title>
          <defs>
            <marker id={`${uid}-a`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0 0L8 4L0 8z" className="cv-flow__head" />
            </marker>
          </defs>
          {geo.edges.map((e, i) => <path key={`b${i}`} d={e.d} className="cv-flow__edge" markerEnd={`url(#${uid}-a)`} />)}
          {!reduce && fig.motion === 'dashes' && geo.edges.map((e, i) => <path key={`f${i}`} d={e.d} className="cv-flow__ants" />)}
          {!reduce && fig.motion === 'draw' && geo.edges.map((e, i) => (
            <path key={`d${i}-${drawKey}`} d={e.d} pathLength={1} className="cv-flow__draw" style={{ transitionDelay: `${i * 380}ms` }} />
          ))}
          {!reduce && fig.motion === 'dot' && geo.edges.map((e, i) => (
            <path key={`t${i}`} ref={(el) => { paths.current[i] = el }} d={e.d} className="cv-flow__trail" data-on={running && lit === i || undefined} />
          ))}
          {fig.nodes.map((n, i) => {
            const b = geo.boxes[i]
            return (
              <g key={n.id} className="cv-flow__node" data-accent={n.accent || undefined} data-lit={nodeLit(n.id) || undefined}>
                <rect x={b.x} y={b.y} width={NW} height={NH} rx={4} />
                <text x={b.x + NW / 2} y={b.y + (n.sub ? NH / 2 - 7 : NH / 2)} className="cv-flow__label">{n.label}</text>
                {n.sub && <text x={b.x + NW / 2} y={b.y + NH / 2 + 10} className="cv-flow__sub">{n.sub}</text>}
              </g>
            )
          })}
          {geo.edges.map((e, i) => e.text && (
            <text key={`l${i}`} x={e.label.x} y={e.label.y} className="cv-flow__elabel" textAnchor={e.anchor}>{e.text}</text>
          ))}
          {reduce && geo.edges.map((e, i) => (
            <g key={`n${i}`} className="cv-flow__badge">
              <circle cx={e.badge.x} cy={e.badge.y} r={9} />
              <text x={e.badge.x} y={e.badge.y}>{i + 1}</text>
            </g>
          ))}
          {!reduce && fig.motion === 'dot' && <rect ref={dot} x={-6} y={-4} width={12} height={8} rx={1.5} className="cv-flow__dot" transform={`translate(${geo.edges[0] ? geo.boxes[0].x : 0} -20)`} />}
        </svg>
      </div>
      {!reduce && (
        <button type="button" className="cv-icon-btn cv-flow__ctl"
          onClick={() => {
            if (loop) { setPaused((p) => !p); return }
            setReplaying(true)
            setDrawKey((k) => k + 1)
            requestAnimationFrame(() => requestAnimationFrame(() => setReplaying(false)))
          }}
          aria-label={loop ? (paused ? 'Play the animation' : 'Pause the animation') : 'Replay the drawing'}>
          {loop ? (paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />) : <RotateCcw size={14} aria-hidden />}
        </button>
      )}
      <ol className="sr-only">
        {fig.edges.map((e, i) => {
          const from = fig.nodes.find((n) => n.id === e.from)!.label, to = fig.nodes.find((n) => n.id === e.to)!.label
          return <li key={i}>{`${from} to ${to}${e.label ? `: ${e.label}` : ''}`}</li>
        })}
      </ol>
    </div>
  )
}
