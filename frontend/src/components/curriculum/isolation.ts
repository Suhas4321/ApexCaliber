/**
 * Pure model for IsolationTimeline (dbms-m7-isolation-levels, row versions reused in dbms-m7-mvcc).
 * A tiny MVCC engine, not a stored table of answers: every outcome is derived by running the steps.
 *
 * Rules (PostgreSQL behaviour, simplified, no blocking):
 *  - Every write creates a new row version stamped xmin (creator) and marks the old one xmax (deleter).
 *  - Read Committed (and Read Uncommitted, which PostgreSQL treats the same): each statement takes a fresh snapshot.
 *  - Repeatable Read and Serializable: one snapshot, taken at the transaction's first statement.
 *  - Writing a row that another transaction committed a newer version of after our snapshot:
 *    Read Committed re-reads the newest version and writes on top of it (that is how updates get lost);
 *    Repeatable Read and Serializable abort with "could not serialize access due to concurrent update".
 *  - Serializable also aborts the second committer of a read/write cycle (simplified Serializable Snapshot Isolation).
 * No Math.random(), no DOM. Scripts never make one session wait for the other's lock.
 */

export type Level = 'read-uncommitted' | 'read-committed' | 'repeatable-read' | 'serializable'
export type ScenarioId = 'dirty-read' | 'non-repeatable-read' | 'phantom' | 'lost-update' | 'write-skew'
export type Outcome = 'anomaly' | 'prevented' | 'aborted'

export const LEVELS: readonly { id: Level; label: string }[] = [
  { id: 'read-uncommitted', label: 'Read Uncommitted (acts as Read Committed)' },
  { id: 'read-committed', label: 'Read Committed' },
  { id: 'repeatable-read', label: 'Repeatable Read' },
  { id: 'serializable', label: 'Serializable' },
]

type Data = Record<string, number | boolean | string>
type Pred = (d: Data) => boolean

type Op =
  | { t: 'begin' }
  | { t: 'select'; pred: Pred; agg: 'count' | 'value'; col?: string; key?: string }
  | { t: 'update'; key: string; set: Data }
  | { t: 'insert'; key: string; data: Data }
  | { t: 'commit' }
  | { t: 'rollback' }

export type Step = { who: 1 | 2; sql: string; op: Op }

export type Scenario = {
  id: ScenarioId
  label: string
  blurb: string
  table: string
  columns: string[]
  initial: { key: string; data: Data }[]
  steps: Step[]
}

const allRows: Pred = () => true

