import { Check } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { FillText } from './FillText'
import { between, mix, smooth, useScrollProgress } from './scroll'

const STAGES = [
  ['Read', 'Start with something you already know.'],
  ['Watch', 'See the idea move, one step at a time.'],
  ['Write', 'Build it yourself. Tests show what breaks.'],
  ['Say', 'Explain it in 15 seconds, like in an interview.'],
]
const WORDS = ['I', 'really', 'love', 'code']
const CODE = ['changes = []', '', 'def type(word):', '    changes.append(word)', '', 'def undo():', '    return changes.pop()']
const CODE_LENGTH = CODE.join('').length
const TESTS = ['Undo once removes the newest word', 'Undo three times leaves the first word', 'Typing after an undo works']

/* When things happen, in parts of the section's scroll. Index = word; the first word always stays. */
const ERASED = [2, 0.17, 0.13, 0.09]
const POPPED = [2, 0.45, 0.41, 0.37]
const PUSHED = [0.265, 0.287, 0.309, 0.331]
const PRESSES = [...ERASED, ...POPPED]

const listText = (count: number) => `[${WORDS.slice(0, count).map((word) => `"${word}"`).join(', ')}]`

const Tests = ({ done }: { done: boolean }) => (
  <ul className="lp-tests">{TESTS.map((test) => <li className={done ? 'lp-test is-ok' : 'lp-test'} key={test}><i><Check size={13} strokeWidth={3.4} aria-hidden /></i>{test}</li>)}</ul>
)
const Keys = () => <div className="lp-keys"><kbd>Ctrl</kbd><kbd>Z</kbd></div>
const ANSWER = 'A last-in, first-out collection. You push on top, pop from the top, and peek at the top.'

/** One lesson, start to end: the words of a sentence become the pile that Undo takes from. */
export default function OneIdea({ still }: { still: boolean }) {
  return still ? <StillIdea /> : <MovingIdea />
}

function MovingIdea() {
  const section = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useScrollProgress(section, (p) => {
    const el = root.current
    if (!el) return
    const all = (selector: string) => [...el.querySelectorAll<HTMLElement>(selector)]
    const find = (selector: string) => el.querySelector<HTMLElement>(selector)!
    const words = all('.lp-word')
    const widths = words.map((word) => (word.firstElementChild as HTMLElement).offsetWidth)
    const gap = el.clientWidth < 900 ? 10 : 18

    const stage = Math.min(3, Math.floor(p * 4))
    all('.lp-step').forEach((step, i) => step.classList.toggle('is-on', i === stage))
    all('.lp-scene').forEach((scene, i) => scene.classList.toggle('is-on', i === stage))

    // Read and Watch share the words: first in a row, then one above the other.
    const leaving = between(p, 0.485, 0.505)
    const newest = POPPED.filter((at) => p < at).length - 1
    let x = -(widths.reduce((sum, width) => sum + width, 0) + gap * 3) / 2
    words.forEach((word, i) => {
      const inRow = x + widths[i] / 2
      x += widths[i] + gap
      const pile = smooth(between(p, PUSHED[i] - 0.04, PUSHED[i]))
      const erased = between(p, ERASED[i], ERASED[i] + 0.014) * (1 - between(p, 0.2, 0.222))
      const popped = smooth(between(p, POPPED[i], POPPED[i] + 0.03))
      const rowY = -6 - 98 * smooth(between(p, 0.195, 0.222))
      word.style.transform = `translate(${mix(inRow, 0, pile)}px, ${mix(rowY, 92 - i * 54, pile) - popped * 60}px)`
      word.style.opacity = String((1 - erased) * (1 - popped) * (1 - leaving))
      word.style.setProperty('--pile', String(pile))
      word.classList.toggle('is-top', pile > 0.98 && i === newest)
    })
    const keys = find('.lp-keys')
    keys.classList.toggle('is-down', PRESSES.some((at) => p >= at - 0.006 && p < at + 0.014))
    keys.style.opacity = String((1 - leaving) * (p > 0.205 && p < 0.33 ? 0.25 : 1))
    find('.lp-list').textContent = listText(Math.min(PUSHED.filter((at) => p >= at).length, newest + 1))

    let typed = Math.round(between(p, 0.52, 0.64) * CODE_LENGTH)
    all('.lp-build span').forEach((line, i) => {
      const text = CODE[i].slice(0, Math.max(0, typed)) || ' '
      typed -= CODE[i].length
      if (line.textContent !== text) line.textContent = text
    })
    all('.lp-test').forEach((test, i) => test.classList.toggle('is-ok', p > 0.66 + i * 0.02))

    const spoken = between(p, 0.79, 0.96)
    find('.lp-speak').style.setProperty('--p', String(spoken))
    find('.lp-clock b').textContent = String(Math.round(spoken * 15))
  })

  return (
    <section className="lp-idea" ref={section}>
      <div className="lp-pin" ref={root}>
        <div className="lp-idea-grid">
          <div className="lp-steps">
            <h2>One idea, start to end: how Undo works</h2>
            {STAGES.map(([name, line]) => <div className="lp-step" key={name}><h3>{name}</h3><p>{line}</p></div>)}
          </div>
          <div className="lp-show" role="img" aria-label={`Undo, told in four steps. Four words are typed and Ctrl Z removes them, newest first. The words become a pile: new words go on top, and Undo takes the top one. Then the same thing in seven lines of Python with three tests. Last, the answer to "What is a stack?": ${ANSWER}`}>
            <div className="lp-scene"><p className="lp-ask">You press Undo three times. Your last three changes vanish, newest first. How?</p></div>
            <div className="lp-scene"><p className="lp-ask">Every new word goes on top. Undo takes the top one.</p><code className="lp-list">[]</code></div>
            <div className="lp-scene lp-made"><pre className="lp-build">{CODE.map((line, i) => <span key={i}>{line}</span>)}</pre><Tests done={false} /></div>
            <div className="lp-scene lp-speak">
              <p className="lp-question">“What is a stack?”</p>
              <div className="lp-answer"><FillText text={ANSWER} /></div>
              <div className="lp-clock"><i /><span><b>0</b> of 15 seconds</span></div>
            </div>
            <div className="lp-words">{WORDS.map((word) => <div className="lp-word" key={word}><span>{word}</span></div>)}</div>
            <Keys />
          </div>
        </div>
      </div>
    </section>
  )
}

/** The same four steps with nothing moving, one under the other. */
function StillIdea() {
  const scenes: ReactNode[] = [
    <><p>You press Undo three times. Your last three changes vanish, newest first. How?</p><Keys /></>,
    <><p>Every new word goes on top. Undo takes the top one.</p><ol className="lp-pile">{[...WORDS].reverse().map((word) => <li key={word}>{word}</li>)}</ol></>,
    <><pre className="lp-build">{CODE.map((line, i) => <span key={i}>{line || ' '}</span>)}</pre><Tests done /></>,
    <><p className="lp-question">“What is a stack?”</p><p className="lp-answer">{ANSWER}</p></>,
  ]
  return (
    <section className="lp-idea is-still">
      <div className="lp-wrap">
        <h2>One idea, start to end: how Undo works</h2>
        {STAGES.map(([name, line], i) => <div className="lp-still-step" key={name}><div><h3>{name}</h3><p>{line}</p></div><div>{scenes[i]}</div></div>)}
      </div>
    </section>
  )
}
