import * as Accordion from '@radix-ui/react-accordion'
import { ArrowRight, Check, ChevronDown, FileText, Lock, Star } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { LearningPath, Level } from '../api/learningTypes'
import type { Patterns, PrepSets } from '../api/prepTypes'
import type { QuestionSummary, World } from '../api/types'
import PatternsView from '../components/prep/PatternsView'
import SetsView from '../components/prep/SetsView'
import { PathPicker, TRACK_VIEWS, TrackTabs, savePath, savedPath, type TrackView } from '../components/prep/TrackTabs'
import { displayTitle } from '../components/learn/format'
import { useTrackArt } from '../components/learn/useTrackArt'
import { ErrorNote, Skeleton } from '../components/ui'
import { hostedAuthEnabled } from '../lib/auth'
import { safeReturnPath } from '../lib/authNavigation'
import { CITADELS, STUDIO_TRACKS, type Citadel } from '../lib/citadels'
import { useGrimoire } from '../lib/grimoire'
import { isFiltered, isLevel, keepLesson, LEVEL_LABEL, LEVELS, minutesText, parsePath, tally, type LessonFilter, type StudyPath } from '../lib/levels'
import { questUrl } from '../lib/journey'
import { useTrackProgress, type TrackProgress } from '../lib/useTrackProgress'

type LessonModule = LearningPath['modules'][number]

/**
 * A track's topics: lesson modules from the learning path first, then the practice topics (the same
 * list the sidebar shows). `key` is what `?module=` names: a lesson module id or a topic number.
 */
type Topic =
  | { kind: 'lessons'; key: string; title: string; sub: string; done: number; total: number; module: LessonModule }
  | { kind: 'practice'; key: string; title: string; sub: string; done: number; total: number; world: World }

const two = (n: number) => String(n).padStart(2, '0')
const topicName = (name: string) => name.replace(/ — .*/, '')
const shell = 'mx-auto max-w-7xl px-[var(--shell-px)]'

/** Order and stage of each track, as on Home; drives the small label above the track heading. */
const TRACK_META: Record<string, { n: number; stage: string }> = {
  dsa: { n: 1, stage: 'Foundations' },
  python_data: { n: 2, stage: 'Foundations' },
  sql_dbms: { n: 3, stage: 'Systems' },
  os_concurrency: { n: 4, stage: 'Systems' },
  backend_apis: { n: 5, stage: 'Backend' },
  computer_networking: { n: 6, stage: 'Systems' },
  infra_messaging: { n: 7, stage: 'Systems' },
  system_design: { n: 8, stage: 'Architecture' },
  ai_resume: { n: 9, stage: 'GenAI' },
  interview_prep: { n: 10, stage: 'Interview' },
}

export default function TrackPage() {
  const { citadelId = '' } = useParams()
  const { tracks, worlds, paths, error } = useTrackProgress()
  const citadel = CITADELS.find((c) => c.id === citadelId)

  if (!citadel) return <div className={`${shell} py-10`}><ErrorNote message="This track could not be found." /></div>
  if (error) return <div className={`${shell} py-10`}><ErrorNote message={error} /></div>
  const track = tracks?.find((t) => t.id === citadel.id)
  if (!track || !worlds || !paths) return <TrackSkeleton />

  const topics: Topic[] = [
    ...(paths[citadel.id]?.modules ?? []).filter((m) => m.lessons.length > 0).map((m): Topic => ({
      kind: 'lessons', key: m.id, title: displayTitle(m.title), sub: m.summary,
      done: m.lessons.filter((l) => l.mastered).length, total: m.lessons.length, module: m,
    })),
    ...citadel.worldIds.flatMap((id): Topic[] => {
      const w = worlds.find((x) => x.id === id)
      return w ? [{ kind: 'practice', key: String(w.id), title: topicName(w.name), sub: w.tagline || w.core_idea, done: w.solved, total: w.questions.length, world: w }] : []
    }),
  ]
  if (!topics.length) return <div className={`${shell} py-10`}><p style={{ color: 'var(--ds-text-2)' }}>Lessons and practice for {citadel.shortName} are being prepared.</p></div>

  // Keyed by track so the open topics start fresh when you switch tracks.
  return <TrackIndex key={citadel.id} citadel={citadel} track={track} topics={topics} />
}

