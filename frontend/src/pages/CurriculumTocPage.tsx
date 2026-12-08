import { ArrowRight, CheckCircle2, ChevronDown, ChevronRight, Circle, LockKeyhole } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { LearningPath } from '../api/learningTypes'
import type { World } from '../api/types'
import { CitadelIcon } from '../components/CitadelIcon'
import { ErrorNote, Skeleton } from '../components/ui'
import InlineCodeText from '../components/ui/InlineCodeText'
import { CITADELS } from '../lib/citadels'
import { HLD_PROBLEMS, LLD_PROBLEMS, SOLID_PLAYBOOK } from '../lib/systemDesignData'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import './StudyPages.css'
import { topicPath } from '../lib/citadels'

type TocFilter = 'all' | 'remaining' | 'completed' | 'dsa' | 'system_design' | 'core_ai'

export default function CurriculumTocPage() {
  const [worlds, setWorlds] = useState<World[] | null>(null)
  const [paths, setPaths] = useState<Record<string, LearningPath>>({})
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<TocFilter>('all')
  const [expandedWorlds, setExpandedWorlds] = useState<Record<number, boolean>>({})
  const sd = useSystemDesignProgress()

  useEffect(() => {
    let active = true
    Promise.all([
      api.worlds(),
      Promise.all(CITADELS.map((c) => api.learningPath(c.id).catch(() => null))),
    ])
      .then(([worldList, pathList]) => {
        if (!active) return
        setWorlds(worldList)
        const map: Record<string, LearningPath> = {}
        for (const p of pathList) {
          if (p) map[p.citadel_id] = p
        }
        setPaths(map)
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Could not load curriculum')
      })
    return () => {
      active = false
    }
  }, [])

  const sdCompletedSet = useMemo(() => new Set(sd.completedIds), [sd.completedIds])

  const totals = useMemo(() => {
    const qTotal = worlds?.reduce((s, w) => s + w.questions.length, 0) ?? 0
    const qDone = worlds?.reduce((s, w) => s + w.solved, 0) ?? 0
    const lList = Object.values(paths).flatMap((p) => p.modules.flatMap((m) => m.lessons))
    const lTotal = lList.length
    const lDone = lList.filter((l) => l.mastered).length
    const allTotal = qTotal + lTotal + sd.total
    const allDone = qDone + lDone + sd.solved
    const pct = allTotal > 0 ? Math.round((allDone / allTotal) * 100) : 0
    return { qTotal, qDone, lTotal, lDone, allTotal, allDone, pct }
  }, [worlds, paths, sd.solved, sd.total])

  if (error) {
    return (
      <div className="study-page">
        <ErrorNote message={error} />
      </div>
    )
  }

  if (!worlds) {
    return (
      <div className="study-page" role="status" aria-label="Loading Table of Contents">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="mt-6 h-80 rounded-xl" />
      </div>
    )
  }

  const toggleWorld = (id: number) =>
    setExpandedWorlds((prev) => ({ ...prev, [id]: !prev[id] }))

  const visibleCitadels = CITADELS.filter((c) => {
    if (filter === 'dsa') return c.id === 'dsa'
    if (filter === 'system_design') return false
    if (filter === 'core_ai') return c.id !== 'dsa'
    return true
  })

  const showSystemDesign = filter === 'all' || filter === 'remaining' || filter === 'completed' || filter === 'system_design'

  const sdGroups = [
    {
      name: '1. OOP & SOLID Principles',
      items: SOLID_PLAYBOOK.map((s) => ({
        id: `solid-${s.letter}`,
        label: s.name,
        done: sdCompletedSet.has(`solid-${s.letter}`),
      })),
    },
    {
      name: '2. Low-Level Design (LLD & Machine Coding)',
      items: LLD_PROBLEMS.map((l) => ({
        id: l.id,
        label: l.title.replace(/^\d+\.\s*/, ''),
        done: sdCompletedSet.has(l.id),
      })),
    },
    {
      name: '3. Distributed System Design (HLD)',
      items: HLD_PROBLEMS.map((h) => ({
        id: h.id,
        label: h.title.replace(/^\d+\.\s*/, ''),
        done: sdCompletedSet.has(h.id),
      })),
    },
  ]

  return (
    <div className="study-page space-y-8">
      <header className="study-heading !max-w-none flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="study-eyebrow">Master Table of Contents</span>
          <h1>Full Curriculum Index</h1>
          <p>
            Every lesson, coding world, and System Design topic in one place—see what you have covered and what remains.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-panel px-4 py-3 text-right">
          <div className="font-mono text-xs text-muted">OVERALL COVERAGE</div>
          <div className="font-plate text-xl font-bold text-chalk">
            {totals.allDone} / {totals.allTotal}{' '}
            <span className="text-sm font-mono text-[var(--study-accent)]">({totals.pct}%)</span>
          </div>
          <div className="mt-1 text-xs text-muted">
            {totals.allTotal - totals.allDone} items remaining
          </div>
        </div>
      </header>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter curriculum table of contents">
        {(
          [
            { id: 'all', label: 'All Tracks' },
            { id: 'remaining', label: 'Remaining Only' },
            { id: 'completed', label: 'Completed' },
            { id: 'dsa', label: 'Python & DSA' },
            { id: 'system_design', label: 'System Design' },
            { id: 'core_ai', label: 'Core CS, Backend & AI' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            aria-pressed={filter === tab.id}
            className={`min-h-[40px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)] ${
              filter === tab.id
                ? 'border-[var(--study-accent)] bg-[var(--study-accent)] text-[var(--study-on-accent)]'
                : 'border-line bg-panel text-muted hover:bg-panel-2 hover:text-chalk'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 7 Citadels */}
      <div className="space-y-6">
        {visibleCitadels.map((citadel) => {
          const citWorlds = worlds.filter((w) => citadel.worldIds.includes(w.id))
          const path = paths[citadel.id]
          const lessons = path?.modules.flatMap((m) => m.lessons) ?? []

          const filteredWorlds = citWorlds.filter((w) => {
            if (filter === 'remaining') return w.solved < w.questions.length
            if (filter === 'completed') return w.questions.length > 0 && w.solved >= w.questions.length
            return true
          })

          const filteredLessons = lessons.filter((l) => {
            if (filter === 'remaining') return !l.mastered
            if (filter === 'completed') return l.mastered
            return true
          })

          if (filteredWorlds.length === 0 && filteredLessons.length === 0) return null

          const citTotal = citWorlds.reduce((s, w) => s + w.questions.length, 0) + lessons.length
          const citDone = citWorlds.reduce((s, w) => s + w.solved, 0) + lessons.filter((l) => l.mastered).length
          const citPct = citTotal > 0 ? Math.round((citDone / citTotal) * 100) : 0

          return (
            <section
              key={citadel.id}
              className="rounded-xl border border-line bg-panel overflow-hidden"
              aria-labelledby={`toc-citadel-${citadel.id}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-panel-2 px-5 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="study-path-icon shrink-0">
                    <CitadelIcon id={citadel.id} size={18} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-mono text-xs text-faint">CITADEL {citadel.numeral}</div>
                    <h2 id={`toc-citadel-${citadel.id}`} className="font-plate text-lg font-semibold text-chalk truncate">
                      {citadel.name}
                    </h2>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs font-semibold text-chalk">
                    {citDone}/{citTotal} ({citPct}%)
                  </span>
                  <Link
                    to={`/tracks/${citadel.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--study-accent)] hover:underline"
                  >
                    Open track <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-line">
                {/* Concept Lessons */}
                {filteredLessons.length > 0 && (
                  <div className="px-5 py-4 space-y-2.5">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                      Concept Lessons ({filteredLessons.length})
                    </div>
                    <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredLessons.map((lesson) => (
                        <Link
                          key={lesson.id}
                          to={`/lesson/${lesson.id}`}
                          state={{ citadelId: citadel.id }}
                          className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-lg border border-line bg-panel-2/50 px-3 py-2 text-xs transition-colors hover:border-[var(--study-accent)]/40 hover:bg-panel-2"
                        >
                          {lesson.mastered ? (
                            <CheckCircle2 size={14} className="shrink-0 text-emerald" aria-hidden="true" />
                          ) : lesson.ready ? (
                            <Circle size={14} className="shrink-0 text-[var(--study-accent)]" aria-hidden="true" />
                          ) : (
                            <LockKeyhole size={14} className="shrink-0 text-faint" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1 truncate font-medium text-chalk">
                            <InlineCodeText text={lesson.title} />
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* Coding Worlds */}
                {filteredWorlds.map((world) => {
                  const isExpanded = Boolean(expandedWorlds[world.id])
                  const wDone = world.solved >= world.questions.length && world.questions.length > 0
                  const visibleQuestions = world.questions.filter((q) => {
                    if (filter === 'remaining') return q.progress.status !== 'solved'
                    if (filter === 'completed') return q.progress.status === 'solved'
                    return true
                  })
                  return (
                    <div key={world.id} className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleWorld(world.id)}
                          aria-expanded={isExpanded}
                          className="flex items-center gap-2 text-left text-sm font-semibold text-chalk hover:text-[var(--study-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
                        >
                          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          {wDone ? (
                            <CheckCircle2 size={15} className="text-emerald shrink-0" aria-hidden="true" />
                          ) : (
                            <Circle size={15} className="text-faint shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            W{String(world.id).padStart(2, '0')} · {world.name}
                          </span>
                        </button>

                        <div className="flex items-center gap-3 text-xs font-mono">
                          <span className="text-muted">
                            {world.solved}/{world.questions.length} solved
                          </span>
                          <Link
                            to={topicPath(world.id)}
                            className="text-[var(--study-accent)] hover:underline"
                          >
                            Open topic →
                          </Link>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 grid gap-1.5 pl-6 sm:grid-cols-2 lg:grid-cols-3">
                          {visibleQuestions.map((q) => {
                            const solved = q.progress.status === 'solved'
                            return (
                              <Link
                                key={q.slug}
                                to={`/practice/${q.slug}`}
                                className="flex items-center justify-between gap-2 rounded-md border border-line bg-panel-2/40 px-2.5 py-1.5 text-xs hover:border-[var(--study-accent)]/40 hover:bg-panel-2"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  {solved ? (
                                    <CheckCircle2 size={13} className="shrink-0 text-emerald" />
                                  ) : (
                                    <Circle size={13} className="shrink-0 text-faint" />
                                  )}
                                  <span className="truncate text-chalk">{q.title}</span>
                                </span>
                                <span className="shrink-0 font-mono text-xs text-muted">{q.difficulty}</span>
                              </Link>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}

        {/* System Design TOC */}
        {showSystemDesign && (() => {
          const visibleSdGroups = sdGroups
            .map((group) => ({
              ...group,
              visible: group.items.filter((item) => {
                if (filter === 'remaining') return !item.done
                if (filter === 'completed') return item.done
                return true
              }),
            }))
            .filter((group) => group.visible.length > 0)

          if (visibleSdGroups.length === 0) return null

          return (
            <section className="rounded-xl border border-line bg-panel overflow-hidden" aria-labelledby="toc-sd">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-panel-2 px-5 py-4">
                <div>
                  <div className="font-mono text-xs text-faint">TRACK VIII</div>
                  <h2 id="toc-sd" className="font-plate text-lg font-semibold text-chalk">
                    System Design (SOLID · LLD · HLD)
                  </h2>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs font-semibold text-chalk">
                    {sd.solved}/{sd.total} ({sd.pct}%)
                  </span>
                  <Link to="/tracks/system-design" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--study-accent)] hover:underline">
                    Open studio <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-line">
                {visibleSdGroups.map((group) => (
                  <div key={group.name} className="px-5 py-4 space-y-2.5">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-muted">
                      {group.name}
                    </div>
                    <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {group.visible.map((item) => (
                        <Link
                          key={item.id}
                          to="/tracks/system-design"
                          className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-lg border border-line bg-panel-2/50 px-3 py-2 text-xs transition-colors hover:border-[var(--study-accent)]/40 hover:bg-panel-2"
                        >
                          {item.done ? (
                            <CheckCircle2 size={14} className="shrink-0 text-emerald" aria-hidden="true" />
                          ) : (
                            <Circle size={14} className="shrink-0 text-faint" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1 truncate font-medium text-chalk">{item.label}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )
        })()}
      </div>
    </div>
  )
}