export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'dirty-read',
    label: 'Dirty read',
    blurb: 'Session 2 changes a balance but has not committed. Can session 1 see the unfinished value?',
    table: 'accounts',
    columns: ['balance'],
    initial: [{ key: 'x', data: { balance: 100 } }],
    steps: [
      { who: 1, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: "UPDATE accounts SET balance = 500 WHERE id = 'x';", op: { t: 'update', key: 'x', set: { balance: 500 } } },
      { who: 1, sql: "SELECT balance FROM accounts WHERE id = 'x';", op: { t: 'select', pred: allRows, agg: 'value', col: 'balance', key: 'x' } },
      { who: 2, sql: 'ROLLBACK;', op: { t: 'rollback' } },
      { who: 1, sql: 'COMMIT;', op: { t: 'commit' } },
    ],
  },
  {
    id: 'non-repeatable-read',
    label: 'Non-repeatable read',
    blurb: 'Session 1 reads the same row twice. Session 2 changes and commits it in between.',
    table: 'accounts',
    columns: ['balance'],
    initial: [{ key: 'x', data: { balance: 100 } }],
    steps: [
      { who: 1, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 1, sql: "SELECT balance FROM accounts WHERE id = 'x';", op: { t: 'select', pred: allRows, agg: 'value', col: 'balance', key: 'x' } },
      { who: 2, sql: "UPDATE accounts SET balance = 200 WHERE id = 'x';", op: { t: 'update', key: 'x', set: { balance: 200 } } },
      { who: 2, sql: 'COMMIT;', op: { t: 'commit' } },
      { who: 1, sql: "SELECT balance FROM accounts WHERE id = 'x';", op: { t: 'select', pred: allRows, agg: 'value', col: 'balance', key: 'x' } },
      { who: 1, sql: 'COMMIT;', op: { t: 'commit' } },
    ],
  },
  {
    id: 'phantom',
    label: 'Phantom read',
    blurb: 'Session 1 counts the tasks in a project twice. Session 2 adds a task in between.',
    table: 'tasks',
    columns: ['project'],
    initial: [
      { key: 't1', data: { project: 1 } },
      { key: 't2', data: { project: 1 } },
    ],
    steps: [
      { who: 1, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 1, sql: 'SELECT count(*) FROM tasks WHERE project = 1;', op: { t: 'select', pred: (d) => d.project === 1, agg: 'count' } },
      { who: 2, sql: "INSERT INTO tasks (id, project) VALUES ('t3', 1);", op: { t: 'insert', key: 't3', data: { project: 1 } } },
      { who: 2, sql: 'COMMIT;', op: { t: 'commit' } },
      { who: 1, sql: 'SELECT count(*) FROM tasks WHERE project = 1;', op: { t: 'select', pred: (d) => d.project === 1, agg: 'count' } },
      { who: 1, sql: 'COMMIT;', op: { t: 'commit' } },
    ],
  },
  {
    id: 'lost-update',
    label: 'Lost update',
    blurb: 'Both sessions read a balance of 100 and add money in app code. The later write must not erase the earlier one.',
    table: 'accounts',
    columns: ['balance'],
    initial: [{ key: 'x', data: { balance: 100 } }],
    steps: [
      { who: 1, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 1, sql: "SELECT balance FROM accounts WHERE id = 'x';  -- app adds 30", op: { t: 'select', pred: allRows, agg: 'value', col: 'balance', key: 'x' } },
      { who: 2, sql: "SELECT balance FROM accounts WHERE id = 'x';  -- app adds 20", op: { t: 'select', pred: allRows, agg: 'value', col: 'balance', key: 'x' } },
      { who: 2, sql: "UPDATE accounts SET balance = 120 WHERE id = 'x';", op: { t: 'update', key: 'x', set: { balance: 120 } } },
      { who: 2, sql: 'COMMIT;', op: { t: 'commit' } },
      { who: 1, sql: "UPDATE accounts SET balance = 130 WHERE id = 'x';", op: { t: 'update', key: 'x', set: { balance: 130 } } },
      { who: 1, sql: 'COMMIT;', op: { t: 'commit' } },
    ],
  },
  {
    id: 'write-skew',
    label: 'Write skew',
    blurb: 'Rule: at least one doctor stays on call. Both doctors check, see two on call, and each goes off duty.',
    table: 'doctors',
    columns: ['on_call'],
    initial: [
      { key: 'alice', data: { on_call: true } },
      { key: 'bob', data: { on_call: true } },
    ],
    steps: [
      { who: 1, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 2, sql: 'BEGIN;', op: { t: 'begin' } },
      { who: 1, sql: 'SELECT count(*) FROM doctors WHERE on_call;', op: { t: 'select', pred: (d) => d.on_call === true, agg: 'count' } },
      { who: 2, sql: 'SELECT count(*) FROM doctors WHERE on_call;', op: { t: 'select', pred: (d) => d.on_call === true, agg: 'count' } },
      { who: 1, sql: "UPDATE doctors SET on_call = false WHERE name = 'alice';", op: { t: 'update', key: 'alice', set: { on_call: false } } },
      { who: 2, sql: "UPDATE doctors SET on_call = false WHERE name = 'bob';", op: { t: 'update', key: 'bob', set: { on_call: false } } },
      { who: 1, sql: 'COMMIT;', op: { t: 'commit' } },
      { who: 2, sql: 'COMMIT;', op: { t: 'commit' } },
    ],
  },
]

/* ---------------- engine ---------------- */

export type Version = { key: string; data: Data; xmin: number; xmax: number | null }
type Tx = {
  id: number
  status: 'active' | 'committed' | 'aborted'
  snapshot: Set<number> | null // xids committed when the snapshot was taken
  reads: { pred: Pred; table: string; key?: string }[]
  writes: { key: string; before: Data | null; after: Data | null }[]
}
type Eng = { versions: Version[]; txs: Tx[]; committed: Set<number>; nextXid: number }

export type StepResult = {
  who: 1 | 2
  sql: string
  result: string // what the session sees
  error?: string
  skipped?: boolean
}

export type VersionRow = { key: string; data: string; xmin: number; xmax: number | null; sees1: boolean; sees2: boolean; dead: boolean }

export type Run = {
  scenario: Scenario
  level: Level
  steps: StepResult[]
  versions: VersionRow[]
  done: boolean
  outcome: Outcome | null
  explanation: string
}

const FIRST_XID = 101

function visibleTo(v: Version, eng: Eng, snap: Set<number>, self: number): boolean {
  const createdOk = v.xmin === self || snap.has(v.xmin)
  if (!createdOk) return false
  if (v.xmax === null) return true
  const aborted = eng.txs.find((t) => t.id === v.xmax)?.status === 'aborted'
  if (aborted) return true
  const deleted = v.xmax === self || snap.has(v.xmax)
  return !deleted
}

