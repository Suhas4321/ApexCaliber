/**
 * Pure simulation logic for CorsPreflightSimulator (Backend Tier A, backend-m3-cors-preflight).
 *
 * Two halves, each modelled on a real source:
 * - The browser side follows the Fetch standard's CORS rules as MDN describes them: which requests
 *   are "simple", what a preflight carries, when cookies ride along, and when JavaScript may read
 *   the reply.
 * - The server side copies Starlette's CORSMiddleware (Starlette 1.10.0, used by FastAPI 0.168.1)
 *   line for line for the three presets below. The status codes, bodies and header values match
 *   real runs of that middleware (16 Dec 2026).
 *
 * The API always lives at https://api.example.com and the user is logged in there with a session
 * cookie. Everything is deterministic.
 */

export type PageOrigin = 'app' | 'evil' | 'same'
export type CorsMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'
export type BodyType = 'none' | 'form' | 'text' | 'json'
export type CookieSameSite = 'lax' | 'none'
export type ServerPreset = 'list' | 'star' | 'reflect'

export type CorsConfig = {
  origin?: PageOrigin
  method?: CorsMethod
  body?: BodyType
  auth?: boolean
  credentials?: boolean
  cookie?: CookieSameSite
  server?: ServerPreset
}

export type CorsInput = Required<CorsConfig>

export const API_ORIGIN = 'https://api.example.com'

export const ORIGINS: Record<PageOrigin, string> = {
  app: 'https://app.example.com',
  evil: 'https://evil.example',
  same: API_ORIGIN,
}

export const CONTENT_TYPES: Record<BodyType, string | null> = {
  none: null,
  form: 'application/x-www-form-urlencoded',
  text: 'text/plain',
  json: 'application/json',
}

/** The FastAPI line that sets up each preset, shown in the simulator. */
export const SERVER_CODE: Record<ServerPreset, string> = {
  list: 'allow_origins=["https://app.example.com"], allow_methods=["GET", "POST"], allow_headers=["Content-Type"], allow_credentials=True',
  star: 'allow_origins=["*"]',
  reflect: 'allow_origins=["*"], allow_methods=["*"], allow_headers=["*"], allow_credentials=True',
}

// ---------------------------------------------------------------- server side (Starlette 1.10.0)

const ALL_METHODS = ['DELETE', 'GET', 'HEAD', 'OPTIONS', 'PATCH', 'POST', 'PUT', 'QUERY']
const SAFELISTED_HEADERS = ['Accept', 'Accept-Language', 'Content-Language', 'Content-Type']

type MiddlewareSettings = {
  allowOrigins: string[]
  allowMethods: string[]
  allowHeaders: string[]
  allowCredentials: boolean
}

const PRESETS: Record<ServerPreset, MiddlewareSettings> = {
  list: { allowOrigins: [ORIGINS.app], allowMethods: ['GET', 'POST'], allowHeaders: ['Content-Type'], allowCredentials: true },
  // FastAPI's defaults: allow_methods=("GET",), allow_headers=(), allow_credentials=False
  star: { allowOrigins: ['*'], allowMethods: ['GET'], allowHeaders: [], allowCredentials: false },
  reflect: { allowOrigins: ['*'], allowMethods: ['*'], allowHeaders: ['*'], allowCredentials: true },
}

export type HeaderLine = { name: string; value: string }

export type ServerReply = { status: number; body: string; headers: HeaderLine[] }

