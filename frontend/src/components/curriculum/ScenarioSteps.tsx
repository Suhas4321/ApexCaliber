/**
 * Lesson format v3.1 (docs/curriculum/PEDAGOGY_GUIDE.md §3.1): the worked scenario (real code for a
 * real situation, read line by line with its trace) and the practice scenario (a second situation
 * the learner solves in code). Reuses the question page's trace player (UserExecutionSnapshot with
 * usePlayback) and the annotated-example listing (.la-*). NEEDS DESIGN PASS: the practice editor
 * is a plain textarea, not Monaco, because Monaco's own tab buttons are under 44 px and it is hard
 * to type in on phones.
 */
import { Lightbulb, Play, RotateCcw } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { PracticeRunResult, PracticeScenarioView, ScenarioStory, WorkedScenarioView } from '../../api/learningTypes'
import type { Trace } from '../../api/types'
import { ApiError } from '../../api/client'
import { hostedAuthEnabled } from '../../lib/auth'
import { runLessonPractice } from '../../runner/runLessonPractice'
import UserExecutionSnapshot from '../workspace/UserExecutionSnapshot'
import { usePlayback } from '../visualizers/stage/usePlayback'
import InlineCodeText from '../ui/InlineCodeText'
import { Rich } from './LessonV3Body'

function Story({ story }: { story: ScenarioStory }) {
  return (
    <div className="cv-story">
      <span className="ds-badge">{story.label === 'cited' ? 'From a public report' : 'Illustrative scenario'}</span>
      <Rich text={story.text} />
      {story.source && <a href={story.source.url} target="_blank" rel="noreferrer" className="cv-link">{story.source.title}</a>}
    </div>
  )
}

/** The trace player with its own playback state, as on the question page. */
function TracePlayer({ code, trace }: { code: string; trace: Trace }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const pb = usePlayback({
    trace, index, onIndex: setIndex, playing, onPlaying: setPlaying, speed, onSpeed: setSpeed,
    // The lesson page scrolls with Space and the arrows, so the player keeps to its own buttons.
    globalKeys: false,
  })
  return (
    <UserExecutionSnapshot
      code={code}
      steps={trace.steps}
      lineInfo={trace.line_info}
      truncated={trace.truncated}
      traceError={trace.error}
      stepIndex={index}
      playing={playing}
      speed={speed}
      onTogglePlay={pb.togglePlay}
      onStepForward={pb.stepForward}
      onStepBackward={pb.stepBackward}
      onJumpFirst={pb.jumpFirst}
      onJumpLast={pb.jumpLast}
      onSeek={setIndex}
      onSpeedChange={setSpeed}
      kind="python"
      laneLabels={trace.lane_labels}
      output={trace.output}
      stopped={trace.stopped}
    />
  )
}

export function WorkedScenario({ s }: { s: WorkedScenarioView }) {
  const notes = new Map(s.walkthrough.map((w) => [w.line, w.note]))
  const lines = s.code.replace(/\n$/, '').split('\n')
  return (
    <>
      <Story story={s.story} />
      <p className="cv-scenario__goal"><strong>Goal:</strong> <InlineCodeText text={s.goal} /></p>
      <div className="la-card">
        <div className="la-head">
          <div>
            <h3 className="la-title">The code, line by line</h3>
            <span className="lab-chip">{s.domain} · {s.story.label === 'cited' ? 'from a public report' : 'illustrative'}</span>
          </div>
        </div>
        {/* Long lines scroll inside the card at 390 px; tabIndex lets keyboard users scroll it too. */}
        <div className="la-code" data-zone="night" tabIndex={0} role="region" aria-label={`Worked scenario code, ${lines.length} lines`}>
          {lines.map((code, idx) => {
            const note = notes.get(idx + 1)
            return (
              <div key={idx} className={`la-row${note ? ' has-note' : ''}`}>
                <span className="la-ln">{idx + 1}</span>
                <code className="la-src">{code || ' '}</code>
                {note ? <span className="la-note">{note}</span> : null}
              </div>
            )
          })}
        </div>
      </div>
      <h3 className="cv-scenario__h">Watch it run</h3>
      <p className="cv-scenario__hint">This trace was recorded when the lesson was built. Step through it to see each value change.</p>
      <TracePlayer code={s.code} trace={s.trace} />
    </>
  )
}

