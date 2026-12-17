import { AlertTriangle, ArrowRight, CheckCircle2, Eye, Gauge, XCircle } from 'lucide-react'
import { oursBigO } from '../lib/complexity'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { FunctionSpec, RunResult, ScaleResult, TestCase } from '../api/types'
import { diagnoseRunOutcome } from '../features/workspace/errorDiagnosis'
import { formatArgs } from '../features/workspace/formatters'

interface Props {
  result: RunResult
  tests: TestCase[]
  spec: FunctionSpec
  tracedIndex?: number | null
  onVisualize?: (index: number) => void
  /** Shown after a full pass of the main problem. */
  nextHref?: string
  /** Our solution's time cost (e.g. "O(N) — one pass"), shown next to your estimate. */
  oursTime?: string
  /** What N measures when it isn't the list length ("the amount"). */
  nName?: string | null
  onOpenHints?: () => void
}

export default function RunResults({ result, tests, spec, tracedIndex, onVisualize, nextHref, oursTime, nName, onOpenHints }: Props) {
  const firstFail = result.results.find((r) => !r.passed)?.index ?? 0
  const [open, setOpen] = useState<number>(firstFail)
  const [prevResult, setPrevResult] = useState<RunResult>(result)
  if (prevResult !== result) {
    setPrevResult(result)
    setOpen(firstFail)
  }

  const selectedResult = result.results.find((r) => r.index === open) ?? result.results[0]
  const selectedTest = selectedResult ? tests[selectedResult.index] : undefined
  const diagnosis = diagnoseRunOutcome(result, selectedResult, selectedTest, spec)

  if (result.compile_error) {
    const e = result.compile_error
    return (
      <div className="flex flex-col gap-3">
        {diagnosis && (
          <div
            role="alert"
            className="rounded-xl border border-crimson/40 bg-panel-2 p-3.5 space-y-2 text-xs"
          >
            <div className="flex items-center gap-2 font-mono font-semibold text-crimson">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>{diagnosis.headline}</span>
            </div>
            <div className="space-y-1 leading-relaxed text-chalk">
              <p>
                <span className="font-semibold text-muted">1. What broke: </span>
                {diagnosis.whatBroke}
              </p>
              <p>
                <span className="font-semibold text-muted">2. Where: </span>
                {diagnosis.whereAndData}
              </p>
              <p>
                <span className="font-semibold text-muted">3. Next check: </span>
                {diagnosis.nextCheck}
              </p>
            </div>
          </div>
        )}

        <details className="rounded-lg border border-line bg-void/70 px-3 py-2 text-xs">
          <summary className="cursor-pointer font-mono text-muted hover:text-chalk select-none">
            Show raw compiler output
          </summary>
          <div className="mt-2 font-mono text-xs text-crimson break-all">
            {e.type}
            {e.line ? ` on line ${e.line}` : ''}: {e.message}
          </div>
        </details>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className={`text-sm font-semibold ${result.passed ? 'text-emerald' : 'text-crimson'}`}>
        {result.custom
          ? result.passed
            ? 'Your output matches the reference solution on your input'
            : 'Your output differs from the reference solution on your input'
          : result.passed
            ? `All ${result.total_count} tests passed`
            : `${result.passed_count} of ${result.total_count} tests passed`}
      </div>

      {result.passed && result.scale && (
        <BigTest scale={result.scale} ours={oursTime ? oursBigO(oursTime, spec.kind === 'design') : undefined} nName={nName} />
      )}

      {!result.passed && !result.custom && onOpenHints && (
        <button type="button" onClick={onOpenHints} className="inline-flex min-h-[44px] sm:min-h-[32px] items-center self-start text-xs font-semibold text-[var(--study-accent)] hover:underline">
          Stuck? Open a hint
        </button>
      )}

      {result.passed && !result.custom && nextHref && (
        <Link to={nextHref} className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 self-start text-xs font-semibold text-[var(--study-accent)] hover:underline">
          Next question <ArrowRight size={13} aria-hidden />
        </Link>
      )}

      {diagnosis && !result.passed && (
        <div
          role="alert"
          className={`rounded-xl border bg-panel-2 p-3.5 space-y-2 text-xs ${
            diagnosis.tone === 'crimson' ? 'border-crimson/40' : 'border-amber/40'
          }`}
        >
          <div
            className={`flex items-center gap-2 font-mono font-semibold ${
              diagnosis.tone === 'crimson' ? 'text-crimson' : 'text-amber'
            }`}
          >
            <AlertTriangle size={14} aria-hidden="true" />
            <span>{diagnosis.headline}</span>
          </div>
          <div className="space-y-1 leading-relaxed text-chalk">
            <p>
              <span className="font-semibold text-muted">1. What happened: </span>
              {diagnosis.whatBroke}
            </p>
            <p>
              <span className="font-semibold text-muted">2. Where: </span>
              {diagnosis.whereAndData}
            </p>
            <p>
              <span className="font-semibold text-muted">3. Next check: </span>
              {diagnosis.nextCheck}
            </p>
          </div>
        </div>
      )}

      {result.results.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {result.results.map((r) => (
            <button
              key={r.index}
              type="button"
              onClick={() => setOpen(r.index)}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
                open === r.index ? 'border-chalk/40 bg-panel-2' : 'border-line bg-panel'
              } ${r.passed ? 'text-emerald' : 'text-crimson'}`}
            >
              {r.passed ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
              {result.custom ? 'Custom' : `Test ${r.index + 1}`}
            </button>
          ))}
        </div>
      )}

      {selectedResult && (
        <div className="rounded-lg border border-line bg-ink/60 p-3 font-mono text-xs space-y-1">
          {selectedTest?.note && <div className="mb-1.5 font-sans text-muted">{selectedTest.note}</div>}
          <Row label="Input" value={formatArgs(selectedTest?.args, spec)} />
          <Row label="Expected" value={JSON.stringify(selectedResult.expected)} />
          {selectedResult.error ? (
            <>
              <Row
                label="Error"
                value={selectedResult.error.type}
                tone="text-crimson"
              />
              <details className="pt-1.5 font-sans">
                <summary className="cursor-pointer text-xs text-muted hover:text-chalk select-none">
                  Show raw error message
                </summary>
                <div className="mt-1.5 rounded border border-line bg-void/80 p-2 font-mono text-xs text-crimson break-all">
                  {selectedResult.error.type}
                  {selectedResult.error.line ? ` (line ${selectedResult.error.line})` : ''}:{' '}
                  {selectedResult.error.message}
                </div>
              </details>
            </>
          ) : (
            <Row
              label="Output"
              value={JSON.stringify(selectedResult.actual)}
              tone={selectedResult.passed ? 'text-emerald' : 'text-crimson'}
            />
          )}
          {selectedResult.stdout && (
            <Row label="Printed" value={selectedResult.stdout.trimEnd()} tone="text-muted" />
          )}
          {onVisualize && !result.custom && (
            <button
              type="button"
              onClick={() => onVisualize(selectedResult.index)}
              disabled={tracedIndex === selectedResult.index}
              className="mt-2 inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 font-sans text-xs text-[var(--study-accent)] hover:underline disabled:text-faint disabled:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
            >
              <Eye size={13} />
              {tracedIndex === selectedResult.index
                ? 'Shown in Execution Trace'
                : 'Trace this test case on left'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

const fmtMs = (ms: number | null) => (ms === null ? '' : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.max(1, Math.round(ms))} ms`)
const fmtInt = (n: number) => n.toLocaleString('en-US')

/** The big generated input and the estimated growth of the user's code (D3). */
function BigTest({ scale, ours, nName }: { scale: ScaleResult; ours?: string; nName?: string | null }) {
  const est = scale.estimate
  const verdict = scale.error
    ? { tone: 'text-crimson', text: scale.error }
    : scale.too_slow
      ? { tone: 'text-amber', text: `Correct, but too slow. We stopped it after ${fmtMs(scale.limit_ms)}; our solution took ${fmtMs(scale.reference_ms)}. LeetCode would say Time Limit Exceeded.` }
      : { tone: 'text-emerald', text: `Correct and fast enough: ${fmtMs(scale.runtime_ms)} (ours: ${fmtMs(scale.reference_ms)}).` }
  const usable = est ? est.steps.filter((s): s is number => s !== null) : []
  const growth = usable.length >= 2 ? usable[usable.length - 1] / usable[usable.length - 2] : null
  return (
    <section aria-label="Big test" className="border-y border-line py-2.5 text-xs leading-relaxed space-y-1.5">
      <p className="flex items-center gap-1.5 font-semibold text-chalk">
        <Gauge size={13} aria-hidden /> Big test <span className="font-mono font-normal text-muted">N = {fmtInt(scale.n)}{nName ? ` (${nName})` : ''}</span>
      </p>
      <p className={verdict.tone}>{verdict.text}</p>
      {est && (
        <div className="space-y-1 text-chalk">
          <p>
            <span className="text-muted">Your code, estimated: </span>
            <span className="font-mono font-semibold">{est.label.startsWith('too many') ? 'too many steps to count' : `O(${est.label})`}</span>
            {ours && <><span className="text-muted"> · ours: </span><span className="font-mono">{ours}</span></>}
          </p>
          <p className="text-muted">
            {growth !== null
              ? <>We ran it on {fmtInt(est.sizes[0])}, {fmtInt(est.sizes[1])}{est.sizes[2] ? `, ${fmtInt(est.sizes[2])}` : ''}… items and counted the lines it ran. Each time N doubled, the count went up about ×{growth >= 10 ? Math.round(growth) : growth.toFixed(1)}.</>
              : <>Even at {fmtInt(est.sizes[0] ?? 0)} items it ran over a million lines, so it grows very fast.</>}
            {est.raised && est.notes[0] && (
              <> The line count can’t see work inside built-in calls: line {est.notes[0].line}, {est.notes[0].text}. The slow big test confirms it.</>
            )}
          </p>
          {est.maybe && est.notes[0] && (
            <p className="text-amber">Could be O({est.maybe}): line {est.notes[0].line}, {est.notes[0].text}.</p>
          )}
        </div>
      )}
    </section>
  )
}

function Row({ label, value, tone = 'text-chalk' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-2 py-0.5">
      <span className="font-sans text-muted">{label}</span>
      <span className={`whitespace-pre-wrap break-all ${tone}`}>{value}</span>
    </div>
  )
}