/** The one next thing: an unfinished lesson first (lessons open the track), then the next problem. */
function nextStep(citadelId: string, track: TrackProgress, topics: Topic[]) {
  if (track.next) {
    const lesson = track.next
    const started = track.lessonsDone > 0
    const to = `/tracks/${citadelId}/${lesson.id}${citadelId === 'dsa' ? '?practice=contains-duplicate' : ''}`
    return { label: `${started ? 'Continue' : 'Start'}: ${displayTitle(lesson.title)}`, to, topic: topics.find((t) => t.kind === 'lessons' && t.module.lessons.some((l) => l.id === lesson.id))?.key }
  }
  const qs = topics.flatMap((t) => (t.kind === 'practice' ? t.world.questions.map((q) => ({ q, key: t.key })) : []))
  const pick = qs.find(({ q }) => q.progress.status === 'review_due') ?? qs.find(({ q }) => q.progress.status === 'in_progress') ?? qs.find(({ q }) => !q.progress.solved)
  if (!pick) return null
  return { label: `${pick.q.progress.status === 'new' ? 'Start' : 'Continue'}: ${pick.q.title}`, to: questUrl(pick.q), topic: pick.key }
}

function TrackIndex({ citadel, track, topics }: { citadel: Citadel; track: TrackProgress; topics: Topic[] }) {
  const [params, setParams] = useSearchParams()
  const navType = useNavigationType()
  const { key: locationKey } = useLocation()
  const navigate = useNavigate()
  const art = useTrackArt(citadel.id)
  const asked = params.get('module')
  // Full syllabus is the default; ?path=essentials and ?level= narrow the roadmap (Phase 2).
  const filter: LessonFilter = { path: parsePath(params.get('path')), level: isLevel(params.get('level')) ? params.get('level') as Level : null }
  const filtered = isFiltered(filter)
  const next = nextStep(citadel.id, track, topics)
  const valid = (k: string | null | undefined): k is string => !!k && topics.some((t) => t.key === k)
  const [open, setOpen] = useState<string[]>(() => [valid(asked) ? asked : valid(next?.topic) ? next.topic : topics[0].key])
  const [seen, setSeen] = useState(asked)
  const [seenFilter, setSeenFilter] = useState('full|')
  const [skipping, setSkipping] = useState(false)
  const [skipError, setSkipError] = useState<string | null>(null)

  // A sidebar click while you are here changes ?module=: open that topic too (render-time state sync).
  if (asked !== seen) {
    setSeen(asked)
    if (valid(asked) && !open.includes(asked)) setOpen([...open, asked])
  }

  useEffect(() => {
    // Back/Forward restore their own scroll (AsyncScrollRestoration). The first page load is also a POP
    // (key 'default'), and a shared ?module= link should still land on its topic.
    if (!valid(asked) || (navType === 'POP' && locationKey !== 'default')) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // Wait out the 320ms open animation: until then the page may be too short to reach the topic.
    const timer = window.setTimeout(() => {
      document.getElementById(`topic-${asked}`)?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
    }, reduce ? 0 : 340)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the asked topic changes, not on every render
  }, [asked])

  const skipToPractice = async () => {
    setSkipping(true)
    setSkipError(null)
    try {
      await api.fastTrackPath(citadel.id)
      // B-6: go back to where the learner was headed (?next=), else W01's first question.
      navigate(safeReturnPath(new URLSearchParams(window.location.search).get('next') ?? '/practice/contains-duplicate'))
    } catch (e) {
      setSkipError(e instanceof Error ? e.message : 'Could not skip the foundations')
      setSkipping(false)
    }
  }

  // DSA has three ways in (UI-2): Roadmap, Interview sets, Patterns. The tab lives in ?view=.
  const tabbed = citadel.id === 'dsa'
  const askedView = params.get('view') as TrackView | null
  const urlView = askedView && TRACK_VIEWS.includes(askedView) ? askedView : null
  const anyProgress = track.lessonsDone + track.practiceSolved > 0
  const view: TrackView | null = !tabbed ? 'roadmap' : urlView ?? (asked || filtered ? 'roadmap' : null) ?? savedPath(citadel.id) ?? (anyProgress ? 'roadmap' : null)
  useEffect(() => { if (tabbed && urlView) savePath(citadel.id, urlView) }, [tabbed, urlView, citadel.id])
  const pickPath = (v: TrackView) => { savePath(citadel.id, v); setParams({ view: v }, { replace: true }) }

  const [patterns, setPatterns] = useState<Patterns | null>(null)
  const [patternsError, setPatternsError] = useState<string | null>(null)
  const [prepSets, setPrepSets] = useState<PrepSets | null>(null)
  const [prepError, setPrepError] = useState<string | null>(null)
  useEffect(() => {
    if (!tabbed) return
    let live = true
    api.patterns(citadel.id).then((p) => live && setPatterns(p)).catch((e) => live && setPatternsError(e instanceof Error ? e.message : 'Could not load the patterns'))
    api.prepSets(citadel.id).then((d) => live && setPrepSets(d)).catch((e) => live && setPrepError(e instanceof Error ? e.message : 'Could not load the interview sets'))
    return () => { live = false }
  }, [tabbed, citadel.id])
  const questions = new Map(topics.flatMap((t) => (t.kind === 'practice' ? t.world.questions.map((q) => [q.slug, q] as const) : [])))

  const studio = STUDIO_TRACKS.find((t) => t.id === citadel.id)
  const title = studio?.title ?? citadel.shortName
  const split = title.lastIndexOf(' ')
  const meta = TRACK_META[citadel.id]
  const total = track.lessonsTotal + track.practiceTotal
  const done = track.lessonsDone + track.practiceSolved
  const share = total ? done / total : 0
  // Live one-liners for the mode cards; nothing here is hard-coded.
  const chosenSet = prepSets?.choice ? prepSets.sets.find((s) => s.id === prepSets.choice!.set_id) : null
  const corePatterns = patterns?.patterns.filter((p) => p.priority === 'core').length
  const modeMeta: Partial<Record<TrackView, string>> = {
    roadmap: `${topics.length} topics · ${done}/${total} done`,
    sets: chosenSet ? `${chosenSet.title} · ${chosenSet.solved} of ${chosenSet.items.length} solved` : prepSets ? `${prepSets.sets.length} sets · ${Math.min(...prepSets.sets.map((s) => s.items.length))}–${Math.max(...prepSets.sets.map((s) => s.items.length))} problems` : undefined,
    patterns: patterns ? `${corePatterns} core · ${patterns.patterns.length} in all` : undefined,
  }

  const lessonsAll = topics.flatMap((t) => (t.kind === 'lessons' ? t.module.lessons : []))
  const essentialsCount = lessonsAll.filter((l) => l.fast_track).length
  const levelCounts = Object.fromEntries(LEVELS.map((lv) => [lv, lessonsAll.filter((l) => l.level === lv && (filter.path === 'full' || l.fast_track)).length])) as Record<Level, number>
  const beginnerCount = lessonsAll.filter((l) => l.level === 'beginner').length
  // A filter keeps the lessons that match and hides practice topics (problems have difficulty, not levels).
  const shown: Topic[] = !filtered ? topics : topics.flatMap((t): Topic[] => {
    if (t.kind !== 'lessons') return []
    const lessons = t.module.lessons.filter((l) => keepLesson(l, filter))
    return lessons.length ? [{ ...t, done: lessons.filter((l) => l.mastered).length, total: lessons.length, module: { ...t.module, lessons } }] : []
  })
  const shownTally = tally(shown.flatMap((t) => (t.kind === 'lessons' ? t.module.lessons : [])))
  // A new filter opens every topic it keeps, so the short list reads in one go (render-time state sync).
  const filterKey = `${filter.path}|${filter.level ?? ''}`
  if (filterKey !== seenFilter) {
    setSeenFilter(filterKey)
    if (filtered) setOpen(shown.map((t) => t.key))
  }
  const shownNext = filtered ? shown.find((t) => t.kind === 'lessons' && t.module.lessons.some((l) => l.id === shownTally.next?.id))?.key : next?.topic
  const setFilter = (change: Partial<{ path: StudyPath; level: Level | null }>) => setParams((prev) => {
    const out = new URLSearchParams(prev)
    out.delete('module')
    const nextPath = change.path ?? filter.path
    const nextLevel = 'level' in change ? change.level : filter.level
    if (nextPath === 'essentials') out.set('path', 'essentials'); else out.delete('path')
    if (nextLevel) out.set('level', nextLevel); else out.delete('level')
    if (tabbed) out.set('view', 'roadmap')
    return out
  }, { replace: true })

  return (
    <div className={`${shell} pb-20`}>
      {/* ── Intro: label, heading, what the track covers, counts and the next step; the track's art on the right ── */}
      <header className="pt-8 sm:pt-14 grid gap-6 md:gap-12 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:items-center">
        <div className="min-w-0">
          {meta && (
            <p className="ds-home-eyebrow flex items-center gap-3">
              <span className="h-px w-8 shrink-0" style={{ background: 'var(--ds-accent)' }} aria-hidden />
              Track {two(meta.n)} · {meta.stage}
            </p>
          )}
          <h1 className="ds-display mt-6 text-[38px] sm:text-[48px] xl:text-[56px] leading-[1.03] font-[650] tracking-[-0.035em] [text-wrap:balance]">
            {split > 0 ? <>{title.slice(0, split + 1)}<span style={{ color: 'var(--ds-display-accent)' }}>{title.slice(split + 1)}</span></> : title}
          </h1>
          {studio?.blurb && (
            <p className="mt-5 max-w-[52ch] text-[16px] sm:text-[18px] leading-[1.6]" style={{ color: 'var(--ds-text-2)' }}>{studio.blurb}</p>
          )}
          <p className="ds-num mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
            <span><b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{topics.length}</b> topics</span>
            {track.lessonsTotal > 0 && <span><b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{track.lessonsTotal}</b> lessons</span>}
            {track.practiceTotal > 0 && <span><b className="font-[600]" style={{ color: 'var(--ds-text)' }}>{track.practiceTotal}</b> practice problems</span>}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            {next && <Link to={next.to} className="ds-btn ds-btn--primary ds-btn--l max-w-full"><span className="truncate">{next.label}</span> <ArrowRight size={17} aria-hidden className="shrink-0" /></Link>}
            <span className="ds-num flex items-center gap-2.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}>
              <span className="ds-roadmap-bar w-[140px]" role="progressbar" aria-label="Progress through the track" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
                <span style={{ '--fill': share } as CSSProperties} />
              </span>
              {done} of {total} done
            </span>
          </div>
          {citadel.id === 'dsa' && track.next && !hostedAuthEnabled && (
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--s mt-3 -ml-2" disabled={skipping} aria-busy={skipping} onClick={skipToPractice}>
              {skipping ? 'Unlocking practice…' : 'I already know Python, skip to practice'}
            </button>
          )}
          {skipError && <div className="mt-3"><ErrorNote message={skipError} /></div>}
        </div>
        <div
          className="order-first md:order-none mx-auto w-full max-w-[240px] md:max-w-[380px] aspect-square [&>svg]:block [&>svg]:w-full [&>svg]:h-full"
          aria-hidden
          dangerouslySetInnerHTML={art ? { __html: art } : undefined}
        />
      </header>

      {tabbed && view && <TrackTabs citadelId={citadel.id} view={view} meta={modeMeta} />}
      {tabbed && !view && <PathPicker onPick={pickPath} />}
      {view === 'sets' && <SetsView data={prepSets} error={prepError} onData={setPrepSets} patterns={patterns} />}
      {view === 'patterns' && <PatternsView patterns={patterns} error={patternsError} questions={questions} />}

      {/* ── Roadmap: one line down the left with a node per topic; each topic opens its rows in place ── */}
      {view === 'roadmap' && <section className={tabbed ? 'mt-10' : 'mt-16 sm:mt-20'} aria-labelledby="roadmap-heading">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 id="roadmap-heading" className="ds-display text-[24px] sm:text-[26px] font-[650] tracking-[-0.015em]">{filter.path === 'essentials' ? 'Interview essentials' : 'Roadmap'}</h2>
            <p className="ds-num mt-1 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }} aria-live="polite">
              {!filtered
                ? `${topics.length} topics, in order. Each one builds on the last.`
                : `${shownTally.total} ${filter.level ? `${LEVEL_LABEL[filter.level].toLowerCase()} ` : ''}lessons in ${shown.length} topics · ${shownTally.done} done${shownTally.minutesLeft ? ` · ${minutesText(shownTally.minutesLeft)} left` : ''}`}
            </p>
          </div>
          <FilterBar filter={filter} essentials={essentialsCount} levelCounts={levelCounts} onChange={setFilter} />
        </div>
        {!filtered && track.lessonsDone === 0 && beginnerCount > 0 && (
          <p className="mt-4 text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>
            New to {studio?.title ?? citadel.shortName}? Start with the {beginnerCount} beginner lessons.{' '}
            <button type="button" className="ds-row-link ds-tap font-[600]" style={{ color: 'var(--ds-accent-text)' }} onClick={() => setFilter({ level: 'beginner' })}>Show beginner lessons</button>
          </p>
        )}
        {filtered && (
          <p className="mt-4 text-[13.5px]" style={{ color: 'var(--ds-text-3)' }}>
            {filter.path === 'essentials' ? 'The lessons that come up most in interviews. ' : ''}Practice topics are hidden while a filter is on.{' '}
            <button type="button" className="ds-row-link ds-tap font-[600]" style={{ color: 'var(--ds-accent-text)' }} onClick={() => setFilter({ path: 'full', level: null })}>Show the full syllabus</button>
          </p>
        )}
        {shown.length > 0 ? (
          <Accordion.Root type="multiple" value={open} onValueChange={setOpen} className="ds-roadmap mt-7">
            {shown.map((t, i) => <TopicItem key={t.key} topic={t} n={i + 1} citadelId={citadel.id} current={t.key === shownNext} filtered={filtered} />)}
          </Accordion.Root>
        ) : (
          <p className="mt-7 text-[15px]" style={{ color: 'var(--ds-text-2)' }}>No lessons match this filter yet.</p>
        )}
      </section>}
    </div>
  )
}

