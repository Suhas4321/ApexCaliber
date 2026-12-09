import { Lock } from 'lucide-react'
import { useState } from 'react'
import type { LadderRung, QuestionContent } from '../../api/types'
import InlineCodeText from '../ui/InlineCodeText'
import { oursBigO } from '../../lib/complexity'

interface Props {
  content: QuestionContent
  solved: boolean
  /** Two failed runs (or more): the answers may be opened early, after a warning. */
  canOpenEarly: boolean
  /** The estimate from your last passing run of the main problem, e.g. "N²". */
  yourEstimate?: string | null
}

/** Content writes powers as `2^N` or `N^(T/M + 1)`; show them as superscripts, like the estimate does. */
function Complexity({ text }: { text: string }) {
  const parts = text.split(/\^(\([^)]*\)|[A-Za-z0-9]+)/)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <sup key={i}>{part.replace(/^\((.*)\)$/, '$1')}</sup> : part,
      )}
    </>
  )
}

function rungCode(rung: LadderRung, content: QuestionContent): string {
  if (rung.same_as === 'solution') return content.solution.code
  if (rung.same_as === 'brute_force') return content.solution.brute_force_code
  return rung.code?.python ?? ''
}

/** D4: every way to solve it, simple to best, unlocked after a pass (or by choice after two tries). */
export default function SolutionLadder({ content, solved, canOpenEarly, yourEstimate }: Props) {
  const [openedEarly, setOpenedEarly] = useState(false)
  const ladder = content.ladder ?? []
  const open = solved || openedEarly

  if (!open) {
    return (
      <div className="px-5 py-8 sm:px-6 text-sm leading-relaxed">
        <p className="flex items-center gap-2 font-semibold text-chalk">
          <Lock size={14} aria-hidden /> {ladder.length} ways to solve it, simple to best
        </p>
        {canOpenEarly ? (
          <>
            <p className="mt-2 max-w-[52ch] text-muted">
              Reading an answer before you solve it makes the problem harder to remember next time. A hint on the Problem tab
              keeps the struggle that makes it stick.
            </p>
            <button type="button" className="ds-btn ds-btn--secondary ds-btn--s mt-4" onClick={() => setOpenedEarly(true)}>
              Show the solutions anyway
            </button>
          </>
        ) : (
          <p className="mt-2 max-w-[52ch] text-muted">They open when your code passes. After two tries you can open them early.</p>
        )}
      </div>
    )
  }

  return (
    <div className="px-5 py-6 sm:px-6 space-y-6">
      {yourEstimate && (
        <p className="border-b border-line pb-4 text-sm">
          <span className="text-muted">Your solution (estimated): </span>
          <span className="font-mono font-semibold text-chalk">{yourEstimate.startsWith('too many') ? 'too many steps to count' : `O(${yourEstimate})`}</span>
          <span className="text-muted"> · ours: </span>
          <span className="font-mono font-semibold text-chalk"><Complexity text={oursBigO(content.solution.time, content.function.kind === 'design')} /></span>
        </p>
      )}
      <ol className="space-y-6">
        {ladder.map((rung, i) => (
          <li key={rung.name} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
            <span className="ds-num pt-0.5 font-mono text-xs text-muted" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-chalk">
                {rung.name}
                {rung.same_as === 'solution' && <span className="ml-2 text-xs font-normal text-[var(--study-accent)]">our main solution</span>}
              </h3>
              <p className="mt-0.5 font-mono text-xs text-muted">
                time <Complexity text={rung.time} /> · space <Complexity text={rung.space} />
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-chalk"><InlineCodeText text={rung.idea} /></p>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-medium text-[var(--study-accent)] select-none">Show code</summary>
                <pre data-zone="night" className="mt-2 overflow-x-auto rounded-md border border-line bg-void p-3 font-mono text-xs leading-relaxed text-chalk">
                  {rungCode(rung, content)}
                </pre>
              </details>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
