/**
 * Pure model for SerializableStrategies (dbms-m7-serializable).
 * One schedule of reads and writes by two transactions, run three ways. Every outcome comes from running the ops.
 *
 *  - Precedence graph (textbook conflict serializability): an edge Ti -> Tj when an op of Ti comes before a
 *    conflicting op of Tj (same item, different transactions, at least one write). A cycle means not serializable.
 *  - Serial execution: run the whole of one transaction, then the other (Redis, VoltDB style: one thread).
 *  - Strict two-phase locking (2PL): a read takes a shared lock, a write an exclusive lock, all held to commit.
 *    A blocked op waits. A wait cycle is a deadlock: the transaction whose request closed the cycle is aborted.
 *  - Serializable Snapshot Isolation (SSI, PostgreSQL's Serializable), simplified:
 *    reads see the snapshot from the transaction's first op and never wait;
 *    writing a row that a concurrent transaction committed after our snapshot aborts ("concurrent update");
 *    at commit, a transaction with a read/write dependency both ways and the other side already committed aborts.
 * No Math.random(), no DOM.
 */

export type Strategy = 'serial' | '2pl' | 'ssi'
export type ScheduleId = 'write-skew' | 'lost-update' | 'reader-writer' | 'no-conflict'

export type Op = { tx: 1 | 2; kind: 'r' | 'w' | 'c'; item?: string; sql: string }

export type Schedule = { id: ScheduleId; label: string; blurb: string; ops: Op[] }

export const STRATEGIES: readonly { id: Strategy; label: string }[] = [
  { id: 'serial', label: 'One at a time (serial)' },
  { id: '2pl', label: 'Two-phase locking (2PL)' },
  { id: 'ssi', label: 'Serializable snapshot isolation (SSI)' },
]

const r = (tx: 1 | 2, item: string, sql: string): Op => ({ tx, kind: 'r', item, sql })
const w = (tx: 1 | 2, item: string, sql: string): Op => ({ tx, kind: 'w', item, sql })
const c = (tx: 1 | 2): Op => ({ tx, kind: 'c', sql: 'COMMIT' })

export const SCHEDULES: readonly Schedule[] = [
  {
    id: 'write-skew',
    label: 'Write skew (doctors)',
    blurb: 'Rule: one doctor stays on call. Both check both rows, then each takes a different doctor off.',
    ops: [
      r(1, 'alice', 'read alice'), r(1, 'bob', 'read bob'),
      r(2, 'alice', 'read alice'), r(2, 'bob', 'read bob'),
      w(1, 'alice', 'alice off call'), w(2, 'bob', 'bob off call'),
      c(1), c(2),
    ],
  },
  {
    id: 'lost-update',
    label: 'Lost update (counter)',
    blurb: 'Both read the counter, add one in app code and write it back.',
    ops: [
      r(1, 'x', 'read x'), r(2, 'x', 'read x'),
      w(2, 'x', 'write x + 1'), c(2),
      w(1, 'x', 'write x + 1'), c(1),
    ],
  },
  {
    id: 'reader-writer',
    label: 'Reader after a writer',
    blurb: 'T1 changes a price. Before T1 commits, T2 reads that price.',
    ops: [w(1, 'price', 'set price = 90'), r(2, 'price', 'read price'), c(1), c(2)],
  },
  {
    id: 'no-conflict',
    label: 'Different rows',
    blurb: 'T1 and T2 update different accounts. Nothing is shared.',
    ops: [r(1, 'a', 'read a'), w(1, 'a', 'write a'), r(2, 'b', 'read b'), w(2, 'b', 'write b'), c(1), c(2)],
  },
]

/* ---------------- precedence graph ---------------- */

export type Edge = { from: 1 | 2; to: 1 | 2; item: string; why: string }
export type Graph = { edges: Edge[]; cycle: boolean; order: (1 | 2)[] | null }

const verb = (k: Op['kind']) => (k === 'r' ? 'reads' : 'writes')