export function middleware(preset: ServerPreset) {
  const s = PRESETS[preset]
  const allowMethods = s.allowMethods.includes('*') ? ALL_METHODS : s.allowMethods
  const allowAllOrigins = s.allowOrigins.includes('*')
  const allowAllHeaders = s.allowHeaders.includes('*')
  const explicitOrigin = !allowAllOrigins || s.allowCredentials
  const allowHeaders = Array.from(new Set([...SAFELISTED_HEADERS, ...s.allowHeaders])).sort()
  const isAllowedOrigin = (origin: string) => allowAllOrigins || s.allowOrigins.includes(origin)

  /** Starlette's preflight_response: answers OPTIONS without running your route. */
  function preflight(origin: string, method: string, requestHeaders: string | null): ServerReply & { failures: string[] } {
    const headers: HeaderLine[] = [
      { name: 'Vary', value: 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Access-Control-Request-Private-Network' },
    ]
    if (!explicitOrigin) headers.push({ name: 'Access-Control-Allow-Origin', value: '*' })
    headers.push({ name: 'Access-Control-Allow-Methods', value: allowMethods.join(', ') })
    headers.push({ name: 'Access-Control-Max-Age', value: '600' })
    let allowHeadersLine: HeaderLine | null = null
    if (!allowAllHeaders) allowHeadersLine = { name: 'Access-Control-Allow-Headers', value: allowHeaders.join(', ') }
    if (allowHeadersLine) headers.push(allowHeadersLine)
    if (s.allowCredentials) headers.push({ name: 'Access-Control-Allow-Credentials', value: 'true' })

    const failures: string[] = []
    if (isAllowedOrigin(origin)) {
      if (explicitOrigin) headers.push({ name: 'Access-Control-Allow-Origin', value: origin })
    } else {
      failures.push('origin')
    }
    if (!allowMethods.includes(method)) failures.push('method')
    if (allowAllHeaders && requestHeaders !== null) {
      headers.push({ name: 'Access-Control-Allow-Headers', value: requestHeaders })
    } else if (requestHeaders !== null) {
      const allowedLower = allowHeaders.map((h) => h.toLowerCase())
      if (requestHeaders.split(',').some((h) => !allowedLower.includes(h.trim().toLowerCase()))) failures.push('headers')
    }
    if (failures.length) return { status: 400, body: `Disallowed CORS ${failures.join(', ')}`, headers, failures }
    return { status: 200, body: 'OK', headers, failures }
  }

  /** Starlette's send(): headers added to the reply your route produced. */
  function actual(origin: string | null): HeaderLine[] {
    const headers: HeaderLine[] = []
    if (origin === null) return headers
    if (allowAllOrigins) headers.push({ name: 'Access-Control-Allow-Origin', value: '*' })
    if (s.allowCredentials) headers.push({ name: 'Access-Control-Allow-Credentials', value: 'true' })
    const set = (name: string, value: string) => {
      const i = headers.findIndex((h) => h.name === name)
      if (i >= 0) headers[i] = { name, value }
      else headers.push({ name, value })
    }
    if ((allowAllOrigins && s.allowCredentials) || (!allowAllOrigins && isAllowedOrigin(origin))) set('Access-Control-Allow-Origin', origin)
    headers.push({ name: 'Vary', value: 'Origin' })
    return headers
  }

  return { preflight, actual }
}

// ---------------------------------------------------------------- browser side (Fetch standard)

export type Verdict = 'same-origin' | 'readable' | 'preflight-failed' | 'sent-unreadable'

export type CorsRun = {
  input: CorsInput
  pageOrigin: string
  crossOrigin: boolean
  sameSite: boolean
  /** Why the request is or is not "simple". Empty when it is simple. */
  preflightReasons: string[]
  preflight: null | {
    request: HeaderLine[]
    reply: ServerReply
    ok: boolean
    why: string
  }
  sent: boolean
  request: HeaderLine[]
  cookieSent: boolean
  cookieWhy: string
  /** The route's code ran on the server. */
  handlerRan: boolean
  /** The route saw who the user is (their cookie, or the page's own token). */
  actsAsUser: boolean
  replyHeaders: HeaderLine[]
  readable: boolean
  readWhy: string
  verdict: Verdict
  /** Something worth a red flag, or null. */
  warning: null | 'side-effect' | 'any-site-reads'
}

const header = (list: HeaderLine[], name: string) => list.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value

export function normalise(cfg: CorsConfig = {}): CorsInput {
  const method = cfg.method ?? 'GET'
  return {
    origin: cfg.origin ?? 'app',
    method,
    // fetch() refuses a body on GET, so a GET never carries a Content-Type here.
    body: method === 'GET' ? 'none' : (cfg.body ?? 'json'),
    auth: Boolean(cfg.auth),
    credentials: cfg.credentials ?? true,
    cookie: cfg.cookie ?? 'lax',
    server: cfg.server ?? 'list',
  }
}

export function simulateCors(cfg: CorsConfig = {}): CorsRun {
  const input = normalise(cfg)
  const pageOrigin = ORIGINS[input.origin]
  const crossOrigin = pageOrigin !== API_ORIGIN
  // app.example.com and api.example.com share the registrable domain example.com, so they are one site.
  const sameSite = input.origin !== 'evil'
  const server = middleware(input.server)
  const contentType = CONTENT_TYPES[input.body]

  const request: HeaderLine[] = [{ name: 'Host', value: 'api.example.com' }]
  if (crossOrigin || input.method !== 'GET') request.push({ name: 'Origin', value: pageOrigin })
  if (contentType) request.push({ name: 'Content-Type', value: contentType })
  if (input.auth) request.push({ name: 'Authorization', value: 'Bearer <token the page holds>' })

  // Cookies: same-origin requests send them by default; cross-origin ones need credentials: "include",
  // and a cross-site one also needs SameSite=None (fetch is never a top-level navigation).
  let cookieSent: boolean
  let cookieWhy: string
  if (!crossOrigin) {
    cookieSent = true
    cookieWhy = 'Same origin: fetch sends the cookie by default.'
  } else if (!input.credentials) {
    cookieSent = false
    cookieWhy = 'Cross-origin without credentials: "include", so the browser leaves the cookie off.'
  } else if (sameSite) {
    cookieSent = true
    cookieWhy = 'The request uses credentials: "include", and app.example.com is the same site as api.example.com, so SameSite lets it through.'
  } else if (input.cookie === 'lax') {
    cookieSent = false
    cookieWhy = 'evil.example is another site, and a SameSite=Lax cookie never rides on a cross-site fetch.'
  } else {
    cookieSent = true
    cookieWhy = 'SameSite=None lets it ride on a cross-site fetch. Chrome sends it unless the user blocks third-party cookies; Safari blocks them and Firefox keeps them apart by default.'
  }

  const base = { input, pageOrigin, crossOrigin, sameSite, request, cookieSent, cookieWhy }

  if (!crossOrigin) {
    if (cookieSent) request.push({ name: 'Cookie', value: 'session=...' })
    return {
      ...base,
      preflightReasons: [],
      preflight: null,
      sent: true,
      handlerRan: true,
      actsAsUser: true,
      replyHeaders: [],
      readable: true,
      readWhy: 'Same origin: CORS does not apply, so JavaScript reads the reply.',
      verdict: 'same-origin',
      warning: null,
    }
  }

  // Is it a "simple" request? (MDN: CORS, simple requests)
  const preflightReasons: string[] = []
  if (!['GET', 'HEAD', 'POST'].includes(input.method)) preflightReasons.push(`${input.method} is not GET, HEAD or POST`)
  if (input.body === 'json') preflightReasons.push('Content-Type application/json is not one of the three form types')
  if (input.auth) preflightReasons.push('Authorization is not a safelisted header')

  let preflight: CorsRun['preflight'] = null
  if (preflightReasons.length) {
    const unsafe: string[] = []
    if (input.auth) unsafe.push('authorization')
    if (input.body === 'json') unsafe.push('content-type')
    unsafe.sort()
    const requestHeaders = unsafe.length ? unsafe.join(',') : null
    const pfRequest: HeaderLine[] = [
      { name: 'Origin', value: pageOrigin },
      { name: 'Access-Control-Request-Method', value: input.method },
    ]
    if (requestHeaders) pfRequest.push({ name: 'Access-Control-Request-Headers', value: requestHeaders })
    const reply = server.preflight(pageOrigin, input.method, requestHeaders)

    // The browser's own checks on the preflight reply (Fetch: CORS-preflight fetch).
    let ok = true
    let why = 'The answer allows this origin, method and headers, so the browser sends the real request.'
    const acao = header(reply.headers, 'Access-Control-Allow-Origin')
    const acac = header(reply.headers, 'Access-Control-Allow-Credentials')
    if (reply.status < 200 || reply.status > 299) {
      ok = false
      why = `The answer is ${reply.status}, not a 2xx, so the browser stops here. The real request is never sent.`
    } else if (acao !== pageOrigin && !(acao === '*' && !input.credentials)) {
      ok = false
      why = acao === '*'
        ? 'Allow-Origin is * but the request wants credentials, so the browser stops here.'
        : 'Allow-Origin does not name this page, so the browser stops here.'
    } else if (input.credentials && acac !== 'true') {
      ok = false
      why = 'The request wants credentials but the answer lacks Allow-Credentials: true, so the browser stops here.'
    }
    preflight = { request: pfRequest, reply, ok, why }
  }

  if (preflight && !preflight.ok) {
    return {
      ...base,
      preflightReasons,
      preflight,
      sent: false,
      cookieSent: false,
      handlerRan: false,
      actsAsUser: false,
      replyHeaders: [],
      readable: false,
      readWhy: 'The preflight failed, so fetch() rejects with a network error. Your route never ran.',
      verdict: 'preflight-failed',
      warning: null,
    }
  }

  if (cookieSent) request.push({ name: 'Cookie', value: 'session=...' })
  // The page's own token logs it in; evil.example has no token for this user, so only a cookie can.
  const actsAsUser = cookieSent || (input.auth && input.origin !== 'evil')
  const replyHeaders = server.actual(pageOrigin)
  const acao = header(replyHeaders, 'Access-Control-Allow-Origin')
  const acac = header(replyHeaders, 'Access-Control-Allow-Credentials')

  let readable: boolean
  let readWhy: string
  if (acao === undefined) {
    readable = false
    readWhy = 'The reply has no Allow-Origin for this page, so the browser hides it and fetch() rejects.'
  } else if (acao === '*' && input.credentials) {
    readable = false
    readWhy = 'Allow-Origin is * but the request used credentials: "include". Browsers refuse that pair, so fetch() rejects.'
  } else if (acao !== '*' && acao !== pageOrigin) {
    readable = false
    readWhy = 'Allow-Origin names another origin, so the browser hides the reply.'
  } else if (input.credentials && acac !== 'true') {
    readable = false
    readWhy = 'The request used credentials but the reply lacks Allow-Credentials: true, so the browser hides it.'
  } else {
    readable = true
    readWhy = acao === '*' ? 'Allow-Origin is * and no credentials were sent, so JavaScript reads the reply.' : 'Allow-Origin names this page, so JavaScript reads the reply.'
  }

  let warning: CorsRun['warning'] = null
  if (!readable && actsAsUser && input.method !== 'GET') warning = 'side-effect'
  if (readable && actsAsUser && input.origin === 'evil') warning = 'any-site-reads'

  return {
    ...base,
    preflightReasons,
    preflight,
    sent: true,
    handlerRan: true,
    actsAsUser,
    replyHeaders,
    readable,
    readWhy,
    verdict: readable ? 'readable' : 'sent-unreadable',
    warning,
  }
}
