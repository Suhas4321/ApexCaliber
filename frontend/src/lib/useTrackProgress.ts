import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import type { LearningPath, LessonStep } from '../api/learningTypes'
import type { World } from '../api/types'
import { CITADELS, type Citadel } from './citadels'
import { suggestNext } from './levels'

/**
 * One progress model for every page (UI_UX_PLAN § 7): per track, lessons done / lessons and practice
 * solved / practice, counted separately and only from the API. Tracks come from CITADELS, which already
 * leaves archived modules out, so the owner and everyone else see the same totals.
 */
export interface TrackProgress {
  id: string
  citadel: Citadel
  lessonsDone: number
  lessonsTotal: number
  practiceSolved: number
  practiceTotal: number
  /** Practice due for review today. */
  due: number
  /** First lesson that is open and not yet mastered. */
  next: LessonStep | null
}

interface Snapshot {
  worlds: World[]
  paths: Record<string, LearningPath>
}

// The last answer renders at once on the next visit (no skeleton flash, Back keeps its scroll);
// every mount still asks again, and requests already in flight are shared.
let last: Snapshot | null = null
let inFlight: Promise<Snapshot> | null = null

function load(): Promise<Snapshot> {
  inFlight ??= Promise.all([api.worlds(), Promise.allSettled(CITADELS.map((c) => api.learningPath(c.id)))])
    .then(([worlds, settled]) => {
      const paths: Record<string, LearningPath> = {}
      settled.forEach((r, i) => { if (r.status === 'fulfilled') paths[CITADELS[i].id] = r.value })
      last = { worlds, paths }
      return last
    })
    .finally(() => { inFlight = null })
  return inFlight
}

function summarize(citadel: Citadel, { worlds, paths }: Snapshot): TrackProgress {
  const topics = worlds.filter((w) => citadel.worldIds.includes(w.id))
  const lessons = paths[citadel.id]?.modules.flatMap((m) => m.lessons) ?? []
  return {
    id: citadel.id,
    citadel,
    lessonsDone: lessons.filter((l) => l.mastered).length,
    lessonsTotal: lessons.length,
    practiceSolved: topics.reduce((n, w) => n + w.solved, 0),
    practiceTotal: topics.reduce((n, w) => n + w.questions.length, 0),
    due: topics.reduce((n, w) => n + w.due, 0),
    next: suggestNext(lessons),
  }
}

export function useTrackProgress() {
  const [data, setData] = useState<Snapshot | null>(last)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => {
    last = null
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    let live = true
    load().then(
      (snapshot) => { if (live) { setData(snapshot); setError(null) } },
      (cause) => { if (live) setError(cause instanceof Error ? cause.message : 'Could not load progress') },
    )
    return () => { live = false }
  }, [attempt])

  const tracks = useMemo(() => (data ? CITADELS.map((c) => summarize(c, data)) : null), [data])
  return { tracks, worlds: data?.worlds ?? null, paths: data?.paths ?? null, error, loading: !data && !error, retry }
}
