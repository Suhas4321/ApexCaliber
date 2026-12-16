/**
 * Event loop starvation model for EventLoopStarvationSimulator (Backend Tier A, backend-m4-def-vs-async-def).
 *
 * One Uvicorn worker: a single event loop thread plus the thread pool that Starlette uses for `def`
 * endpoints (AnyIO's default limiter, 40 tokens). N slow requests arrive at 0 ms, each doing 1 s of
 * waiting, and an `async def` health check arrives at 100 ms. The loop runs ready work in the order it
 * became ready, one piece at a time. Outcomes come from running these rules as discrete events and
 * were compared with real Uvicorn 0.58 / FastAPI 0.168.1 timings (16 Dec 2026, see the tests).
 */

export type Handler = 'async-blocking' | 'async-await' | 'def-sync'

export type StarvationConfig = {
  handler?: Handler
  requests?: number
  pool?: number
}

export const WORK_MS = 1000
export const HEALTH_AT = 100
export const REQUEST_CHOICES = [3, 6] as const
export const POOL_CHOICES = [40, 2] as const

export const HANDLERS: { id: Handler; label: string; code: string; blurb: string }[] = [
  {
    id: 'async-blocking',
    label: 'async def + time.sleep',
    code: 'async def report():\n    time.sleep(1)',
    blurb: 'An async def endpoint that calls a blocking function. It runs on the event loop and never gives control back while it waits. It does not use the thread pool, so the pool size changes nothing here.',
  },
  {
    id: 'async-await',
    label: 'async def + await',
    code: 'async def report():\n    await asyncio.sleep(1)',
    blurb: 'An async def endpoint that awaits. At the await it hands control back to the loop, which serves other requests meanwhile. It does not use the thread pool, so the pool size changes nothing here.',
  },
  {
    id: 'def-sync',
    label: 'def + time.sleep',
    code: 'def report():\n    time.sleep(1)',
    blurb: 'A plain def endpoint. FastAPI runs it in the thread pool, so the blocking call ties up a thread, not the loop.',
  },
]

export type Lane = 'loop' | `thread-${number}`

export type Segment = {
  lane: Lane
  req: string
  start: number
  end: number
  /** 'block' holds the loop; 'tick' is a brief turn on the loop; 'work' is a thread doing the call. */
  kind: 'block' | 'tick' | 'work'
}

export type ReqResult = {
  id: string
  health: boolean
  arrive: number
  /** When the loop first ran this request's code. */
  started: number
  /** When it waited for a free thread, if it did. */
  queuedForThread: number | null
  done: number
}

export type Moment = { at: number; lines: string[] }

export type StarvationRun = {
  handler: Handler
  requests: number
  pool: number
  results: ReqResult[]
  segments: Segment[]
  threadsUsed: number
  moments: Moment[]
  end: number
  verdict: 'loop-blocked' | 'pool-full' | 'all-overlap'
  explanation: string
}

export function normalise(cfg: StarvationConfig = {}): Required<StarvationConfig> {
  const handler = HANDLERS.some((h) => h.id === cfg.handler) ? (cfg.handler as Handler) : 'async-blocking'
  const requests = (REQUEST_CHOICES as readonly number[]).includes(cfg.requests ?? -1) ? (cfg.requests as number) : 3
  const pool = (POOL_CHOICES as readonly number[]).includes(cfg.pool ?? -1) ? (cfg.pool as number) : 40
  return { handler, requests, pool }
}

