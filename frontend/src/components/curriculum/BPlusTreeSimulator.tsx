/**
 * BPlusTreeSimulator (DBMS Tier A, dbms-m5-btree; replayed in composite mode in dbms-m5-composite-covering).
 * Logic lives in bplustree.ts (pure, tested). Pages read are counted by the model, not made up.
 */
import { useId, useMemo, useState } from 'react'

import {
  COMPOSITE_QUERIES,
  buildTree,
  emptyTree,
  insertKey,
  keyText,
  levels,
  lookup,
  planComposite,
  rangeScan,
  type BTree,
  type CompositeQuery,
  type Key,
} from './bplustree'

export type BPlusTreeConfig = { mode?: 'single' | 'composite' }

const SEQUENCE = [50, 20, 70, 10, 60, 30, 90, 40, 80, 100]

type Hit = { reads: Map<number, number>; found?: boolean; text: string }

function Tree({ tree, hit }: { tree: BTree; hit: Hit | null }) {
  const lv = levels(tree)
  return (
    <div className="cv-bpt__tree" role="group" aria-label="B+ tree, root first">
      {lv.map((row, d) => {
        const leafRow = row[0].leaf
        return (
          <div key={d} className="cv-bpt__level">
            <span className="cv-bpt__lname">{leafRow ? 'Leaves' : d === 0 ? 'Root' : 'Inner'}</span>
            <ol className="cv-bpt__nodes">
              {row.map((n, i) => {
                const order = hit?.reads.get(n.id)
                return (
                  <li key={n.id} className="cv-bpt__item">
                    <span className="cv-bpt__node" data-read={order ? '' : undefined} data-leaf={n.leaf || undefined}>
                      <span className="cv-bpt__keys">
                        {n.keys.length ? n.keys.map((k) => keyText(k)).join('  ') : 'empty'}
                      </span>
                      {order ? <span className="cv-bpt__tag">read {order}</span> : null}
                    </span>
                    {leafRow && i < row.length - 1 ? (
                      <span className="cv-bpt__link" aria-label="leaf link to the next leaf">→</span>
                    ) : null}
                  </li>
                )
              })}
            </ol>
          </div>
        )
      })}
    </div>
  )
}

function readsOf(ids: number[]): Map<number, number> {
  const m = new Map<number, number>()
  ids.forEach((id, i) => {
    if (!m.has(id)) m.set(id, m.size + 1)
    void i
  })
  return m
}

