import { ArrowRight, BookOpen, Check, ChevronDown, EyeOff, History, X } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { InterviewWindow, OutcomeIn, Patterns, PrepChoiceIn, PrepSet, PrepSetItem, PrepSets } from '../../api/prepTypes'
import { ErrorNote, Skeleton } from '../ui'
import { shortName } from './patternNames'
import './prep.css'

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }
const TOP_N = ['top-30', 'top-50', 'top-75', 'top-100', 'top-120']
const WINDOWS: { id: InterviewWindow; label: string; days: number | null }[] = [
  { id: '1w', label: 'This week', days: 7 },
  { id: '2w', label: 'In 2 weeks', days: 14 },
  { id: '1m', label: 'In a month', days: 30 },
  { id: '3m', label: 'In 3 months', days: 90 },
  { id: 'none', label: 'No date yet', days: null },
]
const HOURS_A_DAY = [1, 2, 3, 4, 6]

/** Rough study time: minutes per problem by difficulty, rounded to whole hours. Shown as "about". */
const MINUTES = { Easy: 18, Medium: 42, Hard: 50 }
const hours = (s: PrepSet) => Math.max(1, Math.round((s.counts.Easy * MINUTES.Easy + s.counts.Medium * MINUTES.Medium + s.counts.Hard * MINUTES.Hard) / 60))
const mix = (s: PrepSet) => `${s.counts.Easy} Easy · ${s.counts.Medium} Medium · ${s.counts.Hard} Hard`
const day = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** The largest Top N set that fits the time before the interview; Top 75 when there is no date. */
function suggest(sets: PrepSet[], window: InterviewWindow, perDay: number) {
  const days = WINDOWS.find((w) => w.id === window)?.days
  const tops = TOP_N.map((id) => sets.find((s) => s.id === id)).filter((s): s is PrepSet => !!s)
  if (!days) return tops.find((s) => s.id === 'top-75') ?? tops[0]
  const fits = tops.filter((s) => hours(s) <= days * perDay)
  return fits[fits.length - 1] ?? tops[0]
}

export default function SetsView({ patterns }: { patterns: Patterns | null }) {
  const [data, setData] = useState<PrepSets | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    let live = true
    api.prepSets('dsa').then((d) => live && setData(d)).catch((e) => live && setError(e instanceof Error ? e.message : 'Could not load the interview sets'))
    return () => { live = false }
  }, [])

  const save = async (body: PrepChoiceIn) => {
    setError(null)
    try {
      setData(await api.choosePrepSet('dsa', body))
      setPicking(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your choice')
    }
  }
  const answered = async () => setData(await api.prepSets('dsa'))

  if (error && !data) return <div className="mt-8"><ErrorNote message={error} /></div>
  if (!data) return <div className="mt-8 grid gap-3" role="status" aria-label="Loading interview sets">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 rounded-[var(--ds-radius-s)]" />)}</div>

  const chosen = data.choice && data.sets.find((s) => s.id === data.choice!.set_id)
  return (
    <div className="mt-8">
      {error && <div className="mb-4"><ErrorNote message={error} /></div>}
      {!chosen || picking
        ? <Picker data={data} onSave={save} onCancel={chosen ? () => setPicking(false) : undefined} />
        : chosen.complete
          ? <Complete data={data} set={chosen} onSave={save} onAnswered={answered} />
          : <Active data={data} set={chosen} patterns={patterns} onSave={save} onRepick={() => setPicking(true)} />}
    </div>
  )
}

function Radio({ checked, onPick, className, children }: { checked: boolean; onPick: () => void; className: string; children: ReactNode }) {
  return <button type="button" role="radio" aria-checked={checked} tabIndex={checked ? 0 : -1} className={className} onClick={onPick}>{children}</button>
}

/** Arrow keys move the choice inside a radiogroup, as native radios do. */
function arrowKeys(e: React.KeyboardEvent<HTMLDivElement>) {
  const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
  if (!d) return
  const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
  const i = radios.findIndex((r) => r === document.activeElement)
  if (i < 0) return
  e.preventDefault()
  const to = radios[(i + d + radios.length) % radios.length]
  to.click()
  to.focus()
}

