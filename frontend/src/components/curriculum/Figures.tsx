/**
 * Lesson figures: coded, data-driven pictures on the dark stage (PEDAGOGY_GUIDE § 5: no raster, no
 * hand-drawn SVG). Each figure carries alt text that says what it shows, plus a visible caption.
 */
import { useId } from 'react'
import type { BarsFigure, CodeFigure, CommandFigure, LessonFigure, TableFigure, TokenFigure, VectorFigure } from '../../api/learningTypes'
import InlineCodeText from '../ui/InlineCodeText'
import FlowDiagram from './FlowDiagram'
import { ResultGrid } from './ResultGrid'
import SchemaDiagram from './SchemaDiagram'
import SystemDiagram from './SystemDiagram'

export function Figure({ fig, compact }: { fig: LessonFigure; compact?: boolean }) {
  return (
    <figure className="cv-figure" data-compact={compact || undefined}>
      {fig.kind === 'flow' && <FlowDiagram fig={fig} />}
      {fig.kind === 'system' && <SystemDiagram fig={fig} />}
      {fig.kind === 'vectors' && <VectorPlot fig={fig} />}
      {fig.kind === 'tokens' && <TokenStrip fig={fig} />}
      {fig.kind === 'bars' && <Bars fig={fig} />}
      {fig.kind === 'code' && <CodeBlock fig={fig} />}
      {fig.kind === 'command' && <CommandCard fig={fig} />}
      {fig.kind === 'table' && <TableBlock fig={fig} />}
      {fig.kind === 'schema' && <SchemaDiagram fig={fig} />}
      {fig.caption && <figcaption className="cv-figure__cap"><InlineCodeText text={fig.caption} /></figcaption>}
    </figure>
  )
}

/** One small table, or input -> output with the step between them. */
function TableBlock({ fig }: { fig: TableFigure }) {
  const [a, b] = fig.tables
  return (
    <div className="cv-stage cv-tables" data-zone="night" role="group" aria-label={fig.alt}>
      <ResultGrid grid={a} />
      {b && (
        <>
          <p className="cv-tables__step"><span aria-hidden>↓</span> {fig.step ? <code>{fig.step}</code> : 'becomes'}</p>
          <ResultGrid grid={b} />
        </>
      )}
    </div>
  )
}

const LANG = { python: 'Python', json: 'JSON', http: 'HTTP', sql: 'SQL', text: 'Text' } as const

