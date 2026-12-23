import { Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DesignBoard } from '../../api/boardTypes'
import { hasDrawing, sameScene, type Mine } from '../../lib/boardSave'
import SystemDiagram from '../curriculum/SystemDiagram'
import { BoardPicture } from './loadBoard'

/** The learner's drawing beside one good answer, then a check only they can make. No marks, no AI. */
export default function BoardCompare({ board, mine, mode, phone, onTick, onFix }: {
  board: DesignBoard; mine: Mine; mode: 'light' | 'dark'; phone: boolean
  onTick: (points: number[]) => void; onFix: () => void
}) {
  const [showFirst, setShowFirst] = useState(false)
  const changed = hasDrawing(mine.first) && !sameScene(mine.first, mine.scene)
  const first = changed && showFirst
  const shown = first ? mine.first : mine.scene
  const flip = (i: number) => onTick(mine.points.includes(i) ? mine.points.filter((p) => p !== i) : [...mine.points, i].sort((a, b) => a - b))
  return (
    <div className="db-cmp">
      <h1 className="sr-only">{board.title}: the answer</h1>
      <div className="db-cmp__two">
        {!phone && (
          <section aria-labelledby="db-mine">
            <div className="db-cmp__row">
              <h2 id="db-mine">Your drawing</h2>
              {changed && (
                <div className="ds-seg" role="group" aria-label="Which drawing">
                  <button type="button" aria-pressed={first} onClick={() => setShowFirst(true)}>First</button>
                  <button type="button" aria-pressed={!first} onClick={() => setShowFirst(false)}>Now</button>
                </div>
              )}
            </div>
            <div className="db-mine">
              {hasDrawing(shown)
                ? <Suspense fallback={null}><BoardPicture mode={mode} scene={shown!} label={first ? 'Your first drawing' : 'Your drawing'} /></Suspense>
                : <p>You have not drawn anything yet.</p>}
            </div>
          </section>
        )}
        <section aria-labelledby="db-answer">
          <div className="db-cmp__row"><h2 id="db-answer">One good answer</h2></div>
          <SystemDiagram fig={board.answer} />
        </section>
      </div>
      <div className="db-cmp__two">
        <section aria-labelledby="db-check">
          <div className="db-cmp__row">
            <h2 id="db-check">Check yourself</h2>
            <p className="db-score" role="status"><b>{mine.points.length}</b> of {board.points.length}. A good round has 6.</p>
          </div>
          <ul className="db-points">
            {board.points.map((p, i) => <li key={p}><label><input type="checkbox" checked={mine.points.includes(i)} onChange={() => flip(i)} /><span>{p}</span></label></li>)}
          </ul>
        </section>
        <section aria-labelledby="db-say">
          <div className="db-cmp__row"><h2 id="db-say">Now say it in 45 seconds</h2></div>
          <p className="db-hint">Say your own design out loud first. Then read this one.</p>
          <details className="db-more db-more--say"><summary>Read the spoken answer</summary><p>{board.say}</p></details>
          <div className="db-acts">
            {!phone && <button type="button" className="ds-btn ds-btn--primary" onClick={onFix}>{hasDrawing(mine.scene) ? 'Fix my drawing' : 'Draw it now'}</button>}
            <Link to="/tracks/system-design" className="ds-btn ds-btn--secondary no-underline">Back to System Design</Link>
          </div>
          {!phone && hasDrawing(mine.first) && <p className="db-hint">Your first drawing is kept, so you can see how far you came.</p>}
        </section>
      </div>
    </div>
  )
}
