import { BookOpen, Check } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { LessonTag } from '../../api/types'
import { displayTitle } from './format'
import { isOpenLesson } from '../../lib/lessonTags'
import '../workspace/lessonTags.css'

/** "<Topic> starts here" at the top of a topic (TAG-1). Open lessons: a box with Read / I know these.
 *  All done or known: one quiet line. Never blocks the questions below. */
export default function TopicLessons({ topic, lessons, onChanged }: { topic: string; lessons: LessonTag[]; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!lessons.length) return null
  const open = lessons.filter(isOpenLesson)
  const links = lessons.map((l, i) => (
    <span key={l.id}><Link to={`/lesson/${l.id}`}>{displayTitle(l.title).split(':')[0]}</Link>{i < lessons.length - 1 && ' · '}</span>
  ))
  if (!open.length) {
    const allDone = lessons.every((l) => l.mastered)
    return (
      <div className="topic-lessons topic-lessons--quiet">
        <span className="ic" aria-hidden><Check size={14} /></span>
        <span className="txt">{allDone ? 'Lessons done: ' : 'Lessons: '}{links}</span>
      </div>
    )
  }
  const know = async () => {
    setBusy(true)
    setError(null)
    try {
      await api.markLessonsKnown(open.map((l) => l.id))
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="topic-lessons" role="group" aria-label={`Lessons for ${topic}`}>
      <span className="ic" aria-hidden><BookOpen size={15} /></span>
      <span className="txt"><b>{topic} starts here</b>Lessons first: {links}</span>
      <span className="acts">
        <Link to={`/lesson/${open[0].id}`} className="ds-btn ds-btn--primary no-underline">Read {displayTitle(open[0].title).split(':')[0]}</Link>
        <button type="button" className="ds-btn ds-btn--secondary" disabled={busy} onClick={know}>{busy ? 'Saving…' : 'I know these'}</button>
      </span>
      {error && <span className="lesson-card-err" role="alert">{error}</span>}
    </div>
  )
}
