/**
 * Refresh token rotation model for TokenRotationSimulator (Backend Tier A, backend-m4-refresh-rotation).
 *
 * The rules follow RFC 9700 § 4.14.2 (rotation: every refresh issues a new refresh token, the old one
 * is invalidated, and presenting an invalidated one makes the server revoke the active token) and
 * Auth0's documented behaviour (the whole token family is revoked on reuse; an optional overlap
 * period lets the previous token be used again for a few seconds). Outcomes are produced by running
 * the events in order, never looked up.
 */

export type Who = 'client' | 'thief'
export type ServerMode = 'static' | 'rotate' | 'detect'
export type ScenarioId = 'thief-second' | 'thief-first' | 'quiet-user' | 'lost-reply'

export type RotationConfig = {
  scenario?: ScenarioId
  server?: ServerMode
  /** Overlap period in seconds; only used by the 'detect' server. */
  leeway?: number
}

/** Access tokens live this long. 15 minutes is a common choice, not a standard. */
export const ACCESS_TTL = 15 * 60

type EventSpec =
  | { at: number; kind: 'login' }
  | { at: number; kind: 'steal' }
  | { at: number; kind: 'refresh'; who: Who; lost?: boolean; retry?: boolean }
  | { at: number; kind: 'api'; who: Who }

export type Scenario = { id: ScenarioId; label: string; blurb: string; events: EventSpec[] }

const MIN = 60
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export const SCENARIOS: Scenario[] = [
  {
    id: 'thief-second',
    label: 'Thief refreshes second',
    blurb: 'Malware copies the app\'s refresh token. The real app refreshes first; the thief tries the copy later.',
    events: [
      { at: 0, kind: 'login' },
      { at: 2 * MIN, kind: 'steal' },
      { at: 15 * MIN, kind: 'refresh', who: 'client' },
      { at: 40 * MIN, kind: 'refresh', who: 'thief' },
      { at: 45 * MIN, kind: 'api', who: 'thief' },
      { at: 50 * MIN, kind: 'refresh', who: 'client' },
    ],
  },
  {
    id: 'thief-first',
    label: 'Thief refreshes first',
    blurb: 'Same theft, but the thief uses the copy before the real app\'s next refresh.',
    events: [
      { at: 0, kind: 'login' },
      { at: 2 * MIN, kind: 'steal' },
      { at: 5 * MIN, kind: 'refresh', who: 'thief' },
      { at: 15 * MIN, kind: 'refresh', who: 'client' },
      { at: 18 * MIN, kind: 'api', who: 'thief' },
      { at: 25 * MIN, kind: 'refresh', who: 'thief' },
    ],
  },
  {
    id: 'quiet-user',
    label: 'Real user goes quiet',
    blurb: 'The token is stolen and the user closes the laptop for three days. Only the thief keeps refreshing.',
    events: [
      { at: 0, kind: 'login' },
      { at: 2 * MIN, kind: 'steal' },
      { at: 1 * HOUR, kind: 'refresh', who: 'thief' },
      { at: 1 * DAY, kind: 'refresh', who: 'thief' },
      { at: 2 * DAY, kind: 'refresh', who: 'thief' },
      { at: 3 * DAY, kind: 'refresh', who: 'client' },
      { at: 3 * DAY + 5 * MIN, kind: 'api', who: 'thief' },
    ],
  },
  {
    id: 'lost-reply',
    label: 'No thief: lost reply',
    blurb: 'Nobody steals anything. The app refreshes on a train, the reply is lost in a tunnel, and the app retries.',
    events: [
      { at: 0, kind: 'login' },
      { at: 15 * MIN, kind: 'refresh', who: 'client', lost: true },
      { at: 15 * MIN + 3, kind: 'refresh', who: 'client', retry: true },
      { at: 30 * MIN, kind: 'api', who: 'client' },
    ],
  },
]

export const SERVER_LABEL: Record<ServerMode, string> = {
  static: 'No rotation',
  rotate: 'Rotation only',
  detect: 'Rotation + reuse detection',
}