function show(v: unknown): string {
  if (v === undefined) return 'nothing'
  const text = JSON.stringify(v)
  return text === undefined ? String(v) : text
}

/** A non-empty list of strings is a drawing (one string per row), as in pattern printing. */
function isDrawing(v: unknown): v is string[] {
  return Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string')
}

/** Rows drawn one per line, with each space shown as a faint dot so it can be counted. */
function Drawing({ rows, label }: { rows: string[]; label: string }) {
  return (
    <figure className="cv-drawing">
      <figcaption className="cv-drawing__label">{label}</figcaption>
      <pre className="cv-drawing__pre" aria-label={`${label}: ${rows.length} rows`}>
        {rows.map((row, r) => (
          <span key={r} className="cv-drawing__row">
            {row === '' ? <span className="cv-drawing__empty">(empty row)</span> : [...row].map((ch, i) =>
              ch === ' ' ? <span key={i} className="cv-drawing__space" aria-hidden>·</span> : ch)}
            {'\n'}
          </span>
        ))}
      </pre>
    </figure>
  )
}

function callText(name: string, args: unknown[]): string {
  return `${name}(${args.map(show).join(', ')})`
}

/** Tab indents (Python needs it), a selection line by line. Press Esc first to move focus out with
 * Tab, as the label says. Edits go through insertText where the browser has it, so undo still works. */
function useIndentKeys(setCode: (fn: (c: string) => string) => void) {
  const escaped = useRef(false)
  return (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      escaped.current = true
      e.stopPropagation() // the lesson page's own Escape (leave focus mode) is not meant here
      return
    }
    if (e.key !== 'Tab' || e.shiftKey || escaped.current) { escaped.current = false; return }
    e.preventDefault()
    const el = e.currentTarget
    const { selectionStart: start, selectionEnd: end, value } = el
    let from = start
    let text = '    '
    let caret = start + 4
    if (start !== end) {
      from = value.lastIndexOf('\n', start - 1) + 1
      const block = value.slice(from, end)
      text = block.replace(/^/gm, '    ')
      caret = from + text.length
      el.setSelectionRange(from, end)
    }
    if (!document.execCommand?.('insertText', false, text)) {
      setCode((c) => c.slice(0, from) + text + c.slice(end))
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = caret })
    }
  }
}

function summary(r: PracticeRunResult, testNames: string[]): string {
  if (r.compile_error) {
    const where = r.compile_error.line ? ` on line ${r.compile_error.line}` : ''
    return `Your code didn't run: ${r.compile_error.type}${where}. No tests ran. Fix it and run the tests again.`
  }
  if (r.fatal_error) return `The run stopped before the tests finished: ${r.fatal_error.message}`
  if (r.passed) return `All ${r.total_count} tests passed.`
  const failed = r.results.filter((t) => !t.passed).map((t) => testNames[t.index] ?? `test ${t.index + 1}`)
  return `${r.passed_count} of ${r.total_count} tests passed. Failed: ${failed.join(', ')}.`
}

