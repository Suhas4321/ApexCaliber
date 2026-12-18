import { ArrowRight, BookOpen, Check, ChevronDown, EyeOff, History, X } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { InterviewWindow, OutcomeIn, Patterns, PrepChoiceIn, PrepSet, PrepSetItem, PrepSets } from '../../api/prepTypes'
import { ErrorNote, Skeleton } from '../ui'
import { shortName } from './patternNames'
import './prep.css'
import '../workspace/lessonTags.css'

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }
const TOP_N = ['top-30', 'top-50', 'top-75', 'top-100', 'top-120']
const WINDOWS: { id: InterviewWindow; label: string; span: string; days: number | null }[] = [
  { id: '1w', label: 'This week', span: 'a week', days: 7 },
  { id: '2w', label: 'In 2 weeks', span: '2 weeks', days: 14 },
  { id: '1m', label: 'In a month', span: 'a month', days: 30 },
  { id: '3m', label: 'In 3 months', span: '3 months', days: 90 },
  { id: 'none', label: 'No date yet', span: '', days: null },
]
const HOURS_A_DAY = [1, 2, 3, 4]

/** Rough study time: minutes per problem by difficulty, rounded to whole hours. Shown as "about". */
const MINUTES = { Easy: 18, Medium: 42, Hard: 50 }
const hours = (s: PrepSet) => Math.max(1, Math.round((s.counts.Easy * MINUTES.Easy + s.counts.Medium * MINUTES.Medium + s.counts.Hard * MINUTES.Hard) / 60))
const day = (d: Date) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** The largest Top N set that fits the time before the interview; Top 75 when there is no date. */
function suggest(sets: PrepSet[], window: InterviewWindow, perDay: number) {
  const days = WINDOWS.find((w) => w.id === window)?.days
  const tops = TOP_N.map((id) => sets.find((s) => s.id === id)).filter((s): s is PrepSet => !!s)
  if (!days) return tops.find((s) => s.id === 'top-75') ?? tops[0]
  const fits = tops.filter((s) => hours(s) <= days * perDay)
  return fits[fits.length - 1] ?? tops[0]
}