/** Full syllabus or Interview essentials, and a level. Pressed-state buttons, links in the URL (?path=, ?level=). */
function FilterBar({ filter, essentials, levelCounts, onChange }: {
  filter: LessonFilter; essentials: number; levelCounts: Record<Level, number>
  onChange: (change: Partial<{ path: StudyPath; level: Level | null }>) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {essentials > 0 && (
        <div role="group" aria-label="What to show" className="ds-seg">
          <button type="button" aria-pressed={filter.path === 'full'} onClick={() => onChange({ path: 'full' })}>Full syllabus</button>
          <button type="button" aria-pressed={filter.path === 'essentials'} onClick={() => onChange({ path: 'essentials' })}>
            <Star size={12} aria-hidden className="inline -mt-0.5 mr-1" />Interview essentials <span className="ds-num" style={{ color: 'var(--ds-text-3)' }}>{essentials}</span>
          </button>
        </div>
      )}
      <div role="group" aria-label="Level" className="ds-seg">
        <button type="button" aria-pressed={!filter.level} onClick={() => onChange({ level: null })}>All levels</button>
        {LEVELS.map((lv) => (
          <button key={lv} type="button" aria-pressed={filter.level === lv} disabled={!levelCounts[lv] && filter.level !== lv} onClick={() => onChange({ level: lv })}>
            {LEVEL_LABEL[lv]}
          </button>
        ))}
      </div>
    </div>
  )
}

