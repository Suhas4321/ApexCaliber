/**
 * AttentionSimulator (GenAI Tier A, 01_GENAI § 6 and § 11): one ambiguous word ("bank") in two
 * sentences. Pick a word to see how much attention it gives each earlier word, and how its meaning
 * (three labelled toy features) changes after mixing. Real scaled dot-product maths on small,
 * hand-picked numbers; user-paced, nothing animates on its own.
 */
import { useId, useMemo, useState } from 'react'

import { attend, type AttentionConfig } from './attention'

export type { AttentionConfig }

const pct = (v: number) => `${Math.round(v * 100)}%`

export default function AttentionSimulator({ config, alt }: { config: AttentionConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const [s, setS] = useState(0)
  const tokens = config.sentences[s].tokens
  const focusIndex = (list: typeof tokens) => Math.max(0, list.findIndex((t) => t.text === config.focus))
  const [focus, setFocus] = useState(() => focusIndex(tokens))
  const [maths, setMaths] = useState(false)
  const { scores, weights, output } = useMemo(() => attend(tokens, focus), [tokens, focus])
  const word = tokens[focus].text
  // The earlier word it looks at most (itself excluded); the first word has only itself.
  const top = weights.slice(0, focus).reduce((b, w, j) => (w > weights[b] ? j : b), 0)
  const max = Math.max(...output, ...tokens[focus].k, 1)

  const pickSentence = (i: number) => {
    setS(i)
    setFocus(focusIndex(config.sentences[i].tokens))
  }

  return (
    <div className="cv-sim cv-attn" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-seg" role="radiogroup" aria-label="Sentence">
        {config.sentences.map((x, i) => (
          <button key={x.label} type="button" role="radio" aria-checked={i === s} className="cv-seg__btn" onClick={() => pickSentence(i)}>{x.label}</button>
        ))}
      </div>

      <div>
        <p className="cv-attn__hint" id={`${id}-w`}>Tap a word to see what it looks at.</p>
        <div className="cv-attn__words" role="group" aria-describedby={`${id}-w`}>
          {tokens.map((t, j) => {
            const later = j > focus
            return (
              <button key={`${s}-${j}`} type="button" className="cv-attn__word" aria-pressed={j === focus}
                data-later={later || undefined}
                style={{ ['--w' as string]: later ? 0 : weights[j] }}
                onClick={() => setFocus(j)}>
                {t.text}
              </button>
            )
          })}
        </div>
      </div>

      <div className="cv-sim__bars" role="table" aria-label={`How much "${word}" looks at each word`}>
        <div role="row" className="sr-only"><span role="columnheader">Word</span>{maths && <span role="columnheader">Score</span>}<span role="columnheader">Attention</span></div>
        {tokens.map((t, j) => (
          <div key={`${s}-${j}`} role="row" className="cv-bar" data-top={(j === top && j !== focus) || undefined} data-cut={j > focus || undefined}>
            <span role="cell" className="cv-bar__label cv-mono">{t.text}{j === focus ? ' (itself)' : ''}</span>
            <span className="cv-bar__track" aria-hidden><span className="cv-bar__fill" style={{ transform: `scaleX(${weights[j]})` }} /></span>
            <span role="cell" className="cv-bar__value">
              {j > focus ? 'later' : maths ? `${scores[j]!.toFixed(2)} → ${pct(weights[j])}` : pct(weights[j])}
            </span>
          </div>
        ))}
      </div>

      <div className="cv-attn__meaning">
        <p className="cv-attn__sub">Meaning of <span className="cv-mono">{word}</span>: before → after attention</p>
        {config.features.map((f, i) => (
          <div key={f} className="cv-attn__feat">
            <span className="cv-attn__fname">{f}</span>
            <span className="cv-attn__pair" aria-hidden>
              <span className="cv-attn__b" style={{ width: `${(tokens[focus].k[i] / max) * 100}%` }} />
              <span className="cv-attn__a" style={{ width: `${(output[i] / max) * 100}%` }} />
            </span>
            <span className="cv-bar__value">{tokens[focus].k[i].toFixed(2)} → {output[i].toFixed(2)}</span>
          </div>
        ))}
      </div>

      <label className="cv-check">
        <input type="checkbox" checked={maths} onChange={(e) => setMaths(e.target.checked)} />
        Show the scores (query · key ÷ √{tokens[focus].q.length}) before softmax
      </label>

      <p className="cv-sim__tally" aria-live="polite">
        {focus === 0
          ? <><span className="cv-mono">{word}</span> is the first word, so it can only look at itself.</>
          : <><span className="cv-mono">{word}</span> looks most at <span className="cv-mono">{tokens[top].text}</span> ({pct(weights[top])}, not counting itself).{focus < tokens.length - 1 && ' Words after it are hidden: this model reads left to right.'}</>}
      </p>
    </div>
  )
}
