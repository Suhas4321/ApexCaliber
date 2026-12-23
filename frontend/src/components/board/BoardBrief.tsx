import type { DesignBoard } from '../../api/boardTypes'
import { clockText, STEPS, type StepClock } from '../../lib/boardSave'

/** Beside the board: the question, the five steps with their minutes, and the interviewer's answers. */
export default function BoardBrief({ board, clock, onStep, timed, paper }: {
  board: DesignBoard; clock: StepClock; onStep: (step: number) => void
  /** Off once the answer was opened: fixing a drawing has no time limit. */
  timed: boolean
  paper: boolean
}) {
  return (
    <aside className="db-brief" aria-label="The question">
      <p className="db-brief__who">The interviewer says</p>
      <h1>{board.question}</h1>
      <ol className="db-steps">
        {STEPS.map((s, i) => {
          const now = i === clock.step
          return (
            <li key={s.name} data-now={now || undefined} data-done={i < clock.step || undefined}>
              <button type="button" onClick={() => onStep(i)} aria-current={now ? 'step' : undefined}>
                <span className="db-steps__name">{s.name}</span>
                <span className="db-steps__min">{timed && now ? clockText(clock.leftMs) : timed && i < clock.step ? 'done' : `${s.minutes} min`}</span>
                {now && <span className="db-steps__help">{timed && !clock.leftMs ? 'Time is over. Go on, even if it is not perfect.' : s.help}</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <details className="db-more">
        <summary>What the interviewer answers</summary>
        <p>{paper ? 'Write your own questions on paper first.' : 'Write your own questions on the board first.'}</p>
        <ul>{board.replies.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>
    </aside>
  )
}
