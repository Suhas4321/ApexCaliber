import type { LearningPath } from '../../api/learningTypes'
import type { World } from '../../api/types'
import { CITADELS } from '../../lib/citadels'

export type PillarId = 'dsa' | 'core_cs' | 'oop_lld' | 'ai_hld'

export interface PillarStatus {
  id: PillarId
  label: string
  solved: number
  total: number
  pct: number
  nextLabel: string
  nextUrl: string
  nextState?: { citadelId: string }
}

export interface PrepBalanceSummary {
  pillars: PillarStatus[]
  dailyMix: {
    coreTarget: PillarStatus
    breadthTarget: PillarStatus
    pacingNote: string
  }
  nudge: {
    leadingLabel: string
    leadingSolved: number
    targetPillar: PillarStatus
    reason: string
  } | null
}

function citadelMetrics(
  citadelIds: string[],
  worlds: World[],
  paths: Record<string, LearningPath>,
): { solved: number; total: number; nextLabel: string; nextUrl: string; nextState?: { citadelId: string } } {
  let solved = 0
  let total = 0
  let nextLabel = ''
  let nextUrl = ''
  let nextState: { citadelId: string } | undefined

  for (const cid of citadelIds) {
    const citadel = CITADELS.find((c) => c.id === cid)
    const path = paths[cid]
    const cidWorlds = citadel ? worlds.filter((w) => citadel.worldIds.includes(w.id)) : []

    const qTotal = cidWorlds.reduce((s, w) => s + w.questions.length, 0)
    const qSolved = cidWorlds.reduce((s, w) => s + w.solved, 0)
    const lessons = path?.modules.flatMap((m) => m.lessons) ?? []
    const lTotal = lessons.length
    const lSolved = lessons.filter((l) => l.mastered).length

    solved += qSolved + lSolved
    total += qTotal + lTotal

    if (!nextUrl) {
      const readyLesson = lessons.find((l) => l.ready && !l.mastered)
      if (readyLesson) {
        nextLabel = readyLesson.title
        nextUrl = `/lesson/${readyLesson.id}`
        nextState = { citadelId: cid }
      } else {
        const nextQ = cidWorlds.flatMap((w) => w.questions).find((q) => q.progress.status !== 'solved')
        if (nextQ) {
          nextLabel = nextQ.title
          nextUrl = `/practice/${nextQ.slug}`
        }
      }
    }
  }

  return { solved, total, nextLabel, nextUrl, nextState }
}

export function computePrepBalance(
  worlds: World[],
  paths: Record<string, LearningPath>,
  designSolved: number,
  designTotal: number,
): PrepBalanceSummary {
  const dsa = citadelMetrics(['dsa'], worlds, paths)
  const coreCs = citadelMetrics(['sql_dbms', 'os_concurrency', 'backend_apis', 'computer_networking'], worlds, paths)
  const oop = citadelMetrics(['python_data'], worlds, paths)
  const ai = citadelMetrics(['ai_resume'], worlds, paths)

  // Split System Design assignments roughly across OOP/LLD (SOLID + LLD = 17) and HLD (10)
  const lldDesignTotal = Math.min(designTotal, 17)
  const hldDesignTotal = Math.max(0, designTotal - lldDesignTotal)
  const lldDesignSolved = Math.min(designSolved, lldDesignTotal)
  const hldDesignSolved = Math.max(0, designSolved - lldDesignSolved)

  const oopTotal = oop.total + lldDesignTotal
  const oopSolved = oop.solved + lldDesignSolved
  const aiTotal = ai.total + hldDesignTotal
  const aiSolved = ai.solved + hldDesignSolved

  const makePct = (s: number, t: number) => (t > 0 ? Math.min(100, Math.round((s / t) * 100)) : 0)

  const pillars: PillarStatus[] = [
    {
      id: 'dsa',
      label: 'Python & DSA',
      solved: dsa.solved,
      total: dsa.total,
      pct: makePct(dsa.solved, dsa.total),
      nextLabel: dsa.nextLabel || 'Open DSA Track',
      nextUrl: dsa.nextUrl || '/tracks/dsa',
      nextState: dsa.nextState,
    },
    {
      id: 'core_cs',
      label: 'Core CS (OS · DB · APIs · Net)',
      solved: coreCs.solved,
      total: coreCs.total,
      pct: makePct(coreCs.solved, coreCs.total),
      nextLabel: coreCs.nextLabel || 'Open Core CS',
      nextUrl: coreCs.nextUrl || '/tracks/os_concurrency',
      nextState: coreCs.nextState,
    },
    {
      id: 'oop_lld',
      label: 'OOP, Patterns & LLD',
      solved: oopSolved,
      total: oopTotal,
      pct: makePct(oopSolved, oopTotal),
      nextLabel: oop.nextLabel || 'System Design & LLD',
      nextUrl: oop.nextUrl || '/tracks/system-design',
      nextState: oop.nextState,
    },
    {
      id: 'ai_hld',
      label: 'AI Engineer & HLD',
      solved: aiSolved,
      total: aiTotal,
      pct: makePct(aiSolved, aiTotal),
      nextLabel: ai.nextLabel || 'Open AI & HLD',
      nextUrl: ai.nextUrl || '/tracks/ai_resume',
      nextState: ai.nextState,
    },
  ]

  // Trigger a balanced-prep nudge whenever the leading pillar is >= 3 solved ahead of the lagging pillar
  const sortedBySolved = [...pillars].sort((a, b) => b.solved - a.solved)
  const leader = sortedBySolved[0]
  const laggard = [...pillars]
    .filter((p) => p.total > 0 && p.solved < p.total)
    .sort((a, b) => a.solved - b.solved || a.pct - b.pct)[0]

  let nudge: PrepBalanceSummary['nudge'] = null
  if (leader && laggard && leader.id !== laggard.id && leader.solved - laggard.solved >= 3) {
    nudge = {
      leadingLabel: leader.label,
      leadingSolved: leader.solved,
      targetPillar: laggard,
      reason:
        laggard.solved === 0
          ? `You have ${leader.solved} completed in ${leader.label} while ${laggard.label} hasn't started yet.`
          : `You're ${leader.solved - laggard.solved} items ahead in ${leader.label} — rotate 1 drop in ${laggard.label} to stay interview-balanced.`,
    }
  }

  const dsaPillar = pillars[0]
  const breadthCandidates = pillars
    .slice(1)
    .filter((p) => p.total > 0 && p.solved < p.total)
    .sort((a, b) => a.pct - b.pct || a.solved - b.solved)
  const breadthTarget = breadthCandidates[0] ?? pillars[1]

  return {
    pillars,
    dailyMix: {
      coreTarget: dsaPillar,
      breadthTarget,
      pacingNote: 'Busy day: 1 item keeps streak · Standard: 2–3 DSA + 1 Breadth · Overclock (5+): +1 Hotfix Ticket',
    },
    nudge,
  }
}
