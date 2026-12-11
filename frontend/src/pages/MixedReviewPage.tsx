import { ArrowRight, Check, RotateCcw, Timer, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { GuessOut, MixedReview, MixedReviewItem } from '../api/prepTypes'
import type { QuestionDetail } from '../api/types'
import { ErrorNote, Markdown, Skeleton } from '../components/ui'
import { shortName } from '../components/prep/patternNames'
import '../components/prep/prep.css'

const TONE: Record<string, string> = { Easy: 'var(--ds-success)', Medium: 'var(--ds-warning)', Hard: 'var(--ds-danger)' }
type Answer = { slug: string; guessed: string | null; result: GuessOut | null }

/**
 * Mixed Review (UI-2 part 2): a round of 5 problems with the pattern hidden. Read the statement, name the
 * pattern, then see the answer and the lesson behind it. Timed rounds give 20 minutes for Easy/Medium problems.
 * Right guesses feed "Spotted" on the Patterns tab (2 of the last 3 right).
 */
export default function MixedReviewPage() {
  const { track = 'dsa' } = useParams()
  const [params] = useSearchParams()
  const setId = params.get('set') ?? undefined
  const timed = params.get('timed') === '1'
  const [round, setRound] = useState<MixedReview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [index, setIndex] = useState(0)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [timeUp, setTimeUp] = useState(false)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    let live = true
    setRound(null); setError(null); setAnswers([]); setIndex(0); setTimeUp(false)
    api.mixedReview(track, { set: setId, timed })
      .then((r) => { if (!live) return; setRound(r); setStartedAt(Date.now()) })
      .catch((e) => live && setError(e instanceof Error ? e.message : 'Could not load a review round'))
    return () => { live = false }
  }, [track, setId, timed, nonce])

  const back = `/tracks/${track}?view=${setId ? 'sets' : 'patterns'}`
  useEffect(() => { document.title = 'Mixed Review · ApexCaliber' }, [])
  const done = !!round && (timeUp || index >= round.items.length)

  return (
    <div className="study-page study-reading flex flex-col gap-6">
      <header className="study-heading">
        <span className="study-eyebrow">Mixed Review{timed ? ' · timed' : ''}</span>
        <h1>Which pattern is it?</h1>
        <p>Read each problem and name the pattern before you code. That first step is what an interview round tests most.</p>
      </header>
      {error && <ErrorNote message={error} />}
      {!round && !error && <div className="grid gap-3" role="status" aria-label="Loading the round"><Skeleton className="h-10" /><Skeleton className="h-48" /></div>}
      {round && !round.ready && (
        <section className="prep-well">
          <div>
            <p className="font-[600]">Not yet</p>
            <p className="prep-small mt-1">{round.reason ?? 'Solve a few more problems first.'}</p>
            <Link to={back} className="ds-btn ds-btn--secondary ds-btn--s mt-3 no-underline">Back</Link>
          </div>
        </section>
      )}
      {round?.ready && !done && round.items[index] && (
        <Question key={round.items[index].slug} track={track} item={round.items[index]} n={index} total={round.items.length}
          timed={round.timed} limit={round.time_limit_seconds} startedAt={startedAt} onTimeUp={() => setTimeUp(true)}
          answer={answers.find((a) => a.slug === round.items[index].slug) ?? null}
          onAnswer={(a) => setAnswers((all) => [...all.filter((x) => x.slug !== a.slug), a])}
          onNext={() => setIndex((i) => i + 1)} />
      )}
      {round?.ready && done && <Summary round={round} answers={answers} timeUp={timeUp} back={back} onAgain={() => setNonce((n) => n + 1)} />}
    </div>
  )
}

