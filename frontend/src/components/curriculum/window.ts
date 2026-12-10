/**
 * Pure window-function simulator for WindowFunctionStepper (dbms-m2-window-basics).
 * Computes ROW_NUMBER, RANK, DENSE_RANK, running SUM (RANGE default vs ROWS frame), and LAG(salary)
 * with optional PARTITION BY dept over the fixed 7-row salaries table.
 */

export type WindowFn = 'ROW_NUMBER' | 'RANK' | 'DENSE_RANK' | 'SUM' | 'LAG'
export type WindowFrame = 'range' | 'rows'

export type WindowConfig = {
  fn?: WindowFn
  partition?: boolean
}

export type SalaryRow = {
  id: number
  name: string
  dept: 'Sales' | 'Support'
  salary: number
}

// plain: same partition, but this function doesn't single it out (ranking functions see the whole partition).
export type WindowRole = 'current' | 'window' | 'read' | 'other' | 'outside' | 'plain'

export type WindowSimRow = SalaryRow & {
  result: number | null
  role: WindowRole
  mark: string
}

export type WindowSimulation = {
  fn: WindowFn
  partition: boolean
  frame: WindowFrame
  sql: string
  usesIdTieBreaker: boolean
  tieNote: string | null
  rows: WindowSimRow[]
  currentIndex: number
  explanation: string
}

export const SALARIES: readonly SalaryRow[] = [
  { id: 1, name: 'Asha', dept: 'Sales', salary: 52000 },
  { id: 2, name: 'Ben', dept: 'Sales', salary: 61000 },
  { id: 3, name: 'Cara', dept: 'Sales', salary: 52000 },
  { id: 4, name: 'Dina', dept: 'Support', salary: 45000 },
  { id: 5, name: 'Eli', dept: 'Support', salary: 47000 },
  { id: 6, name: 'Faye', dept: 'Support', salary: 45000 },
  { id: 7, name: 'Gus', dept: 'Support', salary: 39000 },
]

export const WINDOW_FNS: readonly { id: WindowFn; label: string }[] = [
  { id: 'ROW_NUMBER', label: 'ROW_NUMBER' },
  { id: 'RANK', label: 'RANK' },
  { id: 'DENSE_RANK', label: 'DENSE_RANK' },
  { id: 'SUM', label: 'SUM (running)' },
  { id: 'LAG', label: 'LAG(salary)' },
]

export const WINDOW_FRAMES: readonly { id: WindowFrame; label: string }[] = [
  { id: 'range', label: 'Default (RANGE)' },
  { id: 'rows', label: 'ROWS (up to this row)' },
]

export const TIE_BREAKER_NOTE =
  "Ties are broken by id; without it, the order of tied rows isn't guaranteed."

export function sortSalaries(partition: boolean): SalaryRow[] {
  return [...SALARIES].sort((a, b) => {
    if (partition && a.dept !== b.dept) return a.dept < b.dept ? -1 : 1
    if (b.salary !== a.salary) return b.salary - a.salary
    return a.id - b.id
  })
}

export function buildWindowSql(fn: WindowFn, partition: boolean, frame: WindowFrame): {
  sql: string
  usesIdTieBreaker: boolean
} {
  const fnCall = fn === 'SUM' ? 'SUM(salary)' : fn === 'LAG' ? 'LAG(salary)' : `${fn}()`
  const part = partition ? 'PARTITION BY dept ' : ''
  const usesIdTieBreaker = fn === 'ROW_NUMBER' || fn === 'LAG' || (fn === 'SUM' && frame === 'rows')
  const order = usesIdTieBreaker ? 'ORDER BY salary DESC, id' : 'ORDER BY salary DESC'
  const frameClause =
    fn === 'SUM' && frame === 'rows' ? ' ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW' : ''
  return {
    sql: `${fnCall} OVER (${part}${order}${frameClause})`,
    usesIdTieBreaker,
  }
}

