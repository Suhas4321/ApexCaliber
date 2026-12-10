/**
 * Pure step-by-step SQL pipeline simulator for QueryPipelineStepper (dbms-m1-logical-order).
 * Computes each logical clause's row set deterministically for two fixed queries ('groups' and 'alias'),
 * plus the "Use the alias in WHERE" error state (simulated PostgreSQL output).
 */
import type { Grid, GridRow } from '../../api/learningTypes'

export type PipelineQueryId = 'groups' | 'alias'

export type QueryPipelineConfig = {
  query: PipelineQueryId
}

export type ClauseId = 'SELECT' | 'FROM' | 'JOIN' | 'WHERE' | 'GROUP BY' | 'HAVING' | 'ORDER BY' | 'LIMIT'

export type SqlLine = {
  clause: ClauseId
  text: string
}

export type PipelineError = {
  message: string
  label: string
  fix: string
  note: string
}

export type PipelineStep = {
  clause: ClauseId
  title: string
  explanation: string
  grid: Grid
  keptCount: number
  groupCount?: number
  error?: PipelineError
}

export type PipelineRun = {
  query: PipelineQueryId
  useAliasInWhere: boolean
  sqlLines: SqlLine[]
  steps: PipelineStep[]
}

export type Department = {
  id: number
  name: string
}

export type Employee = {
  id: number
  name: string
  dept_id: number | null
  salary: number
}

export const DEPARTMENTS: readonly Department[] = [
  { id: 1, name: 'Sales' },
  { id: 2, name: 'Support' },
  { id: 3, name: 'Research' },
]

export const EMPLOYEES: readonly Employee[] = [
  { id: 1, name: 'Asha', dept_id: 1, salary: 52000 },
  { id: 2, name: 'Ben', dept_id: 1, salary: 61000 },
  { id: 3, name: 'Chen', dept_id: 2, salary: 38000 },
  { id: 4, name: 'Dina', dept_id: 2, salary: 45000 },
  { id: 5, name: 'Eli', dept_id: 2, salary: 47000 },
  { id: 6, name: 'Faye', dept_id: null, salary: 70000 },
]

const GROUPS_SQL: SqlLine[] = [
  { clause: 'SELECT', text: 'SELECT d.name AS dept, COUNT(*) AS staff, AVG(e.salary) AS avg_pay' },
  { clause: 'FROM', text: 'FROM employees e' },
  { clause: 'JOIN', text: 'JOIN departments d ON e.dept_id = d.id' },
  { clause: 'WHERE', text: 'WHERE e.salary > 40000' },
  { clause: 'GROUP BY', text: 'GROUP BY d.name' },
  { clause: 'HAVING', text: 'HAVING COUNT(*) >= 2' },
  { clause: 'ORDER BY', text: 'ORDER BY avg_pay DESC' },
  { clause: 'LIMIT', text: 'LIMIT 1;' },
]

function aliasSql(useAliasInWhere: boolean): SqlLine[] {
  return [
    { clause: 'SELECT', text: 'SELECT name, salary * 12 AS yearly' },
    { clause: 'FROM', text: 'FROM employees' },
    { clause: 'WHERE', text: useAliasInWhere ? 'WHERE yearly > 500000' : 'WHERE dept_id = 2' },
    { clause: 'ORDER BY', text: 'ORDER BY yearly DESC' },
    { clause: 'LIMIT', text: 'LIMIT 2;' },
  ]
}

