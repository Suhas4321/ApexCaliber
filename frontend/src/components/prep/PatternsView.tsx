import { ArrowRight, Check, ChevronDown, Lightbulb } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { PatternSummary, Patterns } from '../../api/prepTypes'
import type { QuestionSummary } from '../../api/types'
import { ErrorNote, Skeleton } from '../ui'
import './prep.css'

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }
const LEVELS = ['Not started', 'Started', 'Practised', 'Spotted', 'Strong']

/**
 * Levels from solves alone: Started = 1 solved, Practised = every starter solved.
 * Spotted and Strong need Mixed Review guesses (WO-03), so no pattern reaches them yet.
 */
const level = (p: PatternSummary) => (p.starters.length > 0 && p.starters_solved >= p.starters.length ? 2 : p.solved > 0 ? 1 : 0)

export default function PatternsView({ patterns, error, questions }: { patterns: Patterns | null; error: string | null; questions: Map<string, QuestionSummary> }) {
  if (error) return <div className="mt-8"><ErrorNote message={error} /></div>
  if (!patterns) return <div className="mt-8 grid gap-3" role="status" aria-label="Loading patterns">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14 rounded-[var(--ds-radius-s)]" />)}</div>

  const sorted = [...patterns.patterns].sort((a, b) => a.order - b.order)
  const core = sorted.filter((p) => p.priority === 'core')
  const more = sorted.filter((p) => p.priority !== 'core')
  const names = new Map(sorted.map((p) => [p.id, p.name]))
  const practised = core.filter((p) => level(p) >= 2).length

  return (
    <section className="mt-8 prep-stack" aria-labelledby="pat-h">
      <div>
        <h2 id="pat-h" className="prep-h2">Patterns: the ideas behind most problems</h2>
        <p className="prep-lede">Topic is what the data is. Pattern is how you walk through it. Start each pattern with its 3 starter problems, then go from easy to hard.</p>
      </div>
      <Link to="/finder" className="prep-well">
        <Lightbulb size={18} aria-hidden className="shrink-0" style={{ color: 'var(--ds-text-2)' }} />
        <span className="grow text-[14px]">Not sure which pattern fits a problem? <span style={{ color: 'var(--ds-text-2)' }}>Answer a few questions and Pattern Finder suggests one.</span></span>
        <ArrowRight size={16} aria-hidden style={{ color: 'var(--ds-text-3)' }} />
      </Link>
      <div className="prep-list">
        <div className="prep-sec" style={{ cursor: 'default' }}>
          <h3 className="grow">Core patterns</h3>
          <span className="prep-faint ds-num">{practised} of {core.length} practised</span>
        </div>
        {core.map((p, i) => <PatternRow key={p.id} p={p} n={i + 1} names={names} questions={questions} />)}
        <details>
          <summary className="prep-sec">
            <h3 className="grow">More patterns · {more.length}</h3>
            <ChevronDown size={18} aria-hidden className="chev" />
          </summary>
          {more.map((p, i) => <PatternRow key={p.id} p={p} n={core.length + i + 1} names={names} questions={questions} />)}
        </details>
      </div>
      <p className="prep-faint">
        A solve counts toward a problem's main pattern only. {patterns.non_pattern.total} problems practise basic building blocks rather than one pattern.
        Levels: Started = 1 solved · Practised = the starter problems solved. Spotted and Strong come from Mixed Review, which arrives in the next update.
      </p>
    </section>
  )
}

function PatternRow({ p, n, names, questions }: { p: PatternSummary; n: number; names: Map<string, string>; questions: Map<string, QuestionSummary> }) {
  const l = level(p)
  const needs = l === 0 && p.requires.length ? `Needs: ${p.requires.map((r) => names.get(r) ?? r).join(', ')}` : null
  // Starters first, then the rest from easy to hard (the API sorts problems by difficulty).
  const slugs = [...p.starters, ...p.problems.filter((s) => !p.starters.includes(s))]
  return (
    <details style={{ borderTop: '1px solid var(--ds-line)' }}>
      <summary className="prep-prow">
        <span className="num" aria-hidden>{String(n).padStart(2, '0')}</span>
        <span className="min-w-0">
          <span className="font-[550]">{p.name}</span>
          {needs && <span className="block prep-faint mt-0.5">{needs}</span>}
          <span className="sm-meta block prep-faint mt-0.5">{LEVELS[l]} · {p.solved} of {p.total} solved</span>
        </span>
        <span className="prep-dots col" aria-hidden>{[1, 2, 3, 4].map((d) => <i key={d} data-on={d <= l} />)}</span>
        <span className="prep-lvl col" data-none={l === 0}>{LEVELS[l]}</span>
        <span className="col prep-faint ds-num">{p.solved} / {p.total} solved</span>
        <ChevronDown size={16} aria-hidden className="chev" style={{ color: 'var(--ds-text-3)' }} />
      </summary>
      <ul className="prep-plist" aria-label={`${p.name} problems`}>
        {slugs.map((s) => {
          const q = questions.get(s)
          if (!q) return null
          const solved = q.progress.solved
          return (
            <li key={s}>
              <span className="prep-st" data-s={solved ? 'done' : undefined} aria-hidden>{solved && <Check size={13} strokeWidth={3} />}</span>
              <Link to={`/practice/${s}?via=prep`} className="hover:underline">{q.title}{solved && <span className="sr-only">, solved</span>}</Link>
              {p.starters.includes(s) && <span className="prep-badge prep-badge--acc">Starter</span>}
              <span className="diff" style={{ color: TONE[q.difficulty] }}>{q.difficulty}</span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}
