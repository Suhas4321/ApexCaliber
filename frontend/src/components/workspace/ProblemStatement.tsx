import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { QuestionContent } from '../../api/types'
import { ConstraintPill } from '../ui/ConstraintPopover'

type MdNode = { type: string; value?: string; children?: MdNode[]; data?: { hName?: string } }

/** remark plugin: wraps trigger keywords in <mark> so they stand out in the clean statement. */
function highlightTriggers(keywords: string[]) {
  const escaped = keywords.filter(Boolean).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = escaped.length ? new RegExp(`(${escaped.join('|')})`, 'gi') : null
  const walk = (node: MdNode) => {
    if (!re || !node.children) return
    const next: MdNode[] = []
    for (const child of node.children) {
      if (child.type === 'text' && child.value) {
        child.value.split(re).forEach((part, i) => {
          if (!part) return
          next.push(
            i % 2 === 1
              ? { type: 'mark', data: { hName: 'mark' }, children: [{ type: 'text', value: part }] }
              : { type: 'text', value: part },
          )
        })
      } else {
        if (child.type !== 'inlineCode' && child.type !== 'code') walk(child)
        next.push(child)
      }
    }
    node.children = next
  }
  return () => (tree: MdNode) => walk(tree)
}

export default function ProblemStatement({ content }: { content: QuestionContent }) {
  const st = content.statement
  const [mode, setMode] = useState<'clean' | 'story'>(st.clean ? 'clean' : 'story')
  const plugins = useMemo(() => [remarkGfm, highlightTriggers(st.trigger_keywords)], [st.trigger_keywords])

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-5 border-b border-line text-xs" role="tablist">
        {(
          [
            ['story', 'Story'],
            ['clean', 'Plain'],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`min-h-[44px] sm:min-h-[36px] border-b-2 -mb-px pb-2 pt-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              mode === m
                ? 'border-[var(--study-accent)] text-chalk font-semibold'
                : 'border-transparent text-muted hover:text-chalk'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div>
        <div className="prose-forge">
          {mode === 'story' ? (
            <>
              <span className="ds-badge not-prose mb-3">Illustrative scenario</span>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{st.oa_story}</ReactMarkdown>
            </>
          ) : (
            <ReactMarkdown remarkPlugins={plugins}>{st.clean}</ReactMarkdown>
          )}
        </div>
      </div>

      <div className="border-t border-line pt-4 space-y-2.5">
        <div className="font-mono text-xs uppercase tracking-wider text-faint">Examples</div>
        <dl className="divide-y divide-line border-t border-b border-line font-mono text-xs">
          {st.examples.map((ex, i) => (
            <div key={i} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[44px_1fr] sm:gap-3 overflow-x-auto">
              <dt className="text-faint pt-0.5">Ex {i + 1}</dt>
              <dd className="space-y-1 min-w-0">
                <div className="break-words">
                  <span className="text-faint">Input: </span>
                  <span className="text-chalk">{ex.input}</span>
                </div>
                <div className="break-words">
                  <span className="text-faint">Output: </span>
                  <span className="font-semibold text-[var(--study-accent)]">{ex.output}</span>
                </div>
                {ex.explanation && (
                  <div className="font-sans text-xs text-muted pt-0.5 leading-relaxed">
                    {ex.explanation}
                  </div>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-2">
        <div className="font-mono text-xs uppercase tracking-wider text-faint">Constraints</div>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 list-none p-0">
          {st.constraints.map((c, idx) => (
            <li key={c}>
              <ConstraintPill
                constraint={c}
                complexityStory={content.complexity_story}
                constraintIndex={idx}
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