function Clock({ limit, startedAt, onTimeUp }: { limit: number; startedAt: number; onTimeUp: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  const fired = useRef(false)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const left = Math.max(0, limit - Math.floor((now - startedAt) / 1000))
  useEffect(() => { if (left === 0 && !fired.current) { fired.current = true; onTimeUp() } }, [left, onTimeUp])
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  // Announce only at whole minutes so screen readers are not flooded every second.
  return (
    <span className="prep-badge ds-num" data-low={left <= 120} style={{ gap: 6 }}>
      <Timer size={14} aria-hidden /><span aria-hidden>{mm}:{ss}</span>
      <span className="sr-only" aria-live="polite">{left % 60 === 0 ? `${left / 60} minutes left` : ''}</span>
    </span>
  )
}

function Question({ track, item, n, total, timed, limit, startedAt, onTimeUp, answer, onAnswer, onNext }: {
  track: string; item: MixedReviewItem; n: number; total: number; timed: boolean; limit: number | null; startedAt: number
  onTimeUp: () => void; answer: Answer | null; onAnswer: (a: Answer) => void; onNext: () => void
}) {
  const [detail, setDetail] = useState<QuestionDetail | null>(null)
  const [picked, setPicked] = useState<string | null>(answer?.guessed ?? null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const result = answer?.result ?? null
  const nextRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let live = true
    api.question(item.slug).then((d) => live && setDetail(d)).catch(() => live && setDetail(null))
    return () => { live = false }
  }, [item.slug])
  useEffect(() => { if (result) nextRef.current?.focus() }, [result])
  const timeUp = useCallback(onTimeUp, [onTimeUp])

  const submit = async () => {
    if (!picked) return
    setSending(true); setError(null)
    try {
      const r = await api.guessPattern(track, { slug: item.slug, guessed: picked, timed, elapsed_seconds: Math.round((Date.now() - startedAt) / 1000) })
      onAnswer({ slug: item.slug, guessed: picked, result: r })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check your answer')
    } finally {
      setSending(false)
    }
  }

  const st = detail?.content?.statement
  return (
    <section className="prep-stack" aria-labelledby="mr-q">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ds-progress grow max-w-[320px]" role="progressbar" aria-label="Round progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={n + (result ? 1 : 0)}>
          <span style={{ transform: `scaleX(${(n + (result ? 1 : 0)) / total})` }} />
        </div>
        <span className="prep-small ds-num">Problem {n + 1} of {total}</span>
        {timed && limit && <Clock limit={limit} startedAt={startedAt} onTimeUp={timeUp} />}
      </div>

      <article className="prep-mr-card">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="mr-q" className="prep-h2">{item.title}</h2>
          <span className="text-[13px]" style={{ color: TONE[item.difficulty] }}>{item.difficulty}</span>
        </div>
        {!detail && <div className="mt-3 grid gap-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-3/4" /></div>}
        {st?.clean && <Markdown className="prep-mr-statement mt-3">{st.clean}</Markdown>}
        {st?.examples?.[0] && (
          <pre className="prep-mr-example ds-num" data-zone="night">{`Input:  ${st.examples[0].input}\nOutput: ${st.examples[0].output}`}</pre>
        )}
        {!!st?.constraints?.length && (
          <ul className="prep-mr-constraints">{st.constraints.slice(0, 4).map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        )}
      </article>

      <fieldset className="prep-stack" style={{ gap: 10 }}>
        <legend className="prep-label mb-2">Which pattern fits best?</legend>
        <div role="radiogroup" aria-label="Pattern" className="grid gap-2 sm:grid-cols-2">
          {item.choices.map((c) => {
            const state = !result ? undefined : c.id === result.pattern.id ? 'correct' : c.id === picked ? 'incorrect' : undefined
            return (
              <button key={c.id} type="button" role="radio" aria-checked={picked === c.id} disabled={!!result || sending}
                className="ds-choice" data-result={state} onClick={() => setPicked(c.id)}>
                <span className="ds-choice__dot" aria-hidden />{c.name}
              </button>
            )
          })}
        </div>
      </fieldset>
      {error && <ErrorNote message={error} />}

      {!result ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="ds-btn ds-btn--primary" disabled={!picked || sending} onClick={submit}>Check</button>
          <button type="button" className="ds-btn ds-btn--ghost" disabled={sending}
            onClick={() => { onAnswer({ slug: item.slug, guessed: null, result: null }); onNext() }}>Skip</button>
        </div>
      ) : (
        <div className="prep-well" role="status">
          {result.correct ? <Check size={20} aria-hidden style={{ color: 'var(--ds-success)' }} className="shrink-0 mt-0.5" />
            : <X size={20} aria-hidden style={{ color: 'var(--ds-danger)' }} className="shrink-0 mt-0.5" />}
          <div className="grow min-w-0">
            <p className="font-[600]">{result.correct ? 'Right.' : 'Not quite.'} It's {result.pattern.name}.</p>
            {result.also_patterns.length > 0 && <p className="prep-small mt-1">It can also be solved with: {result.also_patterns.map((id) => shortName(id)).join(', ')}.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button ref={nextRef} type="button" className="ds-btn ds-btn--primary ds-btn--s" onClick={onNext}>
                {n + 1 < total ? 'Next problem' : 'See results'} <ArrowRight size={15} aria-hidden />
              </button>
              {result.lessons[0] && <Link to={`/lesson/${result.lessons[0]}`} className="prep-small font-[600] underline-offset-2 hover:underline" style={{ color: 'var(--ds-accent-text)' }}>Read the lesson</Link>}
              <Link to={`/practice/${item.slug}?via=prep`} className="prep-small font-[600] underline-offset-2 hover:underline" style={{ color: 'var(--ds-accent-text)' }}>Solve it</Link>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function Summary({ round, answers, timeUp, back, onAgain }: { round: MixedReview; answers: Answer[]; timeUp: boolean; back: string; onAgain: () => void }) {
  const right = answers.filter((a) => a.result?.correct).length
  const by = new Map(answers.map((a) => [a.slug, a]))
  return (
    <section className="prep-stack" aria-labelledby="mr-done">
      <div>
        <h2 id="mr-done" className="prep-h2">{timeUp ? "Time's up." : 'Round done.'} {right} of {round.items.length} right</h2>
        <p className="prep-lede">Each right answer counts toward "Spotted" for its pattern on the Patterns tab. Skipped problems don't count either way.</p>
      </div>
      <ol className="prep-list">
        {round.items.map((it) => {
          const a = by.get(it.slug)
          const r = a?.result
          return (
            <li key={it.slug} className="prep-drow" style={{ padding: '0 14px' }}>
              <span className="prep-st" data-s={r?.correct ? 'done' : undefined} aria-hidden>{r?.correct && <Check size={13} strokeWidth={3} />}</span>
              <Link to={`/practice/${it.slug}?via=prep`} className="grow min-w-0 font-[550] hover:underline">{it.title}</Link>
              <span className="prep-small shrink-0">{r ? `${r.correct ? 'Right' : 'Missed'} · ${r.pattern.name}` : 'Skipped'}</span>
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="ds-btn ds-btn--primary" onClick={onAgain}><RotateCcw size={16} aria-hidden />Another round</button>
        <Link to={back} className="ds-btn ds-btn--secondary no-underline">Back</Link>
      </div>
    </section>
  )
}