/** Real code as real text, so it can be read aloud, selected and copied. Whole-line comments are dimmed. */
function CodeBlock({ fig }: { fig: CodeFigure }) {
  const lines = fig.code.replace(/\n+$/, '').split('\n')
  return (
    <div className="cv-stage cv-code" data-zone="night">
      <span className="cv-code__lang" aria-hidden>{LANG[fig.lang]}</span>
      {/* Focusable so keyboard users can scroll a long line on a phone. */}
      <pre tabIndex={0} aria-label={`${LANG[fig.lang]} code: ${fig.alt}`}>
        <code>
          {lines.map((l, i) => (
            <span key={i} className={/^\s*(#|\/\/|--)/.test(l) ? 'cv-code__comment' : undefined}>{l + '\n'}</span>
          ))}
        </code>
      </pre>
    </div>
  )
}

/** A Command Card: the command, an example of its output (labelled simulated, never presented as live), and what to read in it. */
function CommandCard({ fig }: { fig: CommandFigure }) {
  return (
    <div className="cv-stage cv-code cv-cmd" data-zone="night">
      <span className="cv-code__lang">Simulated output</span>
      <pre tabIndex={0} aria-label={`Terminal: ${fig.alt}`}>
        <code>
          <span className="cv-cmd__line"><span aria-hidden>$ </span>{fig.cmd + '\n'}</span>
          {fig.output.replace(/\n+$/, '')}
        </code>
      </pre>
      <p className="cv-cmd__look"><strong>Look for:</strong> <InlineCodeText text={fig.look} /></p>
    </div>
  )
}

/** Cosine similarity of two 2-D points seen as arrows from the origin. */
function cosine(a: { x: number; y: number }, b: { x: number; y: number }) {
  const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y)
  return n ? (a.x * b.x + a.y * b.y) / n : 0
}

function VectorPlot({ fig }: { fig: VectorFigure }) {
  const id = useId().replace(/:/g, '')
  const W = 300, H = 240, R = 104
  const cx = W / 2, cy = H / 2
  // Same scale on both axes, so the angles you see are the angles cosine measures.
  const at = (p: { x: number; y: number }) => ({ x: cx + p.x * R, y: cy - p.y * R })
  const q = fig.points.find((p) => p.label === fig.query)
  const ranked = q ? fig.points.filter((p) => p !== q).map((p) => ({ p, c: cosine(q, p) })).sort((a, b) => b.c - a.c) : []
  const near = new Set(ranked.slice(0, 2).map((r) => r.p.label))
  return (
    <div className="cv-stage" data-zone="night">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t`} className="cv-vectors">
        <title id={`${id}-t`}>{fig.alt}</title>
        <line x1={12} y1={cy} x2={W - 12} y2={cy} className="cv-axis" />
        <line x1={cx} y1={10} x2={cx} y2={H - 10} className="cv-axis" />
        {q && fig.points.filter((p) => p === q || near.has(p.label)).map((p) => {
          const s = at(p)
          return <line key={`r${p.label}`} x1={cx} y1={cy} x2={s.x} y2={s.y} className={p === q ? 'cv-ray cv-ray--q' : 'cv-ray'} />
        })}
        {fig.points.map((p) => {
          const s = at(p)
          const on = p === q || near.has(p.label)
          // Labels go outward from the centre, flipping only if they would leave the picture.
          const w = p.label.length * 6.6
          const right = p.x < 0 ? s.x - 8 - w < 4 : s.x + 8 + w <= W - 4
          return (
            <g key={p.label} className="cv-pt" data-on={on || undefined} data-q={p === q || undefined}>
              <circle cx={s.x} cy={s.y} r={p === q ? 5.5 : 4} />
              <text x={s.x + (right ? 8 : -8)} y={s.y + 4} textAnchor={right ? 'start' : 'end'}>{p.label}</text>
            </g>
          )
        })}
      </svg>
      {q && (
        <p className="cv-stage__note">
          Nearest to <b>{q.label}</b>: {ranked.slice(0, 3).map((r, i) => <span key={r.p.label}>{i ? ', ' : ''}{r.p.label} <span className="cv-mono">cos {r.c.toFixed(2)}</span></span>)}
        </p>
      )}
    </div>
  )
}

function TokenStrip({ fig }: { fig: TokenFigure }) {
  return (
    <div className="cv-stage cv-tokens" data-zone="night" role="img" aria-label={fig.alt}>
      {fig.rows.map((row, r) => (
        <div key={r} className="cv-tokens__row" aria-hidden>
          {fig.row_labels?.[r] && <span className="cv-tokens__label">{fig.row_labels[r]}</span>}
          <span className="cv-tokens__chips">
            {row.map((t, i) => (
              <span key={i} className="cv-token" data-alt={i % 2 || undefined}>
                <span className="cv-token__text">{t.text.replace(/^ /, '·')}</span>
                {t.id !== undefined && <span className="cv-token__id">{t.id}</span>}
              </span>
            ))}
          </span>
          <span className="cv-tokens__count">{row.length} {row.length === 1 ? 'token' : 'tokens'}</span>
        </div>
      ))}
    </div>
  )
}

function Bars({ fig }: { fig: BarsFigure }) {
  const max = Math.max(...fig.bars.map((b) => b.value)) || 1
  return (
    <div className="cv-stage cv-bars" data-zone="night" role="img" aria-label={fig.alt}>
      {fig.bars.map((b, i) => (
        <div key={b.label} className="cv-bar" data-top={i === 0 || undefined} aria-hidden>
          <span className="cv-bar__label">{b.label}</span>
          <span className="cv-bar__track"><span className="cv-bar__fill" style={{ transform: `scaleX(${b.value / max})` }} /></span>
          <span className="cv-bar__value">{fig.unit === 'percent' ? `${b.value}%` : b.value}</span>
        </div>
      ))}
    </div>
  )
}