function TopicItem({ topic: t, n, citadelId, current, filtered = false }: { topic: Topic; n: number; citadelId: string; current: boolean; filtered?: boolean }) {
  const openGuide = useGrimoire()
  const complete = t.total > 0 && t.done >= t.total
  const state = complete ? 'done' : current ? 'current' : 'todo'
  const unit = t.kind === 'lessons' ? 'lessons' : 'problems'
  return (
    <Accordion.Item value={t.key} id={`topic-${t.key}`} className="ds-roadmap-topic" data-node={state}>
      <span className="ds-roadmap-node" aria-hidden>{complete ? <Check size={15} strokeWidth={3} /> : two(n)}</span>
      <div className="ds-roadmap-body">
        <Accordion.Header className="ds-roadmap-head">
          {/* The trigger's ::after covers the whole head, so the count and chevron toggle too. */}
          <Accordion.Trigger className="ds-roadmap-trigger">
            <span className="ds-roadmap-kicker">{t.kind === 'lessons' ? 'Lessons' : 'Practice'} · {two(n)}</span>
            <span className="ds-roadmap-title">{t.title}</span>
            {t.sub && <span className="ds-roadmap-desc">{t.sub}</span>}
            <span className="sr-only">, {t.done} of {t.total} {unit} done{complete ? ', complete' : current ? ', you are here' : ''}</span>
          </Accordion.Trigger>
          <span className="ds-roadmap-meta" aria-hidden>
            <span className="ds-num">{t.done} / {t.total} {unit}</span>
            <span className="ds-roadmap-bar w-[72px]"><span style={{ '--fill': t.total ? t.done / t.total : 0 } as CSSProperties} /></span>
            <ChevronDown size={18} className="ds-roadmap-chev" />
          </span>
        </Accordion.Header>
        <Accordion.Content className="ds-accordion-content ds-roadmap-content">
          {t.kind === 'practice' && (
            <button type="button" className="ds-btn ds-btn--ghost ds-btn--s mb-2 -ml-2" onClick={() => openGuide(t.world.id)}>
              <FileText size={15} aria-hidden /> Topic guide
            </button>
          )}
          {t.kind === 'lessons' ? <LessonList citadelId={citadelId} module={t.module} filtered={filtered} /> : <QuestionList world={t.world} />}
        </Accordion.Content>
      </div>
    </Accordion.Item>
  )
}

