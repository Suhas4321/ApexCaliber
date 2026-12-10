/**
 * The logic behind InterleavingSimulator. The learner plays the scheduler: each click runs one
 * step of one thread. Two modes:
 *  - counter: threads A and B each do read → add 1 → write on a shared counter. Without the lock
 *    some orders lose an update; with it, a thread can't read while the other is mid-update.
 *  - buffer: producers P1 and P2 claim a slot then write an item; consumer C takes the oldest item.
 *    Without the mutex two producers can claim the same slot; without the semaphores a producer can
 *    overwrite an unread item and the consumer can take from an empty buffer.
 */

// ── counter mode ──
export type Thread = 'A' | 'B'
export type CounterState = { shared: number; local: Record<Thread, number | null>; pc: Record<Thread, number>; holder: Thread | null; log: string[] }
export const COUNTER_STEPS = ['read', 'add 1', 'write'] as const

export const counterStart = (start: number): CounterState =>
  ({ shared: start, local: { A: null, B: null }, pc: { A: 0, B: 0 }, holder: null, log: [] })

export function counterBlocked(s: CounterState, t: Thread, lock: boolean): string | null {
  if (s.pc[t] >= 3) return 'done'
  if (lock && s.pc[t] === 0 && s.holder && s.holder !== t) return `waiting for the lock (${s.holder} holds it)`
  return null
}

export function counterStep(s: CounterState, t: Thread, lock: boolean): CounterState {
  if (counterBlocked(s, t, lock)) return s
  const n = { ...s, local: { ...s.local }, pc: { ...s.pc }, log: [...s.log] }
  const step = s.pc[t]
  if (step === 0) {
    if (lock) n.holder = t
    n.local[t] = s.shared
    n.log.push(`${t} reads ${s.shared}${lock ? ' (takes the lock)' : ''}`)
  } else if (step === 1) {
    n.local[t] = s.local[t]! + 1
    n.log.push(`${t} adds 1 in its own copy: ${n.local[t]}`)
  } else {
    n.shared = s.local[t]!
    if (lock) n.holder = null
    n.log.push(`${t} writes ${n.shared}${lock ? ' (releases the lock)' : ''}`)
  }
  n.pc[t] = step + 1
  return n
}

// ── buffer mode ──
export type Actor = 'P1' | 'P2' | 'C'
export type Guards = { mutex: boolean; semaphores: boolean }
export type BufferState = {
  slots: (string | null)[]; inIdx: number; outIdx: number
  claim: Record<'P1' | 'P2', number | null>  // slot index a producer has claimed but not yet written
  made: Record<'P1' | 'P2', number>
  holder: 'P1' | 'P2' | null                 // who holds the mutex
  empty: number; full: number                // semaphore counts
  taken: string[]; lost: number; emptyTakes: number; log: string[]
}

export const bufferStart = (size: number): BufferState => ({
  slots: Array(size).fill(null), inIdx: 0, outIdx: 0, claim: { P1: null, P2: null }, made: { P1: 0, P2: 0 },
  holder: null, empty: size, full: 0, taken: [], lost: 0, emptyTakes: 0, log: [],
})

export function bufferBlocked(s: BufferState, a: Actor, g: Guards): string | null {
  if (a === 'C') {
    if (g.semaphores && s.full === 0) return 'waiting: buffer empty'
    if (g.mutex && s.holder) return `waiting for the mutex (${s.holder} holds it)`
    return null
  }
  if (s.claim[a] !== null) return null // next step is the write
  if (g.semaphores && s.empty === 0) return 'waiting: buffer full'
  if (g.mutex && s.holder && s.holder !== a) return `waiting for the mutex (${s.holder} holds it)`
  return null
}

export function bufferStep(s: BufferState, a: Actor, g: Guards): BufferState {
  if (bufferBlocked(s, a, g)) return s
  const n: BufferState = { ...s, slots: [...s.slots], claim: { ...s.claim }, made: { ...s.made }, taken: [...s.taken], log: [...s.log] }
  const size = s.slots.length
  if (a === 'C') {
    const item = s.slots[s.outIdx]
    if (item === null) { n.emptyTakes++; n.log.push(`C takes slot ${s.outIdx}: nothing there`) }
    else { n.taken.push(item); n.log.push(`C takes ${item} from slot ${s.outIdx}`) }
    n.slots[s.outIdx] = null
    n.outIdx = (s.outIdx + 1) % size
    if (g.semaphores) { n.full--; n.empty++ }
    return n
  }
  const mine = s.claim[a]
  if (mine === null) { // step 1: claim the next slot
    n.claim[a] = s.inIdx
    if (g.mutex) n.holder = a
    if (g.semaphores) n.empty--
    n.log.push(`${a} claims slot ${s.inIdx}`)
    return n
  }
  // step 2: write the item, move `in` past the claimed slot
  const item = `${a === 'P1' ? 'a' : 'b'}${s.made[a] + 1}`
  if (s.slots[mine] !== null) { n.lost++; n.log.push(`${a} writes ${item} over ${s.slots[mine]} in slot ${mine}: ${s.slots[mine]} is lost`) }
  else n.log.push(`${a} writes ${item} into slot ${mine}`)
  n.slots[mine] = item
  n.made[a]++
  n.inIdx = (mine + 1) % size
  n.claim[a] = null
  if (g.mutex) n.holder = null
  if (g.semaphores) n.full++
  return n
}
