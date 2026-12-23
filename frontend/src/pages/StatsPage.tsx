import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  Flag,
  Flame,
  Gem,
  Globe,
  RefreshCw,
  Shield,
  Target,
  Trophy,
  Zap,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { StatsResponse } from '../api/types'
import LastSevenDays from '../components/learn/LastSevenDays'
import Overview from '../components/learn/Overview'
import StudyTimeSection from '../components/learn/StudyTimeSection'
import { ErrorNote, Skeleton } from '../components/ui'
import { useAuth } from '../lib/auth'
import { getCitadel } from '../lib/citadels'
import {
  computeRankSummary,
  computeSystemDesignTitle,
  ENGINEERING_RANKS,
} from '../lib/progression'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import { useTrackProgress } from '../lib/useTrackProgress'
import './StudyPages.css'

const RADAR_LABELS: Record<string, string> = {
  dsa: 'DSA',
  python_data: 'Python',
  sql_dbms: 'DBMS',
  os_concurrency: 'OS',
  backend_apis: 'Backend',
  ai_resume: 'GenAI',
  computer_networking: 'Networking',
  infra_messaging: 'Infra',
  system_design: 'Sys Design',
}

function BadgeGlyph({ icon, unlocked }: { icon: string; unlocked: boolean }) {
  const cls = unlocked ? 'text-[var(--study-accent)] shrink-0' : 'text-faint shrink-0'
  switch (icon) {
    case 'flag': return <Flag size={16} className={cls} aria-hidden="true" />
    case 'flame': return <Flame size={16} className={unlocked ? 'text-amber shrink-0' : cls} aria-hidden="true" />
    case 'zap': return <Zap size={16} className={unlocked ? 'text-amber shrink-0' : cls} aria-hidden="true" />
    case 'target': return <Target size={16} className={cls} aria-hidden="true" />
    case 'globe': return <Globe size={16} className={cls} aria-hidden="true" />
    case 'gem': return <Gem size={16} className={unlocked ? 'text-emerald shrink-0' : cls} aria-hidden="true" />
    case 'shield': return <Shield size={16} className={cls} aria-hidden="true" />
    case 'crown': return <Crown size={16} className={unlocked ? 'text-amber shrink-0' : cls} aria-hidden="true" />
    default: return <Award size={16} className={cls} aria-hidden="true" />
  }
}

function ActivityGrid({ days }: { days: StatsResponse['activity_20_weeks'] }) {
  if (!days.some((day) => day.count)) {
    return (
      <p className="study-empty">
        Your activity will appear here after you run code or finish a practice question.
      </p>
    )
  }
  const activeDays = days.filter((day) => day.count > 0).length
  return (
    <div className="study-activity-scroll">
      <div
        className="study-activity-grid"
        role="img"
        aria-label={`Practice activity over the last 20 weeks: ${activeDays} active days`}
      >
        {days.map((day) => (
          <span
            key={day.date}
            className={`study-activity-cell level-${Math.min(day.level, 4)}`}
            title={`${day.date}: ${day.count} activities`}
            aria-hidden="true"
          />
        ))}
      </div>
      <div className="study-activity-caption">
        <span>20 weeks ago</span>
        <span>Today</span>
      </div>
    </div>
  )
}

