/**
 * The logic behind KeyRing: which cache machine has a key, with three rules (sysdesign-m5-cache-cluster).
 * A, B and C stand where the lesson puts them. All places are picked by hand; real ones come from a hash.
 */
export type RingRule = 'remainder' | 'ring' | 'many'
export type RingConfig = { rule?: RingRule }
export const MACHINES = ['A', 'B', 'C', 'D'] as const
export type Machine = (typeof MACHINES)[number]
export type Mark = { at: number; machine: Machine }

const mark = (machine: Machine) => (at: number): Mark => ({ at, machine })
const byPlace = (marks: Mark[]) => marks.sort((a, b) => a.at - b.at)
export const ONE: Mark[] = byPlace([mark('A')(10), mark('B')(40), mark('C')(80), mark('D')(95)])
export const MANY: Mark[] = byPlace([
  ...[10, 29, 48, 66, 87].map(mark('A')), ...[5, 21, 40, 59, 78].map(mark('B')),
  ...[15, 34, 53, 63, 83].map(mark('C')), ...[25, 44, 73, 92, 96].map(mark('D')),
])
/** 20 keys, spread over the places 0 to 99. */
export const KEYS = Array.from({ length: 20 }, (_, i) => 3 + i * 5)

export const marksOf = (rule: RingRule): Mark[] => (rule === 'remainder' ? [] : rule === 'ring' ? ONE : MANY)

export function home(key: number, rule: RingRule, on: readonly Machine[]): Machine {
  if (rule === 'remainder') return on[key % on.length]
  const alive = marksOf(rule).filter((m) => on.includes(m.machine))
  return (alive.find((m) => m.at >= key) ?? alive[0]).machine
}

export const homes = (rule: RingRule, on: readonly Machine[]) => KEYS.map((k) => home(k, rule, on))
export const load = (list: Machine[], m: Machine) => list.filter((x) => x === m).length