export function computeWindowResults(
  sorted: readonly SalaryRow[],
  fn: WindowFn,
  partition: boolean,
  frame: WindowFrame,
): (number | null)[] {
  const results: (number | null)[] = new Array(sorted.length).fill(null)

  let partStart = 0
  while (partStart < sorted.length) {
    const partDept = sorted[partStart].dept
    let partEnd = partStart
    while (
      partEnd + 1 < sorted.length &&
      (!partition || sorted[partEnd + 1].dept === partDept)
    ) {
      partEnd += 1
    }

    let runningSum = 0
    let rank = 1
    let dense = 1

    for (let i = partStart; i <= partEnd; i++) {
      const pos = i - partStart
      const row = sorted[i]
      const prev = pos > 0 ? sorted[i - 1] : null

      if (fn === 'ROW_NUMBER') {
        results[i] = pos + 1
      } else if (fn === 'RANK') {
        if (prev && row.salary !== prev.salary) rank = pos + 1
        results[i] = rank
      } else if (fn === 'DENSE_RANK') {
        if (prev && row.salary !== prev.salary) dense += 1
        results[i] = dense
      } else if (fn === 'SUM') {
        if (frame === 'rows') {
          runningSum += row.salary
          results[i] = runningSum
        } else {
          let total = 0
          for (let j = partStart; j <= partEnd; j++) {
            if (sorted[j].salary >= row.salary) total += sorted[j].salary
          }
          results[i] = total
        }
      } else if (fn === 'LAG') {
        results[i] = prev ? prev.salary : null
      }
    }

    partStart = partEnd + 1
  }

  return results
}

function roleForRow(
  sorted: readonly SalaryRow[],
  idx: number,
  currentIndex: number,
  fn: WindowFn,
  partition: boolean,
  frame: WindowFrame,
): WindowRole {
  if (idx === currentIndex) return 'current'
  const cur = sorted[currentIndex]
  const row = sorted[idx]
  if (partition && row.dept !== cur.dept) return 'other'
  if (fn === 'LAG') return idx === currentIndex - 1 ? 'read' : 'plain'
  if (fn !== 'SUM') return 'plain'
  if (frame === 'range') return row.salary >= cur.salary ? 'window' : 'outside'
  return idx < currentIndex ? 'window' : 'outside'
}

const ROLE_MARK: Record<WindowRole, string> = {
  current: '▶ current',
  window: 'in window',
  read: '↑ read',
  other: 'other dept',
  outside: '',
  plain: '',
}

