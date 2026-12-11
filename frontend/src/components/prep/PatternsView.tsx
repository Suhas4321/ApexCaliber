import { ArrowRight, Check, ChevronDown, History, Lightbulb, Shuffle, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { MasteryLevel, PatternSummary, Patterns } from '../../api/prepTypes'
import type { QuestionSummary, ReviewItem } from '../../api/types'
import { ErrorNote, Skeleton } from '../ui'
import './prep.css'

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }
const LEVELS = ['Not started', 'Started', 'Practised', 'Spotted', 'Strong']
const RANK: Record<MasteryLevel, number> = { none: 0, started: 1, practised: 2, spotted: 3, strong: 4 }

/** The server computes the level (WO-03); "Spotted" and "Strong" come from Mixed Review guesses. */
const level = (p: PatternSummary) => RANK[p.level] ?? 0

export default function PatternsView({ patterns, error, questions }: { patterns: Patterns | null; error: string | null; questions: Map<string, QuestionSummary> }) {
  if (error) return <div className="mt-8"><ErrorNote message={error} /></div>
  if (!patterns) return <div className="mt-8 grid gap-3" role="status" aria-label="Loading patterns">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14 rounded-[var(--ds-radius-s)]" />)}</div>

  const sorted = [...patterns.patterns].sort((a, b) => a.order - b.order)
  const core = sorted.filter((p) => p.priority === 'core')
  const more = sorted.filter((p) => p.priority !== 'core')
  const names = new Map(sorted.map((p) => [p.id, p.name]))
  const practised = core.filter((p) => level(p) >= 2).length
  const started = sorted.filter((p) => level(p) >= 1).length

  return (
    <section className="mt-8 prep-stack" aria-labelledby="pat-h">
      <div>
        <h2 id="pat-h" className="prep-h2">Patterns: the ideas behind most problems</h2>
        <p className="prep-lede">Topic is what the data is. Pattern is how you walk through it. Start each pattern with its 3 starter problems, then go from easy to hard.</p>
      </div>
      <PractiseStrip track={patterns.track} started={started} questions={questions} />
      <Link to="/finder" className="prep-well">
        <Lightbulb size={18} aria-hidden className="shrink-0" style={{ color: 'var(--ds-text-2)' }} />
        <span className="grow text-[14px]">Not sure which pattern fits a problem? <span style={{ color: 'var(--ds-text-2)' }}>Answer a few questions and Pattern Finder suggests one.</span></span>
        <ArrowRight size={16} aria-hidden style={{ color: 'var(--ds-text-3)' }} />
      </Link>
      <div className="prep-list">
        <div className="prep-sec" style={{ cursor: 'default' }}>
          <h3 className="grow">Core patterns</h3>
          <span className="prep-faint ds-num">{practised} of {core.length} practised · {core.filter((p) => level(p) >= 3).length} spotted · {core.filter((p) => level(p) >= 4).length} strong</span>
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
        Levels: Started = 1 solved · Practised = the starter problems solved · Spotted = 2 of your last 3 Mixed Review guesses right · Strong = spotted and most of its problems solved.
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
          {p.spotting.last3_total > 0 && <span className="block prep-faint mt-0.5 ds-num">Mixed Review: {p.spotting.last3_correct} of last {p.spotting.last3_total} right</span>}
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

/** Mixed Review entry and the review list, at the top of the Patterns tab. */
function PractiseStrip({ track, started, questions }: { track: string; started: number; questions: Map<string, QuestionSummary> }) {
  const [review, setReview] = useState<{ due: ReviewItem[]; upcoming: ReviewItem[] } | null>(null)
  useEffect(() => {
    let live = true
    api.review().then((r) => live && setReview(r)).catch(() => live && setReview({ due: [], upcoming: [] }))
    return () => { live = false }
  }, [track])
  // /api/review covers every track; keep this track's problems only.
  const due = review ? review.due.filter((i) => questions.has(i.slug)) : null
  const upcoming = review ? review.upcoming.filter((i) => questions.has(i.slug)).length : 0
  const ready = started >= 2
  return (
    <div className="prep-practise">
      <section className="prep-practise__box" aria-labelledby="mr-h">
        <div className="flex items-center gap-2"><Shuffle size={17} aria-hidden style={{ color: 'var(--ds-text-2)' }} /><h3 id="mr-h" className="font-[650]">Mixed Review</h3></div>
        <p className="prep-small mt-1">5 problems, pattern hidden: read each one and name its pattern. It's how "Spotted" is earned.</p>
        {ready ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={`/mixed-review/${track}`} className="ds-btn ds-btn--primary ds-btn--s no-underline">Start a round</Link>
            <Link to={`/mixed-review/${track}?timed=1`} className="ds-btn ds-btn--secondary ds-btn--s no-underline"><Timer size={15} aria-hidden />Timed · 20 min</Link>
          </div>
        ) : <p className="prep-faint mt-3">Opens once you've solved problems from 2 patterns ({started} so far).</p>}
      </section>
      <section className="prep-practise__box" aria-labelledby="rv-h">
        <div className="flex items-center gap-2"><History size={17} aria-hidden style={{ color: 'var(--ds-text-2)' }} /><h3 id="rv-h" className="font-[650]">Due for review</h3>
          {due && due.length > 0 && <span className="prep-badge prep-badge--acc ds-num">{due.length}</span>}</div>
        {!due ? <p className="prep-faint mt-2">Loading…</p>
          : due.length === 0 ? <p className="prep-small mt-1">Nothing due. Solved problems come back here 7 days later{upcoming ? ` (${upcoming} coming up)` : ''}.</p>
            : (
              <ul className="mt-2">
                {due.slice(0, 4).map((i) => (
                  <li key={i.slug} className="prep-drow">
                    <Link to={`/practice/${i.slug}?via=prep`} className="grow min-w-0 truncate font-[550] hover:underline">{i.title}</Link>
                    <span className="prep-faint ds-num shrink-0">{i.overdue_days >= 1 ? `${Math.floor(i.overdue_days)} d late` : 'due today'}</span>
                  </li>
                ))}
                {due.length > 4 && <li className="prep-faint mt-2 ds-num">and {due.length - 4} more</li>}
              </ul>
            )}
      </section>
    </div>
  )
}
