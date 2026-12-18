import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { LessonTag } from '../api/types'

/** A tagged lesson the learner has neither mastered nor marked "I know this". */
export const isOpenLesson = (l: LessonTag) => !l.mastered && !l.known

/** Main lessons per DSA topic (world id → lessons), from GET /api/topic-lessons/dsa. Errors leave the list as it was. */
export function useDsaTopicLessons() {
  const [topics, setTopics] = useState<Record<string, LessonTag[]>>({})
  const reload = useCallback(() => {
    api.dsaTopicLessons().then((r) => setTopics(r.topics)).catch(() => {})
  }, [])
  useEffect(reload, [reload])
  return { topics, reload }
}
