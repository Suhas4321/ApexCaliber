import { Link } from 'react-router-dom'
import type { DsChapter, DsLesson } from '../../api/dataSystemsTypes'
import { chapterRows, plural, STATE_LABEL } from './model'

/** One row per book chapter, one square per lesson. A chapter with no lesson is a dashed row, so gaps stay visible. */
export default function ChapterMap({ chapters, lessons }: { chapters: DsChapter[]; lessons: DsLesson[] }) {
  const rows = chapterRows(chapters, lessons)
  const titles = new Map(lessons.map((l) => [l.id, l.title]))
  return (
    <section aria-labelledby="dsx-ch-h" className="dsx-list">
      <h2 id="dsx-ch-h" className="prep-h2">Book chapters and the lessons that cover them</h2>
      <p className="prep-lede">Chapter numbers follow the 2nd edition of Designing Data-Intensive Applications. Read the book from your own copy.</p>
      <p className="prep-faint mt-3">Each square is one lesson: filled is mastered, outlined is not yet. A dashed row has no lesson yet.</p>
      <ol className="dsx-chlist">
        {rows.map((r) => (
          <li key={r.chapter} className="dsx-ch" data-gap={r.gap}>
            <span className="dsx-ch__n ds-num">{r.chapter}</span>
            <span className="dsx-ch__t">{r.title}</span>
            <span className="dsx-cells">
              {r.gap ? <span className="prep-faint">No lesson yet.</span> : r.cells.map((c) => (
                <Link key={c.id} to={`/lesson/${c.id}`} className="dsx-cell" data-state={c.state} aria-label={`${titles.get(c.id) ?? c.id}, ${STATE_LABEL[c.state]}`} title={titles.get(c.id) ?? c.id} />
              ))}
            </span>
            <span className="prep-faint ds-num dsx-ch__c">{plural(r.count, 'lesson')}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
