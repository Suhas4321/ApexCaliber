/**
 * Levels and the fast track ("Interview essentials"), Phase 2 of docs/curriculum plan.
 *
 * Lessons store `level: beginner | builder | advanced` (curriculum_schema.py). The UI says "Core" for
 * `builder`, so no lesson file changes. `fast_track: true` marks an interview essential. Older lessons
 * (content/learning_paths.yaml) have neither and only show in the full syllabus.
 */
import type { LearningPath, LessonStep, Level } from '../api/learningTypes'

export const LEVELS: Level[] = ['beginner', 'builder', 'advanced']
export const LEVEL_LABEL: Record<Level, string> = { beginner: 'Beginner', builder: 'Core', advanced: 'Advanced' }

/** What a track page shows: the full syllabus (default) or only the interview essentials. */
export type StudyPath = 'full' | 'essentials'

export const isLevel = (v: string | null): v is Level => !!v && (LEVELS as string[]).includes(v)
export const parsePath = (v: string | null): StudyPath => (v === 'essentials' ? 'essentials' : 'full')

export interface LessonFilter {
  path: StudyPath
  level: Level | null
}

export const keepLesson = (l: LessonStep, f: LessonFilter) =>
  (f.path === 'full' || l.fast_track) && (!f.level || l.level === f.level)

export const isFiltered = (f: LessonFilter) => f.path === 'essentials' || !!f.level

/** The lesson to suggest next. Lessons are never locked, so when every one left builds on something not done yet,
 *  the first one left is suggested instead of nothing. */
export const suggestNext = (lessons: LessonStep[]): LessonStep | null =>
  lessons.find((l) => !l.mastered && l.ready) ?? lessons.find((l) => !l.mastered) ?? null

export const allLessons = (path: LearningPath | undefined | null): LessonStep[] => path?.modules.flatMap((m) => m.lessons) ?? []

export interface Tally {
  total: number
  done: number
  /** Minutes of lessons not done yet (lessons without a time count as 0). */
  minutesLeft: number
  /** The lesson to suggest next. */
  next: LessonStep | null
}

export function tally(lessons: LessonStep[]): Tally {
  const left = lessons.filter((l) => !l.mastered)
  return {
    total: lessons.length,
    done: lessons.length - left.length,
    minutesLeft: left.reduce((n, l) => n + (l.minutes ?? 0), 0),
    next: suggestNext(left),
  }
}

/**
 * Soft gate for beginners (plan Phase 2: a warning, never a lock). An advanced lesson gets a note when the
 * learner has done fewer than half of the track's beginner lessons; it points at the first open one.
 */
export function beginnerNudge(path: LearningPath | null, level: Level | undefined): LessonStep | null {
  if (level !== 'advanced' || !path) return null
  const beginners = allLessons(path).filter((l) => l.level === 'beginner')
  if (!beginners.length) return null
  const done = beginners.filter((l) => l.mastered).length
  if (done * 2 >= beginners.length) return null
  return suggestNext(beginners)
}

/** "about 40 min", or hours to the nearest half from 90 minutes up ("about 2.5 h"). */
export const minutesText = (m: number) => (m >= 90 ? `about ${Math.round(m / 30) / 2} h` : `about ${m} min`)
