import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { dataSystemsApi } from '../api/dataSystems'
import type { DsChapter, DsPace, DsPaceSummary, DsPatternSummary } from '../api/dataSystemsTypes'
import ChapterMap from '../components/dataSystems/ChapterMap'
import PaceDayList, { PaceCards } from '../components/dataSystems/PaceDayList'
import PatternView from '../components/dataSystems/PatternView'
import { suggestedPace, tabFrom, type DsTab } from '../components/dataSystems/model'
import { ErrorNote, Skeleton } from '../components/ui'
import '../components/prep/prep.css'
import '../components/dataSystems/dataSystems.css'

const shell = 'mx-auto max-w-7xl px-[var(--shell-px)]'
const TAB_TITLES: Record<DsTab, string> = { paces: 'Paces', patterns: 'Patterns', chapters: 'Book chapters' }

/** Hook: one GET, with loading and error kept honest. */
function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setData(null); setError(null)
    load().then((d) => { if (live) setData(d) }, (e) => { if (live) setError(e instanceof Error ? e.message : 'Could not load this page') })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reloads only when the listed inputs change
  }, deps)
  return { data, error }
}

const Loading = ({ rows = 3 }: { rows?: number }) => (
  <div className="grid gap-3 mt-6" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-20 rounded-[var(--ds-radius-m)]" />)}</div>
)

function PacesTab({ paces }: { paces: DsPaceSummary[] }) {
  const [params, setParams] = useSearchParams()
  const suggested = suggestedPace(paces)
  const asked = params.get('pace')
  const selected = paces.find((p) => p.id === asked)?.id ?? suggested ?? paces[0]?.id
  const { data: pace, error } = useLoad<DsPace>(() => dataSystemsApi.pace(selected), [selected])
  return (
    <>
      <PaceCards paces={paces} selected={selected} suggested={suggested} onSelect={(id) => setParams({ tab: 'paces', pace: id }, { replace: true })} />
      <p className="prep-faint dsx-note">Day counts are estimates, not promises. Progress is the same as in the DBMS and Backend tracks, so a lesson you finish there is ticked here.</p>
      {error ? <div className="mt-6"><ErrorNote message={error} /></div> : !pace ? <Loading /> : <PaceDayList pace={pace} />}
    </>
  )
}

function ChaptersTab() {
  const chapters = useLoad<DsChapter[]>(() => dataSystemsApi.chapters(), [])
  const deep = useLoad<DsPace>(() => dataSystemsApi.pace('deep'), [])
  const error = chapters.error ?? deep.error
  if (error) return <div className="mt-6"><ErrorNote message={error} /></div>
  if (!chapters.data || !deep.data) return <Loading rows={6} />
  return <ChapterMap chapters={chapters.data} lessons={deep.data.lessons} />
}

function PatternsTab() {
  const { data, error } = useLoad<DsPatternSummary[]>(() => dataSystemsApi.patterns(), [])
  if (error) return <div className="mt-6"><ErrorNote message={error} /></div>
  if (!data) return <Loading rows={6} />
  return data.length ? <PatternView patterns={data} /> : <p className="prep-lede mt-6">No patterns yet.</p>
}

export default function DataSystemsPage() {
  const [params] = useSearchParams()
  const tab = tabFrom(params.get('tab'))
  const paces = useLoad<DsPaceSummary[]>(() => dataSystemsApi.paces(), [])
  return (
    <div className={`${shell} pb-20`}>
      <header className="pt-8 sm:pt-14">
        <h1 className="ds-display text-[38px] sm:text-[48px] leading-[1.03] font-[650] tracking-[-0.035em]">Data Systems</h1>
        <p className="prep-lede">Pick how fast you want to go, study by pattern, or follow the book chapter by chapter.</p>
      </header>
      <nav className="dsx-tabs" aria-label="Views">
        {(Object.keys(TAB_TITLES) as DsTab[]).map((t) => (
          <Link key={t} to={`/data-systems?tab=${t}`} replace aria-current={t === tab ? 'page' : undefined}>{TAB_TITLES[t]}</Link>
        ))}
      </nav>
      {tab === 'paces' && (paces.error ? <ErrorNote message={paces.error} /> : !paces.data ? <Loading /> : paces.data.length ? <PacesTab paces={paces.data} /> : <p className="prep-lede">No paces yet.</p>)}
      {tab === 'patterns' && <PatternsTab />}
      {tab === 'chapters' && <ChaptersTab />}
    </div>
  )
}