function explainRow(
  sorted: readonly SalaryRow[],
  results: readonly (number | null)[],
  idx: number,
  fn: WindowFn,
  partition: boolean,
  frame: WindowFrame,
): string {
  const row = sorted[idx]
  const res = results[idx]
  const samePart = sorted.filter((r) => !partition || r.dept === row.dept)
  const posInPart = samePart.findIndex((r) => r.id === row.id)
  const prevInPart = posInPart > 0 ? samePart[posInPart - 1] : null
  const peer = samePart.find((r) => r.id !== row.id && r.salary === row.salary)
  const newPartPrefix = partition && posInPart === 0 && idx > 0 ? `New partition (${row.dept}): ` : ''

  if (fn === 'ROW_NUMBER') {
    if (posInPart === 0) {
      return `${newPartPrefix}${row.name} is highest${partition ? ` in ${row.dept}` : ''}, so ROW_NUMBER ${newPartPrefix ? 'restarts at' : 'gives'} 1.`
    }
    if (peer) {
      return row.id < peer.id
        ? `${row.name} ties with ${peer.name} at ${row.salary}; lower id (${row.id}) goes first, so ROW_NUMBER gives ${res}.`
        : `${row.name} ties with ${peer.name} at ${row.salary}; higher id (${row.id}) comes next, so ROW_NUMBER gives ${res}.`
    }
    return `${row.name} (${row.salary}) is next${partition ? ` in ${row.dept}` : ''}, so ROW_NUMBER gives ${res}.`
  }

  if (fn === 'RANK') {
    if (posInPart === 0) {
      return `${newPartPrefix}${row.name} has the top salary (${row.salary})${partition ? ` in ${row.dept}` : ''}, so RANK ${newPartPrefix ? 'restarts at' : 'gives'} 1.`
    }
    if (peer) {
      const nextAfter = (res ?? 0) + samePart.filter((r) => r.salary === row.salary).length
      const skipped = (res ?? 0) + 1
      return `${row.name} ties with ${peer.name} at ${row.salary}. RANK gives both ${res}; nobody gets ${skipped}, so the next rank is ${nextAfter}.`
    }
    const higher = (res ?? 1) - 1
    return `${higher} ${higher === 1 ? 'person earns' : 'people earn'} more than ${row.name}${partition ? ` in ${row.dept}` : ''}, so RANK gives ${res}.`
  }

  if (fn === 'DENSE_RANK') {
    if (posInPart === 0) {
      return `${newPartPrefix}${row.name} has the top salary (${row.salary})${partition ? ` in ${row.dept}` : ''}, so DENSE_RANK ${newPartPrefix ? 'restarts at' : 'gives'} 1.`
    }
    if (peer) {
      return `${row.name} ties with ${peer.name} at ${row.salary}, so DENSE_RANK gives both ${res} with no gap after.`
    }
    const levels = (res ?? 1) - 1
    return `${levels} higher ${levels === 1 ? 'salary' : 'salaries'} ${levels === 1 ? 'comes' : 'come'} first${partition ? ` in ${row.dept}` : ''}. DENSE_RANK counts each salary once, so ${row.name} gets ${res}.`
  }

  if (fn === 'SUM') {
    if (frame === 'range') {
      if (posInPart === 0) {
        return `${newPartPrefix}${row.name} is first, so the total is just ${res}.`
      }
      if (peer) {
        return `Default frame: ${row.name}'s total includes ${peer.name} (tied at ${row.salary}), so both show ${res}.`
      }
      return `Default frame: adding ${row.name}'s ${row.salary} brings the running total to ${res}.`
    }
    if (posInPart === 0) {
      return `${newPartPrefix}${row.name} is first, so the total is just ${res}.`
    }
    if (peer && row.id < peer.id) {
      return `${peer.name} ties at ${row.salary} but comes next, so the ROWS total stops at ${row.name}: ${res}.`
    }
    return `ROWS frame adds ${row.name}'s ${row.salary} to reach ${res}.`
  }

  // LAG(salary)
  if (!prevInPart) {
    return `${newPartPrefix}${row.name} is first${partition ? ` in ${row.dept}` : ''}, so there's no row before them. LAG gives NULL (unknown).`
  }
  return `The row before ${row.name} is ${prevInPart.name} (${prevInPart.salary}), so LAG gives ${res}.`
}

export function simulateWindow(
  opts: { fn: WindowFn; partition: boolean; frame: WindowFrame },
  currentIndex = 0,
): WindowSimulation {
  const { fn, partition, frame } = opts
  const effectiveFrame: WindowFrame = fn === 'SUM' ? frame : 'range'
  const sorted = sortSalaries(partition)
  const results = computeWindowResults(sorted, fn, partition, effectiveFrame)
  const clamped = Math.max(0, Math.min(sorted.length - 1, currentIndex))
  const { sql, usesIdTieBreaker } = buildWindowSql(fn, partition, effectiveFrame)

  const rows: WindowSimRow[] = sorted.map((r, i) => {
    const role = roleForRow(sorted, i, clamped, fn, partition, effectiveFrame)
    return {
      ...r,
      result: results[i],
      role,
      mark: ROLE_MARK[role],
    }
  })

  return {
    fn,
    partition,
    frame: effectiveFrame,
    sql,
    usesIdTieBreaker,
    tieNote: usesIdTieBreaker ? TIE_BREAKER_NOTE : null,
    rows,
    currentIndex: clamped,
    explanation: explainRow(sorted, results, clamped, fn, partition, effectiveFrame),
  }
}
