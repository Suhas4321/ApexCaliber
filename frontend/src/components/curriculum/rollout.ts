/**
 * Pure model for RollingUpdateFlow (infra-m2-rolling-update).
 * A Deployment of 3 pods moves from v1 to v2 with Kubernetes' default limits for 3 replicas:
 * at most 1 extra pod (25% rounded up) and 0 missing (25% rounded down).
 *
 * A step is not a fixed time. In each step the rollout acts, then 60 requests are shared evenly by
 * the pods the Service sends calls to. A new pod needs BOOT steps before it can answer.
 * Simplification: a pod told to stop still gets its share for one step, because the news that it
 * is leaving and the stop signal go out at the same time.
 */

export type RolloutConfig = { readiness?: boolean; shutdown?: 'finish' | 'abrupt'; version?: 'good' | 'broken' }
export type Settings = Required<RolloutConfig>

export const WANT = 3
export const MAX_PODS = 4
export const REQUESTS = 60
export const BOOT = 2
/** When the rollout is stuck nothing changes any more; stop after this many steps. */
const STUCK_AFTER = 6

/** What one pod does in one step. */
export type Cell =
  | 'serving' // answers its requests
  | 'starting' // not ready, gets no requests
  | 'failing' // gets requests and can't answer them
  | 'finishing' // told to stop, answers what it has, then leaves
  | 'cut' // told to stop, exits at once and drops its requests
  | 'none' // not created yet, or gone

export type Step = { cells: Record<string, Cell>; ok: number; failed: number; line: string }
export type Verdict = 'smooth' | 'stuck' | 'errors' | 'outage'
export type Rollout = { steps: Step[]; ok: number; failed: number; verdict: Verdict; explanation: string }

export const PODS = ['v1-a', 'v1-b', 'v1-c', 'v2-a', 'v2-b', 'v2-c'] as const

export function normalise(config?: RolloutConfig): Settings {
  return {
    readiness: config?.readiness ?? true,
    shutdown: config?.shutdown === 'abrupt' ? 'abrupt' : 'finish',
    version: config?.version === 'broken' ? 'broken' : 'good',
  }
}

export function simulateRollout({ readiness, shutdown, version }: Settings): Rollout {
  const old = ['v1-a', 'v1-b', 'v1-c']
  const fresh: { id: string; age: number }[] = []
  const steps: Step[] = []
  const works = (age: number) => version === 'good' && age >= BOOT
  // Without a readiness check, Kubernetes treats a pod as ready as soon as its container runs.
  const counted = (age: number) => (readiness ? works(age) : age > 0)
  let finished = false

  while (!finished) {
    const lines: string[] = []
    let stopping: string | null = null

    const ready = old.length + fresh.filter((p) => counted(p.age)).length
    if (old.length > 0 && ready - 1 >= WANT) {
      stopping = old.shift()!
      lines.push(`${stopping} is told to stop.`)
    }
    if (fresh.length < WANT && old.length + fresh.length < MAX_PODS) {
      const id = `v2-${'abc'[fresh.length]}`
      fresh.push({ id, age: 0 })
      lines.push(`${id} starts.`)
    }

    const cells = Object.fromEntries(PODS.map((p) => [p, 'none'])) as Record<string, Cell>
    for (const id of old) cells[id] = 'serving'
    if (stopping) cells[stopping] = shutdown === 'finish' ? 'finishing' : 'cut'
    for (const p of fresh) {
      if (works(p.age)) cells[p.id] = 'serving'
      else cells[p.id] = readiness ? 'starting' : 'failing'
    }

    const inService = PODS.filter((p) => cells[p] !== 'none' && cells[p] !== 'starting')
    const share = REQUESTS / inService.length
    const failed = inService.filter((p) => cells[p] === 'failing' || cells[p] === 'cut').length * share
    const nowReady = fresh.filter((p) => readiness && p.age === BOOT && works(p.age)).map((p) => p.id)
    if (nowReady.length) lines.unshift(`${nowReady.join(' and ')} is ready and gets requests.`)
    const early = fresh.filter((p) => cells[p.id] === 'failing').map((p) => p.id)
    if (early.length) {
      const verb = early.length > 1 ? 'get' : 'gets'
      lines.push(`${early.join(' and ')} ${verb} requests but can't answer${version === 'good' ? ' yet' : ''}.`)
    }
    if (lines.length === 0) lines.push(old.length === 0 ? 'All 3 pods run v2.' : 'Kubernetes waits for the new pod to be ready.')

    steps.push({ cells, ok: REQUESTS - failed, failed, line: lines.join(' ') })
    for (const p of fresh) p.age += 1

    const settled = old.length === 0 && !stopping && fresh.length === WANT && (version === 'broken' || fresh.every((p) => p.age > BOOT))
    finished = settled || (readiness && version === 'broken' && steps.length >= STUCK_AFTER)
  }

  const ok = steps.reduce((s, x) => s + x.ok, 0)
  const failed = steps.reduce((s, x) => s + x.failed, 0)
  const last = steps[steps.length - 1]
  const verdict: Verdict = last.failed === REQUESTS ? 'outage' : old.length > 0 ? 'stuck' : failed > 0 ? 'errors' : 'smooth'
  return { steps, ok, failed, verdict, explanation: explain(verdict, { readiness, shutdown, version }) }
}

function explain(verdict: Verdict, s: Settings): string {
  if (verdict === 'smooth') return 'New pods got requests only when ready, and old pods finished their work before leaving.'
  if (verdict === 'stuck') return 'The new version never became ready, so no old pod was stopped. Users notice nothing, and you can fix v2 in peace.'
  if (verdict === 'outage') return 'Nobody checked whether v2 works, so Kubernetes replaced every good pod with a broken one.'
  if (!s.readiness && s.shutdown === 'abrupt') return 'New pods got requests while still starting, and old pods dropped the requests they were working on.'
  if (!s.readiness) return 'New pods got requests while they were still starting.'
  return 'Old pods exited at once and dropped the requests they were working on.'
}
