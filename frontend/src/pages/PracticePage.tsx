import { Search } from 'lucide-react'
import { useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { QuestionSummary, Status } from '../api/types'
import LessonRow, { type LessonRowData } from '../components/learn/LessonRow'
import { ErrorNote, Skeleton } from '../components/ui'
import { CITADELS, topicPath } from '../lib/citadels'
import { questUrl } from '../lib/journey'
import { useTrackProgress } from '../lib/useTrackProgress'
import DifficultyTag from '../components/learn/DifficultyTag'
import TopicLessons from '../components/learn/TopicLessons'
import { useDsaTopicLessons } from '../lib/lessonTags'

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const
const STATUSES: [Status, string][] = [['new', 'Not started'], ['in_progress', 'In progress'], ['review_due', 'Review due'], ['solved', 'Solved']]
const topicName = (name: string) => name.replace(/ — .*/, '')

// Our own questions carry internal numbers from 9000 up; only lower numbers are real LeetCode problems.
const leetcode = (q: QuestionSummary) => (q.lc > 0 && q.lc < 9000 ? String(q.lc) : '')

function row(q: QuestionSummary): LessonRowData {
  const s = q.progress.status
  return {
    key: q.slug,
    title: q.title,
    summary: [leetcode(q) && `LeetCode ${leetcode(q)}`, ...q.patterns.slice(0, 2)].filter(Boolean).join(' · '),
    state: s === 'solved' ? 'done' : s === 'review_due' || s === 'in_progress' ? 'current' : 'next',
    note: s === 'review_due' ? 'Review due' : 'In progress',
    to: questUrl(q),
    tag: <DifficultyTag difficulty={q.difficulty} />,
  }
}

/**
 * Every practice question in one place (UI-3), grouped by track and topic. Filters are native
 * controls and live in the URL, so Back and shared links keep the same view.
 */
export default function PracticePage() {
  const [params, setParams] = useSearchParams()
  const { worlds, error } = useTrackProgress()
  const searchBox = useRef<HTMLInputElement>(null)
  const { topics: dsaLessons, reload: reloadDsaLessons } = useDsaTopicLessons()
  const track = params.get('track') ?? ''
  const difficulty = params.get('difficulty') ?? ''
  const status = params.get('status') ?? ''
  const q = params.get('q') ?? ''

  // replace: typing and picking filters should not fill the Back history.
  const set = (key: string, value: string) => setParams((p) => { if (value) p.set(key, value); else p.delete(key); return p }, { replace: true, preventScrollReset: true })

  if (error) return <div className="mx-auto max-w-[980px] px-[var(--shell-px)] py-10"><ErrorNote message={error} /></div>
  if (!worlds) return (
    <div className="mx-auto max-w-[980px] px-[var(--shell-px)] pb-16" role="status" aria-label="Loading practice">
      <Skeleton className="mt-10 h-10 w-64 rounded-md" />
      <Skeleton className="mt-8 h-10 rounded-[var(--ds-radius-s)]" />
      <div className="mt-10 grid gap-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 rounded-[var(--ds-radius-s)]" />)}</div>
    </div>
  )

  const needle = q.trim().toLowerCase()
  const matches = (x: QuestionSummary, topic: string) =>
    (!difficulty || x.difficulty === difficulty) &&
    (!status || x.progress.status === status) &&
    (!needle || [x.title, topic, leetcode(x), ...x.patterns].some((t) => t.toLowerCase().includes(needle)))

  const groups = CITADELS.filter((c) => !track || c.id === track).map((c) => ({
    citadel: c,
    topics: c.worldIds.flatMap((id) => {
      const w = worlds.find((x) => x.id === id)
      if (!w) return []
      const questions = w.questions.filter((x) => matches(x, w.name))
      return questions.length ? [{ world: w, questions }] : []
    }),
  })).filter((g) => g.topics.length)

  const all = worlds.filter((w) => CITADELS.some((c) => c.worldIds.includes(w.id))).reduce((n, w) => n + w.questions.length, 0)
  const shown = groups.reduce((n, g) => n + g.topics.reduce((m, t) => m + t.questions.length, 0), 0)
  const filtered = Boolean(track || difficulty || status || q)

  return (
    <div className="mx-auto max-w-[980px] px-[var(--shell-px)] pb-16">
      <div className="pt-8 sm:pt-10 max-w-[60ch]">
        <h1 className="ds-display text-[32px] sm:text-[38px] leading-[1.1] font-[650]">Practice</h1>
        <p className="mt-2.5 text-[16.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}>Every practice question, grouped by track and topic.</p>
      </div>

      <form role="search" className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]" onSubmit={(e) => e.preventDefault()}>
        <label className="grid gap-1.5 text-[13.5px] font-[600] col-span-2 lg:col-span-1">
          Search
          <span className="relative">
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ds-text-3)' }} />
            <input ref={searchBox} type="search" className="ds-input pl-9" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Title, pattern or LeetCode number" />
          </span>
        </label>
        <label className="grid gap-1.5 text-[13.5px] font-[600] col-span-2 lg:col-span-1">
          Track
          <select className="ds-input" value={track} onChange={(e) => set('track', e.target.value)}>
            <option value="">All tracks</option>
            {CITADELS.filter((c) => c.worldIds.length).map((c) => <option key={c.id} value={c.id}>{c.shortName}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-[13.5px] font-[600]">
          Difficulty
          <select className="ds-input" value={difficulty} onChange={(e) => set('difficulty', e.target.value)}>
            <option value="">Any difficulty</option>
            {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-[13.5px] font-[600]">
          Status
          <select className="ds-input" value={status} onChange={(e) => set('status', e.target.value)}>
            <option value="">Any status</option>
            {STATUSES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
        <span className="ds-num" aria-live="polite">{filtered ? `${shown} of ${all} questions` : `${all} questions`}</span>
        {filtered && <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" // The button disappears once cleared, so focus moves to the search box.
          onClick={() => { setParams({}, { replace: true }); searchBox.current?.focus() }}>Clear filters</button>}
      </div>

      {groups.length === 0 && (
        <p className="mt-12 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>No questions match these filters. Try fewer filters or a shorter search.</p>
      )}

      {groups.map(({ citadel, topics }) => (
        <section key={citadel.id} className="mt-12" aria-labelledby={`track-${citadel.id}`}>
          <h2 id={`track-${citadel.id}`} className="ds-display text-[22px] font-[650]">{citadel.shortName}</h2>
          {topics.map(({ world, questions }) => (
            <div key={world.id} className="mt-6">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
                <h3 className="text-[16px] font-[650]"><Link to={topicPath(world.id)} className="max-sm:inline-flex max-sm:min-h-11 max-sm:items-center underline-offset-4 hover:underline" style={{ color: 'var(--ds-text)' }}>{topicName(world.name)}</Link></h3>
                <span className="ds-num text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>{world.solved} of {world.total} solved</span>
              </div>
              {citadel.id === 'dsa' && <TopicLessons topic={topicName(world.name)} lessons={dsaLessons[String(world.id)] ?? []} onChanged={reloadDsaLessons} />}
              <ol className="ds-index ds-index--dense">{questions.map((x, i) => <LessonRow key={x.slug} n={i + 1} lesson={row(x)} />)}</ol>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
