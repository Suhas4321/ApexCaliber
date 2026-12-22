/**
 * Pure model for KafkaPartitionSimulator (infra-m3-consumer-groups).
 * One topic, one consumer group. In every step 12 events arrive, and each reader can handle 4.
 * Each partition has exactly one reader; a reader may have several partitions; extra readers idle.
 *
 * Simplifications: a step is not a fixed time, events are spread exactly evenly unless there is a
 * busy key, and a reader always works on its longest line first.
 */

export type LagConfig = { partitions?: number; readers?: number; traffic?: 'even' | 'busy' }
export type Settings = { partitions: number; readers: number; traffic: 'even' | 'busy' }

export const EVENTS = 12
export const SPEED = 4
export const STEPS = 8
export const PARTITIONS = [2, 3, 6] as const
export const MAX_READERS = 6
/** With a busy key, half of all events have that one key, and it lives in partition 0. */
const BUSY = EVENTS / 2

export type PartitionState = { newest: number; bookmark: number; lag: number }
export type Step = { partitions: PartitionState[]; lag: number }
export type Cause = 'ok' | 'busy-key' | 'few-partitions' | 'few-readers'
export type Run = { owner: number[]; idle: number[]; inflow: number[]; steps: Step[]; cause: Cause; explanation: string }

export function normalise(config?: LagConfig): Settings {
  const partitions = PARTITIONS.find((p) => p === config?.partitions) ?? 3
  const readers = Math.round(Number(config?.readers))
  return {
    partitions,
    readers: readers >= 1 && readers <= MAX_READERS ? readers : 1,
    traffic: config?.traffic === 'busy' ? 'busy' : 'even',
  }
}

/** Neighbouring partitions go to the same reader; the first readers get one more if it doesn't divide. */
export function assign(partitions: number, readers: number): number[] {
  const active = Math.min(partitions, readers)
  const base = Math.floor(partitions / active)
  const extra = partitions % active
  return Array.from({ length: active }, (_, r) => Array<number>(base + (r < extra ? 1 : 0)).fill(r)).flat()
}

export function simulateLag({ partitions, readers, traffic }: Settings): Run {
  const owner = assign(partitions, readers)
  const idle = Array.from({ length: readers }, (_, r) => r).filter((r) => !owner.includes(r))
  const shared = traffic === 'busy' ? EVENTS - BUSY : EVENTS
  const inflow = owner.map((_, p) => shared / partitions + (traffic === 'busy' && p === 0 ? BUSY : 0))

  const newest = owner.map(() => 0)
  const bookmark = owner.map(() => 0)
  const steps: Step[] = []
  for (let s = 0; s < STEPS; s++) {
    inflow.forEach((n, p) => { newest[p] += n })
    for (let r = 0; r < readers; r++) {
      const mine = owner.flatMap((o, p) => (o === r ? [p] : []))
      for (let i = 0; i < SPEED && mine.length > 0; i++) {
        const longest = mine.reduce((a, b) => (newest[b] - bookmark[b] > newest[a] - bookmark[a] ? b : a))
        if (newest[longest] > bookmark[longest]) bookmark[longest] += 1
      }
    }
    const state = owner.map((_, p) => ({ newest: newest[p], bookmark: bookmark[p], lag: newest[p] - bookmark[p] }))
    steps.push({ partitions: state, lag: state.reduce((sum, x) => sum + x.lag, 0) })
  }

  const fullest = Math.max(...inflow)
  const cause: Cause = steps[STEPS - 1].lag === 0 ? 'ok'
    : fullest <= SPEED ? 'few-readers'
      : traffic === 'busy' ? 'busy-key' : 'few-partitions'
  return { owner, idle, inflow, steps, cause, explanation: explain(cause, fullest, idle.length) }
}

function explain(cause: Cause, fullest: number, idle: number): string {
  if (cause === 'ok') {
    if (idle === 0) return 'The group keeps up.'
    return idle === 1
      ? 'The group keeps up, but 1 reader has nothing to do. There is no partition left for it.'
      : `The group keeps up, but ${idle} readers have nothing to do. There is no partition left for them.`
  }
  if (cause === 'few-readers') return 'One reader has more partitions than it can handle. Add readers.'
  const limit = `${fullest} events arrive in one partition in every step, and one reader can handle only ${SPEED}.`
  if (cause === 'busy-key') return `${limit} One busy key fills that partition, so more readers or partitions can't fix it. Use a key that spreads better, or make each event quicker to handle.`
  return `${limit} Adding readers can't fix this, because a partition has only one reader. You need more partitions.`
}
