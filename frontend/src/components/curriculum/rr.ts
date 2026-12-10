/**
 * The logic behind RoundRobinSimulator: FCFS, non-preemptive SJF and Round Robin on a few
 * processes. Textbook conventions: in RR, processes that arrive during a slice join the queue
 * before the preempted process goes back on it. A context switch (when on) costs `switchCost`
 * time units each time the CPU moves to a different process.
 */
export type Proc = { name: string; arrival: number; burst: number }
export type RRConfig = { processes: Proc[]; quantum?: number; switch_cost?: number }
export type Algo = 'fcfs' | 'sjf' | 'rr'
export type Segment = { name: string; start: number; end: number; kind: 'run' | 'switch' | 'idle' }
export type Stat = { name: string; finish: number; turnaround: number; waiting: number }
export type Schedule = { segments: Segment[]; stats: Stat[]; avgWaiting: number; avgTurnaround: number; switches: number }

export function schedule(procs: Proc[], algo: Algo, quantum = 2, switchCost = 0): Schedule {
  const left = new Map(procs.map((p) => [p.name, p.burst]))
  const byArrival = [...procs].sort((a, b) => a.arrival - b.arrival || procs.indexOf(a) - procs.indexOf(b))
  const segments: Segment[] = []
  const finish = new Map<string, number>()
  const queue: Proc[] = []
  let t = 0, next = 0, last: string | null = null, switches = 0

  const admit = (upTo: number) => { while (next < byArrival.length && byArrival[next].arrival <= upTo) queue.push(byArrival[next++]) }
  const push = (s: Segment) => { if (s.end > s.start) segments.push(s) }

  admit(t)
  while (finish.size < procs.length) {
    if (!queue.length) { // CPU idle until the next arrival
      push({ name: 'idle', start: t, end: byArrival[next].arrival, kind: 'idle' })
      t = byArrival[next].arrival; admit(t); continue
    }
    let i = 0
    if (algo === 'sjf') i = queue.reduce((best, p, k) => (p.burst < queue[best].burst ? k : best), 0)
    const p = queue.splice(i, 1)[0]
    if (last !== null && last !== p.name) {
      switches++
      if (switchCost) { push({ name: 'switch', start: t, end: t + switchCost, kind: 'switch' }); t += switchCost; admit(t) }
    }
    const run = algo === 'rr' ? Math.min(quantum, left.get(p.name)!) : left.get(p.name)!
    push({ name: p.name, start: t, end: t + run, kind: 'run' })
    t += run; last = p.name
    left.set(p.name, left.get(p.name)! - run)
    admit(t)
    if (left.get(p.name)! > 0) queue.push(p)
    else finish.set(p.name, t)
  }

  const stats = procs.map((p) => {
    const f = finish.get(p.name)!
    return { name: p.name, finish: f, turnaround: f - p.arrival, waiting: f - p.arrival - p.burst }
  })
  const avg = (k: 'waiting' | 'turnaround') => stats.reduce((s, x) => s + x[k], 0) / stats.length
  return { segments, stats, avgWaiting: avg('waiting'), avgTurnaround: avg('turnaround'), switches }
}