type RowState = 'done' | 'current' | 'todo' | 'locked'
interface Row {
  key: string
  title: string
  to: string
  state: RowState
  /** Status words on the right ("In progress", "Up next", "Done"); omitted rows say nothing. */
  status?: string
  /** One line under the title, only on the current row. */
  summary?: string
  difficulty?: string
  /** Lessons: Beginner / Core / Advanced, shown where problems show their difficulty. */
  level?: string
  /** On the Interview essentials path. */
  essential?: boolean
  /** Locked lessons: what to learn first (said to screen readers and in the tooltip). */
  lockedBy?: string
}

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }

function Rows({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <ol className="ds-roadmap-rows" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.key} data-state={r.state} aria-current={r.state === 'current' ? 'step' : undefined} style={{ '--i': i } as CSSProperties}>
          <span className="ds-roadmap-row-n" aria-hidden>
            {r.state === 'done' ? <Check size={15} strokeWidth={2.5} /> : r.state === 'locked' ? <Lock size={13} /> : two(i + 1)}
          </span>
          <span className="min-w-0">
            <Link to={r.to} className="ds-roadmap-row-title" title={r.lockedBy ? `Learn first: ${r.lockedBy}` : undefined}>
              {r.essential && <Star size={12} aria-hidden className="inline -mt-0.5 mr-1.5" style={{ color: 'var(--ds-accent-text)' }} />}
              {r.title}
              {r.essential && <span className="sr-only">, interview essential</span>}
              {r.lockedBy && <span className="sr-only">, locked: learn {r.lockedBy} first</span>}
            </Link>
            {r.summary && <span className="ds-roadmap-row-sum">{r.summary}</span>}
          </span>
          {r.difficulty ? <span className="ds-roadmap-row-diff" style={{ color: TONE[r.difficulty] }}>{r.difficulty}</span>
            : r.level ? <span className="ds-roadmap-row-diff ds-roadmap-row-level">{r.level}</span> : <span />}
          <span className="ds-roadmap-row-status" data-tone={r.state}>{r.status}</span>
        </li>
      ))}
    </ol>
  )
}

