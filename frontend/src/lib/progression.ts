/**
 * Shared Software Engineering Rank Ladder, XP calculation, and Per-Citadel Titles.
 * Single source of truth consumed by AppHeader, StatsPage, and Dashboard.
 */

export interface EngineeringRank {
  tier: number
  name: string
  minXp: number
  maxXp: number | null
  tagline: string
}

export const ENGINEERING_RANKS: EngineeringRank[] = [
  { tier: 1, name: 'Init / Intern', minXp: 0, maxXp: 400, tagline: 'Building Python & core syntax reflexes' },
  { tier: 2, name: 'Junior Engineer', minXp: 400, maxXp: 1000, tagline: 'Mastering foundational patterns & SQL' },
  { tier: 3, name: 'Software Engineer', minXp: 1000, maxXp: 2000, tagline: 'Solving medium algorithms & API boundaries' },
  { tier: 4, name: 'Senior Engineer', minXp: 2000, maxXp: 3500, tagline: 'Designing trees, OOP domains & clean LLD' },
  { tier: 5, name: 'Staff Engineer', minXp: 3500, maxXp: 5200, tagline: 'Commanding graphs, concurrency & caching' },
  { tier: 6, name: 'Principal Engineer', minXp: 5200, maxXp: 7000, tagline: 'Integrating DP, RAG & resilient HLD' },
  { tier: 7, name: 'Staff Architect', minXp: 7000, maxXp: 9000, tagline: 'Operating across DevOps, AI & distributed scale' },
  { tier: 8, name: 'Apex Caliber', minXp: 9000, maxXp: null, tagline: 'Staff-ready mastery across all 8 tracks' },
]

export const SYSTEM_DESIGN_XP_PER_TOPIC = 75

export interface RankSummary {
  current: EngineeringRank
  next: EngineeringRank | null
  totalXp: number
  progressPct: number
  xpToNext: number
}

export function computeRankSummary(backendXp: number, systemDesignSolved: number): RankSummary {
  const totalXp = Math.max(0, backendXp + systemDesignSolved * SYSTEM_DESIGN_XP_PER_TOPIC)
  let currentIdx = 0
  for (let i = ENGINEERING_RANKS.length - 1; i >= 0; i--) {
    if (totalXp >= ENGINEERING_RANKS[i].minXp) {
      currentIdx = i
      break
    }
  }
  const current = ENGINEERING_RANKS[currentIdx]
  const next = currentIdx + 1 < ENGINEERING_RANKS.length ? ENGINEERING_RANKS[currentIdx + 1] : null
  if (!next || current.maxXp === null) {
    return { current, next: null, totalXp, progressPct: 100, xpToNext: 0 }
  }
  const span = Math.max(1, next.minXp - current.minXp)
  const gained = Math.max(0, totalXp - current.minXp)
  return {
    current,
    next,
    totalXp,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
    xpToNext: Math.max(0, next.minXp - totalXp),
  }
}

export function computeSystemDesignTitle(solved: number, total: number): {
  pct: number
  currentTitle: string | null
  nextTitle: string
  nextThresholdPct: number
} {
  const pct = total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0
  if (pct >= 100) {
    return { pct, currentTitle: 'Scale Architect (HLD)', nextTitle: 'Scale Architect (HLD)', nextThresholdPct: 100 }
  }
  if (pct >= 60) {
    return { pct, currentTitle: 'Domain Modeler (LLD)', nextTitle: 'Scale Architect (HLD)', nextThresholdPct: 100 }
  }
  if (pct >= 25) {
    return { pct, currentTitle: 'SOLID Apprentice', nextTitle: 'Domain Modeler (LLD)', nextThresholdPct: 60 }
  }
  return { pct, currentTitle: null, nextTitle: 'SOLID Apprentice', nextThresholdPct: 25 }
}