export function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(ms % 100 === 0 ? 1 : 2)} s`
}

type Job = { ready: number; seq: number; req: string; dur: number; run: (at: number) => void; kind: 'block' | 'tick' }

export function simulateStarvation(cfg: StarvationConfig = {}): StarvationRun {
  const { handler, requests, pool } = normalise(cfg)
  const jobs: Job[] = []
  const segments: Segment[] = []
  const log = new Map<number, string[]>()
  let seq = 0
  const say = (at: number, line: string) => {
    if (!log.has(at)) log.set(at, [])
    log.get(at)!.push(line)
  }
  const push = (ready: number, req: string, dur: number, kind: Job['kind'], run: (at: number) => void) =>
    jobs.push({ ready, seq: seq++, req, dur, kind, run })

  const results = new Map<string, ReqResult>()
  const ids = Array.from({ length: requests }, (_, i) => `R${i + 1}`)
  for (const id of ids) results.set(id, { id, health: false, arrive: 0, started: -1, queuedForThread: null, done: -1 })
  results.set('health', { id: 'health', health: true, arrive: HEALTH_AT, started: -1, queuedForThread: null, done: -1 })

  // Thread pool: lowest free thread; requests wait in arrival order when every token is taken.
  const threadFree: number[] = []
  const waiting: { req: string; since: number }[] = []
  let threadsUsed = 0
  const startThread = (req: string, at: number) => {
    let t = threadFree.findIndex((f) => f <= at)
    if (t === -1) {
      if (threadFree.length >= pool) return false
      threadFree.push(0)
      t = threadFree.length - 1
    }
    threadFree[t] = at + WORK_MS
    threadsUsed = Math.max(threadsUsed, t + 1)
    segments.push({ lane: `thread-${t + 1}`, req, start: at, end: at + WORK_MS, kind: 'work' })
    say(at, `${req} starts time.sleep(1) on thread ${t + 1}.`)
    threadDone.push({ at: at + WORK_MS, req, thread: t })
    return true
  }
  const threadDone: { at: number; req: string; thread: number }[] = []

  const finish = (req: string, at: number) => {
    results.get(req)!.done = at
    say(at, req === 'health' ? 'The health check answers 200.' : `${req} sends its response.`)
  }

  for (const id of ids) {
    say(0, `${id} arrives.`)
    push(0, id, handler === 'async-blocking' ? WORK_MS : 0, handler === 'async-blocking' ? 'block' : 'tick', (at) => {
      results.get(id)!.started = at
      if (handler === 'async-blocking') {
        say(at, `${id} runs on the loop and calls time.sleep(1). Nothing else can run.`)
        finish(id, at + WORK_MS)
      } else if (handler === 'async-await') {
        say(at, `${id} reaches await asyncio.sleep(1) and hands control back to the loop.`)
        push(at + WORK_MS, id, 0, 'tick', (t) => finish(id, t))
      } else {
        say(at, `The loop hands ${id} to the thread pool.`)
        if (!startThread(id, at)) {
          waiting.push({ req: id, since: at })
          results.get(id)!.queuedForThread = at
          say(at, `All ${pool} threads are busy, so ${id} waits for one.`)
        }
      }
    })
  }
  say(HEALTH_AT, 'The health check arrives.')
  push(HEALTH_AT, 'health', 0, 'tick', (at) => {
    results.get('health')!.started = at
    finish('health', at)
  })

  // Discrete events: the loop takes the earliest-ready job (ties in arrival order) once it is free;
  // a thread finishing frees its token and queues the response on the loop.
  let loopFree = 0
  for (let guard = 0; guard < 1000; guard++) {
    threadDone.sort((a, b) => a.at - b.at || a.thread - b.thread)
    const nextJob = jobs.slice().sort((a, b) => a.ready - b.ready || a.seq - b.seq)[0]
    const nextThread = threadDone[0]
    if (!nextJob && !nextThread) break
    const jobAt = nextJob ? Math.max(nextJob.ready, loopFree) : Infinity
    if (nextThread && nextThread.at <= jobAt) {
      threadDone.shift()
      const { at, req, thread } = nextThread
      say(at, `Thread ${thread + 1} finishes ${req}'s call and is free again.`)
      push(at, req, 0, 'tick', (t) => finish(req, t))
      const w = waiting.shift()
      if (w) startThread(w.req, at)
      continue
    }
    jobs.splice(jobs.indexOf(nextJob!), 1)
    segments.push({ lane: 'loop', req: nextJob!.req, start: jobAt, end: jobAt + nextJob!.dur, kind: nextJob!.kind })
    loopFree = jobAt + nextJob!.dur
    nextJob!.run(jobAt)
  }

  const list = [...results.values()]
  const end = Math.max(...list.map((r) => r.done))
  const health = results.get('health')!
  const lastSlow = Math.max(...list.filter((r) => !r.health).map((r) => r.done))
  let verdict: StarvationRun['verdict']
  let explanation: string
  if (handler === 'async-blocking') {
    verdict = 'loop-blocked'
    explanation = `The loop was held for ${formatMs(WORK_MS * requests)}, so the ${requests} requests ran one after another and the health check, which needs no work, answered at ${formatMs(health.done)}.`
  } else if (list.some((r) => r.queuedForThread !== null)) {
    verdict = 'pool-full'
    explanation = `The loop stayed free, so the health check answered at ${formatMs(health.done)}. Only ${pool} threads were allowed, so the slow requests ran in batches and the last finished at ${formatMs(lastSlow)}.`
  } else {
    verdict = 'all-overlap'
    explanation = handler === 'async-await'
      ? `Every await gave the loop back, so all ${requests} waits overlapped: done by ${formatMs(lastSlow)}, and the health check answered at ${formatMs(health.done)}.`
      : `Each request had its own thread, so all ${requests} waits overlapped: done by ${formatMs(lastSlow)}, and the loop answered the health check at ${formatMs(health.done)}.`
  }

  const moments = [...log.entries()].sort((a, b) => a[0] - b[0]).map(([at, lines]) => ({ at, lines }))
  segments.sort((a, b) => a.start - b.start)
  return { handler, requests, pool, results: list, segments, threadsUsed, moments, end, verdict, explanation }
}