const fmt = (d: Data) => Object.values(d).map(String).join(', ')

export function runScenario(id: ScenarioId, levelIn: Level, upto: number): Run {
  const scenario = SCENARIOS.find((s) => s.id === id)!
  const level: Level = levelIn === 'read-uncommitted' ? 'read-committed' : levelIn
  const eng: Eng = { versions: [], txs: [], committed: new Set([0]), nextXid: FIRST_XID }
  scenario.initial.forEach((r) => eng.versions.push({ key: r.key, data: { ...r.data }, xmin: 0, xmax: null }))
  const txOf: Record<number, Tx | undefined> = {}
  const out: StepResult[] = []
  const n = Math.max(0, Math.min(upto, scenario.steps.length))

  const snapshotFor = (tx: Tx): Set<number> => {
    if (level === 'read-committed') return new Set(eng.committed)
    if (!tx.snapshot) tx.snapshot = new Set(eng.committed)
    return tx.snapshot
  }
  const edgesCommitCheck = (x: Tx): boolean => {
    // simplified SSI: x is a pivot with an in-edge and an out-edge, and an out-edge target already committed
    const overlap = (a: Tx, b: Tx) => a !== b && a.status !== 'aborted' && b.status !== 'aborted'
    const readsHit = (reader: Tx, writer: Tx) =>
      reader.reads.some((r) =>
        writer.writes.some((w) => (w.before && r.pred(w.before)) || (w.after && r.pred(w.after))),
      )
    const others = eng.txs.filter((o) => overlap(x, o))
    const out = others.filter((o) => readsHit(x, o)) // x read what o wrote
    const into = others.filter((o) => readsHit(o, x)) // o read what x wrote
    return into.length > 0 && out.some((o) => o.status === 'committed')
  }

  for (let i = 0; i < n; i++) {
    const st = scenario.steps[i]
    const op = st.op
    const tx = txOf[st.who]
    if (op.t === 'begin') {
      const t: Tx = { id: eng.nextXid++, status: 'active', snapshot: null, reads: [], writes: [] }
      eng.txs.push(t)
      txOf[st.who] = t
      out.push({ who: st.who, sql: st.sql, result: `transaction ${t.id} started` })
      continue
    }
    if (!tx || tx.status !== 'active') {
      out.push({ who: st.who, sql: st.sql, result: 'skipped: this transaction was aborted', skipped: true })
      continue
    }
    if (op.t === 'select') {
      const snap = snapshotFor(tx)
      const rows = eng.versions.filter((v) => visibleTo(v, eng, snap, tx.id) && op.pred(v.data))
      tx.reads.push({ pred: op.pred, table: scenario.table, key: op.key })
      if (op.agg === 'count') out.push({ who: st.who, sql: st.sql, result: `count = ${rows.length}` })
      else {
        const one = rows.find((v) => v.key === op.key)
        out.push({ who: st.who, sql: st.sql, result: `${op.col} = ${one ? String(one.data[op.col!]) : 'no row'}` })
      }
    } else if (op.t === 'update') {
      const snap = snapshotFor(tx)
      const chain = eng.versions.filter((v) => v.key === op.key)
      const latest = [...chain].reverse().find((v) => {
        const creator = eng.txs.find((t) => t.id === v.xmin)
        return v.xmin === 0 || creator?.status !== 'aborted'
      })!
      const mine = eng.versions.find((v) => v.key === op.key && visibleTo(v, eng, snap, tx.id))
      const latestBy = eng.txs.find((t) => t.id === latest.xmin)
      if (latestBy && latestBy.status === 'active' && latestBy !== tx) {
        out.push({ who: st.who, sql: st.sql, result: 'would wait for the other session (not shown in this model)' })
        continue
      }
      if (mine && latest !== mine && level !== 'read-committed') {
        tx.status = 'aborted'
        out.push({
          who: st.who,
          sql: st.sql,
          result: 'ERROR',
          error: 'could not serialize access due to concurrent update',
        })
        continue
      }
      const before = { ...latest.data }
      latest.xmax = tx.id
      const after = { ...latest.data, ...op.set }
      eng.versions.push({ key: op.key, data: after, xmin: tx.id, xmax: null })
      tx.writes.push({ key: op.key, before, after })
      out.push({ who: st.who, sql: st.sql, result: 'UPDATE 1' })
    } else if (op.t === 'insert') {
      eng.versions.push({ key: op.key, data: { ...op.data }, xmin: tx.id, xmax: null })
      tx.writes.push({ key: op.key, before: null, after: { ...op.data } })
      out.push({ who: st.who, sql: st.sql, result: 'INSERT 1' })
    } else if (op.t === 'rollback') {
      tx.status = 'aborted'
      out.push({ who: st.who, sql: st.sql, result: 'ROLLBACK' })
    } else if (op.t === 'commit') {
      if (level === 'serializable' && edgesCommitCheck(tx)) {
        tx.status = 'aborted'
        out.push({
          who: st.who,
          sql: st.sql,
          result: 'ERROR',
          error: 'could not serialize access due to read/write dependencies among transactions',
        })
      } else {
        tx.status = 'committed'
        eng.committed.add(tx.id)
        out.push({ who: st.who, sql: st.sql, result: 'COMMIT' })
      }
    }
  }

  // versions panel
  const view = (who: 1 | 2, v: Version): boolean => {
    const t = txOf[who]
    if (!t || t.status !== 'active') return false
    const snap = level === 'read-committed' ? new Set(eng.committed) : (t.snapshot ?? new Set(eng.committed))
    return visibleTo(v, eng, snap, t.id)
  }
  const versions: VersionRow[] = eng.versions.map((v) => ({
    key: v.key,
    data: fmt(v.data),
    xmin: v.xmin,
    xmax: v.xmax,
    sees1: view(1, v),
    sees2: view(2, v),
    dead:
      eng.txs.find((t) => t.id === v.xmin)?.status === 'aborted' ||
      (v.xmax !== null && eng.txs.find((t) => t.id === v.xmax)?.status === 'committed'),
  }))

  const done = n === scenario.steps.length
  let outcome: Outcome | null = null
  let explanation = ''
  if (done) {
    const aborted = eng.txs.some((t) => t.status === 'aborted' && out.some((r) => r.error))
    const reads = out.filter((r) => r.who === 1 && /^(count|balance) = /.test(r.result)).map((r) => r.result)
    let anomaly = false
    if (id === 'dirty-read') anomaly = reads[0] === 'balance = 500'
    else if (id === 'non-repeatable-read') anomaly = reads[0] !== reads[1]
    else if (id === 'phantom') anomaly = reads[0] !== reads[1]
    else if (id === 'lost-update') {
      const final = eng.versions.find((v) => v.key === 'x' && v.xmax === null && eng.committed.has(v.xmin))
      anomaly = !aborted && final?.data.balance === 130
    } else if (id === 'write-skew') {
      const onCall = eng.versions.filter((v) => v.xmax === null && eng.committed.has(v.xmin) && v.data.on_call === true).length
      anomaly = !aborted && onCall === 0
    }
    outcome = aborted ? 'aborted' : anomaly ? 'anomaly' : 'prevented'
    explanation = explain(id, level, outcome, reads)
  }
  return { scenario, level, steps: out, versions, done, outcome, explanation }
}

