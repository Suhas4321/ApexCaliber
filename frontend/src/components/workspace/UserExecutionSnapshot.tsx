import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react'
import { useMemo } from 'react'
import type { Trace, TraceOutputLine, TraceStep } from '../../api/types'
import { changedNames, formatValue, visibleLocals } from '../../lib/trace'
import VisualizerHost from '../visualizers/VisualizerHost'

interface UserExecutionSnapshotProps {
  code: string
  steps: TraceStep[]
  lineInfo?: Trace['line_info']
  truncated?: boolean
  traceError?: Trace['error']
  stepIndex: number
  playing: boolean
  speed: number
  onTogglePlay: () => void
  onStepForward: () => void
  onStepBackward: () => void
  onJumpFirst: () => void
  onJumpLast: () => void
  onSeek: (idx: number) => void
  onSpeedChange: (speed: number) => void
  kind: 'sql_pipeline' | 'dataframe_pipeline' | string
  /** Trace engine v2: readable names for lanes (main thread, async task, thread pool worker). */
  laneLabels?: Trace['lane_labels']
  /** Trace engine v2: what the code printed, with the step it was printed at. */
  output?: TraceOutputLine[]
  /** Trace engine v2: why a truncated trace stopped. */
  stopped?: Trace['stopped']
}

const SPEEDS = [0.5, 1, 2]