export function PracticeScenario({ s, lessonId }: { s: PracticeScenarioView; lessonId: string }) {
  const [code, setCode] = useState(s.starter)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<PracticeRunResult | null>(null)
  const [ranCode, setRanCode] = useState('')
  const [runs, setRuns] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [hintsShown, setHintsShown] = useState(0)
  const editorId = useId()
  const onKeyDown = useIndentKeys(setCode)
  const testNames = s.tests.map((t) => t.name)
  const hintsRef = useRef<HTMLOListElement>(null)

  // Focus moves to the new hint: the button goes away after the last one, and a screen reader
  // should read the hint it asked for.
  function showHint() {
    setHintsShown((n) => n + 1)
    requestAnimationFrame(() => {
      const items = hintsRef.current?.querySelectorAll('li')
      ;(items?.[items.length - 1] as HTMLElement | undefined)?.focus()
    })
  }

  async function run() {
    setRunning(true)
    setError(null)
    try {
      const r = await runLessonPractice({ lessonId, scenario: s, code, hosted: hostedAuthEnabled })
      setResult(r)
      setRanCode(code)
      setRuns((n) => n + 1)
    } catch (e) {
      setResult(null)
      setError(
        e instanceof ApiError && e.status === 503
          ? "Running code is paused on this site for now. Your code is still here, so you can run it later."
          : "Your code didn't run because of a problem on our side. Your code is still here. Try again in a moment.",
      )
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <Story story={s.story} />
      <Rich text={s.task} />
      <p className="cv-scenario__sig">
        Write <code>{`${s.function.name}(${s.function.params.join(', ')})`}</code>. It is checked against these {s.tests.length} tests:
      </p>
      <ul className="cv-scenario__cases" aria-label="What each test expects">
        {s.tests.map((t, i) => (
          <li key={i}>
            <strong>{testNames[i] ?? `Test ${i + 1}`}</strong>
            <span className="cv-scenario__detail">
              <code>{callText(s.function.name, t.args)}</code> should return{' '}
              {isDrawing(t.expected) ? 'these rows:' : <code>{show(t.expected)}</code>}
            </span>
            {isDrawing(t.expected) && <Drawing rows={t.expected} label="Expected" />}
          </li>
        ))}
      </ul>
      {s.tests.some((t) => isDrawing(t.expected) && t.expected.some((row) => row.includes(' '))) && (
        <p className="cv-scenario__hint">Each faint dot <span className="cv-drawing__space">·</span> is one space.</p>
      )}
      <label htmlFor={editorId} className="cv-scenario__label">
        Your code <span className="cv-scenario__hint">(Tab indents. Press Esc, then Tab, to leave the editor.)</span>
      </label>
      <textarea
        id={editorId}
        className="cv-scenario__editor"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={Math.min(24, Math.max(8, code.split('\n').length + 1))}
      />
      <div className="cv-scenario__actions">
        <button type="button" className="ds-btn ds-btn--primary" onClick={run} disabled={running}>
          <Play size={15} aria-hidden /> {running ? 'Running your code' : 'Run tests'}
        </button>
        <button type="button" className="ds-btn ds-btn--secondary" onClick={() => { setCode(s.starter); setResult(null); setError(null) }} disabled={running}>
          <RotateCcw size={15} aria-hidden /> Start over
        </button>
        {hintsShown < s.hints.length && (
          <button type="button" className="ds-btn ds-btn--secondary" onClick={showHint}>
            <Lightbulb size={15} aria-hidden /> Show hint {hintsShown + 1} of {s.hints.length}
          </button>
        )}
      </div>
      {hintsShown > 0 && (
        <ol ref={hintsRef} className="cv-scenario__hints" aria-label="Hints">
          {s.hints.slice(0, hintsShown).map((h, i) => <li key={i} tabIndex={-1}><InlineCodeText text={h} /></li>)}
        </ol>
      )}
      <p className="cv-scenario__status" role="status" aria-live="polite">
        {running ? 'Running your code.' : error ?? (result ? summary(result, testNames) : '')}
      </p>
      {result && !result.compile_error && result.results.length > 0 && (
        <ul className="cv-scenario__results">
          {result.results.map((t) => (
            <li key={t.index} className={t.passed ? 'is-pass' : 'is-fail'}>
              <span className="cv-scenario__mark">{t.passed ? 'Passed' : 'Failed'}</span>{' '}
              <strong>{testNames[t.index] ?? `Test ${t.index + 1}`}</strong>
              {!t.passed && (
                t.error
                  ? <span className="cv-scenario__detail">{t.error.type}: {t.error.message}</span>
                  : isDrawing(t.expected) && (isDrawing(t.actual) || Array.isArray(t.actual))
                    ? (
                      <span className="cv-drawing__pair">
                        <Drawing rows={t.expected} label="Expected" />
                        {isDrawing(t.actual) ? <Drawing rows={t.actual} label="Your output" /> : <span className="cv-scenario__detail">Your output: <code>{show(t.actual)}</code></span>}
                      </span>
                    )
                    : <span className="cv-scenario__detail">Expected <code>{show(t.expected)}</code>, got <code>{show(t.actual)}</code></span>
              )}
            </li>
          ))}
        </ul>
      )}
      {result?.compile_error && (
        <p className="cv-scenario__detail">{result.compile_error.type}: {result.compile_error.message}</p>
      )}
      {result?.trace && result.trace.steps.length > 0 && (
        <>
          <h3 className="cv-scenario__h">{result.passed ? 'Your code, step by step' : 'Step through the first failing test'}</h3>
          {/* keyed by run, so each new run's trace starts at its first step */}
          <TracePlayer key={runs} code={ranCode} trace={result.trace} />
        </>
      )}
    </>
  )
}
