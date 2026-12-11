import { ArrowRight, ListChecks, Route, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import './prep.css'

export type TrackView = 'roadmap' | 'sets' | 'patterns'
export const TRACK_VIEWS: TrackView[] = ['roadmap', 'sets', 'patterns']

const TABS: { id: TrackView; title: string; purpose: string; Icon: typeof Route }[] = [
  { id: 'roadmap', title: 'Roadmap', purpose: 'Every topic in order, lessons first', Icon: Route },
  { id: 'sets', title: 'Interview sets', purpose: 'A short list for your interview date', Icon: ListChecks },
  { id: 'patterns', title: 'Patterns', purpose: 'Learn by the idea behind problems', Icon: Target },
]

/**
 * Three ways to study one track, as one row of mode cards. Each card is a link (?view=), so Back, refresh and
 * sharing keep it. `meta` is a live, honest one-liner per mode (counts from the API, never hard-coded).
 */
export function TrackTabs({ citadelId, view, meta }: { citadelId: string; view: TrackView | null; meta: Partial<Record<TrackView, string>> }) {
  return (
    <nav className="prep-modes" aria-label="Ways to study">
      {TABS.map(({ id, title, purpose, Icon }) => (
        <Link key={id} to={`/tracks/${citadelId}?view=${id}`} className="prep-mode" aria-current={view === id ? 'page' : undefined} replace>
          <Icon size={18} aria-hidden className="prep-mode__icon" />
          <span className="min-w-0">
            <span className="prep-mode__title">{title}</span>
            <span className="prep-mode__purpose">{purpose}</span>
            {meta[id] && <span className="prep-mode__meta ds-num">{meta[id]}</span>}
          </span>
          <span className="prep-mode__dot" aria-hidden />
        </Link>
      ))}
    </nav>
  )
}

const PATH_KEY = (track: string) => `apex-path-${track}`
export const savedPath = (track: string): TrackView | null => {
  try { const v = localStorage.getItem(PATH_KEY(track)); return TRACK_VIEWS.includes(v as TrackView) ? (v as TrackView) : null } catch { return null }
}
export const savePath = (track: string, v: TrackView) => { try { localStorage.setItem(PATH_KEY(track), v) } catch { /* storage blocked */ } }

const OPTIONS: { title: string; sub: string; goes: TrackView; note: string }[] = [
  { title: 'New to DSA', sub: 'I can write some Python, but arrays, hash maps and Big-O are new.', goes: 'roadmap', note: 'Opens the Roadmap' },
  { title: 'I know the basics. My interview is soon.', sub: 'I want the problems that come up most, in a short, fixed set.', goes: 'sets', note: 'Opens Interview sets' },
  { title: 'I know the basics. I want real skill.', sub: 'I want to learn the patterns behind problems, one at a time.', goes: 'patterns', note: 'Opens Patterns' },
  { title: 'Not sure', sub: "I'll look around first.", goes: 'roadmap', note: 'Opens the Roadmap' },
]
const ICON: Record<TrackView, typeof Route> = { roadmap: Route, sets: ListChecks, patterns: Target }

/** Asked once per track, only before any progress. The answer just picks the first tab. */
export function PathPicker({ onPick }: { onPick: (v: TrackView) => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  return (
    <section className="prep-card prep-stack mt-8 max-w-[640px]" aria-labelledby="pp-h">
      <div>
        <h2 id="pp-h" className="prep-h2">Where are you starting?</h2>
        <p className="prep-lede">One question, so we can open the right tab. All three stay available, and you can switch at any time.</p>
      </div>
      <div role="radiogroup" aria-labelledby="pp-h" className="grid gap-2" onKeyDown={(e) => {
        const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
        if (!d) return
        e.preventDefault()
        const to = ((picked ?? -1) + d + OPTIONS.length) % OPTIONS.length
        setPicked(to)
        e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[to]?.focus()
      }}>
        {OPTIONS.map((o, i) => {
          const Icon = ICON[o.goes]
          return (
            <button key={o.title} type="button" role="radio" aria-checked={picked === i} tabIndex={picked === i || (picked === null && i === 0) ? 0 : -1}
              className="ds-choice text-left items-start" onClick={() => setPicked(i)}>
              <span className="ds-choice__dot mt-0.5" aria-hidden />
              <span className="min-w-0">
                <b className="font-[600] block">{o.title}</b>
                <span className="block text-[14px]" style={{ color: 'var(--ds-text-2)' }}>{o.sub}</span>
                <span className="mt-1 flex items-center gap-1.5 text-[13px]" style={{ color: 'var(--ds-text-3)' }}><Icon size={13} aria-hidden />{o.note}</span>
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="prep-small">Progress is shared: a problem solved in one tab counts in all three.</span>
        <button type="button" className="ds-btn ds-btn--primary" disabled={picked === null} onClick={() => picked !== null && onPick(OPTIONS[picked].goes)}>
          Continue <ArrowRight size={16} aria-hidden />
        </button>
      </div>
    </section>
  )
}
