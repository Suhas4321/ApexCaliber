/**
 * JoinMatchSimulator (DBMS Tier A, dbms-m1-joins): visualizes SQL joins as matching row pairs
 * in a 4 x 5 grid (customers x orders) filtered by ON customers.id = orders.customer_id, plus the
 * resulting ResultGrid for INNER, LEFT, RIGHT, FULL, and CROSS joins.
 */
import { useId, useMemo, useState } from 'react'

import {
  CUSTOMERS,
  JOIN_TYPES,
  ORDERS,
  simulateJoin,
  type JoinConfig,
  type JoinType,
} from './joins'
import { ResultGrid } from './ResultGrid'

export type { JoinConfig }

export default function JoinMatchSimulator({ config, alt }: { config: JoinConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const initialJoin: JoinType = config?.join && JOIN_TYPES.includes(config.join) ? config.join : 'INNER'
  const [joinType, setJoinType] = useState<JoinType>(initialJoin)

  const sim = useMemo(() => simulateJoin(joinType), [joinType])
  const isCross = joinType === 'CROSS'
  const showUnmatchedLeft = joinType === 'LEFT' || joinType === 'FULL'
  const showUnmatchedRight = joinType === 'RIGHT' || joinType === 'FULL'

  return (
    <div className="cv-sim cv-join" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <fieldset className="cv-join__modes">
        <legend className="cv-rag__label">Join type</legend>
        <div className="cv-join__radios">
          {JOIN_TYPES.map((t) => (
            <label key={t} className="cv-join__radio" data-checked={joinType === t || undefined}>
              <input
                type="radio"
                name={`${id}-join`}
                value={t}
                checked={joinType === t}
                onChange={() => setJoinType(t)}
              />
              <span>{t}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <ul className="cv-join__predicts" aria-label="Key facts to watch for">
        <li>Ben has two orders, so a join gives Ben two rows.</li>
        <li>Order 13 has no customer (NULL). NULL never equals anything, not even NULL.</li>
      </ul>

      <div className="cv-join__matrix-wrap">
        <div className="cv-grid__head">
          <span className="cv-grid__title">
            {isCross
              ? 'All 20 customer × order pairs (CROSS keeps every pair)'
              : 'Pair grid: ON customers.id = orders.customer_id'}
          </span>
          <span className="cv-grid__count">4 × 5 = 20 pairs</span>
        </div>

        <div className="cv-grid__scroll" tabIndex={0} role="region" aria-label="Customer and order pair grid">
          <table className="cv-join__matrix">
            <thead>
              <tr>
                <th scope="col"><span aria-hidden>cust ↓ order →</span><span className="sr-only">Customers by row, orders by column</span></th>
                {ORDERS.map((o) => {
                  const keptUnmatched = showUnmatchedRight && sim.unmatchedOrders.has(o.id)
                  return (
                    <th key={o.id} scope="col" data-kept={keptUnmatched || undefined}>
                      <span className="cv-join__hdr-main">{o.id}</span>
                      <span className="cv-join__hdr-sub">
                        <span className="sr-only">order {o.id}, customer </span>→{o.customer_id === null ? <span className="cv-null">NULL</span> : o.customer_id}
                      </span>
                      {keptUnmatched && <span className="cv-join__kept">kept</span>}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {CUSTOMERS.map((c, rIdx) => {
                const keptUnmatched = showUnmatchedLeft && sim.unmatchedCustomers.has(c.id)
                return (
                  <tr key={c.id}>
                    <th scope="row" data-kept={keptUnmatched || undefined}>
                      <span className="cv-join__hdr-main">{c.id} {c.name}</span>
                      {keptUnmatched && <span className="cv-join__kept">kept</span>}
                    </th>
                    {sim.pairs[rIdx].map((cell) => {
                      const state = isCross ? 'cross' : cell.matchesOn ? 'match' : 'miss'
                      return (
                        <td key={cell.orderId} data-state={state}>
                          {isCross || cell.matchesOn ? (
                            <>
                              <span aria-hidden>✓</span>
                              <span className="sr-only">{isCross ? 'kept' : 'match'}</span>
                            </>
                          ) : (
                            <>
                              <span aria-hidden>·</span>
                              <span className="sr-only">no match</span>
                            </>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ResultGrid grid={sim.grid} />

      <p className="cv-sim__tally" aria-live="polite">
        {sim.summary}
      </p>
    </div>
  )
}
