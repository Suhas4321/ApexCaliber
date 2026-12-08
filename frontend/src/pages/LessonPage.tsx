import { ArrowLeft, ArrowRight, CheckCircle2, LockKeyhole } from 'lucide-react'
import { displayTitle } from '../components/learn/format'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { CheckResult, LessonDetail } from '../api/learningTypes'
import { ErrorNote, Skeleton } from '../components/ui'
import InlineCodeText from '../components/ui/InlineCodeText'
import RightTocRail from '../components/ui/RightTocRail'
import StoryDeck from '../components/ui/StoryDeck'
import LessonModel from '../components/learning/LessonModel'

export default function LessonPage() {
  const { lessonId = '' } = useParams()
  const [search] = useSearchParams()
  const requestedPractice = search.get('practice')
  const practiceSlug = requestedPractice && /^[a-z0-9-]+$/.test(requestedPractice) ? requestedPractice : null
  return (
    <LessonView
      key={`${lessonId}:${practiceSlug ?? ''}`}
      lessonId={lessonId}
      practiceSlug={practiceSlug}
    />
  )
}

// B-3: the step lives in ?step= so refresh, Back and shared links keep it.
const STEPS = ['understand', 'see', 'check'] as const

function LessonView({ lessonId, practiceSlug }: { lessonId: string; practiceSlug: string | null }) {
  const [search, setSearch] = useSearchParams()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const phase = Math.max(0, STEPS.indexOf(search.get('step') as (typeof STEPS)[number])) as 0 | 1 | 2
  const [lesson, setLesson] = useState<LessonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [results, setResults] = useState<Record<number, CheckResult>>({})
  const [busy, setBusy] = useState<number | null>(null)
  const [unlocked, setUnlockedPhase] = useState<0 | 1 | 2>(phase)
  // A finished lesson keeps every step open for review.
  const unlockedPhase = (lesson?.mastered ? 2 : Math.max(unlocked, phase)) as 0 | 1 | 2
  const [nextLesson, setNextLesson] = useState<{ id: string; title: string } | null>(null)
  const [practiceLessons, setPracticeLessons] = useState<Array<{ id: string; title: string; mastered: boolean }> | null>(null)
  const [practiceTitle, setPracticeTitle] = useState<string | null>(null)
  const [revealedExample, setRevealedExample] = useState(false)
  const focusStep = useRef(false)
  const [ownExplanation, setOwnExplanation] = useState('')
  useEffect(() => {
    let active = true
    api.lesson(lessonId).then((item) => {
      if (!active) return
      // Old /lesson/:id links: swap in the canonical /tracks/:track/:lesson address, keeping ?query.
      if (pathname.startsWith('/lesson/')) {
        navigate(`/tracks/${item.citadel_id}/${item.id}${window.location.search}`, { replace: true })
        return
      }
      setLesson(item)
      if (practiceSlug) {
        api.question(practiceSlug).then((question) => {
          if (active && question.required_lessons.some((required) => required.id === item.id)) {
            setPracticeLessons(question.required_lessons)
            setPracticeTitle(question.title)
          }
        }).catch(() => {})
      }
      api.learningPath(item.citadel_id).then((path) => {
        if (!active) return
        const ordered = path.modules.flatMap((module) => module.lessons)
        const index = ordered.findIndex((candidate) => candidate.id === item.id)
        const next = index >= 0 ? ordered[index + 1] : null
        if (next) setNextLesson({ id: next.id, title: next.title })
      }).catch(() => {})
    }).catch((e) => { if (active) setError(e.message) })
    return () => { active = false }
  }, [lessonId, practiceSlug, pathname, navigate])

  function advance(next: 1 | 2) {
    setUnlockedPhase(next)
    goToPhase(next)
  }

  function goToPhase(next: 0 | 1 | 2) {
    setSearch((prev) => {
      const params = new URLSearchParams(prev)
      if (next === 0) params.delete('step')
      else params.set('step', STEPS[next])
      return params
    }, { preventScrollReset: true })
    focusStep.current = true
  }

  // The router applies ?step after this render, so focus the new step once it is on screen.
  // Only user-chosen step changes move focus; Back, Forward and refresh leave it alone.
  useEffect(() => {
    if (!focusStep.current) return
    focusStep.current = false
    const target = document.getElementById('lesson-stage-content')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [phase])

  async function submit(index: number) {
    if (answers[index] === undefined) return
    setBusy(index)
    try {
      const result = await api.checkLesson(lessonId, index, answers[index])
      setResults((current) => ({ ...current, [index]: result }))
      setLesson((current) => current && ({ ...current, passed_checks: result.passed_checks, mastered: result.mastered }))
      if (result.mastered) setPracticeLessons((current) => current?.map((item) => item.id === lessonId ? { ...item, mastered: true } : item) ?? null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not check answer') }
    finally { setBusy(null) }
  }

  if (error && !lesson) return <div className="shell py-8"><ErrorNote message={error} /></div>
  if (!lesson) return <div className="shell py-8"><Skeleton className="h-64 rounded-2xl" /></div>
  const c = lesson.content
  const firstMissingPrerequisite = lesson.prerequisite_details.find((parent) => !parent.mastered)
  const practiceQuery = practiceSlug ? `?practice=${encodeURIComponent(practiceSlug)}` : ''
  const nextRequired = practiceLessons?.find((item) => !item.mastered)
  const nextUrl = practiceSlug && practiceLessons
    ? nextRequired ? `/lesson/${nextRequired.id}${practiceQuery}` : `/practice/${practiceSlug}`
    : practiceSlug ? `/practice/${practiceSlug}`
    : nextLesson ? `/tracks/${lesson.citadel_id}/${nextLesson.id}` : `/tracks/${lesson.citadel_id}?module=${lesson.module_id}`
  const nextLabel = practiceSlug
    ? nextRequired ? `Next idea: ${displayTitle(nextRequired.title)}` : 'Continue to the question'
    : nextLesson ? `Next: ${displayTitle(nextLesson.title)}` : 'Back to the module'
  return <div className="study-page study-reading study-lesson space-y-8 xl:max-w-[1040px]">
    <div className="xl:flex xl:items-start xl:gap-10">
      <div className="min-w-0 flex-1 space-y-8">
    <Link to={`/tracks/${lesson.citadel_id}?module=${lesson.module_id}`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-chalk"><ArrowLeft size={16} /> All lessons</Link>
    {practiceTitle && practiceLessons && <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line py-3 text-sm"><span className="text-muted">Preparing for <strong className="text-chalk">{practiceTitle}</strong> · Idea {practiceLessons.findIndex((item) => item.id === lesson.id) + 1} of {practiceLessons.length}</span><Link to={`/practice/${practiceSlug}`} className="font-medium text-cyan hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">View question <ArrowRight size={14} className="inline" /></Link></div>}
    {!lesson.ready ? <div className="border-t border-line pt-6 space-y-4">
      <LockKeyhole className="text-cyan" />
      <h1 className="font-plate text-2xl text-chalk">Start with the first missing idea</h1>
      <p className="max-w-[70ch] text-base text-muted">This lesson builds on the ideas below. Follow them in order, then return here.</p>
      <ol className="divide-y divide-line border-y border-line">{lesson.prerequisite_details.map((parent, index) => <li key={parent.id} className="flex items-center gap-3 px-2 py-3.5"><span className="font-mono text-xs text-muted">{index + 1}</span><span className="flex-1 text-chalk">{parent.title}</span><span className="text-xs text-muted">{parent.mastered ? 'Done' : 'To learn'}</span></li>)}</ol>
      {firstMissingPrerequisite && <Link to={`/lesson/${firstMissingPrerequisite.id}${practiceQuery}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">Start with {firstMissingPrerequisite.title} <ArrowRight size={15} /></Link>}
      <Link to={`/tracks/${lesson.citadel_id}?module=${lesson.module_id}`} className="block text-sm text-muted underline">See every lesson in this module</Link>
    </div> : <>
      <header className="border-b border-line pb-6"><div className="text-xs font-semibold uppercase tracking-widest text-cyan">Lesson {lesson.position} · {lesson.mastered ? 'Checks complete' : 'Learning'}</div><h1 className="mt-3 font-plate text-3xl font-semibold text-chalk">{displayTitle(lesson.title)}</h1><p className="mt-2 max-w-[70ch] text-base leading-7 text-muted"><InlineCodeText text={lesson.summary} /></p>{lesson.mastered && <Link to={nextUrl} className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-cyan hover:text-chalk"><InlineCodeText text={nextLabel} /> <ArrowRight size={16} /></Link>}</header>
      <nav aria-label="Lesson steps" className="lesson-stepper grid grid-cols-3 border-b border-line">{(['Understand', 'Explore', 'Check'] as const).map((label, index) => <button key={label} type="button" disabled={index > unlockedPhase} aria-current={phase === index ? 'step' : undefined} onClick={() => goToPhase(index as 0 | 1 | 2)} className={`-mb-px min-h-[44px] border-b-2 px-2 py-3 text-left text-xs font-semibold transition-colors sm:px-4 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--study-accent)] ${phase === index ? 'border-cyan text-chalk' : 'border-transparent text-muted hover:text-chalk disabled:cursor-not-allowed disabled:opacity-45'}`}><span className="mr-2 font-mono text-cyan">{index + 1}</span>{label}</button>)}</nav>
      {phase === 0 && <div id="lesson-stage-content" tabIndex={-1} className="scroll-mt-[calc(var(--app-header)+80px)] space-y-8">
      <section className="border-b border-line pb-6"><div className="text-xs font-semibold uppercase tracking-widest text-cyan">Imagine this</div><p className="mt-2 max-w-[70ch] text-lg leading-relaxed text-chalk"><InlineCodeText text={c.situation} /></p></section>
      <section className="space-y-4"><h2 className="font-plate text-2xl font-semibold text-chalk">Build the idea</h2><p className="max-w-[72ch] text-base leading-7 text-chalk/90"><InlineCodeText text={c.explanation} /></p><dl className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">{c.terms.map((term) => <div key={term.name} className="py-4 sm:px-4 first:sm:pl-0 last:sm:pr-0"><dt className="font-semibold text-chalk"><InlineCodeText text={term.name} /></dt><dd className="mt-1 text-sm leading-6 text-muted"><InlineCodeText text={term.meaning} /></dd></div>)}</dl></section>
      <button type="button" onClick={() => advance(1)} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-[transform,background-color] duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">See examples <ArrowRight size={16} /></button>
      </div>}
      {phase === 1 && <div id="lesson-stage-content" tabIndex={-1} className="scroll-mt-[calc(var(--app-header)+80px)] space-y-8">
      <section className="space-y-3"><div><div className="text-xs font-semibold uppercase tracking-widest text-cyan">I do</div><h2 className="mt-1 font-plate text-2xl font-semibold text-chalk">Watch the idea work</h2></div><p className="max-w-[72ch] text-base leading-7 text-chalk/90"><InlineCodeText text={c.worked_example} /></p></section>
      <section className="space-y-4 border-t border-line pt-6"><div className="text-xs font-semibold uppercase tracking-widest text-cyan">You try · a different setting</div><h2 className="font-plate text-xl font-semibold text-chalk"><InlineCodeText text={c.second_example_prompt} /></h2><label htmlFor="own-explanation" className="block text-sm text-muted">Think it through in your own words. Your note stays on this page and is not graded.</label><textarea id="own-explanation" rows={3} value={ownExplanation} onChange={(event) => setOwnExplanation(event.target.value)} onInput={(event) => { event.currentTarget.style.height = 'auto'; event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px` }} placeholder="What do you think happens, and why?" className="w-full resize-none rounded-lg border border-line bg-panel px-4 py-3 text-sm leading-6 text-chalk placeholder:text-faint focus-visible:border-cyan focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]" /><button type="button" aria-expanded={revealedExample} aria-controls="second-example-answer" onClick={() => setRevealedExample((current) => !current)} className="min-h-[44px] rounded-lg border border-line-strong bg-panel px-4 py-2 text-sm font-semibold text-cyan transition-colors hover:bg-panel-2 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">{revealedExample ? 'Hide example' : 'Compare with an example'}</button><div id="second-example-answer" hidden={!revealedExample} className="border-t border-line pt-4"><div className="text-xs font-semibold uppercase tracking-widest text-cyan">One way to explain it</div><p className="mt-2 max-w-[72ch] text-base leading-7 text-chalk/90"><InlineCodeText text={c.second_example} /></p></div></section>
      <aside className="border-y border-line py-4"><div className="text-xs font-semibold uppercase tracking-widest text-amber">Common confusion</div><p className="mt-1 max-w-[72ch] text-sm leading-6 text-chalk/90"><InlineCodeText text={c.misconception} /></p></aside>
      {c.stories && c.stories.length > 0 && (
        <StoryDeck
          key={`${lesson.id}-stories`}
          title="Production Field Notes"
          subtitle="Expand any case study to see why this rule prevents 2 AM failures"
          stories={c.stories}
        />
      )}
      {c.visual && <LessonModel key={lesson.id} visual={c.visual} />}
      <div className="flex flex-wrap gap-3"><button type="button" onClick={() => goToPhase(0)} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line-strong px-4 py-2.5 text-sm text-chalk transition-colors hover:bg-panel-2 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"><ArrowLeft size={16} /> Review idea</button><button type="button" onClick={() => advance(2)} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan px-5 py-2.5 text-sm font-semibold text-[var(--study-on-accent)] transition-[transform,background-color] duration-150 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">Check understanding <ArrowRight size={16} /></button></div>
      </div>}
      {phase === 2 && <div id="lesson-stage-content" tabIndex={-1} className="scroll-mt-[calc(var(--app-header)+80px)] space-y-8">
      <section className="space-y-6"><div><div className="text-xs font-semibold uppercase tracking-widest text-cyan">Check your understanding</div><h2 className="mt-1 font-plate text-2xl font-semibold text-chalk">Try two situations</h2><p className="text-sm text-muted">You can retry. The explanation appears after each choice.</p></div>{c.checks.map((check, index) => <article key={index} className="border-t border-line pt-6 space-y-4"><h3 className="text-base font-semibold text-chalk">{index + 1}. <InlineCodeText text={check.prompt} /></h3><div className="divide-y divide-line border-y border-line">{check.choices.map((choice, choiceIndex) => <label key={choiceIndex} className={`flex min-h-[44px] cursor-pointer items-start gap-3 px-3 py-3 text-sm transition-colors ${answers[index] === choiceIndex ? 'bg-cyan/10 text-chalk' : 'text-muted hover:bg-panel-2/60 hover:text-chalk'}`}><input type="radio" name={`check-${index}`} checked={answers[index] === choiceIndex} onChange={() => setAnswers((current) => ({ ...current, [index]: choiceIndex }))} className="mt-0.5 accent-cyan focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]" /><span><InlineCodeText text={choice} /></span></label>)}</div><button type="button" disabled={answers[index] === undefined || busy !== null || lesson.passed_checks.includes(index)} onClick={() => submit(index)} className="min-h-[44px] rounded-lg bg-cyan px-4 py-2 text-sm font-semibold text-[var(--study-on-accent)] transition-[transform,background-color] duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">{lesson.passed_checks.includes(index) ? 'Understood' : busy === index ? 'Checking…' : 'Check answer'}</button>{results[index] && <p role="status" className={`border-t border-line pt-3 text-sm ${results[index].correct ? 'text-success' : 'text-amber'}`}>{results[index].correct ? 'Yes. ' : 'Try again. '}<InlineCodeText text={results[index].explanation} /></p>}</article>)}</section>
      {lesson.mastered && <div className="border-y border-emerald/40 py-5"><div className="flex items-center gap-2 font-semibold text-success"><CheckCircle2 size={18} /> Checks complete</div><p className="mt-1 text-sm text-muted">You can now build on this idea. Try it again later to make sure it sticks.</p><Link to={nextUrl} className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-cyan hover:text-chalk"><InlineCodeText text={nextLabel} /> <ArrowRight size={16} /></Link></div>}
      <button type="button" onClick={() => goToPhase(1)} className="inline-flex min-h-[44px] items-center gap-2 text-sm text-muted hover:text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]"><ArrowLeft size={16} /> Revisit examples</button>
      </div>}
      <details className="border-t border-line pt-4 text-sm text-muted"><summary className="cursor-pointer font-medium text-chalk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--study-accent)]">Further reading</summary><ul className="mt-3 space-y-2">{c.sources.map((source) => <li key={source}><a href={source} target="_blank" rel="noreferrer" className="text-cyan underline">{new URL(source).hostname.replace(/^www\./, '')}</a></li>)}</ul></details>
      {error && <ErrorNote message={error} />}
    </>}
      </div>
      {lesson.ready && (
        <RightTocRail
          title="Lesson Outline"
          progressLabel={`Lesson ${lesson.position} · ${lesson.mastered ? 'Mastered' : 'In progress'}`}
          items={[
            {
              id: 'phase-0',
              label: '1. Understand',
              meta: 'Situation & key terms',
              active: phase === 0,
              done: unlockedPhase > 0 || lesson.mastered,
              onSelect: () => goToPhase(0),
            },
            {
              id: 'phase-1',
              label: '2. Explore',
              meta: 'Walkthrough & field notes',
              active: phase === 1,
              done: unlockedPhase > 1 || lesson.mastered,
              disabled: unlockedPhase < 1 && !lesson.mastered,
              onSelect: () => goToPhase(1),
            },
            {
              id: 'phase-2',
              label: '3. Check',
              meta: 'Understanding checks',
              active: phase === 2,
              done: lesson.mastered,
              disabled: unlockedPhase < 2 && !lesson.mastered,
              onSelect: () => goToPhase(2),
            },
          ]}
        />
      )}
    </div>
  </div>
}