export function precedenceGraph(ops: readonly Op[]): Graph {
  const edges: Edge[] = []
  ops.forEach((a, i) => {
    ops.slice(i + 1).forEach((b) => {
      if (a.tx === b.tx || a.kind === 'c' || b.kind === 'c' || a.item !== b.item) return
      if (a.kind === 'r' && b.kind === 'r') return
      if (edges.some((e) => e.from === a.tx && e.to === b.tx && e.item === a.item)) return
      edges.push({ from: a.tx, to: b.tx, item: a.item!, why: `T${a.tx} ${verb(a.kind)} ${a.item}, then T${b.tx} ${verb(b.kind)} it` })
    })
  })
  const has = (f: 1 | 2, t: 1 | 2) => edges.some((e) => e.from === f && e.to === t)
  const cycle = has(1, 2) && has(2, 1)
  const order: (1 | 2)[] | null = cycle ? null : has(2, 1) ? [2, 1] : [1, 2]
  return { edges, cycle, order }
}

/* ---------------- running a strategy ---------------- */

export type EventKind = 'run' | 'wait' | 'commit' | 'abort'
export type Event = { tx: 1 | 2; kind: EventKind; text: string }
export type Result = { events: Event[]; committed: (1 | 2)[]; aborted: (1 | 2)[]; waits: number }

const other = (t: 1 | 2): 1 | 2 => (t === 1 ? 2 : 1)

function runSerial(ops: readonly Op[]): Result {
  const first = ops[0].tx
  const events: Event[] = []
  for (const t of [first, other(first)]) {
    for (const op of ops.filter((o) => o.tx === t)) {
      events.push(op.kind === 'c' ? { tx: t, kind: 'commit', text: 'COMMIT' } : { tx: t, kind: 'run', text: op.sql })
    }
  }
  return { events, committed: [first, other(first)], aborted: [], waits: 0 }
}

function run2pl(ops: readonly Op[]): Result {
  const events: Event[] = []
  const done = ops.map(() => false)
  const shared: Record<string, Set<number>> = {}
  const excl: Record<string, number | undefined> = {}
  const aborted = new Set<number>()
  const committed: (1 | 2)[] = []
  const waiting = new Map<number, string>() // tx -> what it waits for (for printing once)
  let waits = 0
  let lastBlocked: 1 | 2 | null = null

  const release = (t: number) => {
    for (const k of Object.keys(shared)) shared[k].delete(t)
    for (const k of Object.keys(excl)) if (excl[k] === t) excl[k] = undefined
  }
  const blocker = (op: Op): string | null => {
    const item = op.item!
    const holdersS = [...(shared[item] ?? [])].filter((t) => t !== op.tx)
    const holderX = excl[item] !== undefined && excl[item] !== op.tx ? excl[item] : undefined
    if (op.kind === 'r') return holderX !== undefined ? `T${holderX} holds an exclusive lock on ${item}` : null
    if (holderX !== undefined) return `T${holderX} holds an exclusive lock on ${item}`
    if (holdersS.length) return `T${holdersS[0]} holds a shared lock on ${item}`
    return null
  }

  for (let guard = 0; guard < 100 && done.some((d, i) => !d && !aborted.has(ops[i].tx)); guard++) {
    let progressed = false
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i]
      if (done[i] || aborted.has(op.tx)) continue
      if (ops.some((o, j) => j < i && o.tx === op.tx && !done[j])) continue // an earlier op of this tx is still pending
      if (op.kind === 'c') {
        done[i] = true
        committed.push(op.tx)
        release(op.tx)
        waiting.delete(op.tx)
        events.push({ tx: op.tx, kind: 'commit', text: 'COMMIT, locks released' })
        progressed = true
        break
      }
      const why = blocker(op)
      if (why) {
        if (waiting.get(op.tx) !== why) {
          waiting.set(op.tx, why)
          waits++
          lastBlocked = op.tx
          events.push({ tx: op.tx, kind: 'wait', text: `${op.sql}: ${why}` })
        }
        continue
      }
      done[i] = true
      waiting.delete(op.tx)
      const item = op.item!
      if (op.kind === 'r') (shared[item] ??= new Set()).add(op.tx)
      else excl[item] = op.tx
      events.push({ tx: op.tx, kind: 'run', text: `${op.sql} (${op.kind === 'r' ? 'shared' : 'exclusive'} lock)` })
      progressed = true
      break
    }
    if (!progressed) {
      // every live transaction waits for the other: deadlock. Abort the one whose request closed the cycle.
      const victim = lastBlocked ?? 2
      aborted.add(victim)
      release(victim)
      waiting.delete(victim)
      events.push({ tx: victim, kind: 'abort', text: 'deadlock detected, locks released (retry it)' })
    }
  }
  return { events, committed, aborted: [...aborted] as (1 | 2)[], waits }
}