function LessonList({ citadelId, module, filtered = false }: { citadelId: string; module: LessonModule; filtered?: boolean }) {
  const next = module.lessons.find((l) => l.ready && !l.mastered)
  const lessonTo = (id: string) => `/tracks/${citadelId}/${id}`
  const rows: Row[] = module.lessons.map((l) => {
    const first = l.prerequisite_details.find((p) => p.gating !== false && !p.mastered)
    const state: RowState = l.mastered ? 'done' : l.id === next?.id ? 'current' : l.ready ? 'todo' : 'locked'
    return {
      key: l.id,
      title: displayTitle(l.title),
      to: lessonTo(l.id),
      state,
      status: state === 'done' ? 'Done' : state === 'current' ? 'Up next' : state === 'locked' ? 'Locked' : '',
      summary: state === 'current' ? l.summary : undefined,
      level: l.level ? LEVEL_LABEL[l.level] : undefined,
      essential: l.fast_track,
      lockedBy: state === 'locked' && first ? displayTitle(first.title) : undefined,
    }
  })
  return <>
    <Rows rows={rows} label={`${displayTitle(module.title)} lessons`} />
    {!filtered && module.practice_challenges.length > 0 && <>
      <p className="ds-roadmap-caption">Practice with these ideas</p>
      <Rows label="Practice with these ideas" rows={module.practice_challenges.map((c) => ({ key: c.slug, title: c.title, to: `/practice/${c.slug}`, state: 'todo' as const }))} />
    </>}
  </>
}