function Picker({ data, onSave, onCancel }: { data: PrepSets; onSave: (b: PrepChoiceIn) => void; onCancel?: () => void }) {
  const [when, setWhen] = useState<InterviewWindow>(data.choice?.interview_window ?? '2w')
  const [perDay, setPerDay] = useState(data.choice?.hours_per_day ?? 2)
  const suggested = suggest(data.sets, when, perDay)
  const [picked, setPicked] = useState<string | null>(data.choice?.set_id ?? null)
  const [saving, setSaving] = useState(false)
  const sel = data.sets.find((s) => s.id === (picked ?? suggested?.id))
  const campus = data.sets.find((s) => s.id === 'campus-40')
  const w = WINDOWS.find((x) => x.id === when)!

  const start = async (setId: string) => {
    setSaving(true)
    await onSave({ set_id: setId, interview_window: when, hours_per_day: perDay, hide_hints: data.choice?.hide_hints ?? true })
    setSaving(false)
  }

  return (
    <section className="prep-card prep-stack" aria-labelledby="pick-h">
      <div>
        <h2 id="pick-h" className="prep-h2">Interview coming up?</h2>
        <p className="prep-lede">Do a short set of the problems most often reported in 2025–26 interviews, instead of all 191. Problems you've already solved count straight away.</p>
      </div>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <div>
          <p id="when-h" className="text-[13px] font-[600] mb-2">When is your interview?</p>
          <div role="radiogroup" aria-labelledby="when-h" className="prep-pills" onKeyDown={arrowKeys}>
            {WINDOWS.map((x) => <Radio key={x.id} checked={when === x.id} className="prep-pill" onPick={() => { setWhen(x.id); setPicked(null) }}>{x.label}</Radio>)}
          </div>
        </div>
        <label className="text-[13px] font-[600]">Hours a day
          <select className="prep-select ml-2" value={perDay} onChange={(e) => { setPerDay(Number(e.target.value)); setPicked(null) }}>
            {HOURS_A_DAY.map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
        </label>
      </div>
      <div role="radiogroup" aria-label="Interview set" className="prep-setgrid" onKeyDown={arrowKeys}>
        {TOP_N.map((id) => data.sets.find((s) => s.id === id)).filter((s): s is PrepSet => !!s).map((s) => (
          <Radio key={s.id} checked={sel?.id === s.id} className="prep-setcard" onPick={() => setPicked(s.id)}>
            {s.id === suggested?.id && <span className="prep-badge prep-badge--acc tag">Suggested</span>}
            <span className="n">{s.title}</span>
            <span className="prep-small block mt-0.5">{s.size} problems · about {hours(s)}{'\u00a0'}h{s.solved ? ` · ${s.solved} solved` : ''}</span>
            <span className="prep-small block mt-2">{s.blurb}</span>
            <span className="prep-mix block">{mix(s)}</span>
          </Radio>
        ))}
      </div>
      {campus && (
        <div className="prep-well">
          <BookOpen size={20} aria-hidden className="mt-0.5 shrink-0" style={{ color: 'var(--ds-text-2)' }} />
          <div className="grow min-w-0">
            <b className="text-[14px]">{campus.title}</b>
            <p className="prep-small mt-0.5">{campus.blurb} {campus.size} Easy problems, about {hours(campus)}{'\u00a0'}h.</p>
          </div>
          <button type="button" className="ds-btn ds-btn--secondary ds-btn--s shrink-0" disabled={saving} onClick={() => start(campus.id)}>Choose</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="prep-faint max-w-[56ch]">
          {suggested && `Suggested for ${w.days ? w.label.toLowerCase() : 'no fixed date'} at about ${perDay} ${perDay === 1 ? 'hour' : 'hours'} a day. `}
          Chosen from interview reports and popular prep lists; no list can promise what you'll be asked. Updated {day(new Date(data.last_reviewed))} {new Date(data.last_reviewed).getFullYear()}.
        </p>
        <div className="flex flex-wrap gap-2">
          {onCancel && <button type="button" className="ds-btn ds-btn--ghost" onClick={onCancel}>Cancel</button>}
          {sel && <button type="button" className="ds-btn ds-btn--primary" disabled={saving} aria-busy={saving} onClick={() => start(sel.id)}>Start {sel.title} <ArrowRight size={16} aria-hidden /></button>}
        </div>
      </div>
    </section>
  )
}

function Active({ data, set, patterns, onSave, onRepick }: { data: PrepSets; set: PrepSet; patterns: Patterns | null; onSave: (b: PrepChoiceIn) => void; onRepick: () => void }) {
  const choice = data.choice!
  const items = set.items
  const next = items.find((i) => !i.solved)
  const due = items.filter((i) => i.review_due)
  const left = items.length - set.solved
  const w = WINDOWS.find((x) => x.id === choice.interview_window)
  const deadline = w?.days ? new Date(new Date(choice.started_at).getTime() + w.days * 86_400_000) : null
  const daysLeft = deadline ? Math.ceil((deadline.getTime() - Date.now()) / 86_400_000) : null
  const change = (patch: Partial<PrepChoiceIn>) => onSave({ set_id: choice.set_id, interview_window: choice.interview_window, hours_per_day: choice.hours_per_day, hide_hints: choice.hide_hints, ...patch })

  // Core coverage: totals come from the pattern index, so hidden patterns stay hidden on the rows.
  const inSet = new Set(items.map((i) => i.slug))
  const solvedSlugs = new Set(items.filter((i) => i.solved).map((i) => i.slug))
  const covered = (patterns?.patterns ?? []).filter((p) => p.priority === 'core').map((p) => {
    const tot = p.problems.filter((s) => inSet.has(s))
    return { id: p.id, name: shortName(p.id, p.name), done: tot.filter((s) => solvedSlugs.has(s)).length, total: tot.length }
  }).filter((c) => c.total > 0)

  const concepts = [...new Map(items.flatMap((i) => (i.refresher ? [[i.refresher.id, i.refresher] as const] : []))).values()]

  return (
    <section className="prep-stack" aria-labelledby="set-h">
      <div className="prep-sum">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="set-h" className="prep-h2">{set.title}</h2>
            <span className="prep-small ds-num">{set.solved} of {items.length} solved{w?.days ? ` · interview ${w.label.toLowerCase()}` : ''}</span>
          </div>
          <div className="ds-progress mt-3 mb-2 max-w-[520px]" role="progressbar" aria-label={`${set.title} progress`} aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={set.solved}>
            <span style={{ transform: `scaleX(${items.length ? set.solved / items.length : 0})` } as CSSProperties} />
          </div>
          {deadline && daysLeft !== null && left > 0 && (
            <p className="prep-small">{daysLeft > 0 ? `About ${Math.ceil(left / daysLeft)} a day finishes it by ${day(deadline)}.` : `Your planned date (${day(deadline)}) has passed. ${left} left.`}</p>
          )}
        </div>
        {next && <Link to={`/practice/${next.slug}`} className="ds-btn ds-btn--primary max-w-full"><span className="truncate">Next: {next.title}</span> <ArrowRight size={16} aria-hidden className="shrink-0" /></Link>}
      </div>

      <div className="prep-tools">
        <label className="prep-small flex items-center gap-2">Set
          <select className="prep-select" value={set.id} aria-label="Change set" onChange={(e) => change({ set_id: e.target.value })}>
            {data.sets.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
        <button type="button" role="switch" aria-checked={choice.hide_hints} className="prep-switch" onClick={() => change({ hide_hints: !choice.hide_hints })}>
          <i aria-hidden />Hide patterns until solved
        </button>
        <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={onRepick}>Change date or set</button>
      </div>

      {covered.length > 0 && (
        <div>
          <p className="prep-label mb-2">Core patterns covered</p>
          <div className="prep-covered">{covered.map((c) => <span key={c.id} className="prep-chip ds-num" data-on={c.done > 0}>{c.name} {c.done}/{c.total}</span>)}</div>
        </div>
      )}

      {due.length > 0 && (
        <Link to={`/practice/${due[0].slug}`} className="prep-well">
          <History size={18} aria-hidden className="shrink-0" style={{ color: 'var(--ds-warning)' }} />
          <span className="grow text-[14px]"><b>{due.length} {due.length === 1 ? 'problem' : 'problems'} due for review.</b> <span style={{ color: 'var(--ds-text-2)' }}>A quick re-solve keeps {due.length === 1 ? 'it' : 'them'} fresh.</span></span>
          <ArrowRight size={16} aria-hidden style={{ color: 'var(--ds-text-3)' }} />
        </Link>
      )}

      {concepts.length > 0 && (
        <details className="prep-list">
          <summary className="prep-sec">
            <BookOpen size={18} aria-hidden style={{ color: 'var(--ds-text-2)' }} />
            <span className="grow text-[14px]"><b>Concepts behind this set</b> <span style={{ color: 'var(--ds-text-2)' }}>· {concepts.length} short lessons · optional</span></span>
            <ChevronDown size={18} aria-hidden className="chev" />
          </summary>
          <ul>
            {concepts.map((c) => (
              <li key={c.id} className="prep-item" style={{ gridTemplateColumns: '24px minmax(0,1fr)' }}>
                <span className="prep-st" data-s={c.mastered ? 'done' : undefined} aria-hidden>{c.mastered && <Check size={13} strokeWidth={3} />}</span>
                <Link to={`/lesson/${c.id}`} className="ttl">{c.title}{c.mastered && <span className="sr-only">, done</span>}</Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="prep-list">
        {(['A', 'B', 'C'] as const).map((p) => {
          const rows = items.filter((i) => i.pass === p)
          if (!rows.length) return null
          return (
            <details key={p} open>
              <summary className="prep-sec">
                <span className="prep-label">Pass {p}</span>
                <h3 className="grow">{data.pass_names[p]}</h3>
                <span className="prep-faint ds-num">{rows.filter((r) => r.solved).length}/{rows.length}</span>
                <ChevronDown size={18} aria-hidden className="chev" />
              </summary>
              <ol aria-label={`Pass ${p}: ${data.pass_names[p]}`}>{rows.map((it) => <ItemRow key={it.slug} it={it} isNext={it.slug === next?.slug} patterns={patterns} />)}</ol>
            </details>
          )
        })}
      </div>
    </section>
  )
}

function ItemRow({ it, isNext, patterns }: { it: PrepSetItem; isNext: boolean; patterns: Patterns | null }) {
  const name = (id: string) => shortName(id, patterns?.patterns.find((p) => p.id === id)?.name)
  const state = it.review_due ? 'due' : it.solved ? 'done' : undefined
  const pat = it.pattern ? <span className="prep-chip">{name(it.pattern)}</span> : <span className="prep-hidden"><EyeOff size={13} aria-hidden />Pattern hidden</span>
  return (
    <li className="prep-item" data-next={isNext}>
      <span className="prep-st" data-s={state} aria-hidden>{state === 'done' && <Check size={13} strokeWidth={3} />}{state === 'due' && <History size={12} />}</span>
      <span className="min-w-0">
        <Link to={`/practice/${it.slug}`} className="ttl">{it.title}</Link>
        <span className="sr-only">{it.solved ? ', solved' : ', not solved'}{it.review_due ? ', due for review' : ''}</span>
        {it.review_due && <span className="prep-badge prep-badge--warn ml-2 align-middle">Due for review</span>}
        <span className="prep-meta-sm"><span style={{ color: TONE[it.difficulty] }}>{it.difficulty}</span> · {it.pattern ? name(it.pattern) : 'Pattern hidden'}</span>
        {it.refresher && <><br /><Link to={`/lesson/${it.refresher.id}`} className="prep-ref"><BookOpen size={13} aria-hidden />Refresher: {it.refresher.title}</Link></>}
      </span>
      <span className="col">{pat}</span>
      <span className="col text-[13px]" style={{ color: TONE[it.difficulty] }}>{it.difficulty}</span>
      <ArrowRight size={14} aria-hidden className="col" style={{ color: 'var(--ds-text-3)' }} />
    </li>
  )
}

const OUTCOMES: { id: NonNullable<OutcomeIn['result']>; label: string }[] = [
  { id: 'offer', label: 'Got an offer' }, { id: 'next_round', label: 'Next round' }, { id: 'rejected', label: 'Not selected' }, { id: 'waiting', label: 'Waiting to hear' },
]

function Complete({ data, set, onSave, onAnswered }: { data: PrepSets; set: PrepSet; onSave: (b: PrepChoiceIn) => void; onAnswered: () => void }) {
  const choice = data.choice!
  const i = TOP_N.indexOf(set.id)
  const up = data.sets.find((s) => s.id === (i >= 0 ? TOP_N[i + 1] : 'top-30'))
  const added = up ? up.items.length - up.items.filter((x) => set.items.some((y) => y.slug === x.slug)).length : 0
  return (
    <section className="prep-stack">
      <div className="prep-card prep-done">
        <div className="big" aria-hidden><Check size={24} strokeWidth={3} /></div>
        <h2 className="prep-h2">{set.title} done. {set.solved} of {set.items.length} solved.</h2>
        {up && <>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" className="ds-btn ds-btn--primary" onClick={() => onSave({ set_id: up.id, interview_window: choice.interview_window, hours_per_day: choice.hours_per_day, hide_hints: choice.hide_hints })}>
              {i >= 0 ? 'Level up to' : 'Go on to'} {up.title} <ArrowRight size={16} aria-hidden />
            </button>
          </div>
          <p className="prep-faint mt-3">{up.title} adds {added} problems. Your {set.solved} solved carry over.</p>
        </>}
      </div>
      {data.outcome_prompt === set.id && <OutcomeAsk setId={set.id} onDone={onAnswered} />}
    </section>
  )
}

function OutcomeAsk({ setId, onDone }: { setId: string; onDone: () => void }) {
  const [had, setHad] = useState<OutcomeIn['had_interview'] | null>(null)
  const [result, setResult] = useState<OutcomeIn['result']>(null)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const send = async (body: OutcomeIn) => {
    setSending(true)
    setError(null)
    try {
      await api.prepOutcome('dsa', body)
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your answer')
      setSending(false)
    }
  }
  const HAD: { id: OutcomeIn['had_interview']; label: string }[] = [{ id: 'yes', label: 'Yes' }, { id: 'not_yet', label: 'Not yet' }, { id: 'skip', label: 'Skip' }]
  return (
    <section className="prep-card prep-stack" aria-labelledby="ask-h">
      <div>
        <div className="flex items-center gap-3">
          <h2 id="ask-h" className="prep-h2 grow text-[19px]">Had an interview yet?</h2>
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" aria-label="Skip this question" disabled={sending}
            onClick={() => send({ set_id: setId, had_interview: 'skip', result: null, note: '' })}><X size={16} aria-hidden /></button>
        </div>
        <p className="prep-small mt-1">One question, asked once. It helps us see whether these sets work. Only you and the site owner can see it.</p>
      </div>
      <div role="radiogroup" aria-labelledby="ask-h" className="prep-choices" onKeyDown={arrowKeys}>
        {HAD.map((h) => (
          <Radio key={h.id} checked={had === h.id} className="ds-choice text-left" onPick={() => { setHad(h.id); if (h.id !== 'yes') setResult(null) }}>
            <span className="ds-choice__dot" aria-hidden />{h.label}
          </Radio>
        ))}
      </div>
      {had === 'yes' && <>
        <div>
          <p id="how-h" className="text-[14px] font-[600] mb-2">How did it go?</p>
          <div role="radiogroup" aria-labelledby="how-h" className="prep-choices" style={{ '--cols': 4 } as CSSProperties} onKeyDown={arrowKeys}>
            {OUTCOMES.map((o) => <Radio key={o.id} checked={result === o.id} className="ds-choice text-left" onPick={() => setResult(o.id)}><span className="ds-choice__dot" aria-hidden />{o.label}</Radio>)}
          </div>
        </div>
        <label className="block text-[14px]"><span className="font-[600]">Anything we should add?</span> <span style={{ color: 'var(--ds-text-3)' }}>(optional)</span>
          <textarea className="prep-textarea" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: they asked a design question about rate limiting." />
        </label>
      </>}
      {error && <ErrorNote message={error} />}
      <div className="flex justify-end">
        <button type="button" className="ds-btn ds-btn--primary" disabled={!had || sending} aria-busy={sending}
          onClick={() => had && send({ set_id: setId, had_interview: had, result: had === 'yes' ? result : null, note: had === 'yes' ? note : '' })}>Send</button>
      </div>
    </section>
  )
}
