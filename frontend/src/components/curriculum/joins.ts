/**
 * Pure row-matching simulator for JoinMatchSimulator (dbms-m1-joins).
 * Computes the 4 x 5 pair matrix (customers x orders) and the resulting ResultGrid rows for
 * INNER, LEFT, RIGHT, FULL, and CROSS joins.
 */
import type { Grid, GridRow } from '../../api/learningTypes'

export type JoinType = 'INNER' | 'LEFT' | 'RIGHT' | 'FULL' | 'CROSS'

export type JoinConfig = {
  join?: JoinType
}

export type Customer = {
  id: number
  name: string
}

export type Order = {
  id: number
  customer_id: number | null
  amount: number
}

export type PairCell = {
  customerId: number
  orderId: number
  matchesOn: boolean
  kept: boolean
}

export type JoinSimulation = {
  joinType: JoinType
  pairs: PairCell[][]
  unmatchedCustomers: Set<number>
  unmatchedOrders: Set<number>
  grid: Grid
  rowCount: number
  summary: string
}

export const CUSTOMERS: readonly Customer[] = [
  { id: 1, name: 'Asha' },
  { id: 2, name: 'Ben' },
  { id: 3, name: 'Chen' },
  { id: 4, name: 'Dina' },
]

export const ORDERS: readonly Order[] = [
  { id: 10, customer_id: 1, amount: 300 },
  { id: 11, customer_id: 2, amount: 150 },
  { id: 12, customer_id: 2, amount: 90 },
  { id: 13, customer_id: null, amount: 60 },
  { id: 14, customer_id: 4, amount: 200 },
]

export const JOIN_TYPES: readonly JoinType[] = ['INNER', 'LEFT', 'RIGHT', 'FULL', 'CROSS']

export function simulateJoin(joinType: JoinType): JoinSimulation {
  const isCross = joinType === 'CROSS'
  const pairs: PairCell[][] = CUSTOMERS.map((c) =>
    ORDERS.map((o) => {
      const matchesOn = o.customer_id !== null && c.id === o.customer_id
      return {
        customerId: c.id,
        orderId: o.id,
        matchesOn,
        kept: isCross || matchesOn,
      }
    }),
  )

  const matchedCustomerIds = new Set<number>()
  const matchedOrderIds = new Set<number>()
  const rows: GridRow[] = []

  for (let r = 0; r < CUSTOMERS.length; r++) {
    const c = CUSTOMERS[r]
    for (let col = 0; col < ORDERS.length; col++) {
      const o = ORDERS[col]
      if (pairs[r][col].kept) {
        if (pairs[r][col].matchesOn) {
          matchedCustomerIds.add(c.id)
          matchedOrderIds.add(o.id)
        }
        rows.push({
          cells: [c.id, c.name, o.id, o.amount],
          state: 'kept',
        })
      }
    }
  }

  const unmatchedCustomers = new Set<number>(
    CUSTOMERS.filter((c) => !matchedCustomerIds.has(c.id)).map((c) => c.id),
  )
  const unmatchedOrders = new Set<number>(
    ORDERS.filter((o) => !matchedOrderIds.has(o.id)).map((o) => o.id),
  )

  if (joinType === 'LEFT' || joinType === 'FULL') {
    for (const c of CUSTOMERS) {
      if (unmatchedCustomers.has(c.id)) {
        rows.push({
          cells: [c.id, c.name, null, null],
          state: 'added',
          note: 'no orders',
        })
      }
    }
  }

  if (joinType === 'RIGHT' || joinType === 'FULL') {
    for (const o of ORDERS) {
      if (unmatchedOrders.has(o.id)) {
        rows.push({
          cells: [null, null, o.id, o.amount],
          state: 'added',
          note: 'no customer',
        })
      }
    }
  }

  const title = joinType === 'CROSS' ? 'customers CROSS JOIN orders' : `customers ${joinType} JOIN orders`
  const summary = summaryFor(joinType, rows.length)

  return {
    joinType,
    pairs,
    unmatchedCustomers,
    unmatchedOrders,
    grid: {
      title,
      columns: ['customer_id', 'name', 'order_id', 'amount'],
      rows,
    },
    rowCount: rows.length,
    summary,
  }
}

function summaryFor(joinType: JoinType, count: number): string {
  switch (joinType) {
    case 'INNER':
      return `INNER JOIN keeps only the ${count} matching pairs (Asha, Ben twice, Dina). Chen and order 13 are dropped.`
    case 'LEFT':
      return `LEFT JOIN keeps all 4 customers. Chen has no orders, so his order columns are NULL (unknown). ${count} rows.`
    case 'RIGHT':
      return `RIGHT JOIN keeps all 5 orders. Order 13 has no customer, so its customer columns are NULL (unknown). ${count} rows.`
    case 'FULL':
      return `FULL JOIN keeps every customer and every order. Chen (no orders) and order 13 (no customer) get NULL (unknown). ${count} rows.`
    case 'CROSS':
      return `CROSS JOIN pairs every customer (4) with every order (5) without checking ON, keeping all ${count} pairs.`
  }
}