function QuestionList({ world }: { world: World }) {
  if (!world.questions.length) return <p className="ds-roadmap-caption">Questions for this topic are being prepared. The topic guide is ready.</p>
  const next = world.questions.find((q) => q.progress.status === 'review_due' || q.progress.status === 'in_progress')
  return <Rows label={`${topicName(world.name)} problems`} rows={world.questions.map((q) => questionRow(q, q.slug === next?.slug))} />
}

function questionRow(q: QuestionSummary, isNext: boolean): Row {
  const s = q.progress.status
  const state: RowState = s === 'solved' ? 'done' : isNext || s === 'review_due' || s === 'in_progress' ? 'current' : 'todo'
  return {
    key: q.slug,
    title: q.title,
    to: questUrl(q),
    state,
    status: s === 'solved' ? 'Solved' : s === 'review_due' ? 'Review due' : state === 'current' ? 'In progress' : 'Not started',
    difficulty: q.difficulty,
  }
}

function TrackSkeleton() {
  return (
    <div className={`${shell} pb-16`} role="status" aria-label="Loading track">
      <div className="pt-8 sm:pt-14 grid gap-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:items-center">
        <div className="grid gap-4">
          <Skeleton className="h-4 w-48 rounded" />
          <Skeleton className="h-12 w-[420px] max-w-full rounded-md" />
          <Skeleton className="h-4 w-[460px] max-w-full rounded" />
          <Skeleton className="h-4 w-[360px] max-w-full rounded" />
          <Skeleton className="mt-3 h-12 w-[300px] max-w-full rounded-[12px]" />
        </div>
        <Skeleton className="hidden md:block aspect-square w-full max-w-[380px] mx-auto rounded-[20px]" />
      </div>
      <Skeleton className="mt-20 h-7 w-40 rounded" />
      <div className="mt-8 grid gap-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-20 rounded-[var(--ds-radius-s)]" />)}</div>
    </div>
  )
}
