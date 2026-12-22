import { Block, MoneyBank, RiverBank } from './Models'
import { C, F, lerp, mix } from './theme'

// Words, keys and query from the lesson "Self-attention" (content/genai/m2-inside-the-transformer/self-attention.lesson.yaml).
const WORDS: { text: string; k: number[] }[] = [
  { text: 'We', k: [0, 0, 0.5] }, { text: 'walked', k: [0.6, 0, 0.2] }, { text: 'along', k: [0.3, 0, 1] },
  { text: 'the', k: [0, 0, 1] }, { text: 'river', k: [2, 0, 0] }, { text: 'bank', k: [0.6, 0.6, 0.3] },
]
const Q = [2, 2, 0]
const e = WORDS.map((w) => Math.exp(w.k.reduce((s, v, i) => s + v * Q[i], 0) / Math.sqrt(3)))
const WEIGHTS = e.map((v) => v / e.reduce((a, b) => a + b))
const BANK = WORDS.length - 1, RIVER = BANK - 1

const SIZE = 60, Y = 610, HB = 118, PAD = 34, SPACE = 34
const widths = WORDS.map((w) => w.text.length * SIZE * 0.6 + PAD * 2)
const total = widths.reduce((a, b) => a + b) + SPACE * (WORDS.length - 1)
const left = widths.map((_, i) => 940 - total / 2 + widths.slice(0, i).reduce((a, b) => a + b + SPACE, 0))
const mid = (i: number) => left[i] + widths[i] / 2
export const FIRST_WORD = { x: mid(0), y: Y - 14 }

export interface Look {
  /** Each word has landed */ words: number[]
  /** "bank" lights up and asks */ ask: number
  /** Both meanings are on the table */ meanings: number
  /** The line to each earlier word is drawn, and its percentage counted */ lines: number[]
  /** River wins: 0 undecided, 1 decided */ decide: number
}
/** Drawn 1680 x 800, shown as large as the lesson's picture. */
export function Attention({ words, ask, meanings, lines, decide, x, y, width }: Look & { x: number; y: number; width: number }) {
  const x0 = mid(BANK)
  return (
    <svg className="shop" viewBox="190 26 1690 800" width={width} style={{ position: 'absolute', left: x, top: y, overflow: 'visible' }}>
      {/* Thickness of each line = how much "bank" looks at that word */}
      {WORDS.slice(0, BANK).map((_, i) => {
        const strong = i === RIVER, x1 = x0 - 40 + i * 9, x2 = mid(i) + 8, top = Y - 70 - (x1 - x2) * (strong ? 0.62 : 0.34)
        const col = strong ? mix('#5a6d63', '#5fe0a6', lines[i]) : '#5a6d63'
        return lines[i] > 0.01 && <path key={i} d={`M${x1} ${Y - 14}C${x1} ${top} ${x2} ${top} ${x2} ${Y - 18}`} fill="none" stroke={col} opacity={strong ? 1 : lerp(1, 0.7, decide)} strokeWidth={3 + WEIGHTS[i] * 34 * lines[i]} strokeLinecap="round" pathLength={1} strokeDasharray={`${lines[i]} 2`} />
      })}
      {WORDS.map((w, i) => {
        const v = words[i], self = i === BANK, strong = i === RIVER
        const p = self ? lines[RIVER] : lines[i]
        const lit = self ? ask : strong ? lines[i] : 0
        const dim = self ? 1 : strong ? lerp(lerp(1, 0.72, ask), 1, lines[i]) : lerp(1, 0.66, ask)
        return v > 0 && (
          <g key={i} opacity={Math.min(1, v * 1.6)}>
            <ellipse cx={mid(i)} cy={Y + HB + 2} rx={widths[i] / 2 + 22} ry={20} fill={mix('#050706', '#5fe0a6', lit)} opacity={lerp(0.55, 0.38, lit)} />
            <g transform={`translate(0 ${-54 * (1 - v)})`} style={{ filter: `brightness(${dim})` }}>
              <Block x={left[i]} y={Y} w={widths[i]} h={HB} d={20}>
                {self && <rect x={left[i]} y={Y} width={widths[i]} height={HB} rx={2} fill={C.live} opacity={ask} />}
                <text x={mid(i)} y={Y + HB / 2 + 3} textAnchor="middle" dominantBaseline="central" fill="#101713" style={{ font: `700 ${SIZE}px ${F.code}` }}>{w.text}</text>
              </Block>
            </g>
            <text x={mid(i)} y={Y + HB + 64} textAnchor="middle" dominantBaseline="central" opacity={Math.min(1, p * 2)} fill={strong ? C.live : '#7f9087'} style={{ font: `700 ${strong ? lerp(36, 56, p) : 36}px ${F.code}` }}>{Math.round(WEIGHTS[i] * 100 * p)}%</text>
          </g>
        )
      })}
      {/* The two things "bank" can mean; the sentence decides */}
      <path d={`M${x0 + 74} ${Y - 26}V420Q${x0 + 74} 372 ${x0 + 26} 350`} fill="none" stroke={C.live} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 11" opacity={decide} />
      <g opacity={meanings} transform={`translate(0 ${-26 * (1 - meanings)})`}>
        <g transform={`translate(${lerp(1404, 1392, decide)} ${lerp(66, 44, decide)}) scale(${lerp(2.4, 2.7, decide)})`}><ellipse cx={48} cy={70} rx={56} ry={9} fill={mix('#050706', '#5fe0a6', decide)} opacity={0.42} /><RiverBank /></g>
        <text x={1522} y={298} textAnchor="middle" fill={C.t1} style={{ font: `600 36px ${F.text}` }}>side of a river</text>
        <g style={{ filter: `brightness(${lerp(1, 0.42, decide)})` }} transform="translate(1690 92) scale(1.8)"><MoneyBank /></g>
        <text x={1772} y={298} textAnchor="middle" fill={mix('#F4F6F5', '#6d7b73', decide)} style={{ font: `600 34px ${F.text}` }}>money</text>
        <path d="M1714 288h116" stroke="#8b9a92" strokeWidth={3.5} pathLength={1} strokeDasharray={`${decide} 2`} opacity={decide > 0 ? 1 : 0} />
      </g>
    </svg>
  )
}