export default function SetsView({ data, error: loadError, onData, patterns }: { data: PrepSets | null; error: string | null; onData: (d: PrepSets) => void; patterns: Patterns | null }) {
  const [error, setError] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)

  const save = async (body: PrepChoiceIn) => {
    setError(null)
    try {
      onData(await api.choosePrepSet('dsa', body))
      setPicking(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your choice')
    }
  }
  const answered = async () => onData(await api.prepSets('dsa'))

  if (loadError && !data) return <div className="mt-8"><ErrorNote message={loadError} /></div>
  if (!data) return <div className="mt-8 grid gap-3" role="status" aria-label="Loading interview sets">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16 rounded-[var(--ds-radius-s)]" />)}</div>

  const chosen = data.choice && data.sets.find((s) => s.id === data.choice!.set_id)
  return (
    <div className="mt-10">
      {error && <div className="mb-4"><ErrorNote message={error} /></div>}
      {!chosen || picking
        ? <Picker data={data} patterns={patterns} onSave={save} onCancel={chosen ? () => setPicking(false) : undefined} />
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

/** Hours left on a set: the same per-difficulty estimate, over the unsolved problems only. */
const hoursLeft = (s: PrepSet) => Math.round(s.items.filter((i) => !i.solved).reduce((t, i) => t + MINUTES[i.difficulty], 0) / 60)

/** One computed line on what a set adds over the one it extends (or covers, for the first). */
function adds(s: PrepSet, sets: PrepSet[], patterns: Patterns | null) {
  if (s.id === 'campus-40') return 'All Easy: coding-round basics, arrays, strings, hash maps'
  const of = new Map<string, string>()
  for (const p of patterns?.patterns ?? []) for (const slug of p.problems) of.set(slug, p.id)
  const covered = (set: PrepSet) => new Set(set.items.map((i) => of.get(i.slug)).filter((x): x is string => !!x))
  const core = (patterns?.patterns ?? []).filter((p) => p.priority === 'core')
  const parent = s.extends ? sets.find((x) => x.id === s.extends) : null
  if (!parent) {
    const have = covered(s)
    return core.length ? `Covers ${core.filter((p) => have.has(p.id)).length} of ${core.length} core patterns` : `${s.items.length} problems`
  }
  const before = covered(parent)
  const fresh = [...covered(s)].filter((id) => !before.has(id) && id !== patterns?.non_pattern.id)
  const extra = s.items.length - parent.items.length
  const parts = [`+${extra} problems`]
  if (fresh.length) parts.push(`new: ${fresh.slice(0, 3).map((id) => shortName(id)).join(', ')}${fresh.length > 3 ? ` +${fresh.length - 3}` : ''}`)
  else if (s.counts.Hard > parent.counts.Hard) parts.push(`${s.counts.Hard - parent.counts.Hard} more Hard`)
  return parts.join(' · ')
}

function DiffBar({ s }: { s: PrepSet }) {
  const total = s.counts.Easy + s.counts.Medium + s.counts.Hard || 1
  return (
    <div className="prep-diff">
      <div className="prep-diff__bar" aria-hidden>
        {(['Easy', 'Medium', 'Hard'] as const).map((d) => s.counts[d] > 0 && <span key={d} style={{ width: `${(s.counts[d] / total) * 100}%`, background: TONE[d] }} />)}
      </div>
      <span className="prep-diff__nums ds-num">{s.counts.Easy} Easy · {s.counts.Medium} Medium · {s.counts.Hard} Hard</span>
    </div>
  )
}

function SetCard({ s, sets, patterns, suggested, current, busy, onStart, onView }: {
  s: PrepSet; sets: PrepSet[]; patterns: Patterns | null; suggested: boolean; current: boolean; busy: boolean; onStart: () => void; onView: (el: HTMLElement) => void
}) {
  const n = s.items.length
  const verb = current ? 'Back to' : s.solved > 0 ? 'Continue' : 'Start'
  return (
    <article className="prep-set" data-suggested={suggested} aria-labelledby={`set-${s.id}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 id={`set-${s.id}`} className="prep-set__name">{s.title}</h3>
        {current ? <span className="prep-badge prep-badge--acc">Current</span>
          : suggested ? <span className="prep-badge prep-badge--acc">Suggested</span>
            : s.id === 'campus-40' ? <span className="prep-badge prep-badge--plain">Campus tests</span> : null}
      </div>
      <p className="prep-small ds-num">{n} problems · about {hours(s)}{' '}h</p>
      <p className="prep-set__adds">{adds(s, sets, patterns)}</p>
      <DiffBar s={s} />
      <div className="mt-auto pt-4">
        <div className="ds-progress" role="progressbar" aria-label={`${s.title}: problems solved`} aria-valuemin={0} aria-valuemax={n} aria-valuenow={s.solved}>
          <span style={{ transform: `scaleX(${n ? s.solved / n : 0})` }} />
        </div>
        <p className="prep-faint ds-num mt-1.5">{s.solved ? `${s.solved} of ${n} solved · about ${hoursLeft(s)} h left` : 'None solved yet'}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className={`ds-btn ds-btn--s ${suggested || current ? 'ds-btn--primary' : 'ds-btn--secondary'}`} disabled={busy} onClick={onStart}>
            {verb} {s.title} <ArrowRight size={15} aria-hidden />
          </button>
          <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={(e) => onView(e.currentTarget)}>View problems</button>
        </div>
      </div>
    </article>
  )
}

function Picker({ data, patterns, onSave, onCancel }: { data: PrepSets; patterns: Patterns | null; onSave: (b: PrepChoiceIn) => void; onCancel?: () => void }) {
  const [when, setWhen] = useState<InterviewWindow>(data.choice?.interview_window ?? '2w')
  const [perDay, setPerDay] = useState(data.choice?.hours_per_day ?? 2)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<PrepSet | null>(null)
  const opener = useRef<HTMLElement | null>(null)
  const suggested = suggest(data.sets, when, perDay)
  const w = WINDOWS.find((x) => x.id === when)!
  const ordered = [...TOP_N, 'campus-40'].map((id) => data.sets.find((s) => s.id === id)).filter((s): s is PrepSet => !!s)

  const start = async (setId: string) => {
    setBusy(true)
    await onSave({ set_id: setId, interview_window: when, hours_per_day: perDay, hide_hints: data.choice?.hide_hints ?? true })
    setBusy(false)
  }

  const budget = w.days ? w.days * perDay : null
  const fitLine = !suggested ? null
    : budget === null ? `No date yet, so ${suggested.title} (about ${hours(suggested)} h) is a steady middle.`
      : hours(suggested) <= budget ? `${suggested.title} (about ${hours(suggested)} h) fits, with about ${budget - hours(suggested)} h to spare.`
        : `Even ${suggested.title} needs about ${hours(suggested)} h. Start it and do the Warm-up pass first.`

  return (
    <section aria-labelledby="pick-h">
      <h2 id="pick-h" className="prep-h2">Interview coming up?</h2>
      <p className="prep-lede">Pick a short set of the problems most often reported in 2025–26 interviews, instead of all 191. Problems you've already solved count straight away.</p>

      <div className="prep-calib">
        <div>
          <p id="when-h" className="prep-label mb-2">When is your interview?</p>
          <div role="radiogroup" aria-labelledby="when-h" className="prep-pills" onKeyDown={arrowKeys}>
            {WINDOWS.map((x) => <Radio key={x.id} checked={when === x.id} className="prep-pill" onPick={() => setWhen(x.id)}>{x.label}</Radio>)}
          </div>
        </div>
        <div>
          <p id="hours-h" className="prep-label mb-2">Hours a day</p>
          <div role="radiogroup" aria-labelledby="hours-h" className="prep-pills" onKeyDown={arrowKeys}>
            {HOURS_A_DAY.map((h) => <Radio key={h} checked={perDay === h} className="prep-pill" onPick={() => setPerDay(h)}>{h === 4 ? '4h+' : `${h}h`}</Radio>)}
          </div>
        </div>
      </div>
      <p className="prep-budget ds-num" aria-live="polite">
        {budget !== null && <><b>About {budget} h</b> over {w.span}. </>}{fitLine}
      </p>

      <div className="prep-setgrid mt-6">
        {ordered.map((s) => (
          <SetCard key={s.id} s={s} sets={data.sets} patterns={patterns} suggested={s.id === suggested?.id && data.choice?.set_id !== s.id}
            current={data.choice?.set_id === s.id} busy={busy} onStart={() => start(s.id)} onView={(el) => { opener.current = el; setPreview(s) }} />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="prep-faint max-w-[64ch]">
          Hours are estimates (about 18 min per Easy, 42 per Medium, 50 per Hard). Sets are chosen from interview reports and popular prep lists; no list can promise what you'll be asked. Updated {day(new Date(data.last_reviewed))} {new Date(data.last_reviewed).getFullYear()}.
        </p>
        {onCancel && <button type="button" className="ds-btn ds-btn--ghost ds-btn--s" onClick={onCancel}>Keep my current set</button>}
      </div>

      <ProblemsDrawer set={preview} passNames={data.pass_names} patterns={patterns} busy={busy} current={data.choice?.set_id === preview?.id}
        onClose={() => setPreview(null)} onStart={() => preview && start(preview.id)} returnTo={opener} />
    </section>
  )
}

/** Side drawer listing a set's problems by pass. Patterns stay hidden on unsolved problems (owner decision 6). */
function ProblemsDrawer({ set, passNames, patterns, busy, current, onClose, onStart, returnTo }: {
  set: PrepSet | null; passNames: PrepSets['pass_names']; patterns: Patterns | null; busy: boolean; current: boolean; onClose: () => void; onStart: () => void
  returnTo: React.RefObject<HTMLElement | null>
}) {
  const name = (id: string) => shortName(id, patterns?.patterns.find((p) => p.id === id)?.name)
  return (
    <Dialog.Root open={!!set} onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal container={document.querySelector<HTMLElement>('.app-shell')}>
        <Dialog.Overlay className="prep-drawer-overlay" />
        <Dialog.Content className="prep-drawer" aria-describedby="drawer-desc"
          onCloseAutoFocus={(e) => { if (returnTo.current?.isConnected) { e.preventDefault(); returnTo.current.focus() } }}>
          {set && <>
            <header className="prep-drawer__head">
              <div className="min-w-0">
                <Dialog.Title className="prep-h2">{set.title}</Dialog.Title>
                <p id="drawer-desc" className="prep-small ds-num">{set.items.length} problems · {set.solved} solved · patterns show once solved</p>
              </div>
              <Dialog.Close className="ds-btn ds-btn--ghost ds-btn--s !px-2" aria-label="Close"><X size={18} aria-hidden /></Dialog.Close>
            </header>
            <div className="prep-drawer__body ds-scroll-quiet">
              {(['A', 'B', 'C'] as const).map((p) => {
                const rows = set.items.filter((i) => i.pass === p)
                if (!rows.length) return null
                return (
                  <section key={p} className="mb-5" aria-label={`Pass ${p}: ${passNames[p]}`}>
                    <p className="prep-label mb-1">Pass {p} · {passNames[p]} · <span className="ds-num">{rows.filter((r) => r.solved).length}/{rows.length}</span></p>
                    <ol>
                      {rows.map((it) => (
                        <li key={it.slug} className="prep-drow">
                          <span className="prep-st" data-s={it.solved ? 'done' : undefined} aria-hidden>{it.solved && <Check size={13} strokeWidth={3} />}</span>
                          <span className="min-w-0 grow">
                            <Link to={`/practice/${it.slug}?via=prep`} className="font-[550] hover:underline">{it.title}</Link>
                            <span className="sr-only">{it.solved ? ', solved' : ''}</span>
                            {it.pattern && <span className="prep-faint ml-2">{name(it.pattern)}</span>}
                          </span>
                          <span className="text-[12.5px] shrink-0" style={{ color: TONE[it.difficulty] }}>{it.difficulty}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                )
              })}
            </div>
            <footer className="prep-drawer__foot">
              <button type="button" className="ds-btn ds-btn--primary" disabled={busy} onClick={onStart}>
                {current ? 'Back to' : set.solved ? 'Continue' : 'Start'} {set.title} <ArrowRight size={16} aria-hidden />
              </button>
            </footer>
          </>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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

  // Core coverage as one line (counts only, so hidden patterns stay hidden); the Patterns tab has the detail.
  const inSet = new Set(items.map((i) => i.slug))
  const solvedSlugs = new Set(items.filter((i) => i.solved).map((i) => i.slug))
  const core = (patterns?.patterns ?? []).filter((p) => p.priority === 'core')
  const coreIn = core.filter((p) => p.problems.some((s) => inSet.has(s)))
  const coreStarted = coreIn.filter((p) => p.problems.some((s) => solvedSlugs.has(s))).length

  const firstWithLesson = new Map<string, string>()
  for (const p of ['A', 'B', 'C'] as const) for (const it of items) if (it.pass === p && it.refresher && !firstWithLesson.has(it.refresher.id)) firstWithLesson.set(it.refresher.id, it.slug)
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
        {next && <Link to={`/practice/${next.slug}?via=prep`} className="ds-btn ds-btn--primary max-w-full"><span className="truncate">Next: {next.title}</span> <ArrowRight size={16} aria-hidden className="shrink-0" /></Link>}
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
        <Link to={`/mixed-review/dsa?set=${set.id}&timed=1`} className="ds-btn ds-btn--secondary ds-btn--s no-underline">Mixed Review · 20 min</Link>
      </div>

      {coreIn.length > 0 && (
        <p className="prep-small ds-num">
          Covers {coreIn.length} of {core.length} core patterns · you've started {coreStarted}.{' '}
          <Link to="/tracks/dsa?view=patterns" className="font-[600] underline-offset-2 hover:underline" style={{ color: 'var(--ds-accent-text)' }}>See them in Patterns</Link>
        </p>
      )}

      {due.length > 0 && (
        <Link to={`/practice/${due[0].slug}?via=prep`} className="prep-well">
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
        {/* TAG-1: a thin "New idea" line where a lesson first shows up in the set (passes in order). */}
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
              <ol aria-label={`Pass ${p}: ${data.pass_names[p]}`}>{rows.map((it) => <Fragment key={it.slug}>
                {it.refresher && firstWithLesson.get(it.refresher.id) === it.slug && (
                  <li className="set-new-idea"><BookOpen size={13} aria-hidden /><span><b>New idea:</b> <Link to={`/lesson/${it.refresher.id}`}>{it.refresher.title}</Link></span></li>
                )}
                <ItemRow it={it} isNext={it.slug === next?.slug} patterns={patterns} />
              </Fragment>)}</ol>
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
        <Link to={`/practice/${it.slug}?via=prep`} className="ttl">{it.title}</Link>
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
