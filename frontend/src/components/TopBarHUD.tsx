import { CheckCircle2, Flame, Shield, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { StatsResponse } from '../api/types'
import { computeRankSummary } from '../lib/progression'
import { useSystemDesignProgress } from '../lib/systemDesignProgress'
import CountUp from './vendor/react-bits/CountUp'

/** Compact studio telemetry bar docked inside TopBar: solved total, Engineering Rank meter, and streak. */
export default function TopBarHUD() {
  const [serverStats, setServerStats] = useState<StatsResponse | null>(null)
  const sd = useSystemDesignProgress()

  useEffect(() => {
    let active = true
    const load = () => {
      api.stats()
        .then((data) => {
          if (active) setServerStats(data)
        })
        .catch(() => {})
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
    }
  }, [])

  // B-9: no invented totals; the bar appears once the server has answered.
  if (!serverStats) return null
  const totalSolved = serverStats.total_solved + sd.solved
  const totalQuestions = serverStats.total_questions + sd.total
  const streak = serverStats.streak
  const tickets = serverStats.hotfix_tickets_remaining ?? 0
  const rank = computeRankSummary(serverStats.xp, sd.solved)

  return (
    <Link
      to="/progress"
      aria-label={`Your progress: ${rank.current.name}, ${rank.totalXp} XP, ${totalSolved} of ${totalQuestions} practice solved, ${streak} day streak`}
      title={`${rank.current.name} · ${rank.totalXp} XP · ${totalSolved}/${totalQuestions} practice solved · ${streak}d streak (${tickets} streak freezes)`}
      className="hidden sm:inline-flex items-center gap-2 lg:gap-2.5 rounded-lg border border-line bg-panel-2 px-2 lg:px-2.5 py-1.5 text-xs transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:border-[var(--study-accent)]/40 hover:bg-panel-3 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"
    >
      {/* Solved Counter */}
      <span className="inline-flex items-center gap-1.5 rounded border border-emerald/30 bg-emerald/10 px-1.5 lg:px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald">
        <CheckCircle2 size={12} className="shrink-0" aria-hidden="true" />
        <span>
          <CountUp to={totalSolved} duration={0.6} />/{totalQuestions}
        </span>
      </span>

      <span className="hidden lg:inline-block h-3.5 w-px bg-line" aria-hidden="true" />

      {/* Global Engineering Rank & Hairline XP Meter */}
      <span className="hidden lg:inline-flex items-center gap-2">
        <Trophy size={12} className="shrink-0 text-[var(--study-accent)]" aria-hidden="true" />
        <span className="font-mono text-xs font-semibold text-chalk">
          {rank.current.name}
        </span>
        <span className="h-1.5 w-10 overflow-hidden rounded-full bg-panel-3" aria-hidden="true">
          <span
            className="block h-full rounded-full bg-[var(--study-accent)] transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ width: `${Math.min(100, Math.max(0, rank.progressPct))}%` }}
          />
        </span>
      </span>

      <span className="h-3.5 w-px bg-line" aria-hidden="true" />

      {/* Day Streak + Hotfix Tickets */}
      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-amber">
        <Flame size={13} className="shrink-0" aria-hidden="true" />
        <span>{streak}d</span>
        <span className="hidden md:inline-flex items-center gap-0.5 text-muted" title={`${tickets} streak freezes available`}>
          <Shield size={11} className="text-[var(--study-accent)]" aria-hidden="true" />
          <span>{tickets}</span>
        </span>
      </span>
    </Link>
  )
}
