import { C, F, lerp, mix } from './theme'
import { go, INOUT } from './time'

/**
 * The refund example of the lesson "RAG end to end" (genai-m5): question, the policy's pages, the answer, its source.
 * Page 3 and 4 hold the lesson's own sentences; the other pages only show lines.
 */
const PAGE = { w: 132, h: 168, gap: 20, x0: 54, y: 196 }
const TEXT: Record<number, string[]> = { 3: ['Refunds are', 'allowed', 'within 30', 'days of', 'delivery.'], 4: ['Opened', 'software', 'cannot be', 'refunded.'] }
const px = (i: number) => PAGE.x0 + i * (PAGE.w + PAGE.gap)

/** Times in seconds since the scene opened. */
export interface Beat { ask: number; read: number; answer: number; source: number }

export function Answer({ t, beat, x, y, width }: { t: number; beat: Beat; x: number; y: number; width: number }) {
  const ask = go(t, beat.ask, 0.4), scan = go(t, beat.read, 1.25, INOUT), found = go(t, beat.read + 1.05, 0.45)
  const answer = go(t, beat.answer, 0.4), source = go(t, beat.source, 0.25, INOUT), glow = Math.sin(go(t, beat.source + 0.4, 0.7, (n) => n) * Math.PI)
  const light = lerp(px(0) - 30, px(5) + PAGE.w + 30, scan)
  const p4 = { x: px(3) + PAGE.w / 2, bottom: PAGE.y + PAGE.h + 12 }
  const pop = (v: number, cx: number, cy: number) => ({ opacity: Math.min(1, v * 2), transform: `translate(${cx}px, ${cy}px) scale(${lerp(0.86, 1, v)}) translate(${-cx}px, ${-cy}px)` })
  return (
    <svg viewBox="0 0 1000 650" width={width} style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }}>
      {/* The question */}
      <g style={pop(ask, 90, 60)}>
        <circle cx={78} cy={42} r={17} fill="#dfe6e2" /><path d="M46 100c0-22 14-34 32-34s32 12 32 34z" fill="#dfe6e2" />
        <path d="M150 12h772a20 20 0 0 1 20 20v52a20 20 0 0 1-20 20H150a20 20 0 0 1-20-20V72l-16-14 16-14V32a20 20 0 0 1 20-20z" fill="#26302b" stroke="rgba(255,255,255,.14)" />
        <text x={160} y={70} style={{ font: `600 33px ${F.text}` }} fill={C.t1}>Can I return opened software after 10 days?</text>
      </g>
      {/* The documents */}
      <g opacity={go(t, beat.ask - 0.3, 0.4)}>
        <text x={px(0)} y={172} style={{ font: `600 21px ${F.text}` }} fill={C.t2}>Your documents: Refund policy</text>
        {[1, 2, 3, 4, 5, 6].map((n, i) => {
          const near = scan > 0 && scan < 1 ? Math.max(0, 1 - Math.abs(light - (px(i) + PAGE.w / 2)) / 110) : 0
          const hit = n === 3 || n === 4 ? found : 0, dim = n === 3 || n === 4 ? 0 : found
          const s = 1 + (n === 4 ? 0.13 : 0.05) * hit + (n === 4 ? 0.05 * glow : 0), cx = px(i) + PAGE.w / 2, cy = PAGE.y + PAGE.h
          return (
            <g key={n} opacity={1 - 0.62 * dim} transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
              <rect x={px(i) + 5} y={PAGE.y + 6} width={PAGE.w} height={PAGE.h} rx={9} fill="#000" opacity={0.4} />
              <rect x={px(i)} y={PAGE.y} width={PAGE.w} height={PAGE.h} rx={9} fill={mix('#d5dcd8', '#ffffff', Math.max(near, hit))} stroke={hit || near ? C.accent : 'transparent'} strokeWidth={4 * Math.max(near, n === 4 ? hit : hit * 0.45)} />
              {TEXT[n] ? TEXT[n].map((w, k) => <text key={w} x={px(i) + 12} y={PAGE.y + 33 + k * 22} style={{ font: `600 17.5px ${F.text}` }} fill="#17201c">{w}</text>)
                : [0, 1, 2, 3].map((k) => <rect key={k} x={px(i) + 14} y={PAGE.y + 26 + k * 23} width={[100, 88, 96, 58][(k + i) % 4]} height={8} rx={4} fill="#a9b5af" />)}
              <text x={px(i) + 12} y={PAGE.y + PAGE.h - 14} style={{ font: `600 15px ${F.text}` }} fill={hit && n === 4 ? '#04794f' : '#66736c'}>Page {n}</text>
            </g>
          )
        })}
        {scan > 0 && scan < 1 && <g opacity={Math.sin(scan * Math.PI) ** 0.4}><rect x={light - 45} y={PAGE.y - 14} width={90} height={PAGE.h + 28} fill="url(#scan)" /><rect x={light - 2} y={PAGE.y - 14} width={4} height={PAGE.h + 28} rx={2} fill={C.accent} /></g>}
        <defs><linearGradient id="scan"><stop offset="0" stopColor={C.accent} stopOpacity="0" /><stop offset=".5" stopColor={C.accent} stopOpacity=".34" /><stop offset="1" stopColor={C.accent} stopOpacity="0" /></linearGradient></defs>
      </g>
      {/* The answer, then the line back to the page it came from */}
      <g style={pop(answer, 90, 540)}>
        <path d="M78 440v-16" stroke="#dfe6e2" strokeWidth={4} /><circle cx={78} cy={420} r={6} fill={C.accent} />
        <rect x={40} y={440} width={76} height={62} rx={18} fill="#eef3f0" /><rect x={50} y={454} width={56} height={30} rx={13} fill="#12211a" />
        <circle cx={67} cy={469} r={5.5} fill={C.accent} /><circle cx={89} cy={469} r={5.5} fill={C.accent} />
        <path d="M46 548c0-24 14-36 32-36s32 12 32 36z" fill="#5fe0a6" />
        <path d="M150 432h772a20 20 0 0 1 20 20v104a20 20 0 0 1-20 20H150a20 20 0 0 1-20-20V500l-16-14 16-14v-20a20 20 0 0 1 20-20z" fill="#0f3b2a" stroke="rgba(95,224,166,.5)" />
        <text x={160} y={534} style={{ font: `650 33px ${F.text}` }} fill={C.t1}>No. Opened software cannot be refunded.</text>
      </g>
      {source > 0 && <path d={`M${p4.x} ${p4.bottom}V412`} fill="none" stroke={C.accent} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray={`${source} 2`} />}
      <g style={pop(go(t, beat.source + 0.15, 0.35), p4.x, 433)}>
        <rect x={p4.x - 206} y={404} width={412} height={58} rx={29} fill={C.accent} />
        <text x={p4.x} y={442} textAnchor="middle" style={{ font: `650 25px ${F.text}` }} fill="#062417">Source: Refund policy, page 4</text>
      </g>
    </svg>
  )
}
