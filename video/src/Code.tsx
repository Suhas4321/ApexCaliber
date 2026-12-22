import type { ReactNode } from 'react'
import { C, F } from './theme'

// Token colours from the app's editor theme (lib/monaco.ts, forge-dark).
const KW = /^(class|def|while|if|else|return|int|min|max|len)$/
function paint(line: string): ReactNode[] {
  return (line.match(/[A-Za-z_]\w*|\d+|\s+|[()]|./g) ?? []).map((t, i) => {
    const color = KW.test(t) ? '#38BDF8' : /^\d+$/.test(t) ? '#FBBF24' : /^[()]$/.test(t) ? '#FFD700' : /^\w/.test(t) ? '#F1F5F9' : '#B6C2BC'
    return <span key={i} style={{ color, fontWeight: /^(class|def|while|if|else|return)$/.test(t) ? 700 : 500 }}>{t}</span>
  })
}

/** first = lines scrolled off the top, dedent = characters hidden on the left, row = the lit line (can lie between two). */
export function Code({ lines, first, dedent, row, size, lead }: { lines: string[]; first: number; dedent: number; row: number; size: number; lead: number }) {
  const h = size * lead
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: -first * h, fontFamily: F.code, fontWeight: 500, fontSize: size, lineHeight: `${h}px`, whiteSpace: 'pre', fontVariantLigatures: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: (row - 1) * h, height: h, background: 'rgba(0,245,155,.17)', boxShadow: `inset ${size * 0.16}px 0 ${C.accent}` }} />
      {lines.map((l, i) => {
        const on = Math.abs(i + 1 - row) < 0.5
        return (
          <div key={i} style={{ position: 'relative', display: 'flex' }}>
            <span style={{ width: size * 2, textAlign: 'right', paddingRight: size * 0.62, color: on ? C.t1 : '#5f6b65', flex: 'none' }}>{i + 1}</span>
            <span style={{ overflow: 'hidden', flex: 1 }}><span style={{ marginLeft: -dedent * size * 0.6 }}>{paint(l)}</span></span>
          </div>
        )
      })}
    </div>
  )
}
