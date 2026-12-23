import * as Accordion from '@radix-ui/react-accordion'
import * as Dialog from '@radix-ui/react-dialog'
import '@fontsource-variable/source-serif-4'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Code2, GitPullRequest, ListTree, Lock, Maximize2, Minimize2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { isV3, type CheckResult, type LearningPath, type LessonDetail } from '../api/learningTypes'
import { CitadelIcon } from '../components/CitadelIcon'
import LessonV3Body from '../components/curriculum/LessonV3Body'
import { v3Sections } from '../components/curriculum/sections'
import ChoiceGroup from '../components/learn/ChoiceGroup'
import FieldNotes from '../components/learn/FieldNotes'
import { displayTitle } from '../components/learn/format'
import GrowthCounter from '../components/learning/GrowthCounter'
import LessonModel from '../components/learning/LessonModel'
import { ErrorNote, Skeleton } from '../components/ui'
import InlineCodeText from '../components/ui/InlineCodeText'
import { DrawCheck } from '../design/motion'
import { hostedAuthEnabled } from '../lib/auth'
import { getCitadel, STUDIO_TRACKS } from '../lib/citadels'
import { haptic } from '../lib/haptics'
import { beginnerNudge } from '../lib/levels'

export default function LessonPage() {
  const { lessonId = '' } = useParams()
  const [search] = useSearchParams()
  const requestedPractice = search.get('practice')
  const practiceSlug = requestedPractice && /^[a-z0-9-]+$/.test(requestedPractice) ? requestedPractice : null
  return <LessonView key={`${lessonId}:${practiceSlug ?? ''}`} lessonId={lessonId} practiceSlug={practiceSlug} />
}

// B-3: ?step= deep-links into the page. One scrolling page now, so each step names the section it opens at.
const STEP_SECTION = { understand: 'scenario', see: 'example', check: 'check' } as const
type Step = keyof typeof STEP_SECTION
const SECTION_STEP = Object.fromEntries(Object.entries(STEP_SECTION).map(([s, id]) => [id, s])) as Record<string, Step>

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Scroll by the heading itself: html scroll-padding and the section's scroll-margin would stack into a big gap.
const scrollToSection = (id: string) => {
  const h = document.getElementById(`${id}-h`)
  if (h) window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - 80, behavior: reduceMotion() ? 'auto' : 'smooth' })
}

