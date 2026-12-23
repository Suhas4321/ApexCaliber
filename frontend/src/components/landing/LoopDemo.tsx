import { type CSSProperties, useRef } from 'react'
import { FillText } from './FillText'
import { BIGGEST_CODE, biggestSteps, NUMBERS } from './landingData'
import { between, smooth, useScrollProgress } from './scroll'

const STEPS = biggestSteps(NUMBERS)
const GO = 0.53 // Before this the page only asks the question; after it the loop runs.

/** "You learned the answer. Not the idea." Then a five-line loop finds the biggest bar, one step per bit of scroll. */
export default function LoopDemo({ still }: { still: boolean }) {
  const section = useRef<HTMLElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useScrollProgress(section, (scrolled) => {
    const el = root.current
    if (!el) return
    const p = still ? 1 : scrolled
    const find = (selector: string) => el.querySelector<HTMLElement>(selector)!
    const set = (name: string, value: number) => el.style.setProperty(name, value.toFixed(4))
    set('--p', between(p, 0, 0.3))
    set('--intro', still ? 1 : 1 - smooth(between(p, 0.32, 0.37)))
    set('--stage', smooth(between(p, 0.35, 0.41)))
    set('--code', smooth(between(p, 0.47, GO)))

    const running = p > GO
    const step = STEPS[Math.min(STEPS.length - 1, Math.floor(between(p, GO, 0.93) * STEPS.length))]
    const say = find('.lp-say')
    const words = running ? step.say : p < 0.46 ? 'Which one is the biggest?' : 'You saw it at once. Code looks one by one.'
    if (say.textContent !== words) say.textContent = words
    say.classList.toggle('is-yes', running && step.yes)
    const biggest = running ? step.biggest : 0
    set('--biggest', biggest)
    find('.lp-mark').classList.toggle('is-on', biggest > 0)
    find('.lp-mark b').textContent = String(biggest)
    el.querySelectorAll('.lp-bar').forEach((bar, i) => {
      bar.classList.toggle('is-looked-at', running && i === step.bar)
      bar.classList.toggle('is-biggest', running && NUMBERS[i] === biggest)
    })
    el.querySelectorAll('.lp-code > span').forEach((line, i) => line.classList.toggle('is-on', running && i === step.line))
    find('.lp-after').classList.toggle('is-on', running && step === STEPS[STEPS.length - 1])
  })

  return (
    <section className="lp-loop" id="how-it-works" ref={section}>
      <div className="lp-pin" ref={root}>
        <div className="lp-wrap lp-intro">
          <h2>
            <FillText from={0} to={0.24} text="You solved it last week." /><FillText from={0.28} to={0.56} text="Today, you don’t remember it." />
            <span className="lp-gap" />
            <FillText from={0.64} to={0.82} text="You learned the answer." /><FillText from={0.85} to={1} text="Not the idea." hot="idea." />
          </h2>
        </div>
        <div className="lp-stage" role="img" aria-label={`Five bars: ${NUMBERS.join(', ')}. Beside them, five lines of Python look at the bars one by one, keep the biggest number so far, and print ${Math.max(...NUMBERS)}.`}>
          <p className="lp-say">Which one is the biggest?</p>
          <div className="lp-bars">
            {NUMBERS.map((n) => <div className="lp-bar" key={n} style={{ '--n': n } as CSSProperties}><b>{n}</b></div>)}
            <div className="lp-mark"><span>biggest so far <b>0</b></span></div>
          </div>
          <div className="lp-side">
            <pre className="lp-code">{BIGGEST_CODE.map((line) => <span key={line}>{line}</span>)}</pre>
            <p className="lp-after">That was a loop, and you watched every step. This is how we teach.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
