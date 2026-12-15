import type { DsPace, DsPaceSummary } from '../../api/dataSystemsTypes'
import LessonChip from './LessonChip'
import { availability, dayRows, lengthText, masteredShare, plural } from './model'

export function PaceCards({ paces, selected, suggested, onSelect }: { paces: DsPaceSummary[]; selected: string; suggested: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="dsx-cards" role="radiogroup" aria-label="Pace">
      {paces.map((p) => {
        const on = p.id === selected
        return (
          <button key={p.id} type="button" role="radio" aria-checked={on} className="dsx-card" data-on={on} onClick={() => onSelect(p.id)}>
            <span className="dsx-card__head"><b>{p.title}</b>{p.id === suggested && <span className="dsx-tag">Suggested</span>}</span>
            <span className="dsx-card__big ds-num">{plural(p.lesson_count, 'lesson')}</span>
            <span className="prep-faint">{lengthText(p)}</span>
            <span className="dsx-bar" aria-hidden><i style={{ width: `${masteredShare(p)}%` }} /></span>
            <span className="prep-faint ds-num">{availability(p)} · {p.mastered_count} mastered</span>
          </button>
        )
      })}
    </div>
  )
}

export function Legend() {
  return (
    <div className="dsx-legend" aria-label="Lesson states">
      <span><span className="dsx-dot" data-state="mastered" aria-hidden /> Mastered</span>
      <span><span className="dsx-dot" data-state="started" aria-hidden /> Started</span>
      <span><span className="dsx-dot" data-state="available" aria-hidden /> Not started</span>
    </div>
  )
}

/** The chosen pace as a day list (fast7 and core30 have a schedule) or one ordered list (deep has none). */
export default function PaceDayList({ pace }: { pace: DsPace }) {
  const rows = dayRows(pace)
  return (
    <section aria-labelledby="dsx-days-h" className="dsx-days">
      <h2 id="dsx-days-h" className="prep-h2">{pace.title}: {rows.length ? 'your days' : 'all lessons'}</h2>
      <Legend />
      {rows.length ? rows.map((r) => (
        <div key={r.day} className="dsx-day">
          <div className="dsx-day__n"><span>Day {r.day}</span>{r.review && <span className="dsx-review">Review</span>}</div>
          <div className="dsx-chips">{r.lessons.map((l) => <LessonChip key={l.id} lesson={l} />)}</div>
        </div>
      )) : (
        <div className="dsx-chips dsx-chips--flow">{pace.lessons.map((l) => <LessonChip key={l.id} lesson={l} />)}</div>
      )}
    </section>
  )
}