function LessonView({ lessonId, practiceSlug }: { lessonId: string; practiceSlug: string | null }) {
  const [search, setSearch] = useSearchParams()
  const { pathname, key: locationKey } = useLocation()
  const navType = useNavigationType()
  const navigate = useNavigate()
  const [lesson, setLesson] = useState<LessonDetail | null>(null)
  const [path, setPath] = useState<LearningPath | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<number, number | string>>({})
  const [results, setResults] = useState<Record<number, CheckResult>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [justMastered, setJustMastered] = useState(false)
  const [practiceLessons, setPracticeLessons] = useState<Array<{ id: string; title: string; mastered: boolean }> | null>(null)
  const [practiceTitle, setPracticeTitle] = useState<string | null>(null)
  const [ownNote, setOwnNote] = useState('')
  const [focus, setFocus] = useState(false)
  const [active, setActive] = useState('scenario')

  useEffect(() => {
    let live = true
    api.lesson(lessonId).then((item) => {
      if (!live) return
      // Old /lesson/:id links, and ids of lessons since replaced: swap in the canonical address, keeping ?query.
      if (pathname.startsWith('/lesson/') || item.id !== lessonId) {
        navigate(`/tracks/${item.citadel_id}/${item.id}${window.location.search}`, { replace: true })
        return
      }
      setLesson(item)
      if (practiceSlug) {
        api.question(practiceSlug).then((question) => {
          if (live && question.required_lessons.some((required) => required.id === item.id)) {
            setPracticeLessons(question.required_lessons)
            setPracticeTitle(question.title)
          }
        }).catch(() => {})
      }
      api.learningPath(item.citadel_id).then((p) => { if (live) setPath(p) }).catch(() => {})
    }).catch((e) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [lessonId, practiceSlug, pathname, navigate])

  // Two lesson formats: curriculum v3 (content/<track>/…) and the original learning_paths.yaml body.
  const raw = lesson?.content
  const v3 = raw && isV3(raw) ? raw : null
  const c = raw && !isV3(raw) ? raw : null
  const checkList = (v3 ?? c)?.checks ?? []
  const sections: [string, string][] = v3 ? [...v3Sections(v3), ['next', "What's next"]] : c ? [
    ['scenario', 'Scenario'],
    ['idea', 'The idea'],
    ['example', 'Worked example'],
    ...(c.second_example_prompt ? [['your-turn', 'Your turn'] as [string, string]] : []),
    ...(c.misconception ? [['mix-up', 'Common mix-up'] as [string, string]] : []),
    ...(c.visual ? [['see-it', 'See it'] as [string, string]] : []),
    ...(c.stories?.length ? [['field-notes', 'Field notes'] as [string, string]] : []),
    ...(c.checks.length ? [['check', 'Check'] as [string, string]] : []),
    ['next', "What's next"],
  ] : []
  const sectionKey = sections.map(([id]) => id).join()

  // ?step= on arrival (a fresh load counts): glide to that section. Back/Forward keep their restored scroll.
  useEffect(() => {
    if (!lesson?.ready) return
    const step = search.get('step') as Step | null
    if (!step || !(step in STEP_SECTION) || (navType === 'POP' && locationKey !== 'default')) return
    const frame = requestAnimationFrame(() => scrollToSection(STEP_SECTION[step]))
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per loaded lesson, not on every ?step change
  }, [lesson?.id, lesson?.ready])

  // Scroll-spy: the section nearest the top of the reading area is "current" in On this page.
  useEffect(() => {
    const els = sections.map(([id]) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    if (!els.length) return
    // Entries only report changes, so keep the full visible set and take the first in page order.
    const visible = new Set<string>()
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id) })
      const first = els.find((el) => visible.has(el.id))
      if (first) setActive(first.id)
    }, { rootMargin: '-80px 0px -65% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the section list only changes with the lesson
  }, [sectionKey, focus])

  useEffect(() => {
    if (!focus) return
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setFocus(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focus])

  /** Outline click: scroll there and keep ?step= in step with it, without adding history. */
  const jump = (id: string) => {
    scrollToSection(id)
    setSearch((prev) => {
      const p = new URLSearchParams(prev)
      if (SECTION_STEP[id]) p.set('step', SECTION_STEP[id]); else p.delete('step')
      return p
    }, { replace: true, preventScrollReset: true })
  }

  async function submit(index: number) {
    const val = answers[index]
    if (val === undefined || (typeof val === 'string' && val.trim() === '') || !lesson) return
    setBusy(index)
    try {
      const result = await api.checkLesson(lessonId, index, val)
      setResults((current) => ({ ...current, [index]: result }))
      haptic(result.correct ? 'success' : 'error')
      if (result.mastered && !lesson.mastered) setJustMastered(true)
      setLesson((current) =>
        current && {
          ...current,
          passed_checks: result.passed_checks,
          mastered: result.mastered,
          mastery: current.mastery
            ? {
                checks_done: result.checks_done ?? current.mastery.checks_done,
                lab_done: result.mastered ? true : current.mastery.lab_done,
              }
            : result.checks_done !== undefined
              ? { checks_done: result.checks_done, lab_done: result.mastered }
              : current.mastery,
        },
      )
      if (result.mastered) setPracticeLessons((current) => current?.map((item) => item.id === lessonId ? { ...item, mastered: true } : item) ?? null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not check answer') }
    finally { setBusy(null) }
  }

  const wrap = 'mx-auto px-[var(--shell-px)] pt-6 sm:pt-8 pb-16'
  if (error && !lesson) return <div className={wrap}><ErrorNote message={error} /></div>
  if (!lesson || (!c && !v3)) return (
    <div className={`${wrap} max-w-[760px]`} role="status" aria-label="Loading lesson">
      <Skeleton className="h-4 w-56 rounded" /><Skeleton className="mt-6 h-11 w-3/4 rounded-md" /><Skeleton className="mt-3 h-4 w-full rounded" />
      <div className="mt-12 grid gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-4 rounded" />)}</div>
    </div>
  )

  const track = lesson.citadel_id
  const trackName = STUDIO_TRACKS.find((t) => t.id === track)?.title ?? getCitadel(track).shortName
  const ordered = path?.modules.flatMap((m) => m.lessons) ?? []
  const startHere = beginnerNudge(path, v3?.level)
  const at = ordered.findIndex((l) => l.id === lesson.id)
  const prev = at > 0 ? ordered[at - 1] : null
  const next = at >= 0 ? ordered[at + 1] ?? null : null
  const module = path?.modules.find((m) => m.lessons.some((l) => l.id === lesson.id))
  const moduleTo = `/tracks/${track}?module=${lesson.module_id}`

  const practiceQuery = practiceSlug ? `?practice=${encodeURIComponent(practiceSlug)}` : ''
  const nextRequired = practiceLessons?.find((item) => !item.mastered)
  const nextUrl = practiceSlug && practiceLessons
    ? nextRequired ? `/lesson/${nextRequired.id}${practiceQuery}` : `/practice/${practiceSlug}?from=${lesson.id}`
    : practiceSlug ? `/practice/${practiceSlug}?from=${lesson.id}`
    : next ? `/tracks/${track}/${next.id}` : moduleTo
  const nextLabel = practiceSlug
    ? nextRequired ? `Next idea: ${displayTitle(nextRequired.title)}` : 'Continue to the question'
    : next ? `Next: ${displayTitle(next.title)}` : 'Back to the module'
  const passed = lesson.passed_checks.length

  const dependentLesson = ordered.find((l) => l.prerequisites.includes(lesson.id)) ?? null
  const checksDone = lesson.mastery?.checks_done ?? (checkList.length > 0 ? passed >= checkList.length : true)
  const labDone = lesson.mastery?.lab_done ?? Boolean(lesson.labs?.transfer.solved)

  const checksNode = (
    <>
    <p className="text-[15px]" style={{ color: 'var(--ds-text-2)' }}>Answer each check below. You can retry; the explanation appears after each try.</p>
    {checkList.map((check, index) => {
      const done = lesson.passed_checks.includes(index)
      const r = results[index]
      const isTyped = 'typed' in check && check.typed === true
      const curAnswer = answers[index]
      const canSubmit = isTyped
        ? typeof curAnswer === 'string' && curAnswer.trim().length > 0
        : typeof curAnswer === 'number'
      return (
        <div key={index} className="mt-7">
          <h3 id={`check-${index}`} className="text-[19px] leading-snug">{index + 1}. <InlineCodeText text={check.prompt} /></h3>
          {isTyped ? (
            <div className="mt-3 max-w-[34rem]">
              <label htmlFor={`typed-check-${index}`} className="block text-[14px] mb-1.5" style={{ color: 'var(--ds-text-2)' }}>
                Type the exact value, status code, or header
              </label>
              <input
                id={`typed-check-${index}`}
                type="text"
                value={typeof curAnswer === 'string' ? curAnswer : ''}
                disabled={busy === index}
                placeholder="Type your answer..."
                className="ds-input font-mono text-[14px]"
                onChange={(e) => {
                  const val = e.target.value
                  setAnswers((a) => ({ ...a, [index]: val }))
                  setResults((prev) => { const rest = { ...prev }; delete rest[index]; return rest })
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' && canSubmit && busy === null) void submit(index) }}
              />
            </div>
          ) : (
            <ChoiceGroup labelledBy={`check-${index}`} choices={check.choices ?? []} picked={typeof curAnswer === 'number' ? curAnswer : undefined} disabled={busy === index}
              result={r && typeof curAnswer === 'number' ? (r.correct ? 'correct' : 'incorrect') : undefined}
              onPick={(choice) => { setAnswers((a) => ({ ...a, [index]: choice })); setResults((prev) => { const rest = { ...prev }; delete rest[index]; return rest }) }} />
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="ds-btn ds-btn--primary ds-btn--s" disabled={!canSubmit || busy !== null} onClick={() => submit(index)}>
              {busy === index ? 'Checking…' : done && r?.correct ? 'Understood' : 'Check answer'}
            </button>
            {done && !r && <span className="flex items-center gap-1.5 text-[14px]" style={{ color: 'var(--ds-success)' }}><Check size={15} aria-hidden /> Passed earlier. Answer again to see why.</span>}
          </div>
          {r && (
            <p role="status" className="ds-reveal mt-3 max-w-[70ch] text-[15.5px] leading-relaxed" style={{ color: r.correct ? 'var(--ds-text)' : 'var(--ds-text-2)' }}>
              <strong style={{ color: r.correct ? 'var(--ds-success)' : 'var(--ds-warning)' }}>{r.correct ? 'Yes. ' : 'Not quite. '}</strong><InlineCodeText text={r.explanation} />
            </p>
          )}
        </div>
      )
    })}
    </>
  )

  const list = path && <LessonList path={path} track={track} trackName={trackName} currentId={lesson.id} mastered={lesson.mastered} fresh={justMastered} />

  return (
    <div className={`ds-lesson ${wrap} grid gap-10 ${focus ? 'max-w-[760px]' : 'lg:px-6 lg:grid-cols-[256px_minmax(0,1fr)] xl:grid-cols-[256px_minmax(0,1fr)_232px] xl:gap-14'}`}>
      {!focus && (
        <aside className="hidden lg:block sticky top-[76px] self-start max-h-[calc(100dvh-96px)] overflow-y-auto ds-scroll-quiet pb-6" aria-label={`${trackName} lessons`}>
          {list}
        </aside>
      )}

      <article className={`min-w-0 w-full ${focus ? '' : 'mx-auto max-w-[800px]'}`}>
        {/* Toolbar: where you are, and the reading controls. */}
        <div className="flex items-center gap-2 text-[13.5px]" style={{ color: 'var(--ds-text-2)' }}>
          {!focus && path && <LessonDrawer title={`${trackName} lessons`}>{(close) => <LessonList path={path} track={track} trackName={trackName} currentId={lesson.id} mastered={lesson.mastered} fresh={justMastered} onNavigate={close} />}</LessonDrawer>}
          <span className="flex flex-1 items-center gap-1.5 min-w-0">
            <CitadelIcon id={track} size={14} />
            <span className="truncate">{trackName}{module && ` · ${displayTitle(module.title)}`}{at >= 0 && ` · Lesson ${at + 1} of ${ordered.length}`}</span>
          </span>
          {lesson.ready && (
            <button type="button" className="ds-focus-toggle hidden lg:inline-flex shrink-0" onClick={() => setFocus(!focus)} aria-pressed={focus}
              title={focus ? 'Exit focus (Esc)' : 'Focus: hide everything but the lesson'}>
              <span className="ds-focus-toggle-icon">{focus ? <Minimize2 size={12} strokeWidth={2.4} aria-hidden /> : <Maximize2 size={12} strokeWidth={2.4} aria-hidden />}</span>
              {focus ? 'Exit focus' : 'Focus mode'}
            </button>
          )}
        </div>

        {practiceTitle && practiceLessons && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-y py-3 text-[14px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
            <span>Preparing for <strong style={{ color: 'var(--ds-text)' }}>{practiceTitle}</strong> · Idea {practiceLessons.findIndex((item) => item.id === lesson.id) + 1} of {practiceLessons.length}</span>
            <Link to={`/practice/${practiceSlug}?from=${lesson.id}`} className="font-[600]" style={{ color: 'var(--ds-accent-text)' }}>View question <ArrowRight size={14} className="inline" aria-hidden /></Link>
          </div>
        )}

        <header className="mt-6">
          <h1 className="text-[34px] sm:text-[44px] leading-[1.08] [text-wrap:balance]">{displayTitle(lesson.title)}</h1>
          <p className="mt-3 max-w-[62ch] text-[18px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={lesson.summary} /></p>
          {lesson.ready && lesson.prerequisite_details.length > 0 && (
            <p className="mt-4 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
              Builds on: {lesson.prerequisite_details.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link to={`/tracks/${track}/${p.id}`} style={{ color: 'var(--ds-accent-text)' }}>{displayTitle(p.title)}</Link></span>)}
            </p>
          )}
          {startHere && startHere.id !== lesson.id && (
            // Soft gate (Phase 2): a note on advanced lessons for someone new to the track, never a lock.
            <p className="mt-4 border-l-2 pl-3 text-[14px]" style={{ borderColor: 'var(--ds-line-strong)', color: 'var(--ds-text-2)' }}>
              This is an advanced lesson. It assumes the beginner and core lessons of {trackName}. New here?{' '}
              <Link to={`/tracks/${track}/${startHere.id}`} className="font-[600]" style={{ color: 'var(--ds-accent-text)' }}>Start with {displayTitle(startHere.title)}</Link>
            </p>
          )}
        </header>

        {!lesson.ready ? (
          // Locked: say why and link to what comes first (UI_UX_PLAN § 6.2). Title and summary stay visible above.
          <section className="mt-10 border-t pt-8" style={{ borderColor: 'var(--ds-line)' }} aria-labelledby="first-h">
            <h2 id="first-h" className="flex items-center gap-2 text-[24px]"><Lock size={18} aria-hidden style={{ color: 'var(--ds-text-3)' }} /> Learn these first</h2>
            <p className="mt-2 text-[16px]" style={{ color: 'var(--ds-text-2)' }}>This lesson builds on the ideas below. Follow them in order, then come back.</p>
            <ol className="ds-index ds-index--dense mt-5">
              {lesson.prerequisite_details.filter((p) => p.gating !== false).map((p, i) => (
                <li key={p.id} data-state={p.mastered ? 'done' : 'next'}>
                  <span className="ds-index-n" aria-hidden>{p.mastered ? <Check size={16} strokeWidth={2.25} /> : String(i + 1).padStart(2, '0')}</span>
                  <Link to={`/lesson/${p.id}${practiceQuery}`} className="ds-index-title">{displayTitle(p.title)}</Link>
                  <span className="ds-index-meta">{p.mastered ? 'Done' : 'To learn'}</span>
                </li>
              ))}
            </ol>
            {lesson.prerequisite_details.some((p) => p.gating === false) && (
              // Fast-track rule: these add context but don't lock the lesson, so they aren't in the list above.
              <p className="mt-4 text-[14px]" style={{ color: 'var(--ds-text-2)' }}>
                Helpful but not required: {lesson.prerequisite_details.filter((p) => p.gating === false).map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link to={`/lesson/${p.id}${practiceQuery}`} style={{ color: 'var(--ds-accent-text)' }}>{displayTitle(p.title)}</Link></span>)}
              </p>
            )}
          </section>
        ) : <>
          {v3 ? (
            <LessonV3Body
              c={v3}
              checks={checksNode}
              lessonId={lesson.id}
              board={lesson.board}
              onLifecyclePredicted={(props) => void api.event('lifecycle_predicted', props)}
              onDocsOpened={() => void api.event('docs_opened', { lesson_id: lesson.id.slice(0, 120) })}
            />
          ) : c && <>
          <Section id="scenario" n={1} title="Scenario">
            <span className="ds-badge mb-4">Illustrative scenario</span>
            <Prose text={c.situation} />
          </Section>

          <Section id="idea" n={2} title="The idea">
            <Prose text={c.explanation} />
            {c.terms.length > 0 && (
              <dl className="mt-6 grid max-w-[70ch] border-t" style={{ borderColor: 'var(--ds-line)' }}>
                {c.terms.map((t) => (
                  <div key={t.name} className="grid gap-1 border-b py-3 sm:grid-cols-[180px_1fr] sm:gap-4" style={{ borderColor: 'var(--ds-line)' }}>
                    <dt className="font-[650]"><InlineCodeText text={t.name} /></dt>
                    <dd className="text-[15.5px] leading-relaxed" style={{ color: 'var(--ds-text-2)' }}><InlineCodeText text={t.meaning} /></dd>
                  </div>
                ))}
              </dl>
            )}
          </Section>

          <Section id="example" n={3} title="Worked example"><Prose text={c.worked_example} /></Section>

          {sections.map(([id]) => id).includes('your-turn') && (
            <Section id="your-turn" n={4} title="Your turn">
              <p className="max-w-[70ch] text-[17px] leading-[1.7] font-[600]"><InlineCodeText text={c.second_example_prompt} /></p>
              <label htmlFor="own-note" className="mt-4 block text-[14px]" style={{ color: 'var(--ds-text-2)' }}>Think it through in your own words first. Your note stays on this page and is not graded.</label>
              {/* Grows with the text instead of showing a resize handle (DESIGN.md). */}
              <textarea id="own-note" rows={3} value={ownNote} onChange={(e) => setOwnNote(e.target.value)}
                onInput={(e) => { e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px` }}
                placeholder="What do you think happens, and why?" className="ds-input mt-2 !h-auto max-w-[70ch] resize-none py-3 leading-relaxed" />
              {/* Revealing is the teaching here (§ 6.1): predict first, then compare. */}
              <Accordion.Root type="single" collapsible className="mt-3 max-w-[70ch]">
                <Accordion.Item value="answer">
                  <Accordion.Header>
                    <Accordion.Trigger className="ds-btn ds-btn--secondary ds-btn--s group">
                      <span className="group-data-[state=open]:hidden">Show one answer</span><span className="hidden group-data-[state=open]:inline">Hide the answer</span>
                      <ChevronDown size={15} aria-hidden className="ds-accordion-chevron" />
                    </Accordion.Trigger>
                  </Accordion.Header>
                  <Accordion.Content className="ds-accordion-content">
                    <div className="mt-4 border-l-2 pl-4" style={{ borderColor: 'var(--ds-accent)' }}><Prose text={c.second_example} /></div>
                  </Accordion.Content>
                </Accordion.Item>
              </Accordion.Root>
            </Section>
          )}

          {c.misconception && (
            <Section id="mix-up" n={sections.findIndex(([id]) => id === 'mix-up') + 1} title="Common mix-up">
              <p className="max-w-[70ch] border-l-2 pl-4 text-[17px] leading-[1.7]" style={{ borderColor: 'var(--ds-warning)' }}><InlineCodeText text={c.misconception} /></p>
            </Section>
          )}

          {c.visual && <Section id="see-it" n={sections.findIndex(([id]) => id === 'see-it') + 1} title="See it">{c.visual.kind === 'growth' ? <GrowthCounter title={c.visual.title} /> : <LessonModel key={lesson.id} visual={c.visual} />}</Section>}

          {c.stories && c.stories.length > 0 && (
            <Section id="field-notes" n={sections.findIndex(([id]) => id === 'field-notes') + 1} title="Field notes">
              <span className="ds-badge mb-4">Illustrative scenario</span>
              <FieldNotes stories={c.stories} />
            </Section>
          )}

          {c.checks.length > 0 && (
            <Section id="check" n={sections.findIndex(([id]) => id === 'check') + 1} title="Check">{checksNode}</Section>
          )}

          </>}

          <Section id="next" n={v3 ? undefined : sections.length} title="What's next">
            {lesson.mastered && (!lesson.labs || (checksDone && labDone)) ? (
              <div className={`flex flex-wrap items-center gap-3 ${justMastered ? 'ds-reveal' : ''}`}>
                <span className="grid place-items-center size-9 rounded-full" style={{ background: 'var(--ds-success-soft)' }}>
                  {justMastered ? <DrawCheck size={18} color="var(--ds-success)" /> : <Check size={18} aria-hidden style={{ color: 'var(--ds-success)' }} />}
                </span>
                <span className="grid">
                  <span className="font-[650]">Lesson complete</span>
                  <span className="text-[14.5px]" style={{ color: 'var(--ds-text-2)' }}>You can build on this idea now. Come back later to make sure it sticks.</span>
                </span>
                <Link to={nextUrl} className="ds-btn ds-btn--primary sm:ml-auto"><InlineCodeText text={nextLabel} /> <ArrowRight size={16} aria-hidden /></Link>
              </div>
            ) : lesson.labs && checksDone && !labDone ? (
              <div className="grid gap-2">
                <span className="ds-badge w-fit">
                  {hostedAuthEnabled ? 'Checks done · Labs need the local app' : 'Checks done · lab to go'}
                </span>
                <p className="text-[15.5px]" style={{ color: 'var(--ds-text-2)' }}>
                  {hostedAuthEnabled
                    ? 'Labs need the local app to execute your FastAPI handlers.'
                    : dependentLesson
                      ? `Build the lab to unlock ${displayTitle(dependentLesson.title)}.`
                      : 'Solve the Build it lab below to finish this lesson.'}
                </p>
              </div>
            ) : (
              <p className="text-[16px]" style={{ color: 'var(--ds-text-2)' }}>
                {checkList.length ? <>Pass the {checkList.length === 1 ? 'check' : `${checkList.length} checks`} above{lesson.labs ? ' and solve the Build it lab below' : ''} to complete this lesson ({passed} of {checkList.length} checks so far).</> : 'Read it through, then move on.'}
                {practiceSlug && <> <Link to={nextUrl} style={{ color: 'var(--ds-accent-text)' }}>{nextLabel}</Link></>}
              </p>
            )}

            {lesson.labs && (
              <div className="la-labs-grid mt-6">
                <Link to={`/practice/${lesson.labs.transfer.slug}?from=${lesson.id}`} className="la-lab-card">
                  <div className="la-lab-top">
                    <span className="la-lab-kind">
                      <Code2 size={14} aria-hidden />
                      <span>Build it</span>
                    </span>
                    <span className={`la-lab-state${lesson.labs.transfer.solved ? ' is-solved' : lesson.labs.transfer.attempted ? ' is-attempted' : ''}`}>
                      {lesson.labs.transfer.solved ? 'Solved' : lesson.labs.transfer.attempted ? 'Attempted' : 'Not started'}
                    </span>
                  </div>
                  <h3 className="la-lab-title">{lesson.labs.transfer.title}</h3>
                  <div className="la-lab-meta">
                    {lesson.labs.transfer.domain ? <span className="lab-chip">{lesson.labs.transfer.domain}</span> : null}
                    <span>15–30 line slot</span>
                    <span className="la-lab-go">Open lab <ArrowRight size={14} aria-hidden /></span>
                  </div>
                </Link>

                <Link to={`/practice/${lesson.labs.review.slug}?from=${lesson.id}`} className="la-lab-card">
                  <div className="la-lab-top">
                    <span className="la-lab-kind">
                      <GitPullRequest size={14} aria-hidden />
                      <span>Debug the PR</span>
                    </span>
                    <span className={`la-lab-state${lesson.labs.review.solved ? ' is-solved' : lesson.labs.review.attempted ? ' is-attempted' : ''}`}>
                      {lesson.labs.review.solved ? 'Solved' : lesson.labs.review.attempted ? 'Attempted' : 'Not started'}
                    </span>
                  </div>
                  <h3 className="la-lab-title">{lesson.labs.review.title}</h3>
                  <div className="la-lab-meta">
                    {lesson.labs.review.domain ? <span className="lab-chip">{lesson.labs.review.domain}</span> : null}
                    <span>Find and patch the bugs</span>
                    <span className="la-lab-go">Review PR <ArrowRight size={14} aria-hidden /></span>
                  </div>
                </Link>
              </div>
            )}
            {lesson.practice_questions && lesson.practice_questions.length > 0 && (
              <div className="mt-8">
                <h3 id="used-in-h" className="text-[16px] font-[650]">Where you'll use this</h3>
                <ul aria-labelledby="used-in-h" className="mt-2 grid">
                  {lesson.practice_questions.map((q) => (
                    <li key={q.slug} className="border-b" style={{ borderColor: 'var(--ds-line)' }}>
                      <Link to={`/practice/${q.slug}`} className="flex items-center gap-3 py-2.5 text-[15px] no-underline" style={{ color: 'var(--ds-text)' }}>
                        <span className="font-[550]" style={{ color: 'var(--ds-accent-text)' }}>{q.title}</span>
                        <span className="ml-auto text-[13px]" style={{ color: 'var(--ds-text-3)' }}>{q.difficulty}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          {v3 && (
            <details className="mt-10 border-t pt-4 text-[14px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
              <summary className="cursor-pointer font-[600]" style={{ color: 'var(--ds-text)' }}>Sources checked for this lesson</summary>
              <ul className="mt-3 grid gap-2">{v3.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" style={{ color: 'var(--ds-accent-text)' }}>{s.title}</a></li>)}</ul>
            </details>
          )}
          {c && c.sources.length > 0 && (
            <details className="mt-10 border-t pt-4 text-[14px]" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text-2)' }}>
              <summary className="cursor-pointer font-[600]" style={{ color: 'var(--ds-text)' }}>Further reading</summary>
              <ul className="mt-3 grid gap-2">{c.sources.map((s) => <li key={s}><a href={s} target="_blank" rel="noreferrer" style={{ color: 'var(--ds-accent-text)' }}>{new URL(s).hostname.replace(/^www\./, '')}</a></li>)}</ul>
            </details>
          )}
          {error && <div className="mt-4"><ErrorNote message={error} /></div>}
        </>}

        {(prev || next) && (
          <nav className="mt-10 pt-6 border-t grid gap-3 sm:grid-cols-2" style={{ borderColor: 'var(--ds-line)' }} aria-label="Lesson navigation">
            {prev ? <Link to={`/tracks/${track}/${prev.id}`} className="ds-card-link rounded-[var(--ds-radius-m)] border p-4 no-underline" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
              <span className="flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--ds-text-2)' }}><ArrowLeft size={14} aria-hidden /> Previous</span>
              <span className="font-[600]">{displayTitle(prev.title)}</span>
            </Link> : <span />}
            {next && <Link to={`/tracks/${track}/${next.id}`} className="ds-card-link rounded-[var(--ds-radius-m)] border p-4 no-underline sm:text-right" style={{ borderColor: 'var(--ds-line)', color: 'var(--ds-text)' }}>
              <span className="flex items-center gap-1.5 text-[13px] sm:justify-end" style={{ color: 'var(--ds-text-2)' }}>Next <ArrowRight size={14} aria-hidden /></span>
              <span className="font-[600]">{displayTitle(next.title)}{!next.ready && <span className="sr-only"> (locked)</span>}</span>
            </Link>}
          </nav>
        )}
      </article>

      {!focus && lesson.ready && (
        <aside className="hidden xl:block sticky top-[76px] self-start" aria-label="On this page">
          <p className="text-[13px] font-[600] mb-3" style={{ color: 'var(--ds-text-3)' }}>On this page</p>
          <Contents sections={sections} active={active} onJump={jump} checks={checkList.length ? `${passed} / ${checkList.length}` : undefined} />
        </aside>
      )}
    </div>
  )
}

function Section({ id, n, title, children }: { id: string; n?: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="pt-12" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-[25px] sm:text-[28px] leading-tight mb-5">
        {n !== undefined && <span className="ds-num mr-2" style={{ color: 'var(--ds-text-3)' }}>{n}.</span>}{title}
      </h2>
      {children}
    </section>
  )
}

function Prose({ text }: { text: string }) {
  return <div className="ds-prose max-w-[70ch]">{text.split(/\n{2,}/).map((p, i) => <p key={i}><InlineCodeText text={p} /></p>)}</div>
}

/** On this page: one 2px marker slides to the section you are reading (decision #16). */
function Contents({ sections, active, onJump, checks }: { sections: [string, string][]; active: string; onJump: (id: string) => void; checks?: string }) {
  const listRef = useRef<HTMLOListElement>(null)
  const markerRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  useLayoutEffect(() => {
    const link = listRef.current?.querySelector<HTMLElement>('[aria-current="true"]')
    const m = markerRef.current
    if (!link || !m) return
    // A 1px base sized with scaleY, so moving between one- and two-line entries animates too. No slide on first placement.
    if (!placed.current) m.style.transition = 'none'
    m.style.transform = `translateY(${link.offsetTop}px) scaleY(${link.offsetHeight})`
    if (!placed.current) { void m.offsetWidth; m.style.transition = ''; placed.current = true }
  }, [active])
  return (
    <ol ref={listRef} className="relative grid">
      <span aria-hidden className="absolute left-0 top-0 bottom-0 w-[2px] rounded-full" style={{ background: 'var(--ds-line)' }} />
      <span ref={markerRef} aria-hidden className="ds-toc-marker absolute left-0 top-0 w-[2px] h-px origin-top" style={{ background: 'var(--ds-accent)' }} />
      {sections.map(([id, label]) => (
        <li key={id}>
          <a href={`#${id}`} className="ds-toc-link" aria-current={active === id ? 'true' : undefined} onClick={(e) => { e.preventDefault(); onJump(id) }}>
            {label}{id === 'check' && checks && <span className="ds-num ml-1.5" style={{ color: 'var(--ds-text-3)', fontWeight: 450 }}>{checks}</span>}
          </a>
        </li>
      ))}
    </ol>
  )
}

/** The track's lessons by module. Locked lessons keep their titles (§ 6.2). */
function LessonList({ path, track, trackName, currentId, mastered, fresh, onNavigate }: {
  path: LearningPath; track: string; trackName: string; currentId: string; mastered: boolean; fresh: boolean; onNavigate?: () => void
}) {
  // This lesson's own result is newer than the path we loaded with it.
  const isDone = (id: string, m: boolean) => (id === currentId ? mastered : m)
  const all = path.modules.flatMap((m) => m.lessons)
  const numberOf = new Map(all.map((l, i) => [l.id, i + 1]))
  // Lessons above the one you are on count as passed: the line fills up to you. Only mastered ones get a check.
  const hereAt = numberOf.get(currentId) ?? 0
  return (
    <div>
      <Link to={`/tracks/${track}`} onClick={onNavigate} className="flex items-center gap-2 font-[650] text-[15px] no-underline" style={{ color: 'var(--ds-text)' }}>
        <CitadelIcon id={track} size={16} /> {trackName}
        <span className="ds-num ml-auto text-[13px] font-[500]" style={{ color: 'var(--ds-text-3)' }}>{all.filter((l) => isDone(l.id, l.mastered)).length}/{all.length}</span>
      </Link>
      {path.modules.filter((m) => m.lessons.length).map((m) => (
        <div key={m.id} className="mt-5">
          <p className="text-[12.5px] font-[600] mb-1.5" style={{ color: 'var(--ds-text-3)' }}>{displayTitle(m.title)}</p>
          <ol className="grid gap-px">
            {m.lessons.map((l, i) => {
              const done = isDone(l.id, l.mastered), here = l.id === currentId
              const last = i === m.lessons.length - 1
              const passed = done || (numberOf.get(l.id) ?? 0) < hereAt
              return (
                <li key={l.id} className="relative">
                  {/* Thin line to the next lesson; it fills once this one is done. */}
                  {!last && <span aria-hidden className="ds-station-line" data-done={passed || undefined} />}
                  <Link to={`/tracks/${track}/${l.id}`} onClick={onNavigate} aria-current={here ? 'page' : undefined}
                    className="ds-station-link relative flex items-start gap-2.5 px-2 py-[6px] rounded-[var(--ds-radius-s)] no-underline text-[13.5px] leading-snug"
                    style={here ? { background: 'var(--ds-sunken)', color: 'var(--ds-text)', fontWeight: 650 } : { color: 'var(--ds-text-2)' }}>
                    <span aria-hidden className={`relative z-[1] mt-[1px] grid place-items-center size-4 shrink-0 rounded-full ${here ? 'ds-station-here' : ''} ${done && here && fresh ? 'ds-reveal' : ''}`} style={{
                      border: `2px solid ${passed ? 'var(--ds-success)' : here ? 'var(--ds-accent)' : 'var(--ds-line-strong)'}`,
                      background: done ? 'var(--ds-success)' : 'var(--ds-surface)',
                    }}>
                      {done ? <Check size={10} strokeWidth={3.5} color="var(--ds-surface)" /> : !l.ready && <Lock size={8} strokeWidth={3} style={{ color: 'var(--ds-text-3)' }} />}
                    </span>
                    <span className="ds-num w-4 shrink-0 text-right" style={{ color: 'var(--ds-text-3)', fontWeight: 450 }}>{numberOf.get(l.id)}</span>
                    <span>{displayTitle(l.title)}{done ? <span className="sr-only"> (done)</span> : !l.ready && <span className="sr-only"> (locked)</span>}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </div>
  )
}

/** Below 1024px the lesson list lives in a Radix Dialog drawer (AGENTS.md invariant 4). */
function LessonDrawer({ title, children }: { title: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const container = document.querySelector<HTMLElement>('[data-ds]')
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="ds-btn ds-btn--secondary ds-btn--s shrink-0 lg:hidden"><ListTree size={14} aria-hidden /> Lessons</Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-40" style={{ background: 'rgb(0 0 0 / 0.45)' }} />
        <Dialog.Content aria-describedby={undefined} className="ds-scroll-quiet fixed inset-y-0 left-0 z-50 w-[300px] max-w-[85vw] overflow-y-auto p-4 pt-14"
          style={{ background: 'var(--ds-surface)', boxShadow: 'var(--ds-shadow-overlay)' }}>
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2 absolute right-3 top-3" aria-label="Close lessons" style={{ color: 'var(--ds-text-2)' }}><X size={18} aria-hidden /></Dialog.Close>
          {children(() => setOpen(false))}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