function buildGroupsSteps(): PipelineStep[] {
  const deptById = new Map(DEPARTMENTS.map((d) => [d.id, d]))

  // 1. FROM employees e
  const fromRows: GridRow[] = EMPLOYEES.map((e) => ({
    cells: [e.id, e.name, e.dept_id, e.salary],
    state: 'kept',
    note: e.dept_id === null ? 'NULL = unknown' : undefined,
  }))

  // 2. JOIN departments d ON e.dept_id = d.id
  type JoinedRow = { emp: Employee; dept: Department }
  const joined: JoinedRow[] = []
  const joinGridRows: GridRow[] = EMPLOYEES.map((e) => {
    const dept = e.dept_id !== null ? deptById.get(e.dept_id) : undefined
    if (dept) {
      joined.push({ emp: e, dept })
      return {
        cells: [e.name, e.dept_id, dept.name, e.salary],
        state: 'kept',
      }
    }
    return {
      cells: [e.name, e.dept_id, null, e.salary],
      state: 'removed',
      note: 'NULL dept_id matches nothing',
    }
  })

  // 3. WHERE e.salary > 40000
  const filtered: JoinedRow[] = []
  const whereGridRows: GridRow[] = joined.map(({ emp, dept }) => {
    if (emp.salary > 40000) {
      filtered.push({ emp, dept })
      return {
        cells: [emp.name, dept.name, emp.salary],
        state: 'kept',
      }
    }
    return {
      cells: [emp.name, dept.name, emp.salary],
      state: 'removed',
      note: `${emp.salary} is not > 40000`,
    }
  })

  // 4. GROUP BY d.name
  const groupNames: string[] = []
  const groups = new Map<string, JoinedRow[]>()
  for (const row of filtered) {
    const key = row.dept.name
    if (!groups.has(key)) {
      groupNames.push(key)
      groups.set(key, [])
    }
    groups.get(key)!.push(row)
  }
  const groupRows: GridRow[] = []
  groupNames.forEach((name, idx) => {
    const gNum = idx + 1
    for (const r of groups.get(name)!) {
      groupRows.push({
        cells: [r.dept.name, r.emp.name, r.emp.salary],
        state: 'kept',
        group: gNum,
        note: `group ${gNum}: ${name}`,
      })
    }
  })

  // 5. HAVING COUNT(*) >= 2
  const havingGroups: { name: string; members: JoinedRow[]; groupNum: number }[] = []
  const havingGridRows: GridRow[] = []
  groupNames.forEach((name, idx) => {
    const gNum = idx + 1
    const members = groups.get(name)!
    const pass = members.length >= 2
    if (pass) {
      havingGroups.push({ name, members, groupNum: gNum })
    }
    havingGridRows.push({
      cells: [name, members.length, members.map((m) => m.emp.name).join(', ')],
      state: pass ? 'kept' : 'removed',
      group: gNum,
      note: pass ? `${members.length} >= 2 (kept)` : `${members.length} < 2`,
    })
  })

  // 6. SELECT d.name AS dept, COUNT(*) AS staff, AVG(e.salary) AS avg_pay
  type ProjectedRow = { dept: string; staff: number; avgPay: number }
  const projected: ProjectedRow[] = havingGroups.map((g) => {
    const sum = g.members.reduce((acc, m) => acc + m.emp.salary, 0)
    return {
      dept: g.name,
      staff: g.members.length,
      avgPay: sum / g.members.length,
    }
  })
  const selectRows: GridRow[] = projected.map((r) => ({
    cells: [r.dept, r.staff, r.avgPay],
    state: 'kept',
  }))

  // 7. ORDER BY avg_pay DESC
  const ordered = [...projected].sort((a, b) => b.avgPay - a.avgPay)
  const orderRows: GridRow[] = ordered.map((r, i) => ({
    cells: [r.dept, r.staff, r.avgPay],
    state: 'kept',
    note: i === 0 ? '1st (highest avg_pay)' : '2nd',
  }))

  // 8. LIMIT 1
  const limitRows: GridRow[] = ordered.map((r, i) => ({
    cells: [r.dept, r.staff, r.avgPay],
    state: i < 1 ? 'kept' : 'removed',
    note: i < 1 ? undefined : 'past LIMIT 1',
  }))

  return [
    {
      clause: 'FROM',
      title: 'After FROM',
      explanation: "SQL reads FROM first: all 6 rows of employees. Faye's dept_id is NULL (unknown).",
      grid: {
        title: 'employees',
        columns: ['id', 'name', 'dept_id', 'salary'],
        rows: fromRows,
      },
      keptCount: EMPLOYEES.length,
    },
    {
      clause: 'JOIN',
      title: 'After JOIN',
      explanation: 'JOIN matches dept_id to departments: Faye is removed (NULL matches nothing), leaving 5 rows.',
      grid: {
        title: 'employees JOIN departments',
        columns: ['e.name', 'e.dept_id', 'd.name', 'e.salary'],
        rows: joinGridRows,
        highlight: ['e.dept_id', 'd.name'],
      },
      keptCount: joined.length,
    },
    {
      clause: 'WHERE',
      title: 'After WHERE',
      explanation: 'WHERE keeps rows where salary > 40000: Chen (38000) is removed, leaving 4 rows.',
      grid: {
        title: 'after WHERE',
        columns: ['e.name', 'd.name', 'e.salary'],
        rows: whereGridRows,
        highlight: ['e.salary'],
      },
      keptCount: filtered.length,
    },
    {
      clause: 'GROUP BY',
      title: 'After GROUP BY',
      explanation: 'GROUP BY d.name splits the 4 rows into 2 groups: Sales (Asha, Ben) and Support (Dina, Eli).',
      grid: {
        title: 'after GROUP BY',
        columns: ['d.name', 'e.name', 'e.salary'],
        rows: groupRows,
        highlight: ['d.name'],
      },
      keptCount: filtered.length,
      groupCount: havingGroups.length,
    },
    {
      clause: 'HAVING',
      title: 'After HAVING',
      explanation: 'HAVING keeps groups with COUNT(*) >= 2: both Sales (2) and Support (2) stay, 2 groups kept.',
      grid: {
        title: 'after HAVING',
        columns: ['d.name', 'COUNT(*)', 'members'],
        rows: havingGridRows,
        highlight: ['COUNT(*)'],
      },
      keptCount: havingGroups.length,
      groupCount: havingGroups.length,
    },
    {
      clause: 'SELECT',
      title: 'After SELECT',
      explanation: 'SELECT builds the 3 columns for the 2 groups: Sales (2, 56500) and Support (2, 46000).',
      grid: {
        title: 'after SELECT',
        columns: ['dept', 'staff', 'avg_pay'],
        rows: selectRows,
        highlight: ['dept', 'staff', 'avg_pay'],
      },
      keptCount: projected.length,
    },
    {
      clause: 'ORDER BY',
      title: 'After ORDER BY',
      explanation: 'ORDER BY avg_pay DESC puts Sales (56500) first and Support (46000) second across 2 rows.',
      grid: {
        title: 'after ORDER BY',
        columns: ['dept', 'staff', 'avg_pay'],
        rows: orderRows,
        highlight: ['avg_pay'],
      },
      keptCount: ordered.length,
    },
    {
      clause: 'LIMIT',
      title: 'After LIMIT',
      explanation: 'LIMIT 1 keeps only the top row, Sales (2, 56500), and drops Support. 1 row left.',
      grid: {
        title: 'final output',
        columns: ['dept', 'staff', 'avg_pay'],
        rows: limitRows,
      },
      keptCount: 1,
    },
  ]
}

