import { Link } from 'react-router-dom'
import type { DsLesson } from '../../api/dataSystemsTypes'
import { isOpenable, STATE_LABEL } from './model'

/** One lesson as a chip. State is shown by shape and by a hidden text label, never by colour alone. */
export default function LessonChip({ lesson }: { lesson: DsLesson }) {
  const open = isOpenable(lesson)
  const inner = (
    <>
      <span className="dsx-dot" data-state={lesson.state} aria-hidden />
      <span>{lesson.title}</span>
      <span className="sr-only">{`, ${STATE_LABEL[lesson.state]}`}</span>
      {!open && <span className="dsx-coming" aria-hidden>Coming</span>}
    </>
  )
  return open
    ? <Link to={`/lesson/${lesson.id}`} className="dsx-chip" data-state={lesson.state}>{inner}</Link>
    : <span className="dsx-chip" data-state="planned" aria-disabled="true">{inner}</span>
}
