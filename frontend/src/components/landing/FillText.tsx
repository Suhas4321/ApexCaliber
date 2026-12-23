import { type CSSProperties, useRef } from 'react'
import { useScrollProgress } from './scroll'

/** Every word with the moment it starts to fill and how fast it fills: long words take longer. */
function timeWords(text: string, from: number, to: number) {
  let at = 0
  return text.split('\n').map((line) => line.split(' ').map((word) => {
    const style = { '--from': (from + (at / text.length) * (to - from)).toFixed(4), '--speed': (text.length / (word.length * (to - from))).toFixed(3) } as CSSProperties
    at += word.length + 1
    return { word, style }
  }))
}

/** Words that start pale and fill with colour from left to right, while --p goes from `from` to `to`.
 *  Set --p (0 to 1) on any parent. Lines are split at \n. */
export function FillText({ text, hot, from = 0, to = 1 }: { text: string; hot?: string; from?: number; to?: number }) {
  const hotWords = hot?.split(' ') ?? []
  return <>{timeWords(text, from, to).map((line, i) => (
    <span className="lp-fill-line" key={i}>{line.map(({ word, style }, j) => (
      <span key={j}><span className="lp-fill" style={style}>
        {word}<span className={hotWords.includes(word) ? 'lp-fill-ink is-hot' : 'lp-fill-ink'} aria-hidden>{word}</span>
      </span>{' '}</span>
    ))}</span>
  ))}</>
}

/** A heading that fills by itself on its way to the middle of the screen. */
export function FillHeading({ text, hot, className, still }: { text: string; hot?: string; className?: string; still: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useScrollProgress(ref, (p) => ref.current?.style.setProperty('--p', String(still ? 1 : p)), 'pass')
  return <h2 ref={ref} className={className}><FillText text={text} hot={hot} /></h2>
}