function buildAliasSteps(useAliasInWhere: boolean): PipelineStep[] {
  const fromRows: GridRow[] = EMPLOYEES.map((e) => ({
    cells: [e.id, e.name, e.dept_id, e.salary],
    state: 'kept',
    note: e.dept_id === null ? 'NULL = unknown' : undefined,
  }))

  const fromStep: PipelineStep = {
    clause: 'FROM',
    title: 'After FROM',
    explanation: "SQL reads FROM first: all 6 rows of employees. Faye's dept_id is NULL (unknown).",
    grid: {
      title: 'employees',
      columns: ['id', 'name', 'dept_id', 'salary'],
      rows: fromRows,
    },
    keptCount: EMPLOYEES.length,
  }

  if (useAliasInWhere) {
    return [
      fromStep,
      {
        clause: 'WHERE',
        title: 'Error at WHERE',
        explanation: "SELECT runs after WHERE, so the alias doesn't exist yet. Write salary * 12 > 500000.",
        grid: {
          title: 'employees (stopped at WHERE)',
          columns: ['id', 'name', 'dept_id', 'salary'],
          rows: fromRows,
        },
        keptCount: 0,
        error: {
          message: 'ERROR: column "yearly" does not exist',
          label: 'PostgreSQL, simulated output',
          fix: "SELECT runs after WHERE, so the alias doesn't exist yet. Write salary * 12 > 500000.",
          note: "SQLite allows this alias; PostgreSQL and the SQL standard don't.",
        },
      },
    ]
  }

  // 2. WHERE dept_id = 2
  const filtered: Employee[] = []
  const whereRows: GridRow[] = EMPLOYEES.map((e) => {
    if (e.dept_id === 2) {
      filtered.push(e)
      return {
        cells: [e.name, e.dept_id, e.salary],
        state: 'kept',
      }
    }
    return {
      cells: [e.name, e.dept_id, e.salary],
      state: 'removed',
      note: e.dept_id === null ? 'NULL != 2' : `dept_id ${e.dept_id} != 2`,
    }
  })

  // 3. SELECT name, salary * 12 AS yearly
  const projected = filtered.map((e) => ({ name: e.name, yearly: e.salary * 12 }))
  const selectRows: GridRow[] = projected.map((r) => ({
    cells: [r.name, r.yearly],
    state: 'kept',
  }))

  // 4. ORDER BY yearly DESC
  const ordered = [...projected].sort((a, b) => b.yearly - a.yearly)
  const orderRows: GridRow[] = ordered.map((r) => ({
    cells: [r.name, r.yearly],
    state: 'kept',
  }))

  // 5. LIMIT 2
  const limitRows: GridRow[] = ordered.map((r, i) => ({
    cells: [r.name, r.yearly],
    state: i < 2 ? 'kept' : 'removed',
    note: i < 2 ? undefined : 'past LIMIT 2',
  }))

  return [
    fromStep,
    {
      clause: 'WHERE',
      title: 'After WHERE',
      explanation: 'WHERE keeps dept_id = 2: Chen, Dina, and Eli stay (3 rows); Asha, Ben, and Faye are removed.',
      grid: {
        title: 'after WHERE',
        columns: ['name', 'dept_id', 'salary'],
        rows: whereRows,
        highlight: ['dept_id'],
      },
      keptCount: filtered.length,
    },
    {
      clause: 'SELECT',
      title: 'After SELECT',
      explanation: 'SELECT creates yearly (salary * 12) for the 3 rows: Chen (456000), Dina (540000), Eli (564000).',
      grid: {
        title: 'after SELECT',
        columns: ['name', 'yearly'],
        rows: selectRows,
        highlight: ['yearly'],
      },
      keptCount: projected.length,
    },
    {
      clause: 'ORDER BY',
      title: 'After ORDER BY',
      explanation: 'ORDER BY yearly DESC uses the alias SELECT just made: Eli, Dina, then Chen across 3 rows.',
      grid: {
        title: 'after ORDER BY',
        columns: ['name', 'yearly'],
        rows: orderRows,
        highlight: ['yearly'],
      },
      keptCount: ordered.length,
    },
    {
      clause: 'LIMIT',
      title: 'After LIMIT',
      explanation: 'LIMIT 2 keeps the top 2 rows, Eli (564000) and Dina (540000), and removes Chen.',
      grid: {
        title: 'final output',
        columns: ['name', 'yearly'],
        rows: limitRows,
      },
      keptCount: 2,
    },
  ]
}

export function simulatePipeline(query: PipelineQueryId, useAliasInWhere = false): PipelineRun {
  if (query === 'alias') {
    return {
      query: 'alias',
      useAliasInWhere,
      sqlLines: aliasSql(useAliasInWhere),
      steps: buildAliasSteps(useAliasInWhere),
    }
  }
  return {
    query: 'groups',
    useAliasInWhere: false,
    sqlLines: GROUPS_SQL,
    steps: buildGroupsSteps(),
  }
}