function MonthlyStreakStrip({
  days,
}: {
  days: NonNullable<StatsResponse['monthly_calendar']>
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Last 35 days · 1 item keeps streak · 5+ items earns a streak freeze</span>
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald" aria-hidden="true" /> Active
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber" aria-hidden="true" /> 5+ items
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky" aria-hidden="true" /> Freeze used
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="list" aria-label="35-day streak calendar">
        {days.map((day) => {
          const dayNum = day.date.slice(8)
          const cellTone =
            day.status === 'overclock'
              ? 'border-amber/50 bg-amber/15 text-amber font-semibold'
              : day.status === 'active'
                ? 'border-emerald/45 bg-emerald/12 text-emerald font-semibold'
                : day.status === 'freeze'
                  ? 'border-sky/60 bg-sky/15 text-sky font-semibold'
                  : 'border-line bg-panel-2/60 text-faint'
          const label =
            day.status === 'overclock'
              ? `${day.date}: ${day.count} items (Overclock)`
              : day.status === 'active'
                ? `${day.date}: ${day.count} item(s)`
                : day.status === 'freeze'
                  ? `${day.date}: Protected by Hotfix Ticket`
                  : `${day.date}: Rest day`
          return (
            <div
              key={day.date}
              role="listitem"
              title={label}
              className={`flex h-9 items-center justify-center rounded-md border font-mono text-xs tabular-nums ${cellTone}`}
            >
              {dayNum}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function StatsPage() {
  const auth = useAuth()
  const sd = useSystemDesignProgress()
  const { tracks } = useTrackProgress()
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (auth.enabled && !auth.session) return
    let active = true
    setLoading(true)
    setError(null)
    api
      .stats()
      .then((data) => {
        if (active) {
          setStats(data)
          setLoading(false)
        }
      })
      .catch((cause) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Could not load progress')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [auth.enabled, auth.session, reloadKey])

  if (auth.enabled && !auth.session) {
    return (
      <div className="study-page">
        <h1>Your progress</h1>
        <p>Sign in to see your saved learning and practice.</p>
        <Link className="study-button" to="/sign-in?next=%2Fprogress">
          Sign in <ArrowRight size={16} />
        </Link>
      </div>
    )
  }
  if (loading) {
    return (
      <div className="study-page" role="status" aria-label="Loading progress">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="mt-8 h-72 rounded-xl" />
      </div>
    )
  }
  if (error || !stats) {
    return (
      <div className="study-page">
        <ErrorNote message={error || 'Could not load progress'} />
        <button
          type="button"
          className="study-outline-button mt-5"
          onClick={() => setReloadKey((value) => value + 1)}
        >
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    )
  }

  const rank = computeRankSummary(stats.xp, sd.solved)
  const sdTitle = computeSystemDesignTitle(sd.solved, sd.total)
  const ticketsRemaining = stats.hotfix_tickets_remaining ?? 2
  const ticketsCap = stats.hotfix_tickets_capacity ?? 3
  const longestStreak = stats.longest_streak ?? stats.streak

  const lessonsDone = tracks ? tracks.reduce((n, t) => n + t.lessonsDone, 0) : (stats.lessons_mastered ?? 0)
  const lessonsTotal = tracks ? tracks.reduce((n, t) => n + t.lessonsTotal, 0) : (stats.lessons_total ?? 57)
  const practiceSolved = tracks ? tracks.reduce((n, t) => n + t.practiceSolved, 0) : stats.total_solved
  const practiceTotal = tracks ? tracks.reduce((n, t) => n + t.practiceTotal, 0) : stats.total_questions
  const allDone = lessonsDone + practiceSolved + sd.solved
  const allTotal = lessonsTotal + practiceTotal + sd.total

  const radarTracks = [
    ...(tracks
      ? tracks.map((t) => ({
          id: t.id,
          label: RADAR_LABELS[t.id] ?? t.citadel.shortName,
          name: t.citadel.shortName,
          // System Design also counts its 29 older topics, which are kept in the browser.
          done: t.lessonsDone + t.practiceSolved + (t.id === 'system_design' ? sd.solved : 0),
          total: t.lessonsTotal + t.practiceTotal + (t.id === 'system_design' ? sd.total : 0),
        }))
      : [...stats.peaks.map((p) => ({
          id: p.id,
          label: RADAR_LABELS[p.id] ?? p.short_name,
          name: p.short_name,
          done: p.solved,
          total: p.total,
        })), { id: 'system_design', label: 'Sys Design', name: 'System Design', done: sd.solved, total: sd.total }]),
  ]

  const week = stats.activity_this_week ?? []
  const weekTotal = week.reduce((n, d) => n + d.count, 0)
  const itemLabel = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`
  const weekFooter: ReactNode =
    stats.streak <= 0 ? (
      <>
        <Flame size={16} style={{ color: 'var(--ds-warning)' }} aria-hidden /> No streak yet. One lesson or problem today starts one.
      </>
    ) : (
      <>
        <Flame size={16} style={{ color: 'var(--ds-warning)' }} aria-hidden /> {stats.streak}-day streak.
        {(week.at(-1)?.count ?? 0) === 0 ? ' Study today to keep it going.' : ''}
      </>
    )

  return (
    <div className="study-page study-progress-page">
      <header className="study-heading flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="study-eyebrow">Engineering telemetry & ranks</span>
          <h1>Your progress</h1>
          <p>
            Track your global rank toward <strong>Apex Caliber</strong>, per-citadel titles, streaks, and reviews.
          </p>
        </div>
        <Link className="study-outline-button" to="/curriculum">
          Master Table of Contents <ArrowRight size={15} />
        </Link>
      </header>

      {/* Top KPI Summary */}
      <div className="study-summary-grid" aria-label="Progress summary">
        <div className="study-summary-card">
          <span>Engineering Rank</span>
          <strong className="flex items-center gap-2">
            <Trophy size={20} className="text-[var(--study-accent)]" aria-hidden="true" />
            <span>{rank.current.name}</span>
          </strong>
          <p>
            {rank.totalXp.toLocaleString()} XP ·{' '}
            {rank.next ? `${rank.xpToNext.toLocaleString()} XP to ${rank.next.name}` : 'Highest tier unlocked'}
          </p>
        </div>

        <div className="study-summary-card">
          <span>Questions & Labs</span>
          <strong>
            {stats.total_solved + sd.solved}
            <small> / {stats.total_questions + sd.total}</small>
          </strong>
          <p>
            {stats.lessons_mastered ?? 0}/{stats.lessons_total ?? 57} concept lessons mastered
          </p>
        </div>

        <div className="study-summary-card">
          <span>Study Streak & Freezes</span>
          <strong className="flex items-center gap-2">
            <Flame size={20} className="text-amber" aria-hidden="true" />
            <span>
              {stats.streak}
              <small> days</small>
            </span>
          </strong>
          <p>
            Best {longestStreak}d · {ticketsRemaining}/{ticketsCap} Hotfix Tickets
          </p>
        </div>
      </div>

      {/* Track Balance Radar & 7-Day Activity */}
      <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" aria-label="Track balance and weekly cadence">
        <Overview
          pct={allTotal ? Math.round((allDone / allTotal) * 100) : 0}
          stats={[
            ['Lessons done', `${lessonsDone} of ${lessonsTotal}`],
            ['Practice solved', `${practiceSolved} of ${practiceTotal}`],
            ['Older System Design topics', `${sd.solved} of ${sd.total}`],
            ['Due for review today', String(stats.reviews_due_today)],
          ]}
          rank={{
            name: rank.current.name,
            note: rank.next ? `${rank.xpToNext} XP to ${rank.next.name}` : 'Top rank',
          }}
          tracks={radarTracks}
        />
        <LastSevenDays
          days={week.map((d) => [d.day, d.count])}
          summary={
            <>
              <span className="ds-num font-[600]" style={{ color: 'var(--ds-text)' }}>
                {itemLabel(weekTotal)}
              </span>{' '}
              completed
            </>
          }
          label={itemLabel}
          footer={weekFooter}
        />
      </div>

      <div className="mt-6">
        <StudyTimeSection />
      </div>

      {/* Global Rank Ladder */}
      <section className="study-section" aria-labelledby="rank-ladder-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">Global Rank Ladder</span>
            <h2 id="rank-ladder-title">Road to Apex Caliber</h2>
          </div>
          <span className="study-section-note">
            Easy +50 · Med +75 · Hard +110 · Lesson +35 · System Design +75 · No demotion
          </span>
        </div>

        <div className="rounded-xl border border-line bg-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <span className="font-semibold text-chalk">Tier {rank.current.tier}: {rank.current.name}</span>
              <span className="ml-2 text-muted">— {rank.current.tagline}</span>
            </div>
            <span className="font-mono text-xs font-semibold text-[var(--study-accent)]">
              {rank.progressPct}% to {rank.next ? rank.next.name : 'Max'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {ENGINEERING_RANKS.map((tier) => {
              const unlocked = rank.totalXp >= tier.minXp
              const isCurrent = rank.current.tier === tier.tier
              return (
                <div
                  key={tier.tier}
                  className={`rounded-lg border p-2.5 text-xs transition-colors ${
                    isCurrent
                      ? 'border-[var(--study-accent)] bg-[var(--study-accent)]/10 text-chalk'
                      : unlocked
                        ? 'border-emerald/35 bg-emerald/8 text-chalk'
                        : 'border-line bg-panel-2/50 text-faint'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 font-mono text-xs">
                    <span>T{tier.tier}</span>
                    {unlocked && <CheckCircle2 size={12} className="text-emerald" aria-hidden="true" />}
                  </div>
                  <div className="mt-1 font-semibold leading-tight">{tier.name}</div>
                  <div className="mt-1 font-mono text-xs opacity-80">{tier.minXp.toLocaleString()} XP</div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Streak Calendar + Hotfix Tickets */}
      {stats.monthly_calendar && (
        <section className="study-section" aria-labelledby="streak-calendar-title">
          <div className="study-section-header">
            <div>
              <span className="study-eyebrow">Consistency Engine</span>
              <h2 id="streak-calendar-title">35-Day Streak Calendar</h2>
            </div>
            <span className="study-section-note">
              {stats.overclock_days ?? 0} Overclock days (5+ items) · {ticketsRemaining} Hotfix Tickets ready
            </span>
          </div>
          <div className="study-detail-card">
            <MonthlyStreakStrip days={stats.monthly_calendar} />
          </div>
        </section>
      )}

      {/* Per-Citadel Progressive Titles & Badges */}
      <section className="study-section" aria-labelledby="titles-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">Track mastery and titles</span>
            <h2 id="titles-title">Track Titles & Achievements</h2>
          </div>
          <span className="study-section-note">Titles unlock at 25%, 60%, and 100% per track</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.seals.map((seal) => {
            const pct = seal.pct ?? (seal.total > 0 ? Math.round((seal.solved / seal.total) * 100) : 0)
            return (
              <Link
                key={seal.citadel_id}
                to={`/tracks/${seal.citadel_id}`}
                className="rounded-xl border border-line bg-panel p-4 space-y-2.5 transition-colors hover:border-[var(--study-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted">
                  <span>{seal.numeral} · {getCitadel(seal.citadel_id).shortName}</span>
                  <span>{pct}%</span>
                </div>
                <div className="font-plate text-sm font-semibold text-chalk">
                  {seal.current_title ?? 'Unranked'}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-panel-3" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[var(--study-accent)]"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <div className="text-xs text-muted">
                  {seal.solved}/{seal.total} Qs
                  {seal.lessons_total ? ` · ${seal.lessons_solved ?? 0}/${seal.lessons_total} lessons` : ''}
                  {seal.next_title && pct < 100 ? ` · Next (${seal.next_threshold_pct}%): ${seal.next_title}` : ''}
                </div>
              </Link>
            )
          })}

          <Link
            to="/tracks/system-design/topics"
            className="rounded-xl border border-line bg-panel p-4 space-y-2.5 transition-colors hover:border-[var(--study-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted">
              <span>Older System Design topics</span>
              <span>{sdTitle.pct}%</span>
            </div>
            <div className="font-plate text-sm font-semibold text-chalk">
              {sdTitle.currentTitle ?? 'Unranked'}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-panel-3" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[var(--study-accent)]"
                style={{ width: `${Math.min(100, sdTitle.pct)}%` }}
              />
            </div>
            <div className="text-xs text-muted">
              {sd.solved}/{sd.total} topics
              {sdTitle.pct < 100 ? ` · Next (${sdTitle.nextThresholdPct}%): ${sdTitle.nextTitle}` : ''}
            </div>
          </Link>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                badge.unlocked ? 'border-emerald/35 bg-panel' : 'border-line bg-panel/50 opacity-65'
              }`}
            >
              <BadgeGlyph icon={badge.icon} unlocked={badge.unlocked} />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-chalk">{badge.title}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {badge.unlocked ? 'Unlocked · ' : ''}
                  {badge.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* By Subject Bars */}
      <section className="study-section" aria-labelledby="path-progress-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">By subject</span>
            <h2 id="path-progress-title">Learning paths</h2>
          </div>
          <Link className="study-text-link" to="/home#tracks-heading">
            Explore tracks <ArrowRight size={16} />
          </Link>
        </div>
        <div className="study-progress-list">
          {stats.peaks.map((peak) => (
            <Link key={peak.id} to={`/tracks/${peak.id}`} className="study-progress-row">
              <span className="study-progress-name">{peak.short_name}</span>
              <span className="study-progress-bar" aria-hidden="true">
                <span style={{ width: `${Math.max(0, Math.min(100, peak.mastery))}%` }} />
              </span>
              <span className="study-progress-count">
                {peak.solved}/{peak.total}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      {/* Review & Strengthen */}
      <section className="study-section" aria-labelledby="review-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">Next actions</span>
            <h2 id="review-title">Review and strengthen</h2>
          </div>
          <span className="study-section-note">Practice again to keep ideas fresh</span>
        </div>
        <div className="study-review-grid">
          <div className="study-detail-card">
            <h3>Concepts to revisit</h3>
            {stats.rust_camps.length ? (
              <ul className="study-detail-list">
                {stats.rust_camps.map((item) => (
                  <li key={item.slug}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {item.world_title} · {item.rust === 'rusted' ? 'Needs a refresh' : 'Getting rusty'}
                      </small>
                    </div>
                    <Link to={`/practice/${item.slug}`}>
                      Review <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="study-muted">Concepts to refresh will appear after you have practiced for a while.</p>
            )}
          </div>
          <div className="study-detail-card">
            <h3>Worth another try</h3>
            {stats.weakest_lessons.length ? (
              <ul className="study-detail-list">
                {stats.weakest_lessons.map((item) => (
                  <li key={item.slug}>
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {item.world_title} · {item.attempts} attempts
                      </small>
                    </div>
                    <Link to={`/practice/${item.slug}`}>
                      Practice <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="study-muted">Areas to revisit will appear after you practice and rate your confidence.</p>
            )}
          </div>
        </div>
      </section>

      {/* 20-Week Activity Grid */}
      <section className="study-section" aria-labelledby="activity-title">
        <div className="study-section-header">
          <div>
            <span className="study-eyebrow">20-week consistency</span>
            <h2 id="activity-title">Study activity</h2>
          </div>
          <span className="study-section-note">Code runs, test passes, and completed drills</span>
        </div>
        <div className="study-detail-card">
          <ActivityGrid days={stats.activity_20_weeks} />
          <div className="study-week-list" aria-label="This week's activity">
            {stats.activity_this_week.map((day) => (
              <span key={day.date}>
                <strong>{day.count}</strong>
                <small>{day.day}</small>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Secondary Details */}
      <details className="study-more-details">
        <summary>
          More progress details <span>Accuracy, per-world breakdown, and recent runs</span>
        </summary>
        <div className="study-more-content">
          <div className="study-insight-grid !grid-cols-2 sm:!grid-cols-4">
            <div>
              <span>First-try pass rate</span>
              <strong>{stats.first_try_pass_rate === null ? '—' : `${stats.first_try_pass_rate}%`}</strong>
            </div>
            <div>
              <span>Average hints used</span>
              <strong>{stats.average_hints ?? '—'}</strong>
            </div>
            <div>
              <span>Confidence rating</span>
              <strong>{stats.average_confidence === null ? '—' : `${stats.average_confidence}/3`}</strong>
            </div>
            <div>
              <span>Estimated readiness</span>
              <strong>{stats.readiness_score}/100</strong>
            </div>
          </div>
          <div className="study-more-block">
            <h3>Topics practiced</h3>
            <div className="study-progress-list">
              {stats.world_mastery.map((world) => (
                <div key={world.slug} className="study-progress-row">
                  <span className="study-progress-name">{world.title}</span>
                  <span className="study-progress-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(0, Math.min(100, world.mastery))}%` }} />
                  </span>
                  <span className="study-progress-count">
                    {world.solved}/{world.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="study-more-block">
            <h3>Recent runs</h3>
            {stats.recent_timeline.length ? (
              <ul className="study-detail-list">
                {stats.recent_timeline.map((event) => (
                  <li key={event.id}>
                    <div>
                      <Link to={`/practice/${event.question_slug}`}>
                        <strong>{event.question_title}</strong>
                      </Link>
                      <small>
                        {event.passed_count}/{event.total_count} tests passed ·{' '}
                        {new Date(event.created_at).toLocaleString()}
                      </small>
                    </div>
                    <span className="study-run-result">{event.passed ? 'Passed' : 'Try again'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="study-muted">Your code runs will appear here.</p>
            )}
          </div>
        </div>
      </details>
    </div>
  )
}