export default function UserExecutionSnapshot({
  code,
  steps,
  lineInfo,
  truncated = false,
  traceError = null,
  stepIndex,
  playing,
  speed,
  onTogglePlay,
  onStepForward,
  onStepBackward,
  onJumpFirst,
  onJumpLast,
  onSeek,
  onSpeedChange,
  kind,
  laneLabels,
  output,
  stopped,
}: UserExecutionSnapshotProps) {
  const safeIdx = Math.max(0, Math.min(stepIndex, Math.max(0, steps.length - 1)))
  const currentStep = steps[safeIdx]
  const prevStep = safeIdx > 0 ? steps[safeIdx - 1] : undefined

  const sourceLines = useMemo(() => (code ? code.split('\n') : []), [code])

  const locals = useMemo(() => visibleLocals(currentStep), [currentStep])
  const prevLocals = useMemo(() => visibleLocals(prevStep), [prevStep])
  const changed = useMemo(() => changedNames(prevStep, currentStep), [prevStep, currentStep])

  const entries = Object.entries(locals)
  const activeLine = currentStep?.line ?? 1
  const snippetStart = Math.max(1, activeLine - 2)
  const snippetEnd = Math.min(Math.max(snippetStart, sourceLines.length), activeLine + 2)

  const snippetRows: Array<{ lineNum: number; text: string }> = []
  for (let lineNum = snippetStart; lineNum <= snippetEnd; lineNum += 1) {
    const fromCode = sourceLines[lineNum - 1]
    const fromInfo = lineInfo?.[String(lineNum)]?.text
    snippetRows.push({
      lineNum,
      text: fromCode ?? fromInfo ?? '',
    })
  }

  const nextSpeed = () => {
    const idx = SPEEDS.indexOf(speed)
    onSpeedChange(SPEEDS[(idx + 1) % SPEEDS.length])
  }

  if (!currentStep) {
    return (
      <div className="rounded-xl border border-line bg-panel p-5 text-sm text-muted">
        Run your code to inspect step-by-step variable values here.
      </div>
    )
  }

  const isException = currentStep.event === 'exception'
  const raisedOut = currentStep.event === 'return' ? currentStep.raised : undefined
  const isReturn = currentStep.event === 'return' && !raisedOut
  const hasDomainState = Boolean(currentStep.sql_state || currentStep.df_state)
  const manyLanes = Boolean(laneLabels && Object.keys(laneLabels).length > 1)
  const laneName = currentStep.lane ? laneLabels?.[currentStep.lane] ?? currentStep.lane : null
  const printedSoFar = (output ?? []).filter((o) => o.step <= safeIdx)
  const eventWords: Record<string, string> = {
    call: `called ${currentStep.func}()`,
    line: `ran line ${currentStep.line}`,
    return: raisedOut ? `${currentStep.func}() ended by raising ${raisedOut}` : `${currentStep.func}() returned`,
    exception: `line ${currentStep.line} raised ${currentStep.exception ?? 'an error'}`,
    suspend: `${currentStep.func}() paused at line ${currentStep.line} to wait`,
    resume: `${currentStep.func}() picked up again at line ${currentStep.line}`,
  }
  const changedList = [...changed].slice(0, 3).join(', ')
  const announce = `Step ${safeIdx + 1} of ${steps.length}: ${manyLanes && laneName ? `${laneName} ` : ''}${
    eventWords[currentStep.event] ?? currentStep.event
  }${changedList ? `. Changed: ${changedList}` : ''}.`

  return (
    <div className="flex flex-col gap-3">
      {/* Announce only while stepping by hand; during playback every step would queue a message. */}
      <p className="sr-only" aria-live="polite">
        {playing ? '' : announce}
      </p>
      {/* Truncation or Exception Header Banner */}
      {truncated && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-amber/35 bg-amber/10 px-3.5 py-2.5 text-xs leading-relaxed text-chalk"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
          <span>
            {stopped === 'time'
              ? `The trace stopped at its time limit after ${steps.length} steps, so the end of the run isn't shown. Your test results above are complete.`
              : `The trace stopped at the ${steps.length}-step safety cap, so the end of the run isn't shown. Scrub the steps below to see if a loop is spinning or repeating work.`}
          </span>
        </div>
      )}

      {(isException || traceError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-crimson/40 bg-crimson/10 px-3.5 py-2.5 text-xs leading-relaxed text-chalk"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-crimson" aria-hidden="true" />
          <span>
            {currentStep.exception
              ? `Stopped on line ${currentStep.line}: ${currentStep.exception}`
              : traceError
                ? `${traceError.type}${traceError.line ? ` on line ${traceError.line}` : ''}: ${traceError.message}`
                : 'Execution raised an exception.'}{' '}
            Step back one frame to inspect what each variable held right before the crash.
          </span>
        </div>
      )}

      {/* Playback Controls Card */}
      <div className="rounded-xl border border-line bg-panel p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onJumpFirst}
              disabled={safeIdx <= 0}
              aria-label="Jump to first step"
              className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:text-chalk disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <SkipBack size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStepBackward}
              disabled={safeIdx <= 0}
              aria-label="Previous step"
              className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:text-chalk disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={steps.length <= 1}
              aria-label={playing ? 'Pause trace playback' : 'Play trace playback'}
              className="inline-flex h-11 sm:h-8 items-center gap-1.5 rounded-lg bg-[var(--study-accent)] px-3 text-xs font-semibold text-[var(--study-on-accent)] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={onStepForward}
              disabled={safeIdx >= steps.length - 1}
              aria-label="Next step"
              className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:text-chalk disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onJumpLast}
              disabled={safeIdx >= steps.length - 1}
              aria-label="Jump to last step"
              className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-line bg-panel-2 text-muted hover:text-chalk disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <SkipForward size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={nextSpeed}
              aria-label="Cycle playback speed"
              className="min-h-[44px] sm:min-h-[30px] rounded-md border border-line bg-panel-2 px-2 py-0.5 text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              {speed}x
            </button>
            <span className="tabular-nums text-chalk">
              Step {safeIdx + 1}/{steps.length}
            </span>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, steps.length - 1)}
          value={safeIdx}
          aria-label="Execution step scrubber"
          onChange={(e) => onSeek(Number(e.target.value))}
          className="w-full accent-[var(--study-accent)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
        />
      </div>

      {/* Domain Visual Output if SQL / DataFrame practical */}
      {hasDomainState && (
        <div className="rounded-xl border border-line bg-panel p-3">
          <VisualizerHost
            inline
            kind={kind === 'dataframe_pipeline' ? 'dataframe_pipeline' : 'sql_pipeline'}
            step={currentStep}
            prev={prevStep}
            steps={steps}
            index={safeIdx}
            config={{}}
            code={code}
          />
        </div>
      )}

      {/* Active Executing Line Window */}
      {!hasDomainState && snippetRows.length > 0 && (
        <div className="rounded-xl border border-line bg-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-panel-2 px-3.5 py-2 font-mono text-xs">
            <span className="font-semibold text-chalk">
              {currentStep.func}() · Line {currentStep.line}
              {manyLanes && laneName && <span className="font-normal text-muted"> · {laneName}</span>}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs ${
                isException || raisedOut
                  ? 'bg-crimson/15 text-crimson'
                  : isReturn
                    ? 'bg-emerald/15 text-emerald'
                    : 'bg-panel-3 text-muted'
              }`}
            >
              {isException ? 'exception' : raisedOut ? `raised ${raisedOut}` : isReturn ? 'return' : currentStep.event === 'suspend' ? 'paused' : currentStep.event === 'resume' ? 'resumed' : currentStep.event}
            </span>
          </div>
          <div className="divide-y divide-line/60 font-mono text-xs">
            {snippetRows.map((row) => {
              const isActive = row.lineNum === activeLine
              return (
                <div
                  key={row.lineNum}
                  className={`flex items-baseline gap-3 px-3.5 py-1.5 ${
                    isActive
                      ? isException
                        ? 'bg-crimson/15 text-chalk font-semibold'
                        : 'bg-[var(--study-accent)]/12 text-chalk font-semibold'
                      : 'text-muted'
                  }`}
                >
                  <span className="w-7 shrink-0 text-right tabular-nums text-faint">
                    {row.lineNum}
                  </span>
                  <code className="whitespace-pre-wrap break-all">{row.text || ' '}</code>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Return Value Callout */}
      {isReturn && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald/35 bg-emerald/10 px-3.5 py-2.5 font-mono text-xs">
          <span className="text-muted">Returned from {currentStep.func}()</span>
          <span className="font-semibold text-emerald">
            {formatValue(currentStep.return_value, currentStep.return_heap)}
          </span>
        </div>
      )}

      {/* Printed output so far (trace engine v2) */}
      {printedSoFar.length > 0 && (
        <div className="rounded-xl border border-line bg-panel overflow-hidden">
          <div className="border-b border-line bg-panel-2 px-3.5 py-2 font-mono text-xs font-semibold text-chalk">
            Printed so far
          </div>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all px-3.5 py-2.5 font-mono text-xs text-chalk">
            {printedSoFar.map((o) => o.text).join('')}
          </pre>
        </div>
      )}

      {/* Variables & Memory State Table */}
      <div className="rounded-xl border border-line bg-panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-line bg-panel-2 px-3.5 py-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-chalk">
            Variables in Memory
          </span>
          {currentStep.frames.length > 1 && (
            <span className="font-mono text-xs text-muted tabular-nums">
              Stack depth: {currentStep.frames.length}
            </span>
          )}
        </div>

        {entries.length === 0 ? (
          <div className="px-3.5 py-4 text-xs text-muted">
            No local variables bound at this step yet.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {entries.map(([name, scoped]) => {
              const isChanged = changed.has(name)
              const formatted = formatValue(scoped.value, currentStep.heap)
              const hadPrev = name in prevLocals
              const prevFormatted = hadPrev
                ? formatValue(prevLocals[name].value, prevStep?.heap)
                : null

              return (
                <div
                  key={`${scoped.frameId}:${name}`}
                  className={`flex flex-wrap items-baseline justify-between gap-2 px-3.5 py-2.5 font-mono text-xs ${
                    isChanged ? 'bg-[var(--study-accent)]/[0.07]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-chalk">{name}</span>
                    {currentStep.frames.length > 1 && scoped.func !== currentStep.func && (
                      <span className="rounded bg-panel-2 px-1.5 py-0.5 text-2xs text-faint">
                        {scoped.func}
                      </span>
                    )}
                    {isChanged && (
                      <span className="rounded bg-[var(--study-accent)]/15 px-1.5 py-0.5 text-2xs text-[var(--study-accent)]">
                        {hadPrev ? 'updated' : 'new'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline justify-end gap-2 max-w-full">
                    {isChanged && prevFormatted && prevFormatted !== formatted && (
                      <span className="text-faint line-through break-all">{prevFormatted}</span>
                    )}
                    <span
                      className={`break-all ${
                        isChanged ? 'font-semibold text-emerald' : 'text-chalk'
                      }`}
                    >
                      {formatted}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Call Stack Frames when nested */}
      {currentStep.frames.length > 1 && (
        <div className="rounded-xl border border-line bg-panel px-3.5 py-2.5 space-y-1.5">
          <span className="block font-mono text-2xs uppercase tracking-wider text-faint">
            Active Call Stack (top to bottom)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[...currentStep.frames].reverse().map((frame, i) => (
              <span
                key={frame.id}
                className={`rounded-md border px-2 py-0.5 font-mono text-xs ${
                  i === 0
                    ? 'border-[var(--study-accent)]/40 bg-[var(--study-accent)]/10 text-chalk'
                    : 'border-line bg-panel-2 text-muted'
                }`}
              >
                {frame.func}() L{frame.line}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
