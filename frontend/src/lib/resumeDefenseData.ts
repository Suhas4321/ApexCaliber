/**
 * Resume Grill types. The stories themselves are private: the server sends them to the owner only
 * (GET /api/private/resume, backend/private/resume_defense.json), so they never ship in the public bundle.
 */
import {
  Cpu,
  Database,
  FileCode2,
  GitCompareArrows,
  Layers,
  Lock,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export interface DefenseScenario {
  id: string
  title: string
  subtitle: string
  category: 'Drizz' | 'GEPA' | 'WisdomBot' | 'FitLabs' | 'Production Incidents'
  impactBadge: string
  icon: string
  bulletText: string
  interviewerQuestion: string
  interviewerFollowupTrap: string
  architectureModel: string
  fiveWhys: string[]
  spokenSeniorScript: string
  verificationCode: string
}

export interface StackPlaybook {
  id: string
  domain: 'Databases' | 'Caching & Locks' | 'Concurrency' | 'AI / Retrieval' | 'Messaging' | 'Auth & Security'
  chosen: string
  alternative: string
  title: string
  interviewerPrompt: string
  followUpTrap: string
  whyChosenWins: string[]
  whenAlternativeWins: string
  spokenDefense: string
  icon: string
}

export interface ResumeDefenseData {
  stack_playbooks: StackPlaybook[]
  defense_scenarios: DefenseScenario[]
}

/** Icons arrive as names from the server. */
export const DEFENSE_ICONS: Record<string, LucideIcon> = { Cpu, Database, FileCode2, GitCompareArrows, Layers, Lock, Sparkles, Zap }
export const defenseIcon = (name: string): LucideIcon => DEFENSE_ICONS[name] ?? Sparkles
