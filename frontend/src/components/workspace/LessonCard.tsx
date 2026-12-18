import * as Dialog from '@radix-ui/react-dialog'
import * as Popover from '@radix-ui/react-popover'
import { ArrowRight, BookOpen, Check, X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import type { LessonTag } from '../../api/types'
import { isOpenLesson } from '../../lib/lessonTags'
import { displayTitle } from '../learn/format'
import './lessonTags.css'

/* "Before you start" card and the "Lessons" chip (TAG-1, owner-approved mockups 18 Dec 2026,
   docs/ui/mockups/lesson-tags/). Lessons come from content/dsa/problem_lessons.yaml, main lesson last.
   Nothing here locks the question. */

/** "Hash map and hash set: find by key in one step" → "Hash map and hash set" for buttons. */
const shortTitle = (title: string) => displayTitle(title).split(':')[0]

const stateLabel = (l: LessonTag) => (l.mastered ? 'Done' : l.known ? 'You know it' : 'Not read')

const lessonHref = (id: string, slug: string) => `/lesson/${id}?practice=${encodeURIComponent(slug)}`

const PHONE_QUERY = '(max-width: 767px)'
function subscribePhone(onChange: () => void) {
  const query = window.matchMedia(PHONE_QUERY)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false)

function LessonList({ lessons, slug, highlight }: { lessons: LessonTag[]; slug: string; highlight?: string }) {
  return (
    <ul className="lesson-tags-list">
      {lessons.map((l) => (
        <li key={l.id} data-state={l.mastered ? 'done' : l.known ? 'known' : 'open'}>
          <span className="mark" data-main={l.id === highlight || undefined} aria-hidden>
            {l.mastered && <Check size={12} strokeWidth={3} />}
          </span>
          <Link to={lessonHref(l.id, slug)} className="ttl">{displayTitle(l.title)}</Link>
          <span className="meta">{stateLabel(l)}</span>
        </li>
      ))}
    </ul>
  )
}

interface CardProps {
  slug: string
  lessons: LessonTag[]
  pythonBasicsStarted: boolean
  variant: 'side' | 'strip'
  busy: boolean
  error: string | null
  onKnow: () => void
  onHide: () => void
}

export function LessonCard({ slug, lessons, pythonBasicsStarted, variant, busy, error, onKnow, onHide }: CardProps) {
  const open = lessons.filter(isOpenLesson)
  const next = open[open.length - 1] ?? lessons[lessons.length - 1] // the main lesson (last) first, if still open
  const headingId = `lesson-card-${variant}`
  return (
    <section className={`lesson-card lesson-card--${variant}`} aria-labelledby={headingId}>
      <div className="lesson-card-h">
        <BookOpen size={16} aria-hidden />
        <h2 id={headingId}>Before you start</h2>
        <button type="button" className="lesson-card-x" onClick={onHide} aria-label="Hide for now"><X size={16} aria-hidden /></button>
      </div>
      {variant === 'side' && <p className="lesson-card-sub">This question uses these ideas. Read them or skip: the question is open either way.</p>}
      <LessonList lessons={lessons} slug={slug} highlight={next?.id} />
      <div className="lesson-card-actions">
        {next && (
          <Link to={lessonHref(next.id, slug)} className="ds-btn ds-btn--primary no-underline">
            {variant === 'side' ? <>Read: {shortTitle(next.title)} <ArrowRight size={16} aria-hidden /></> : 'Read lesson'}
          </Link>
        )}
        <button type="button" className="ds-btn ds-btn--secondary" disabled={busy} onClick={onKnow}>
          {busy ? 'Saving…' : variant === 'side' ? 'I know this, start the question' : 'I know this'}
        </button>
      </div>
      {error && <p className="lesson-card-err" role="alert">{error}</p>}
      {!pythonBasicsStarted && (
        <p className="lesson-card-foot">New to Python? <Link to="/lesson/dsa-m0-why-dsa">Start with Python basics</Link> (6 short lessons).</p>
      )}
    </section>
  )
}

export function LessonsChip({ slug, lessons }: { slug: string; lessons: LessonTag[] }) {
  const phone = usePhone()
  const done = lessons.filter((l) => l.mastered).length
  const label = `Lessons for this question: ${done} of ${lessons.length} done`
  const trigger = (
    <button type="button" className="lesson-chip" aria-label={label}>
      <BookOpen size={15} aria-hidden /><span className="label">Lessons</span><span className="n ds-num">{done}/{lessons.length}</span>
    </button>
  )
  const body = <>
    <p className="lesson-card-sub">Open any time. Your progress on the question stays.</p>
    <LessonList lessons={lessons} slug={slug} />
    {lessons.some((l) => l.known && !l.mastered) && <p className="lesson-card-foot">"You know it" lessons stay unread. Read one any time; it then counts as done.</p>}
  </>
  const container = typeof document !== 'undefined' ? document.querySelector<HTMLElement>('[data-ds]') : null
  if (phone) {
    return (
      <Dialog.Root>
        <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
        <Dialog.Portal container={container}>
          <Dialog.Overlay className="ds-overlay fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
          <Dialog.Content aria-describedby={undefined} className="lesson-sheet">
            <div className="grab" aria-hidden />
            <div className="lesson-card-h">
              <Dialog.Title asChild><h2>Lessons for this question</h2></Dialog.Title>
              <Dialog.Close className="lesson-card-x" aria-label="Close"><X size={16} aria-hidden /></Dialog.Close>
            </div>
            {body}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }
  return (
    <Popover.Root>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content align="end" sideOffset={8} className="ds-floating lesson-pop" aria-label="Lessons for this question"
          onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).querySelector<HTMLElement>('a')?.focus({ preventScroll: true }) }}>
          <div className="lesson-card-h"><h2>Lessons for this question</h2></div>
          {body}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
