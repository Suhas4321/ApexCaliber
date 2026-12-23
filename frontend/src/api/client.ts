import type { ActivityEvent, CheatSheet, CoachReply, CoachStatus, Pitch, Progress, QuestionDetail, ReviewQueue, RunResult, StatsResponse, Trace, World } from './types'
import type { ResumeDefenseData } from '../lib/resumeDefenseData'
import type { CheckResult, LearningPath, LearningSummary, LessonDetail, PracticeRunResult } from './learningTypes'
import type { BoardSaved, BoardSaveBody, BoardSummary, DesignBoard } from './boardTypes'
import type { GuessIn, GuessOut, MixedReview, OutcomeIn, Patterns, PrepChoiceIn, PrepSets } from './prepTypes'
import { accessToken } from '../lib/auth'

export interface StudyDay { date: string; total_seconds: number; by_track: Record<string, number> }
export interface StudySummary {
  timezone: string
  today: StudyDay
  days: StudyDay[]
  by_track: Record<string, number>
  top_items: { track: string; item: string; seconds: number }[]
  streak_first_day: string | null
  streak_days: string[]
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    const token = await accessToken()
    res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init?.headers },
    })
  } catch {
    throw new ApiError(0, 'Backend is not reachable. Start it with ./run.sh (or uvicorn on port 8010).')
  }
  if (!res.ok) {
    if (res.status === 401 && !window.location.pathname.startsWith('/sign-in')) {
      const next = window.location.pathname + window.location.search
      window.location.assign(`/sign-in?next=${encodeURIComponent(next)}`)
    }
    let message = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (typeof body.detail === 'string') message = body.detail
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

const json = (body: unknown) => JSON.stringify(body)

export type AnalyticsEventName = 'docs_opened' | 'lifecycle_predicted' | 'pr_marks' | 'ladder_rung'
export type AnalyticsEventProps = Record<string, string | number | boolean | null>

export const api = {
  learningSummary: () => request<LearningSummary>('/api/learning-paths/summary'),
  learningPath: (citadelId: string) => request<LearningPath>(`/api/learning-paths/${citadelId}`),
  markLessonsKnown: (lessonIds: string[]) =>
    request<{ known: string[] }>('/api/lesson-known', { method: 'POST', body: json({ lesson_ids: lessonIds }) }),
  dsaTopicLessons: () => request<{ topics: Record<string, import('./types').LessonTag[]> }>('/api/topic-lessons/dsa'),
  fastTrackPath: (citadelId: string) =>
    request<{ citadel_id: string; mastered_count: number; unlocked: boolean }>(
      `/api/learning-paths/${citadelId}/fast-track`,
      { method: 'POST' },
    ),
  glossary: () => request<import('../lib/glossary').GlossaryWord[]>('/api/glossary'),
  lesson: (lessonId: string) => request<LessonDetail>(`/api/lessons/${lessonId}`),
  checkLesson: (lessonId: string, checkIndex: number, answer: number | string) =>
    request<CheckResult>(`/api/lessons/${lessonId}/checks/${checkIndex}`, { method: 'POST', body: json({ answer }) }),
  /** Runs a v3.1 lesson's practice scenario on the server (runner/runLessonPractice.ts tries the browser first). */
  practiceRun: (lessonId: string, body: { code: string; visualize?: boolean; trace_test_index?: number | null }) =>
    request<PracticeRunResult>(`/api/lessons/${lessonId}/practice-run`, { method: 'POST', body: json(body) }),
  event: async (name: AnalyticsEventName, props: AnalyticsEventProps = {}): Promise<void> => {
    try {
      const token = await accessToken()
      await fetch('/api/events', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: json({ name, props }),
      })
    } catch {
      // Fire-and-forget: never surface errors to the learner or log to console.
    }
  },
  boards: () => request<BoardSummary[]>('/api/boards'),
  board: (id: string) => request<DesignBoard>(`/api/boards/${id}`),
  saveBoard: (id: string, body: BoardSaveBody) => request<BoardSaved>(`/api/boards/${id}`, { method: 'PUT', body: json(body) }),
  worlds: () => request<World[]>('/api/worlds'),
  studySummary: (days = 30) => request<StudySummary>(`/api/study/summary?days=${days}`),
  patterns: (track: string) => request<Patterns>(`/api/patterns/${track}`),
  prepSets: (track: string) => request<PrepSets>(`/api/prep-sets/${track}`),
  choosePrepSet: (track: string, body: PrepChoiceIn) =>
    request<PrepSets>(`/api/prep-sets/${track}/choice`, { method: 'PUT', body: json(body) }),
  prepOutcome: (track: string, body: OutcomeIn) =>
    request<void>(`/api/prep-sets/${track}/outcome`, { method: 'POST', body: json(body) }),
  review: () => request<ReviewQueue>('/api/review'),
  mixedReview: (track: string, opts: { set?: string; timed?: boolean }) => {
    const q = new URLSearchParams()
    if (opts.set) q.set('set', opts.set)
    if (opts.timed) q.set('timed', 'true')
    return request<MixedReview>(`/api/mixed-review/${track}${q.size ? `?${q}` : ''}`)
  },
  guessPattern: (track: string, body: GuessIn) =>
    request<GuessOut>(`/api/mixed-review/${track}/guess`, { method: 'POST', body: json(body) }),
  question: (slug: string) => request<QuestionDetail>(`/api/questions/${slug}`),
  demoTrace: (slug: string) =>
    request<{ slug: string; test_index: number; trace: Trace | null }>(`/api/questions/${slug}/demo-trace`),
  run: (
    slug: string,
    body: { code: string; target: string; visualize?: boolean; trace_test_index?: number; custom_args?: unknown },
  ) => request<RunResult>(`/api/questions/${slug}/run`, { method: 'POST', body: json(body) }),
  /** Records a run the browser runner did (src/runner/runQuestionCode.ts). */
  recordBrowserRun: (
    slug: string,
    body: {
      code: string
      target: string
      custom: boolean
      compile_error: boolean
      fatal_error: boolean
      passed_count: number
      total_count: number
    },
  ) => request<{ progress: Progress; unlocked_lessons: string[] }>(`/api/questions/${slug}/browser-run`, {
    method: 'POST',
    body: json(body),
  }),
  saveDraft: (slug: string, target: string, code: string) =>
    request<void>(`/api/questions/${slug}/draft`, { method: 'PUT', body: json({ target, code }) }),
  patchProgress: (
    slug: string,
    patch: Partial<Pick<Progress, 'concept_done' | 'quiz_passed' | 'studied_solution' | 'hints_used'>>,
  ) => request<Progress>(`/api/questions/${slug}/progress`, { method: 'PATCH', body: json(patch) }),
  rate: (slug: string, confidence: number) =>
    request<Progress>(`/api/questions/${slug}/confidence`, { method: 'POST', body: json({ confidence }) }),
  savePitch: (slug: string, pitch: Pitch) =>
    request<Pitch>(`/api/questions/${slug}/pitch`, { method: 'PUT', body: json(pitch) }),
  backupStatus: () =>
    request<{ path: string; exists: boolean; modified_at: string | null; size_bytes: number }>('/api/backup/status'),
  backupDump: () => request<{ path: string }>('/api/backup/dump', { method: 'POST' }),
  activity: () => request<{ events: ActivityEvent[] }>('/api/activity'),
  cheatsheet: (worldId: number) => request<CheatSheet>(`/api/worlds/${worldId}/cheatsheet`),
  coachStatus: () => request<CoachStatus>('/api/coach/status'),
  askCoach: (slug: string, body: { mode: 'hint' | 'pitch'; code: string; pitch?: Pitch }) =>
    request<CoachReply>(`/api/questions/${slug}/ask-coach`, { method: 'POST', body: json(body) }),
  backupRestore: () => request<{ restored: Record<string, number> }>('/api/backup/restore', { method: 'POST' }),
  stats: () => request<StatsResponse>('/api/stats'),
  privateStatus: () => request<{ resume: boolean }>('/api/private/status'),
  resumeData: () => request<ResumeDefenseData>('/api/private/resume'),
  playgroundRun: (body: {
    code: string
    function_name: string
    args: unknown[]
    arg_types?: string[]
    returns?: string
  }) =>
    request<{
      compile_error?: { type: string; message: string; line?: number | null } | null
      fatal_error?: { type: string; message: string; line?: number | null } | null
      error?: { type: string; message: string; line?: number | null } | null
      output?: unknown
      stdout?: string
      trace?: Trace | null
    }>('/api/playground/run', { method: 'POST', body: json(body) }),
}
