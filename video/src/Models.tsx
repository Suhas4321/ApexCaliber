import type { ReactNode } from 'react'

// More models in the shop's porcelain style (SystemParts.tsx), for tracks that have no drawing there. Box: 96 x 76.
export function Block({ x, y, w, h, d = 9, children }: { x: number; y: number; w: number; h: number; d?: number; children?: ReactNode }) {
  const e = d * 0.72
  return (
    <>
      <path className="sp-side" d={`M${x + w} ${y}l${d} ${-e}v${h}l${-d} ${e}z`} />
      <path className="sp-top" d={`M${x} ${y}l${d} ${-e}h${w}l${-d} ${e}z`} />
      <rect className="sp-front" x={x} y={y} width={w} height={h} rx={2} />
      {children}
    </>
  )
}
export const Table = () => (
  <Block x={15} y={20} w={60} h={50}>
    <rect x={19.5} y={24.5} width={51} height={9} rx={1.5} fill="#2c9768" />
    {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={19.5 + c * 17.6} y={36.5 + r * 10} width={15.8} height={7.8} rx={1.2} fill={r === 1 && c === 1 ? '#5fe0a6' : '#b9c2bb'} />))}
  </Block>
)
export const Chip = () => (
  <>
    {[0, 1, 2, 3].map((i) => <path key={i} d={`M${29 + i * 11} 12v60M12 ${25 + i * 11}h68`} stroke="#8b978f" strokeWidth={3.4} strokeLinecap="round" />)}
    <Block x={21} y={18} w={47} h={48} d={7}>
      <rect className="sp-bay" x={29} y={26} width={31} height={32} rx={3} />
      <path d="M36 35.5h17M36 42h17M36 48.500h10" stroke="#5fe0a6" strokeWidth={2.6} strokeLinecap="round" />
    </Block>
  </>
)
export const Talk = () => (
  <>
    <path className="sp-front" d="M27 58l-3 15 17-13z" />
    <Block x={12} y={19} w={64} h={42}>
      <path d="M20 29h31M20 37h43" stroke="#8b978f" strokeWidth={3.4} strokeLinecap="round" />
      <rect x={18.5} y={44.500} width={25} height={9.5} rx={2.5} fill="#2c9768" />
      <path d="M48 49.2h9" stroke="#b9c2bb" strokeWidth={3.4} strokeLinecap="round" />
    </Block>
  </>
)
/** "bank", meaning 1: the side of a river. */
export const RiverBank = () => (
  <>
    <path className="sp-side" d="M88 47l8-6v20l-8 6z" />
    <path className="sp-front" d="M4 47h84v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    <path d="M4 47l8-6h84l-8 6z" fill="#8fc7a9" />
    <path d="M47 47c-2-3 3-3 4-6h30c-3 3-7 3-9 6z" fill="#4fb3dc" />
    <path d="M47 47h25c-2 7 3 12-1 22H51c3-9-3-14-4-22z" fill="#3a9cc6" />
    <path d="M53 54h11M55 61h10" stroke="#c9ebf7" strokeWidth={2} strokeLinecap="round" />
    <path d="M24 44V28" stroke="#7b6a4d" strokeWidth={4} strokeLinecap="round" />
    <circle cx={24} cy={20} r={13} fill="#2c9768" /><circle cx={20} cy={16} r={5} fill="#5fbf92" />
  </>
)
/** "bank", meaning 2: the place that keeps money. */
export const MoneyBank = () => (
  <>
    <path className="sp-side" d="M80 63l7-5v7l-7 5zM76 31l6-4v28l-6 4z" />
    <path className="sp-top" d="M8 29L46 9l38 20z" />
    <rect className="sp-side" x={14} y={31} width={62} height={30} />
    {[0, 1, 2, 3].map((i) => <rect key={i} className="sp-front" x={16 + i * 16.500} y={31} width={8.5} height={30} rx={1} />)}
    <rect className="sp-front" x={9} y={28} width={72} height={5} rx={1.5} /><rect className="sp-front" x={7} y={61} width={74} height={9} rx={2} />
    <circle cx={46} cy={21} r={4.4} fill="#27302b" />
  </>
)
