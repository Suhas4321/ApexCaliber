/**
 * CorsPreflightSimulator (Backend Tier A, 05_FASTAPI_AND_INFRA § M3): pick the page's origin, the
 * method, the body type, an Authorization header, credentials, the session cookie's SameSite and
 * the server's CORS settings. The view walks the four questions the browser asks in order: same
 * origin? preflight? is the real request sent (with the cookie)? may JavaScript read the reply?
 * Server answers are Starlette's real ones (see cors.ts). Every state is named in words.
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import {
  CONTENT_TYPES,
  SERVER_CODE,
  normalise,
  simulateCors,
  type BodyType,
  type CookieSameSite,
  type CorsConfig,
  type CorsMethod,
  type HeaderLine,
  type PageOrigin,
  type ServerPreset,
} from './cors'

export type { CorsConfig }

type Option<T extends string> = { id: T; label: string }

const ORIGIN_OPTIONS: Option<PageOrigin>[] = [
  { id: 'app', label: 'app.example.com' },
  { id: 'evil', label: 'evil.example' },
  { id: 'same', label: 'api.example.com' },
]
const METHOD_OPTIONS: Option<CorsMethod>[] = ['GET', 'POST', 'PUT', 'DELETE'].map((m) => ({ id: m as CorsMethod, label: m }))
const BODY_OPTIONS: Option<BodyType>[] = [
  { id: 'none', label: 'No body' },
  { id: 'form', label: 'Form' },
  { id: 'text', label: 'text/plain' },
  { id: 'json', label: 'JSON' },
]
const COOKIE_OPTIONS: Option<CookieSameSite>[] = [
  { id: 'lax', label: 'SameSite=Lax' },
  { id: 'none', label: 'SameSite=None' },
]
const SERVER_OPTIONS: Option<ServerPreset>[] = [
  { id: 'list', label: 'Allow-list' },
  { id: 'star', label: 'Star only' },
  { id: 'reflect', label: 'Star + credentials' },
]

function Radios<T extends string>({ label, options, value, onChange, disabled }: {
  label: string
  options: Option<T>[]
  value: T
  onChange: (v: T) => void
  disabled?: boolean
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const next = (idx + step + options.length) % options.length
    onChange(options[next].id)
    refs.current[next]?.focus()
  }
  return (
    <div className="cv-cors__field">
      <span className="cv-rag__label" aria-hidden>{label}</span>
      <div className="cv-seg cv-cors__seg" role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
        {options.map((o, idx) => (
          <button
            key={o.id}
            ref={(el) => { refs.current[idx] = el }}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            tabIndex={value === o.id ? 0 : -1}
            disabled={disabled}
            className="cv-seg__btn"
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, idx)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Headers({ lines, label, start, body }: { lines: HeaderLine[]; label: string; start?: string; body?: string }) {
  const text = [
    ...(start ? [start] : []),
    ...lines.map((l) => `${l.name}: ${l.value}`),
    ...(body !== undefined ? ['', body] : []),
  ]
  if (!text.length) return null
  return (
    <pre className="cv-cors__http" aria-label={label}>
      {text.join('\n')}
    </pre>
  )
}

type StageState = 'pass' | 'stop' | 'skip' | 'warn'

function Stage({ n, title, state, word, children }: { n: number; title: string; state: StageState; word: string; children?: ReactNode }) {
  return (
    <li className="cv-cors__stage" data-state={state}>
      <div className="cv-cors__stagehead">
        <span className="cv-cors__n" aria-hidden>{n}</span>
        <span className="cv-cors__title">{title}</span>
        <span className="cv-cors__word">{word}</span>
      </div>
      {children}
    </li>
  )
}

export default function CorsPreflightSimulator({ config, alt }: { config: CorsConfig; alt: string }) {
  const id = useId().replace(/:/g, '')
  const start = normalise(config)
  const [origin, setOrigin] = useState<PageOrigin>(start.origin)
  const [method, setMethod] = useState<CorsMethod>(start.method)
  const [body, setBody] = useState<BodyType>(config.body ?? 'json')
  const [auth, setAuth] = useState(start.auth)
  const [credentials, setCredentials] = useState(start.credentials)
  const [cookie, setCookie] = useState<CookieSameSite>(start.cookie)
  const [server, setServer] = useState<ServerPreset>(start.server)

  const run = useMemo(
    () => simulateCors({ origin, method, body, auth, credentials, cookie, server }),
    [origin, method, body, auth, credentials, cookie, server],
  )
  const ct = CONTENT_TYPES[run.input.body]

  const fetchLines = [
    `fetch("https://api.example.com/orders", {`,
    `  method: "${run.input.method}",`,
    ...(ct || run.input.auth ? [
      `  headers: {`,
      ...(ct ? [`    "Content-Type": "${ct}",`] : []),
      ...(run.input.auth ? [`    "Authorization": "Bearer ...",`] : []),
      `  },`,
    ] : []),
    ...(run.input.credentials ? [`  credentials: "include",`] : []),
    `})`,
  ]

  let tally: string
  if (run.verdict === 'same-origin') tally = 'Same origin, so CORS never comes up: the request is sent with the cookie and the page reads the reply.'
  else if (run.verdict === 'preflight-failed') tally = `The preflight was refused ("${run.preflight!.reply.body}"), so the browser never sent the real ${run.input.method}. Your route did not run.`
  else if (run.verdict === 'readable') tally = run.warning === 'any-site-reads'
    ? 'evil.example just read the logged-in user\'s reply. The server echoed any origin back with credentials allowed.'
    : `The request went through and the page can read the reply${run.actsAsUser ? ' as the logged-in user' : ''}.`
  else tally = run.warning === 'side-effect'
    ? `The browser hid the reply, but the ${run.input.method} already ran on the server as the logged-in user.`
    : `The request was sent and your route ran${run.actsAsUser ? ' as the user' : ' without seeing who the user is'}, but the page cannot read the reply.`

  return (
    <div className="cv-sim cv-cors" data-zone="night" role="group" aria-labelledby={`${id}-h`}>
      <p id={`${id}-h`} className="sr-only">{alt}</p>

      <div className="cv-cors__controls">
        <Radios label="Page making the call" options={ORIGIN_OPTIONS} value={origin} onChange={setOrigin} />
        <Radios label="Method" options={METHOD_OPTIONS} value={method} onChange={setMethod} />
        <Radios label={method === 'GET' ? 'Body (none on GET)' : 'Body'} options={BODY_OPTIONS} value={run.input.body} onChange={setBody} disabled={method === 'GET'} />
        <Radios label="Session cookie" options={COOKIE_OPTIONS} value={cookie} onChange={setCookie} />
        <div className="cv-cors__checks">
          <label className="cv-check">
            <input type="checkbox" checked={auth} onChange={() => setAuth((v) => !v)} />
            Add an Authorization header
          </label>
          <label className="cv-check">
            <input type="checkbox" checked={credentials} onChange={() => setCredentials((v) => !v)} />
            credentials: "include"
          </label>
        </div>
        <Radios label="Server's CORSMiddleware" options={SERVER_OPTIONS} value={server} onChange={setServer} />
      </div>

      <div className="cv-cors__code">
        <pre aria-label="The fetch call the page makes">{fetchLines.join('\n')}</pre>
        <pre aria-label="The server's CORS settings">{`# api.example.com\napp.add_middleware(CORSMiddleware,\n  ${SERVER_CODE[server].replace(/, (?=allow_)/g, ',\n  ')})`}</pre>
      </div>

      <ol className="cv-cors__stages" aria-label="What the browser does, in order">
        <Stage n={1} title="Same origin?" state={run.crossOrigin ? 'pass' : 'skip'} word={run.crossOrigin ? 'No' : 'Yes'}>
          <p className="cv-cors__why">
            {run.crossOrigin
              ? `${run.pageOrigin} is calling https://api.example.com, so CORS rules apply.${run.sameSite ? ' Both are on example.com, so they are still the same site for cookies.' : ' It is also a different site, which matters for cookies.'}`
              : 'The page and the API share scheme, host and port. CORS does not apply.'}
          </p>
        </Stage>

        {run.crossOrigin && (
          <Stage
            n={2}
            title="Preflight"
            state={!run.preflight ? 'skip' : run.preflight.ok ? 'pass' : 'stop'}
            word={!run.preflight ? 'Not needed' : run.preflight.ok ? 'Allowed' : 'Refused'}
          >
            {!run.preflight ? (
              <p className="cv-cors__why">A simple request: GET or POST, and only safelisted headers. The browser sends it straight away, no permission asked.</p>
            ) : (
              <>
                <p className="cv-cors__why">Needed because {run.preflightReasons.join('; ')}. The browser asks first, without cookies:</p>
                <Headers label="Preflight request" start="OPTIONS /orders HTTP/1.1" lines={run.preflight.request} />
                <Headers
                  label="Server's answer"
                  start={`HTTP/1.1 ${run.preflight.reply.status} ${run.preflight.reply.status === 200 ? 'OK' : 'Bad Request'}`}
                  lines={run.preflight.reply.headers.filter((h) => h.name !== 'Vary')}
                  body={run.preflight.reply.body}
                />
                <p className="cv-cors__why">{run.preflight.why}</p>
              </>
            )}
          </Stage>
        )}

        <Stage n={run.crossOrigin ? 3 : 2} title="Real request" state={run.sent ? (run.warning === 'side-effect' ? 'warn' : 'pass') : 'stop'} word={run.sent ? 'Sent' : 'Never sent'}>
          {run.sent ? (
            <>
              <p className="cv-cors__why">Cookie: {run.cookieSent ? 'attached' : 'left off'}. {run.cookieWhy}</p>
              <p className="cv-cors__why">
                Your route runs {run.actsAsUser ? 'and sees the logged-in user.' : 'but sees no logged-in user, so a protected route answers 401.'}
              </p>
            </>
          ) : (
            <p className="cv-cors__why">Nothing reached your route. The only thing the server saw was the OPTIONS request.</p>
          )}
        </Stage>

        <Stage n={run.crossOrigin ? 4 : 3} title="JavaScript reads the reply?" state={run.readable ? (run.warning === 'any-site-reads' ? 'warn' : 'pass') : 'stop'} word={run.readable ? 'Yes' : 'No'}>
          {run.sent && run.crossOrigin && <Headers label="CORS headers on the reply" start="CORS headers on the reply:" lines={run.replyHeaders} />}
          <p className="cv-cors__why">{run.readWhy}</p>
        </Stage>
      </ol>

      {run.warning === 'side-effect' && (
        <p className="cv-cors__warn">CORS stopped the reading, not the request. If this route changes data, it just did, on the user's behalf. That is cross-site request forgery, the next lesson.</p>
      )}
      {run.warning === 'any-site-reads' && (
        <p className="cv-cors__warn">Any site the user visits can now read their data from your API. Name your front-end origins instead of using wildcards with credentials.</p>
      )}

      <p className="cv-sim__tally" aria-live="polite" data-bad={run.warning ? '' : undefined}>{tally}</p>
    </div>
  )
}
