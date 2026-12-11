/** Interview sets (WO-02) and pattern index (WO-01). Mirrors backend/app/schemas.py. */

export type Pass = 'A' | 'B' | 'C'
export type InterviewWindow = '1w' | '2w' | '1m' | '3m' | 'none'

export interface PrepSetItem {
  position: number
  slug: string
  title: string
  lc: number
  difficulty: 'Easy' | 'Medium' | 'Hard'
  pass: Pass
  solved: boolean
  review_due: boolean
  /** Null while unsolved and patterns are hidden (owner decision 6). */
  pattern: string | null
  also_patterns: string[] | null
  refresher: { id: string; title: string; mastered: boolean } | null
}

export interface PrepSet {
  id: string
  title: string
  blurb: string
  extends: string | null
  size: number
  counts: Record<'Easy' | 'Medium' | 'Hard', number>
  solved: number
  review_due: number
  complete: boolean
  items: PrepSetItem[]
}

export interface PrepChoice {
  set_id: string
  interview_window: InterviewWindow
  hours_per_day: number | null
  hide_hints: boolean
  started_at: string
}

export interface PrepSets {
  track: string
  version: number
  last_reviewed: string
  pass_names: Record<Pass, string>
  choice: PrepChoice | null
  outcome_prompt: string | null
  sets: PrepSet[]
}

export interface PrepChoiceIn {
  set_id: string
  interview_window: InterviewWindow
  hours_per_day: number | null
  hide_hints: boolean
}

export interface OutcomeIn {
  set_id: string
  had_interview: 'yes' | 'not_yet' | 'skip'
  result: 'offer' | 'next_round' | 'rejected' | 'waiting' | null
  note: string
}

export interface PatternSummary {
  id: string
  name: string
  priority: 'core' | 'important' | 'advanced'
  order: number
  requires: string[]
  lessons: string[]
  starters: string[]
  problems: string[]
  also_in: string[]
  total: number
  solved: number
  starters_solved: number
  /** Server-computed (WO-03): started = 1 solved, practised = starters solved, spotted = 2 of last 3 guesses right, strong = spotted + ≥60% solved. */
  level: MasteryLevel
  spotting: { last3_correct: number; last3_total: number }
}

export type MasteryLevel = 'none' | 'started' | 'practised' | 'spotted' | 'strong'

export interface PatternChoice { id: string; name: string }

export interface MixedReviewItem { slug: string; title: string; lc: number; difficulty: 'Easy' | 'Medium' | 'Hard'; choices: PatternChoice[] }

export interface MixedReview {
  ready: boolean
  reason: string | null
  timed: boolean
  time_limit_seconds: number | null
  items: MixedReviewItem[]
}

export interface GuessIn { slug: string; guessed: string; timed: boolean; elapsed_seconds?: number }
export interface GuessOut { correct: boolean; pattern: PatternChoice; also_patterns: string[]; lessons: string[] }

export interface Patterns {
  track: string
  version: number
  last_reviewed: string
  non_pattern: { id: string; name: string; total: number; solved: number }
  patterns: PatternSummary[]
}