function runSsi(ops: readonly Op[]): Result {
  const events: Event[] = []
  type Tx = { start: number | null; end: number | null; status: 'active' | 'committed' | 'aborted'; reads: Set<string>; writes: Set<string> }
  const txs: Record<1 | 2, Tx> = {
    1: { start: null, end: null, status: 'active', reads: new Set(), writes: new Set() },
    2: { start: null, end: null, status: 'active', reads: new Set(), writes: new Set() },
  }
  let clock = 0
  const concurrent = (a: Tx, b: Tx) => a.start !== null && b.start !== null && (b.end === null || b.end > a.start) && (a.end === null || a.end > b.start)

  for (const op of ops) {
    const t = txs[op.tx]
    const o = txs[other(op.tx)]
    clock++
    if (t.status !== 'active') continue
    if (t.start === null) t.start = clock
    if (op.kind === 'r') {
      t.reads.add(op.item!)
      const fromSnapshot = o.writes.has(op.item!) && !(o.status === 'committed' && o.end! < t.start)
      events.push({ tx: op.tx, kind: 'run', text: `${op.sql}${fromSnapshot ? ' (old version from its snapshot, no wait)' : ''}` })
    } else if (op.kind === 'w') {
      if (o.writes.has(op.item!) && o.status === 'committed' && o.end! > t.start) {
        t.status = 'aborted'
        events.push({ tx: op.tx, kind: 'abort', text: `${op.sql}: ERROR could not serialize access due to concurrent update` })
        continue
      }
      t.writes.add(op.item!)
      events.push({ tx: op.tx, kind: 'run', text: op.sql })
    } else {
      const iReadTheirWrite = [...t.reads].some((k) => o.writes.has(k)) // rw edge t -> o
      const theyReadMyWrite = [...o.reads].some((k) => t.writes.has(k)) // rw edge o -> t
      if (concurrent(t, o) && o.status === 'committed' && iReadTheirWrite && theyReadMyWrite) {
        t.status = 'aborted'
        events.push({ tx: op.tx, kind: 'abort', text: 'COMMIT: ERROR could not serialize access due to read/write dependencies among transactions' })
      } else {
        t.status = 'committed'
        t.end = clock
        events.push({ tx: op.tx, kind: 'commit', text: 'COMMIT' })
      }
    }
  }
  const pick = (s: Tx['status']) => ([1, 2] as const).filter((k) => txs[k].status === s)
  return { events, committed: pick('committed'), aborted: pick('aborted'), waits: 0 }
}

export function runStrategy(id: ScheduleId, strategy: Strategy): Result {
  const ops = SCHEDULES.find((s) => s.id === id)!.ops
  if (strategy === 'serial') return runSerial(ops)
  if (strategy === '2pl') return run2pl(ops)
  return runSsi(ops)
}

/** One-line summary used by the component, the tests and the lesson's table. */
export function summary(res: Result): string {
  if (res.aborted.length) return `T${res.aborted[0]} aborted, retry it`
  if (res.waits) return `both commit, ${res.waits} wait${res.waits === 1 ? '' : 's'}`
  return 'both commit, no waits'
}
