import { F, FREE } from './theme'
import { go } from './time'
import { linear } from './when'

/** One short line of words. They rise in one after another and leave together. *word* = the one that matters. */
export function Words({ t, from, to, text, y = 86, size = 76, x = 0, width = 1920, align = 'center', ink, hot, first = false }: { t: number; from: number; to: number; text: string; y?: number; size?: number; x?: number; width?: number; align?: 'center' | 'left'; ink: string; hot: string; first?: boolean }) {
  const out = go(t, to - 0.16, 0.16, linear)
  if (t < from - 0.02 || out >= 1) return null
  return (
    <div style={{ position: 'absolute', left: x, width, top: y - size * 0.62, textAlign: align, font: `700 ${size}px/1.14 ${F.display}`, letterSpacing: '-.028em', color: ink, opacity: 1 - out, transform: `translateY(${-14 * out}px)` }}>
      {text.split(' ').map((w, i) => {
        const v = first ? 1 : go(t, from + i * 0.045, 0.42), on = w.startsWith('*')
        return <span key={i} style={{ display: 'inline-block', overflow: 'hidden', padding: '0 .03em .14em', margin: '0 .105em -.14em' }}><span style={{ display: 'inline-block', color: on ? hot : undefined, transform: `translateY(${(1 - v) * 112}%) ${FREE}` }}>{w.replace(/\*/g, '')}</span></span>
      })}
    </div>
  )
}