type Holder = { rt: string | null; at: { id: string; exp: number } | null }

export type TokenState = 'active' | 'used' | 'revoked'
export type FamilyToken = { id: string; state: TokenState; issuedTo: Who | 'lost'; at: number }

export type StepResult = {
  at: number
  who: Who | 'server'
  /** What the actor does, in words. */
  action: string
  /** The token shown on the wire, if any. */
  sends: string | null
  /** The server's answer, in words. */
  answer: string
  status: 'ok' | 'rejected' | 'revoked' | 'info'
  /** One short line on why, when it is not obvious. */
  why: string | null
}

export type RotationRun = {
  scenario: Scenario
  server: ServerMode
  leeway: number
  steps: StepResult[]
  family: FamilyToken[]
  revokedAt: number | null
  client: { rt: string | null; at: string | null; signedIn: boolean }
  thief: { rt: string | null; at: string | null; signedIn: boolean; accessUntil: number | null }
  detected: boolean
  done: boolean
  verdict: 'thief-locked-out' | 'thief-keeps-access' | 'user-logged-out' | 'all-good' | 'in-progress'
  explanation: string
}

export function formatTime(sec: number): string {
  const d = Math.floor(sec / DAY)
  const h = Math.floor((sec % DAY) / HOUR)
  const m = Math.floor((sec % HOUR) / MIN)
  const s = sec % MIN
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}${s ? `:${String(s).padStart(2, '0')}` : ''}`
  return d ? `day ${d + 1} ${clock}` : clock
}

export function normalise(cfg: RotationConfig | undefined): Required<RotationConfig> {
  const scenario = SCENARIOS.some((s) => s.id === cfg?.scenario) ? cfg!.scenario! : 'thief-second'
  const server: ServerMode = cfg?.server === 'static' || cfg?.server === 'rotate' ? cfg.server : 'detect'
  const leeway = server === 'detect' && typeof cfg?.leeway === 'number' && cfg.leeway > 0 ? Math.round(cfg.leeway) : 0
  return { scenario, server, leeway }
}

const NAME: Record<Who, string> = { client: 'Real app', thief: 'Thief' }

/** Runs the first `upTo` events of the scenario (all of them when upTo is omitted). */
export function simulateRotation(cfg: RotationConfig, upTo?: number): RotationRun {
  const { scenario: sid, server, leeway } = normalise(cfg)
  const scenario = SCENARIOS.find((s) => s.id === sid)!
  const total = scenario.events.length
  const n = Math.max(0, Math.min(upTo ?? total, total))

  const family: FamilyToken[] = []
  let active: string | null = null
  type Rotated = { id: string; rotatedAt: number }
  let previous: Rotated | null = null
  let revokedAt: number | null = null
  let rtCount = 0
  let atCount = 0
  const holders: Record<Who, Holder> = { client: { rt: null, at: null }, thief: { rt: null, at: null } }
  const steps: StepResult[] = []
  let userLostByMistake = false
  let thiefFirstAccess: number | null = null
  const thiefInvolved = scenario.events.some((e) => e.kind === 'steal')

  const issueRt = (to: Who | 'lost', at: number) => {
    rtCount += 1
    const id = `R${rtCount}`
    family.push({ id, state: 'active', issuedTo: to, at })
    return id
  }
  const issueAt = (at: number) => {
    atCount += 1
    return { id: `A${atCount}`, exp: at + ACCESS_TTL }
  }
  const mark = (id: string, state: TokenState) => {
    const t = family.find((f) => f.id === id)
    if (t) t.state = state
  }
  const revokeFamily = (at: number) => {
    revokedAt = at
    for (const t of family) t.state = 'revoked'
    active = null
  }

  for (const ev of scenario.events.slice(0, n)) {
    if (ev.kind === 'login') {
      active = issueRt('client', ev.at)
      holders.client = { rt: active, at: issueAt(ev.at) }
      steps.push({
        at: ev.at, who: 'client', action: 'Signs in with a password', sends: null,
        answer: `200: access token ${holders.client.at!.id}, refresh token ${active}`, status: 'ok', why: null,
      })
      continue
    }
    if (ev.kind === 'steal') {
      holders.thief = { rt: holders.client.rt, at: null }
      steps.push({
        at: ev.at, who: 'thief', action: `Malware copies refresh token ${holders.thief.rt}`, sends: null,
        answer: 'The server sees nothing', status: 'info', why: 'Nothing reaches the server, so nothing can be detected yet.',
      })
      continue
    }
    if (ev.kind === 'api') {
      const h = holders[ev.who]
      const at = h.at
      const live = at && at.exp > ev.at
      steps.push({
        at: ev.at, who: ev.who, action: 'Calls the API', sends: at ? at.id : null,
        answer: live ? '200: the API trusts the access token' : at ? '401: access token expired' : '401: no access token',
        status: live ? 'ok' : 'rejected',
        why: live && revokedAt !== null
          ? `The family was revoked, but ${at!.id} is a self-contained token, so it works until it expires at ${formatTime(at!.exp)}.`
          : null,
      })
      continue
    }

    // refresh
    const who = ev.who
    const h = holders[who]
    const presented = h.rt
    if (!presented) {
      steps.push({
        at: ev.at, who, action: 'Tries to refresh', sends: null,
        answer: 'No refresh token left to send', status: 'rejected', why: 'Only a fresh sign-in gets a new one.',
      })
      continue
    }
    const action = ev.retry ? `Retries the refresh with ${presented}` : `Refreshes with ${presented}`
    const base = { at: ev.at, who, action, sends: presented } as const

    if (revokedAt !== null) {
      h.rt = null
      steps.push({ ...base, answer: '400 invalid_grant: this family is revoked', status: 'rejected', why: 'Only a fresh sign-in starts a new family.' })
      continue
    }

    if (server === 'static') {
      // The same long-lived refresh token is accepted every time.
      const access = issueAt(ev.at)
      if (!ev.lost) h.at = access
      if (who === 'thief' && thiefFirstAccess === null) thiefFirstAccess = ev.at
      steps.push({
        ...base,
        answer: ev.lost ? `200: access token ${access.id} (reply lost)` : `200: access token ${access.id}, same refresh token ${presented}`,
        status: 'ok',
        why: who === 'thief' ? 'The token never changes, so the copy works as well as the original.' : null,
      })
      continue
    }

    // `as` stops TypeScript narrowing `previous` to its initial null across loop iterations.
    const last = previous as Rotated | null
    const withinLeeway = server === 'detect' && leeway > 0 && last !== null && last.id === presented && ev.at - last.rotatedAt <= leeway

    if (presented === active || withinLeeway) {
      const old = active!
      mark(old, 'used')
      if (withinLeeway) mark(presented, 'used')
      const next = issueRt(ev.lost ? 'lost' : who, ev.at)
      const access = issueAt(ev.at)
      previous = { id: withinLeeway && last ? last.id : presented, rotatedAt: withinLeeway && last ? last.rotatedAt : ev.at }
      active = next
      if (!ev.lost) holders[who] = { rt: next, at: access }
      if (who === 'thief' && thiefFirstAccess === null) thiefFirstAccess = ev.at
      steps.push({
        ...base,
        answer: ev.lost
          ? `200: access token ${access.id}, refresh token ${next} (the reply never arrives)`
          : `200: access token ${access.id}, new refresh token ${next}`,
        status: 'ok',
        why: withinLeeway
          ? `${presented} was replaced ${ev.at - previous!.rotatedAt} s ago, inside the ${leeway} s overlap, so it counts as a retry.`
          : ev.lost
            ? `${presented} is now spent, but the app never learns about ${next}.`
            : null,
      })
      continue
    }

    // A spent token was presented.
    if (server === 'rotate') {
      h.rt = null
      steps.push({
        ...base,
        answer: `400 invalid_grant: ${presented} was already used`,
        status: 'rejected',
        why: !thiefInvolved
          ? `The server already swapped ${presented} for ${active}, which got lost, so the honest app is signed out.`
          : who === 'client'
            ? `The thief already swapped ${presented} for ${active}, so the real user is signed out and the thief stays in.`
            : 'The copy is refused, but nothing else changes.',
      })
      if (who === 'client') userLostByMistake = true
      continue
    }

    // detect
    revokeFamily(ev.at)
    h.rt = null
    steps.push({
      ...base,
      answer: `400 invalid_grant: ${presented} was already used, so the whole family is revoked`,
      status: 'revoked',
      why: !thiefInvolved
        ? 'The server cannot tell a retry from a replay, so it signs the real user out.'
        : 'The server cannot tell which party is honest, so it revokes every token in the family.',
    })
    if (!thiefInvolved) userLostByMistake = true
  }

  const done = n === total
  const end = n > 0 ? scenario.events[n - 1].at : 0
  const signedIn = (w: Who) => {
    const rt = holders[w].rt
    if (!rt || revokedAt !== null) return false
    return server === 'static' ? true : rt === active
  }
  const thiefAt = holders.thief.at
  const thiefAccessUntil = thiefAt && thiefAt.exp > end ? thiefAt.exp : null
  const detected = revokedAt !== null

  let verdict: RotationRun['verdict'] = 'in-progress'
  let explanation = ''
  if (done) {
    if (thiefInvolved && signedIn('thief')) {
      verdict = 'thief-keeps-access'
      explanation = server === 'static'
        ? 'The stolen refresh token never changes, so the thief can mint access tokens until it expires or someone revokes it by hand.'
        : userLostByMistake
          ? 'Rotation alone refused the real app instead of the thief. Without reuse detection the server never asks why an old token came back.'
          : 'The thief holds the newest token in the family. Rotation only helps once the real app presents its old one.'
    } else if (thiefInvolved && detected) {
      verdict = 'thief-locked-out'
      explanation = (thiefFirstAccess !== null
        ? `The thief had working tokens from ${formatTime(thiefFirstAccess)} until reuse was detected at ${formatTime(revokedAt!)}. Then every refresh token in the family died.`
        : `Reuse was detected at ${formatTime(revokedAt!)} and every refresh token in the family died.`) +
        (thiefAccessUntil ? ` The thief's last access token still works until ${formatTime(thiefAccessUntil)}, because nothing checks a revocation list for it.` : '') +
        ' The real user has to sign in again.'
    } else if (thiefInvolved) {
      verdict = 'thief-locked-out'
      explanation = 'The copy was refused, so the thief is out.'
    } else if (server === 'static') {
      verdict = 'all-good'
      explanation = 'The refresh token never changes, so a lost reply costs nothing. The price is that a stolen copy would work just as long.'
    } else if (userLostByMistake || !signedIn('client')) {
      verdict = 'user-logged-out'
      explanation = server === 'rotate'
        ? 'The retry carried a spent token, so the honest app was refused and has to sign in again. An overlap period lets a quick retry through.'
        : 'A network retry looked exactly like a replay, so an honest user lost their session. A few seconds of overlap fixes this.'
    } else {
      verdict = 'all-good'
      explanation = 'The retry fell inside the overlap period, so the server treated it as the same refresh and the user stayed signed in.'
    }
  }

  return {
    scenario,
    server,
    leeway,
    steps,
    family: family.map((f) => ({ ...f })),
    revokedAt,
    client: { rt: holders.client.rt, at: holders.client.at?.id ?? null, signedIn: signedIn('client') },
    thief: { rt: holders.thief.rt, at: thiefAt?.id ?? null, signedIn: signedIn('thief'), accessUntil: thiefAccessUntil },
    detected,
    done,
    verdict,
    explanation,
  }
}

export { NAME as WHO_NAME }