function SingleMode({ id, alt }: { id: string; alt: string }) {
  const [tree, setTree] = useState<BTree>(() => buildTree([[1], [2], [3]]))
  const [typed, setTyped] = useState('4')
  const [seq, setSeq] = useState(0)
  const [note, setNote] = useState('Three keys fit in one leaf. Insert a 4th and watch it split.')
  const [hit, setHit] = useState<Hit | null>(null)
  const [lo, setLo] = useState('2')
  const [hi, setHi] = useState('5')

  const num = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s))

  function insert(n: number) {
    const res = insertKey(tree, [n])
    setHit(null)
    if (res.duplicate) {
      setNote(`${n} is already in the tree. A unique index would reject it, so nothing changed.`)
      return
    }
    setTree(res.tree)
    setNote(res.splits.length ? res.splits.join(' ') : `${n} fit into a leaf with room. No split.`)
  }

  function doLookup() {
    const n = num(typed)
    if (n === null) return setNote('Type a whole number first.')
    const r = lookup(tree, [n])
    setHit({ reads: readsOf(r.path), found: r.found, text: '' })
    setNote(`Lookup ${n}: ${r.found ? 'found' : 'not found'}. ${r.pages} page${r.pages === 1 ? '' : 's'} read, one per level.`)
  }

  function doRange() {
    const a = num(lo)
    const b = num(hi)
    if (a === null || b === null) return setNote('Type two numbers for the range.')
    if (a > b) return setNote('The low end must not be above the high end.')
    const r = rangeScan(tree, [a], [b])
    setHit({ reads: readsOf([...r.path, ...r.leaves]), text: '' })
    setNote(
      `Range ${a} to ${b}: ${r.matches.length} key${r.matches.length === 1 ? '' : 's'} (${r.matches.map((k) => k[0]).join(', ') || 'none'}). ` +
        `${r.pages} pages read: ${r.path.length} to reach the first leaf, then ${r.pages - r.path.length} more by following leaf links.`,
    )
  }

  function reset() {
    setTree(emptyTree())
    setSeq(0)
    setHit(null)
    setNote('Empty tree. Insert keys one by one.')
  }

  const nextKey = SEQUENCE[seq % SEQUENCE.length]

  return (
    <>
      <div className="cv-bpt__row">
        <label className="cv-bpt__field">
          <span className="cv-rag__label">Key</span>
          <input
            className="cv-bpt__input"
            inputMode="numeric"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Key to insert or look up"
          />
        </label>
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn cv-btn--key" onClick={() => { const n = num(typed); if (n === null) setNote('Type a whole number first.'); else insert(n) }}>Insert</button>
          <button type="button" className="cv-btn" onClick={doLookup}>Look up</button>
          <button type="button" className="cv-btn" onClick={() => { insert(nextKey); setSeq((s) => s + 1) }}>Next key ({nextKey})</button>
          <button type="button" className="cv-btn cv-btn--quiet" onClick={reset}>Empty tree</button>
        </div>
      </div>

      <div className="cv-bpt__row">
        <label className="cv-bpt__field">
          <span className="cv-rag__label">Range from</span>
          <input className="cv-bpt__input" inputMode="numeric" value={lo} onChange={(e) => setLo(e.target.value)} aria-label="Range low end" />
        </label>
        <label className="cv-bpt__field">
          <span className="cv-rag__label">to</span>
          <input className="cv-bpt__input" inputMode="numeric" value={hi} onChange={(e) => setHi(e.target.value)} aria-label="Range high end" />
        </label>
        <div className="cv-sim__actions">
          <button type="button" className="cv-btn" onClick={doRange}>Range scan</button>
        </div>
      </div>

      <Tree tree={tree} hit={hit} />
      <p className="cv-sim__tally" aria-live="polite" id={`${id}-note`}>{note}</p>
      <span className="sr-only">{alt}</span>
    </>
  )
}

function CompositeMode() {
  const [query, setQuery] = useState<CompositeQuery>('city')
  const [covering, setCovering] = useState(false)
  const plan = useMemo(() => planComposite(query, covering), [query, covering])
  const id = useId().replace(/:/g, '')
  const reads = readsOf([...plan.visit.path, ...plan.visit.leaves])
  const q = COMPOSITE_QUERIES.find((x) => x.id === query)!
  return (
    <>
      <p className="cv-win__intro">Index on <code>(city, age)</code>. Keys are sorted by city first, then age inside each city.</p>
      <fieldset className="cv-win__group">
        <legend className="cv-rag__label">Query</legend>
        <div className="cv-win__radios">
          {COMPOSITE_QUERIES.map((c) => (
            <label key={c.id} className="cv-win__radio" data-checked={query === c.id || undefined}>
              <input type="radio" name={`${id}-q`} checked={query === c.id} onChange={() => setQuery(c.id)} />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="cv-check">
        <input type="checkbox" checked={covering} onChange={() => setCovering((v) => !v)} />
        <span>Covering: query asks only for <code>city</code> and <code>age</code></span>
      </label>
      <div className="cv-win__sql-box">
        <span className="cv-rag__label">Simulated SQL</span>
        <pre className="cv-win__sql"><code>{`SELECT city, age FROM people\n${q.sql};`}</code></pre>
      </div>
      <Tree tree={plan.tree} hit={{ reads, text: '' }} />
      <p className="cv-sim__tally" aria-live="polite">
        {plan.strategy} Index pages read: {plan.indexPages}. Matches: {plan.visit.matches.map((k) => keyText(k as Key)).join(', ') || 'none'}.
        {' '}Table rows fetched: {plan.heapFetches}. {plan.note}
      </p>
    </>
  )
}

export default function BPlusTreeSimulator({ config, alt }: { config: BPlusTreeConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="cv-sim cv-bpt" data-zone="night" role="group" aria-label={alt}>
      <p className="cv-win__intro">
        {config?.mode === 'composite'
          ? 'Pick a query and see how many index pages it reads.'
          : 'A B+ tree keeps keys in sorted pages of at most 3 keys. Every lookup walks root to leaf.'}
      </p>
      {config?.mode === 'composite' ? <CompositeMode /> : <SingleMode id={id} alt={alt} />}
    </div>
  )
}
