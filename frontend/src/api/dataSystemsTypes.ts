/** Data-systems views (WO-D02). Mirrors backend/app/schemas.py (Ds* models). */

export type DsPaceId = 'fast7' | 'core30' | 'deep'
export type DsLessonState = 'locked' | 'available' | 'started' | 'mastered' | 'planned'
export type DsMastery = 'none' | 'started' | 'practised' | 'spotted' | 'strong'

export interface DsLesson {
  id: string
  title: string
  title_is_placeholder: boolean
  home_track: 'dbms' | 'backend'
  tier: 'A' | 'B' | 'C'
  status: 'planned' | 'live' | 'new'
  state: DsLessonState
  lab_pending: boolean
  pattern: string
  also_patterns: string[]
  chapters: number[]
  paces: string[]
  day: number | null
  drill: string | null
  prerequisites: string[]
}

export interface DsDay { day: number; review: boolean; lessons: string[] }

export interface DsPaceSummary {
  id: DsPaceId
  title: string
  lesson_count: number
  available_count: number
  mastered_count: number
  days: number | null
}

export interface DsPace extends DsPaceSummary { lessons: DsLesson[]; schedule: DsDay[] }

export interface DsPatternSummary {
  id: string
  name: string
  priority: 'core' | 'important'
  order: number
  requires: string[]
  drills: string[]
  lesson_count: number
  core30_count: number
  mastered_count: number
  mastery: DsMastery
}

export interface DsPattern extends DsPatternSummary { lessons: DsLesson[] }

export interface DsChapter { chapter: number; title: string; lesson_count: number; lessons: string[] }
