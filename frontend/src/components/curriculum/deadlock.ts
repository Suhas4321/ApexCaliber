/**
 * The logic behind DeadlockSimulator. Each process takes its resources one at a time, does its
 * work, then releases everything. The learner picks which process moves next. A process asking for
 * a held resource waits; if the waits form a cycle, it's a deadlock. "Lock ordering" makes every
 * process take resources in one global order, which breaks the circular-wait condition.
 */
export type DProc = { name: string; needs: string[] }
export type DeadlockConfig = { resources: string[]; processes: DProc[] }
export type DState = { holder: Record<string, string | null>; pc: Record<string, number>; waiting: Record<string, string | null>; log: string[] }

export const plan = (p: DProc, resources: string[], ordered: boolean) =>
  ordered ? [...p.needs].sort((a, b) => resources.indexOf(a) - resources.indexOf(b)) : p.needs

export const dStart = (c: DeadlockConfig): DState => ({
  holder: Object.fromEntries(c.resources.map((r) => [r, null])),
  pc: Object.fromEntries(c.processes.map((p) => [p.name, 0])),
  waiting: Object.fromEntries(c.processes.map((p) => [p.name, null])),
  log: [],
})

/** Steps per process: one per resource, then "release all". */
export const done = (c: DeadlockConfig, s: DState, name: string) => s.pc[name] > c.processes.find((p) => p.name === name)!.needs.length

export function dStep(c: DeadlockConfig, s: DState, name: string, ordered: boolean): DState {
  const p = c.processes.find((x) => x.name === name)!
  const steps = plan(p, c.resources, ordered)
  if (done(c, s, name) || cycle(c, s)) return s
  const n: DState = { holder: { ...s.holder }, pc: { ...s.pc }, waiting: { ...s.waiting }, log: [...s.log] }
  const i = s.pc[name]
  if (i === steps.length) { // release everything
    for (const r of steps) n.holder[r] = null
    n.pc[name]++
    n.log.push(`${name} finishes and releases ${steps.join(', ')}`)
    // anyone waiting on a freed resource retries on their next move
    return n
  }
  const r = steps[i]
  if (s.holder[r] === null) {
    n.holder[r] = name; n.waiting[name] = null; n.pc[name]++
    n.log.push(`${name} takes ${r}`)
  } else if (s.waiting[name] !== r) {
    n.waiting[name] = r
    n.log.push(`${name} asks for ${r}, held by ${s.holder[r]}: waits`)
  }
  return n
}

/** The processes on a wait-for cycle (P waits for R, R is held by Q, ...), or null. */
export function cycle(c: DeadlockConfig, s: DState): string[] | null {
  for (const start of c.processes.map((p) => p.name)) {
    const path: string[] = []
    let cur: string | null = start
    while (cur && !path.includes(cur)) {
      path.push(cur)
      const want: string | null = s.waiting[cur]
      cur = want ? s.holder[want] : null
    }
    if (cur) return path.slice(path.indexOf(cur))
  }
  return null
}

/** Coffman's four conditions, as they stand right now. */
export function conditions(c: DeadlockConfig, s: DState, ordered: boolean) {
  const holdAndWait = c.processes.some((p) => s.waiting[p.name] && Object.values(s.holder).includes(p.name))
  return {
    mutualExclusion: Object.values(s.holder).some(Boolean),
    holdAndWait,
    noPreemption: true,
    circularWait: !ordered && cycle(c, s) !== null,
  }
}
