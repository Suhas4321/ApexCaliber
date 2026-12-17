export interface RawProblem {
  kind: string
  step?: number
  expected?: unknown
  actual?: unknown
  field?: string
  missing?: Record<string, unknown>
  body?: unknown
  name?: string
  pattern?: string
  ticks?: number
  needed?: number
  key?: string
  rule?: string
  line?: number
  message?: string
  type?: string
  session?: string
  schedule?: string
  invariant?: string
  [k: string]: unknown
}

export interface FormattedProblem {
  kind: string
  title: string
  summary: string
  expectedText?: string
  actualText?: string
  line?: number
  category: 'http' | 'state' | 'heartbeat' | 'rule' | 'error' | 'concurrency' | 'unknown'
}

export function formatStatusCounts(value: unknown): string {
  if (!value || typeof value !== 'object') return String(value ?? '')
  const entries = Object.entries(value as Record<string, number>).sort(([a], [b]) => a.localeCompare(b))
  if (entries.length === 0) return 'none'
  return entries.map(([code, count]) => `${code} × ${count}`).join(', ')
}

function prettyJson(v: unknown): string {
  if (typeof v === 'string') return v
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

export function formatProblem(p: RawProblem, fallbackActual?: unknown): FormattedProblem {
  const stepPrefix = typeof p.step === 'number' ? `step ${p.step}: ` : ''

  switch (p.kind) {
    case 'status':
      return {
        kind: 'status',
        category: 'http',
        title: `Unexpected status code${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: String(p.expected ?? ''),
        actualText: String(p.actual ?? ''),
        summary: `${stepPrefix}status expected ${p.expected}, got ${p.actual}`,
      }
    case 'status_in':
      return {
        kind: 'status_in',
        category: 'http',
        title: `Unexpected status code${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: Array.isArray(p.expected) ? p.expected.join(' or ') : prettyJson(p.expected),
        actualText: String(p.actual ?? ''),
        summary: `${stepPrefix}status expected in ${prettyJson(p.expected)}, got ${p.actual}`,
      }
    case 'json_equals':
      return {
        kind: 'json_equals',
        category: 'http',
        title: `Response JSON differed${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: prettyJson(p.expected),
        actualText: prettyJson(p.actual),
        summary: `${stepPrefix}body ${prettyJson(p.actual)} does not equal ${prettyJson(p.expected)}`,
      }
    case 'json_subset': {
      const missStr = prettyJson(p.missing)
      return {
        kind: 'json_subset',
        category: 'http',
        title: `Missing fields in response${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: missStr,
        actualText: prettyJson(p.body),
        summary: `${stepPrefix}body is missing ${missStr}`,
      }
    }
    case 'json_lacks':
      return {
        kind: 'json_lacks',
        category: 'http',
        title: `Response contains forbidden field "${p.field}"`,
        expectedText: `no "${p.field}" key`,
        actualText: `"${p.field}" returned`,
        summary: `${stepPrefix}body must not contain "${p.field}"`,
      }
    case 'header': {
      const got = p.actual == null ? `no ${p.name} header` : `${p.name}: ${p.actual}`
      return {
        kind: 'header',
        category: 'http',
        title: `Header ${p.name} mismatch${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: `${p.name}: ${p.expected}`,
        actualText: got,
        summary: `header ${p.name}: expected "${p.expected}", got ${p.actual == null ? 'none' : `"${p.actual}"`}`,
      }
    }
    case 'header_match':
      return {
        kind: 'header_match',
        category: 'http',
        title: `Header ${p.name} format mismatch${p.step ? ` (step ${p.step})` : ''}`,
        expectedText: `matches /${p.pattern}/`,
        actualText: p.actual == null ? `no ${p.name} header` : String(p.actual),
        summary: `header ${p.name}: expected match /${p.pattern}/, got ${p.actual == null ? 'none' : `"${p.actual}"`}`,
      }
    case 'header_absent':
      return {
        kind: 'header_absent',
        category: 'http',
        title: `Header ${p.name} must not be sent`,
        expectedText: 'header absent',
        actualText: `${p.name} present`,
        summary: `header ${p.name} must not be present`,
      }
    case 'status_counts':
      return {
        kind: 'status_counts',
        category: 'http',
        title: 'Concurrent status counts differed',
        expectedText: formatStatusCounts(p.expected),
        actualText: formatStatusCounts(p.actual),
        summary: `status counts: expected ${formatStatusCounts(p.expected)}, got ${formatStatusCounts(p.actual)}`,
      }
    case 'heartbeat': {
      const ticks = Number(p.ticks ?? 0)
      const needed = Number(p.needed ?? 1)
      return {
        kind: 'heartbeat',
        category: 'heartbeat',
        title: 'The event loop was blocked',
        expectedText: `>= ${needed} background turns`,
        actualText: `${ticks} background turns`,
        summary: `Other tasks ran ${ticks} times while your handlers ran (need >= ${needed})`,
      }
    }
    case 'redis': {
      const exp = JSON.stringify(p.expected)
      const act = p.actual == null ? 'missing' : JSON.stringify(p.actual)
      return {
        kind: 'redis',
        category: 'state',
        title: `Redis key "${p.key}" mismatch`,
        expectedText: exp,
        actualText: act,
        summary: `Redis ${p.key}: expected ${exp}, found ${act}`,
      }
    }
    case 'redis_ttl': {
      const actualTtl =
        p.actual === -1 ? 'no expiry' : p.actual === -2 ? 'missing' : `${p.actual}s`
      return {
        kind: 'redis_ttl',
        category: 'state',
        title: `Redis TTL for "${p.key}" mismatch`,
        expectedText: `${p.expected}s`,
        actualText: actualTtl,
        summary: `TTL of ${p.key}: expected ${p.expected}s, found ${actualTtl}`,
      }
    }
    case 'rule':
      return {
        kind: 'rule',
        category: 'rule',
        title: `Static rule failed: ${p.rule}`,
        line: typeof p.line === 'number' ? p.line : undefined,
        summary: typeof p.message === 'string' && p.message ? p.message : `Rule ${p.rule} failed`,
      }
    case 'error':
      return {
        kind: 'error',
        category: 'error',
        title: String(p.type ?? 'Runtime error'),
        line: typeof p.line === 'number' ? p.line : undefined,
        summary: p.message ? `${p.type ?? 'Error'}: ${p.message}` : String(p.type ?? 'Error'),
      }
    case 'invariant':
      return {
        kind: 'invariant',
        category: 'concurrency',
        title: `Invariant failed in schedule ${p.schedule ?? ''}`.trim(),
        expectedText: String(p.invariant ?? 'invariant holds'),
        actualText: 'False',
        summary: typeof fallbackActual === 'string' && fallbackActual ? fallbackActual : `Invariant ${p.invariant} failed`,
      }
    default:
      return {
        kind: String(p.kind ?? 'unknown'),
        category: 'unknown',
        title: 'Check failed',
        summary:
          typeof fallbackActual === 'string' && fallbackActual.trim()
            ? fallbackActual
            : typeof p.message === 'string' && p.message.trim()
              ? p.message
              : 'Check failed',
      }
  }
}

export function truncateBody(
  raw: string,
  limit = 1500,
): { text: string; truncated: boolean; originalLength: number } {
  let formatted = raw
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        formatted = JSON.stringify(JSON.parse(trimmed), null, 2)
      } catch {
        formatted = raw
      }
    }
  }
  if (formatted.length <= limit) {
    return { text: formatted, truncated: false, originalLength: formatted.length }
  }
  return {
    text: formatted.slice(0, limit),
    truncated: true,
    originalLength: formatted.length,
  }
}

export function heartbeatBarRatio(ticks: number, needed: number): number {
  const denom = Math.max(needed, ticks, 1)
  if (ticks <= 0) return 0
  return Math.min(1, Math.log10(ticks + 1) / Math.log10(denom + 1))
}
