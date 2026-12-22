/**
 * The picture that grows: every finished lesson puts its pieces on the table (System Design track page).
 * It says nothing that the page doesn't also say in words, so it is hidden from screen readers; a click on a
 * piece opens its lesson as a shortcut for the mouse, and the list under the picture is the real navigation.
 */
import {
  ArrowRightLeft, ArrowUpDown, Armchair, Bell, Boxes, Calculator, Car, ChartCandlestick, ChessKnight, CircleDot, CirclePlus, Dices, Grid3x3, Handshake, Inbox,
  IndianRupee, ListChecks, MapPin, MessageCircleQuestion, Minimize2, Network, PencilRuler, Plug, Table2, TrendingUp, Utensils, type LucideIcon,
} from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import { wirePath, type CardIcon, type CoursePart, type Piece } from '../../lib/systemDesignCourse'
import SystemPartArt from '../curriculum/SystemParts'
import '../curriculum/systemDiagram.css'
import './courseMap.css'

const ICONS: Record<CardIcon, LucideIcon> = {
  ask: MessageCircleQuestion, actions: ArrowRightLeft, data: Table2, draw: PencilRuler, improve: TrendingUp, lists: ListChecks, sum: Calculator,
  classes: Boxes, one: CircleDot, plus: CirclePlus, promise: Handshake, small: Minimize2, plug: Plug,
  grid: Grid3x3, dice: Dices, car: Car, rupee: IndianRupee, bell: Bell, lift: ArrowUpDown, seat: Armchair, food: Utensils, ride: MapPin,
  tray: Inbox, chess: ChessKnight, chart: ChartCandlestick, network: Network,
}

/** done = on the table, next = the lesson to do now, later = still a shadow. */
export type PieceState = 'done' | 'next' | 'later'

function Card({ icon }: { icon: CardIcon }) {
  const Icon = ICONS[icon]
  return (
    <>
      <path className="sp-side" d="M71 17l7-5v53l-7 5z" />
      <path className="sp-top" d="M19 17l7-5h52l-7 5z" />
      <rect className="sp-front" x={19} y={17} width={52} height={53} rx={3} />
      <rect className="cm-face" x={23.5} y={21.5} width={43} height={44} rx={3} />
      <Icon className="cm-icon" x={30} y={28.5} width={30} height={30} strokeWidth={1.8} />
    </>
  )
}

interface Props {
  part: CoursePart
  /** Lessons in view (the short path leaves some out), with their state. */
  states: Map<string, PieceState>
  /** Finished since the last visit: these pieces rise onto the table once. */
  fresh: Set<string>
  hot: string | null
  onHot: (slug: string | null) => void
  linkFor: (slug: string) => string | null
}

export default function CourseMap(props: Props) {
  return (
    <div className="cm-canvas" aria-hidden="true">
      <Picture {...props} size="wide" />
      <Picture {...props} size="phone" />
    </div>
  )
}

function Picture({ part, states, fresh, hot, onHot, linkFor, size }: Props & { size: 'wide' | 'phone' }) {
  const shade = `cm${useId().replace(/:/g, '')}`
  const wide = size === 'wide'
  const pieces = part.pieces.filter((x) => states.has(x.by))
  const at = new Map(pieces.map((x) => [x.key, x]))
  const stateOf = (x: Piece) => states.get(x.by) ?? 'later'
  const ys = pieces.map((x) => x[size][1])
  const top = Math.min(...ys) - (wide ? 48 : 12)
  const bottom = Math.max(...ys) + (wide ? 116 : 108)
  // A one-row picture still gets a table to stand on.
  const pad = wide ? Math.max(0, 250 - (bottom - top)) / 2 : 0
  const pill = wide ? pieces.find((x) => stateOf(x) === 'next') : undefined

  const wires = part.wires.flatMap((l) => {
    const a = at.get(l.from)
    const b = at.get(l.to)
    if (!a || !b) return []
    const until = l.until ? at.get(l.until) : undefined
    if (until && stateOf(until) === 'done') return []
    const [sa, sb] = [stateOf(a), stateOf(b)]
    const state: PieceState = sa === 'later' || sb === 'later' ? 'later' : sa === 'done' && sb === 'done' ? 'done' : 'next'
    if (l.until && state === 'later') return []
    return [{ key: `${l.from}-${l.to}`, d: wirePath(a[size], b[size], Boolean(l.until)), state }]
  })

  return (
    <svg className={`cm-map cm-map--${size}`} viewBox={`0 ${top - pad} ${wide ? 930 : 360} ${bottom - top + pad * 2}`} focusable="false">
      <defs>
        <linearGradient id={shade} x1="0" x2="1"><stop offset="0" className="sp-drum-a" /><stop offset=".35" className="sp-drum-b" /><stop offset="1" className="sp-drum-c" /></linearGradient>
      </defs>
      {wires.map((l) => <path key={l.key} className="cm-wire" data-state={l.state} d={l.d} />)}
      {pieces.map((x) => {
        const [cx, y] = x[size]
        const state = stateOf(x)
        const to = linkFor(x.by)
        const drawing = (
          <g className="cm-piece" data-state={state} data-hot={hot === x.by || undefined} data-fresh={(state === 'done' && fresh.has(x.by)) || undefined}
            onPointerEnter={() => onHot(x.by)} onPointerLeave={() => onHot(null)}>
            {/* Catches the pointer between the drawing and its label. */}
            <rect className="cm-hit" x={cx - 54} y={y - 10} width={108} height={112} rx={14} />
            <g transform={`translate(${cx - 48} ${y})`}>
              <ellipse className="cm-floor" cx={48} cy={71} rx={46} ry={9} />
              <g className="cm-art">
                {typeof x.art === 'string'
                  ? <SystemPartArt type={x.art} state="ok" fill={3} crowd={x.crowd} shade={shade} />
                  : <Card icon={x.art.card} />}
              </g>
            </g>
            <text className="cm-label" x={cx} y={y + 91}>{x.label}</text>
          </g>
        )
        return to
          ? <Link key={x.key} to={to} tabIndex={-1} className="cm-link">{drawing}</Link>
          : <g key={x.key}>{drawing}</g>
      })}
      {pill && (
        <g className="cm-pill" transform={`translate(${pill.wide[0]} ${pill.wide[1] - 27})`}>
          <rect x={-50} y={-13} width={100} height={26} rx={13} /><text>Next lesson</text>
        </g>
      )}
    </svg>
  )
}
