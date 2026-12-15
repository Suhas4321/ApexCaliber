import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { dataSystemsApi } from '../../api/dataSystems'
import type { DsPattern, DsPatternSummary } from '../../api/dataSystemsTypes'
import { ErrorNote, Skeleton } from '../ui'
import LessonChip from './LessonChip'
import { MASTERY_LABEL, masteryRank, plural } from './model'

function Row({ p, n }: { p: DsPatternSummary; n: number }) {
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<DsPattern | null>(null)
  const [error, setError] = useState<string | null>(null)
  const l = masteryRank(p.mastery)
  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && !detail) dataSystemsApi.pattern(p.id).then(setDetail, (e) => setError(e instanceof Error ? e.message : 'Could not load this pattern'))
  }
  return (
    <div className="dsx-pat" data-open={open}>
      <button type="button" className="dsx-pat__head" aria-expanded={open} onClick={toggle}>
        <span className="num ds-num" aria-hidden>{String(n).padStart(2, '0')}</span>
        <span className="min-w-0">
          <span className="font-[550]">{p.name}</span>
          <span className="dsx-pri">{p.priority === 'core' ? 'Core' : 'Important'}</span>
          <span className="block prep-faint mt-0.5 ds-num">{plural(p.lesson_count, 'lesson')} · {p.mastered_count} mastered</span>
        </span>
        <span className="dsx-lv" aria-hidden>{[1, 2, 3, 4].map((d) => <i key={d} data-on={d <= l} />)}</span>
        <span className="dsx-lvl" data-none={l === 0}>{MASTERY_LABEL[l]}</span>
        <ChevronDown size={16} aria-hidden className="dsx-chev" />
      </button>
      {open && (
        <div className="dsx-pat__body">
          {error ? <ErrorNote message={error} /> : !detail ? <Skeleton className="h-9 rounded-[var(--ds-radius-s)]" /> : (
            <>
              <div className="dsx-chips dsx-chips--flow">{detail.lessons.map((x) => <LessonChip key={x.id} lesson={x} />)}</div>
              <p className="prep-faint mt-2">Lessons in learning order.{detail.drills.length ? ` Drill labs: ${detail.drills.length}.` : ''}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

export default function PatternView({ patterns }: { patterns: DsPatternSummary[] }) {
  const sorted = [...patterns].sort((a, b) => a.order - b.order)
  return (
    <section aria-labelledby="dsx-pat-h" className="dsx-list">
      <h2 id="dsx-pat-h" className="prep-h2">Patterns: the ideas behind data systems</h2>
      <p className="prep-lede">Each pattern groups lessons that answer the same kind of question. Open one to see its lessons in order.</p>
      <p className="prep-faint mt-3">Levels: not started, started, practised, spotted, strong.</p>
      <div className="dsx-patlist">{sorted.map((p, i) => <Row key={p.id} p={p} n={i + 1} />)}</div>
    </section>
  )
}
