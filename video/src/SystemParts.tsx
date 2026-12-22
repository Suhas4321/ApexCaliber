// Copied from the app: frontend/src/components/curriculum/SystemParts.tsx (branch docs/system-design-plan, 23 Dec 2026).
/**
 * The parts of a system, drawn as small porcelain models on a dark table (23 Dec 2026).
 * Every part has its own outline, so a learner knows it by shape: a phone, a rack of drives, a drum, a tray
 * of cards, a belt of tickets. Colour is not used for the kind of part. It only shows what is happening:
 * green = in use now, amber = busy, red = not working (each also has a badge and words).
 * One drawing per part type, shared by all lessons; lesson files only name the type. Box: 96 x 76.
 */
import type { ReactNode } from 'react'
export type SystemPartType = 'phone'|'laptop'|'server'|'worker'|'balancer'|'database'|'cache'|'queue'|'storage'|'edge'|'service'
export type SystemState = 'ok'|'busy'|'down'

type Props = { state: SystemState; fill: number; crowd?: boolean; shade: string }

/** A solid block seen from the front, a little from above and the right. */
function Block({ x, y, w, h, d = 9, children }: { x: number; y: number; w: number; h: number; d?: number; children?: ReactNode }) {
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

const Led = ({ x, y }: { x: number; y: number }) => <circle className="sp-led" cx={x} cy={y} r={1.9} />

function Phone({ x = 0, y = 0, dim }: { x?: number; y?: number; dim?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={dim ? 0.55 : 1}>
      <rect className="sp-side" x={36} y={9} width={32} height={60} rx={6} />
      <rect className="sp-front" x={32} y={10} width={32} height={60} rx={6} />
      <rect className="sp-screen" x={35} y={15} width={26} height={50} rx={3} />
      <rect className="sp-photo" x={38} y={19} width={20} height={15} rx={2} />
      <path className="sp-ink" d="M38 39.5h16M38 44h11" />
      <rect className="sp-key" x={38} y={52} width={20} height={8} rx={2.5} />
    </g>
  )
}

const DRAW: Record<SystemPartType, (p: Props) => ReactNode> = {
  phone: ({ crowd }) => (
    <>
      {crowd && <><Phone x={-22} y={-7} dim /><Phone x={22} y={-7} dim /></>}
      <Phone y={0} />
    </>
  ),
  laptop: () => (
    <>
      <rect className="sp-side" x={23} y={13} width={54} height={39} rx={4} />
      <rect className="sp-front" x={20} y={14} width={54} height={39} rx={4} />
      <rect className="sp-screen" x={23} y={17} width={48} height={33} rx={2} />
      <path className="sp-ink" d="M27 21.5h28" />
      <circle className="sp-led" cx={66} cy={21.5} r={1.6} />
      <rect className="sp-photo" x={27} y={27} width={17} height={18} rx={1.5} />
      <path className="sp-ink" d="M49 29.5h17M49 34h12M49 38.5h15" />
      <path className="sp-top" d="M20 55h54l9 10H11z" />
      <path className="sp-front" d="M11 65h72v3a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2z" />
      <path className="sp-groove" d="M39 61.5h16" />
    </>
  ),
  server: () => (
    <Block x={24} y={15} w={40} h={55}>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect className="sp-bay" x={29} y={20 + i * 14} width={30} height={10.5} rx={2} />
          <rect className="sp-work" x={32} y={24.2 + i * 14} width={i === 1 ? 11 : 15} height={2.2} rx={1.1} />
          <Led x={54.5} y={25.3 + i * 14} />
        </g>
      ))}
      <path className="sp-groove" d="M30 65.5h9" />
    </Block>
  ),
  worker: () => (
    <Block x={24} y={27} w={42} h={43}>
      <g transform="translate(45 47)">
        {[0, 45, 90, 135].map((a) => <rect key={a} className="sp-gear" x={-3} y={-14} width={6} height={28} rx={1.6} transform={`rotate(${a})`} />)}
        <circle className="sp-gear" r={10.2} />
        <circle className="sp-front" r={4.6} />
      </g>
      <Led x={60} y={64} />
    </Block>
  ),
  balancer: () => (
    <Block x={16} y={27} w={56} h={40}>
      <path className="sp-road" d="M22 47h17M39 47c8 0 7-11 16-11h7M39 47h23M39 47c8 0 7 11 16 11h7" />
      <path className="sp-roadhead" d="M61 32.5l5 3.5-5 3.5zM61 43.5l5 3.5-5 3.5zM61 54.5l5 3.5-5 3.5z" />
      <circle className="sp-led" cx={24} cy={47} r={3} />
    </Block>
  ),
  database: ({ shade }) => (
    <>
      <path fill={`url(#${shade})`} d="M23 17v46c0 4.4 11.2 8 25 8s25-3.6 25-8V17z" />
      <path className="sp-seam" d="M23 32.5c0 4.4 11.2 8 25 8s25-3.6 25-8M23 48c0 4.4 11.2 8 25 8s25-3.6 25-8" />
      <ellipse className="sp-top" cx={48} cy={17} rx={25} ry={8} />
      <ellipse className="sp-dish" cx={48} cy={17} rx={17} ry={4.8} />
      <Led x={63} y={31.5} /><Led x={63} y={47} /><Led x={63} y={62.5} />
    </>
  ),
  cache: ({ fill }) => (
    <Block x={18} y={42} w={52} h={27} d={11}>
      <path className="sp-well" d="M22 41l6-4.6h46L68 41z" />
      {Array.from({ length: Math.min(4, fill) }, (_, i) => (
        <g key={i} className="sp-in">
          <rect className="sp-paper" x={24 + i * 11} y={20 + (i % 2) * 3} width={15} height={24} rx={1.8} />
          <path className="sp-inkpaper" d={`M${27 + i * 11} ${25 + (i % 2) * 3}h9m-9 4h6`} />
        </g>
      ))}
      <rect className="sp-front" x={18} y={42} width={52} height={27} rx={2} />
      <path className="sp-bolt" d="M46 46l-7.5 10.5h5L42 65l8-11h-5.2z" />
    </Block>
  ),
  queue: ({ fill }) => (
    <Block x={5} y={53} w={76} h={13} d={10}>
      {Array.from({ length: fill }, (_, i) => (
        <g key={i} className="sp-in">
          <rect className="sp-paper" x={67 - i * 14.5} y={33} width={11.5} height={17} rx={1.6} />
          <path className="sp-inkpaper" d={`M${69.5 - i * 14.5} 38h6.5m-6.5 4h4`} />
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} className="sp-roll" cx={12.5 + i * 15.2} cy={59.5} r={3.8} />)}
    </Block>
  ),
  storage: () => (
    <>
      <rect className="sp-paper" x={29} y={13} width={27} height={22} rx={2} transform="rotate(-7 42 24)" />
      <Block x={17} y={29} w={56} h={41}>
        <rect className="sp-drawer" x={21} y={33} width={48} height={20} rx={2} />
        <rect className="sp-photo" x={26} y={36.5} width={18} height={13} rx={1.5} />
        <path className="sp-hill" d="M26.8 48.6l5.4-6.6 3.8 4 2.4-2.6 4.8 5.2z" />
        <path className="sp-groove" d="M52 43h11" />
        <rect className="sp-drawer" x={21} y={56} width={48} height={10.5} rx={2} />
        <path className="sp-groove" d="M39 61.2h12" />
      </Block>
    </>
  ),
  edge: () => (
    <>
      <Block x={25} y={47} w={40} h={22}>
        <rect className="sp-bay" x={30} y={52} width={30} height={11} rx={2} />
        <rect className="sp-work" x={33} y={56.4} width={13} height={2.2} rx={1.1} />
        <Led x={55} y={57.5} />
      </Block>
      <path className="sp-pin" d="M49.5 42c-7-8.4-11-13.2-11-19a11 11 0 0 1 22 0c0 5.8-4 10.6-11 19z" />
      <circle className="sp-pinhole" cx={49.5} cy={22.8} r={4.2} />
    </>
  ),
  service: () => (
    <Block x={24} y={22} w={42} h={48}>
      {[0, 1, 2].flatMap((c) => [0, 1].map((r) => <rect key={`${c}${r}`} className="sp-window" x={29.5 + c * 11.5} y={28 + r * 12} width={7.5} height={7.5} rx={1} />))}
      <path className="sp-window" d="M40 70V57a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v13z" />
      <path className="sp-top" d="M20 22h50l-4-6H24z" />
    </Block>
  ),
}

export default function SystemPartArt({ type, ...p }: Props & { type: SystemPartType }) {
  return <g className="cv-sys__art" data-state={p.state}>{DRAW[type](p)}</g>
}
