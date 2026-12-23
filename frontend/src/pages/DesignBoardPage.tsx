/**
 * /tracks/system_design/draw/:boardId: "Draw it yourself" (owner's idea, 23 Dec 2026).
 * The learner draws a design on an empty board, and only then sees one good answer beside it.
 * On a phone there is no board: draw on paper, then the same answer and check. This is also the way for
 * people who can't use a canvas. Plan: docs/curriculum/DESIGN_CANVAS_PLAN.md.
 */
import { Suspense } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ThemeButton } from '../components/AppHeader'
import BoardBrief from '../components/board/BoardBrief'
import BoardCompare from '../components/board/BoardCompare'
import { Board } from '../components/board/loadBoard'
import '../components/board/board.css'
import { useTheme } from '../components/effects'
import { ErrorNote, Spinner } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useBoard, useStepClock, type SaveState } from '../lib/useBoard'
import { useCompactLayout } from '../lib/useCompactLayout'

const SAVE_WORDS: Record<SaveState, string> = {
  idle: '', saving: 'Saving', saved: 'Saved',
  device: 'Saved on this device only',
  'too-big': 'Too big for your account. Saved on this device only',
  nowhere: 'Not saved. Keep this page open',
}

export default function DesignBoardPage() {
  const { boardId = '' } = useParams()
  const { session } = useAuth()
  const user = session?.user.id ?? 'guest'
  return <BoardRound key={`${user}:${boardId}`} id={boardId} user={user} />
}

function BoardRound({ id, user }: { id: string; user: string }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [mode] = useTheme()
  const phone = useCompactLayout()
  const { board, error, mine, state, epoch, draw, tick, open } = useBoard(id, user)
  // In the address, so Back returns to the drawing and a refresh stays on the answer.
  const answer = params.has('answer')
  const timed = !!mine && !mine.opened
  const [clock, setStep] = useStepClock(id, user, timed && !answer)

  const showAnswer = () => { open(); navigate('?answer') }
  const words = SAVE_WORDS[state]

  return (
    <div className="db-page">
      <header className="db-top">
        <Link to="/tracks/system-design" className="db-top__back">System Design</Link>
        <span className="db-top__name">{board?.title ?? ''}</span>
        <span className="db-top__save" role="status">{words}</span>
        <ThemeButton />
        {board && !answer && !phone && <button type="button" className="ds-btn ds-btn--primary" onClick={showAnswer}>Show the answer</button>}
      </header>
      {!board || !mine ? (
        <div className="db-scroll p-6">{error ? <ErrorNote message={error} /> : <Spinner label="Opening the question" />}</div>
      ) : answer ? (
        <div key="answer" className="db-scroll"><BoardCompare board={board} mine={mine} mode={mode} phone={phone} onTick={tick} onFix={() => navigate('?')} /></div>
      ) : phone ? (
        <div key="paper" className="db-scroll db-paper">
          <BoardBrief board={board} clock={clock} onStep={setStep} timed={timed} paper />
          <p>Drawing needs a bigger screen. On a phone, draw on paper and check it here.</p>
          <button type="button" className="ds-btn ds-btn--primary ds-btn--l" onClick={showAnswer}>I drew it. Show the answer</button>
        </div>
      ) : (
        <div className="db-work">
          <BoardBrief board={board} clock={clock} onStep={setStep} timed={timed} paper={false} />
          <Suspense fallback={<div className="db-board db-board--wait" role="status">Opening the board</div>}>
            <Board key={epoch} mode={mode} scene={mine.scene} onDraw={draw} />
          </Suspense>
        </div>
      )}
    </div>
  )
}