function explain(id: ScenarioId, level: Level, outcome: Outcome, reads: string[]): string {
  if (outcome === 'aborted')
    return 'A transaction was aborted with a serialization error. Nothing wrong was stored, and the application must retry that transaction.'
  switch (id) {
    case 'dirty-read':
      return 'Prevented. PostgreSQL never shows uncommitted changes, at any level.'
    case 'non-repeatable-read':
      return outcome === 'anomaly'
        ? `Anomaly: session 1 read ${reads[0]} and then ${reads[1]}. Read Committed takes a new snapshot for every statement.`
        : `Prevented: session 1 read ${reads[0]} both times. Its snapshot was taken once, at its first statement.`
    case 'phantom':
      return outcome === 'anomaly'
        ? `Anomaly: the count went from ${reads[0]} to ${reads[1]}, because a committed insert appeared mid-transaction.`
        : `Prevented: both counts show ${reads[0]}. PostgreSQL's Repeatable Read keeps one snapshot, so new rows stay hidden.`
    case 'lost-update':
      return 'Anomaly: both sessions committed, but the final balance is 130. Session 2’s +20 was overwritten, so the account should be 150.'
    case 'write-skew':
      return level === 'serializable'
        ? 'Prevented.'
        : 'Anomaly: both committed, and now no doctor is on call. Each transaction was valid alone, but together they broke the rule.'
  }
}

/** Matrix used by the tests and by the lesson's summary table. */
export function outcomeMatrix(): Record<ScenarioId, Record<Level, Outcome>> {
  const m = {} as Record<ScenarioId, Record<Level, Outcome>>
  for (const s of SCENARIOS) {
    m[s.id] = {} as Record<Level, Outcome>
    for (const l of LEVELS) m[s.id][l.id] = runScenario(s.id, l.id, s.steps.length).outcome!
  }
  return m
}
