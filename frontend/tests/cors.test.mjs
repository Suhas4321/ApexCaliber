import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/cors.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulateCors, middleware } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const h = (list, name) => list.find((x) => x.name.toLowerCase() === name.toLowerCase())?.value

// Expected values below come from real runs of Starlette 1.10.0's CORSMiddleware under FastAPI 0.168.1 (16 Dec 2026).

test('allow-list preset: a JSON POST from the allowed origin is preflighted, allowed and readable', () => {
  const run = simulateCors({ origin: 'app', method: 'POST', body: 'json', credentials: true, server: 'list' })
  assert.deepEqual(run.preflightReasons, ['Content-Type application/json is not one of the three form types'])
  assert.equal(h(run.preflight.request, 'Access-Control-Request-Headers'), 'content-type')
  assert.equal(run.preflight.reply.status, 200)
  assert.equal(run.preflight.reply.body, 'OK')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Origin'), 'https://app.example.com')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Methods'), 'GET, POST')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Headers'), 'Accept, Accept-Language, Content-Language, Content-Type')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Credentials'), 'true')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Max-Age'), '600')
  assert.equal(run.preflight.ok, true)
  assert.equal(run.cookieSent, true)
  assert.equal(run.readable, true)
  assert.equal(run.verdict, 'readable')
})

test('allow-list preset rejects a PUT, an Authorization header and another origin at the preflight', () => {
  const put = simulateCors({ origin: 'app', method: 'PUT', body: 'none', server: 'list' })
  assert.equal(put.preflight.reply.status, 400)
  assert.equal(put.preflight.reply.body, 'Disallowed CORS method')
  assert.equal(put.sent, false)
  assert.equal(put.handlerRan, false)

  const auth = simulateCors({ origin: 'app', method: 'GET', auth: true, server: 'list' })
  assert.equal(auth.preflight.reply.body, 'Disallowed CORS headers')
  assert.equal(auth.verdict, 'preflight-failed')

  const evil = simulateCors({ origin: 'evil', method: 'POST', body: 'json', server: 'list' })
  assert.equal(evil.preflight.reply.body, 'Disallowed CORS origin')
  assert.equal(h(evil.preflight.reply.headers, 'Access-Control-Allow-Origin'), undefined)
})

test('a simple form POST from another site skips the preflight: the route runs, only the reading is blocked', () => {
  const run = simulateCors({ origin: 'evil', method: 'POST', body: 'form', credentials: true, cookie: 'none', server: 'list' })
  assert.equal(run.preflight, null)
  assert.deepEqual(run.preflightReasons, [])
  assert.equal(run.sent, true)
  assert.equal(run.handlerRan, true)
  assert.equal(run.cookieSent, true)
  assert.equal(run.actsAsUser, true)
  assert.equal(h(run.replyHeaders, 'Access-Control-Allow-Origin'), undefined)
  assert.equal(h(run.replyHeaders, 'Access-Control-Allow-Credentials'), 'true')
  assert.equal(run.readable, false)
  assert.equal(run.warning, 'side-effect')
})

test('SameSite=Lax keeps the session cookie off a cross-site fetch, but not off a same-site one', () => {
  const evil = simulateCors({ origin: 'evil', method: 'POST', body: 'text', credentials: true, cookie: 'lax', server: 'list' })
  assert.equal(evil.cookieSent, false)
  assert.equal(evil.actsAsUser, false)
  assert.equal(evil.warning, null)

  const app = simulateCors({ origin: 'app', method: 'GET', credentials: true, cookie: 'lax', server: 'list' })
  assert.equal(app.sameSite, true)
  assert.equal(app.cookieSent, true)
})

test('allow_origins=["*"] alone allows only GET, and * cannot be read with credentials', () => {
  const post = simulateCors({ origin: 'app', method: 'POST', body: 'json', credentials: false, server: 'star' })
  assert.equal(post.preflight.reply.body, 'Disallowed CORS method')
  assert.equal(h(post.preflight.reply.headers, 'Access-Control-Allow-Origin'), '*')

  const getNoCreds = simulateCors({ origin: 'evil', method: 'GET', credentials: false, server: 'star' })
  assert.equal(h(getNoCreds.replyHeaders, 'Access-Control-Allow-Origin'), '*')
  assert.equal(getNoCreds.readable, true)
  assert.equal(getNoCreds.actsAsUser, false)

  const getCreds = simulateCors({ origin: 'app', method: 'GET', credentials: true, server: 'star' })
  assert.equal(getCreds.readable, false)
  assert.match(getCreds.readWhy, /refuse that pair/)
})

test('wildcards plus allow_credentials=True reflect any origin, so any site reads the user\'s data', () => {
  const run = simulateCors({ origin: 'evil', method: 'PUT', body: 'json', auth: true, credentials: true, cookie: 'none', server: 'reflect' })
  assert.equal(h(run.preflight.request, 'Access-Control-Request-Headers'), 'authorization,content-type')
  assert.equal(run.preflight.reply.status, 200)
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Origin'), 'https://evil.example')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Headers'), 'authorization,content-type')
  assert.equal(h(run.preflight.reply.headers, 'Access-Control-Allow-Methods'), 'DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT, QUERY')
  assert.equal(h(run.replyHeaders, 'Access-Control-Allow-Origin'), 'https://evil.example')
  assert.equal(run.readable, true)
  assert.equal(run.warning, 'any-site-reads')
})

test('evil.example cannot borrow the user\'s bearer token: without a cookie the route does not see the user', () => {
  const run = simulateCors({ origin: 'evil', method: 'GET', auth: true, credentials: true, cookie: 'lax', server: 'reflect' })
  assert.equal(run.readable, true)
  assert.equal(run.actsAsUser, false)
  assert.equal(run.warning, null)
})

test('same origin: no CORS, no preflight, cookie sent, readable', () => {
  const run = simulateCors({ origin: 'same', method: 'DELETE', body: 'json', credentials: false, server: 'star' })
  assert.equal(run.crossOrigin, false)
  assert.equal(run.preflight, null)
  assert.equal(run.cookieSent, true)
  assert.equal(run.readable, true)
  assert.equal(run.verdict, 'same-origin')
})

test('GET never carries a body, and the preflight never carries the cookie', () => {
  const run = simulateCors({ origin: 'app', method: 'GET', body: 'json', auth: true, server: 'reflect' })
  assert.equal(run.input.body, 'none')
  assert.equal(h(run.preflight.request, 'Cookie'), undefined)
  assert.equal(h(run.preflight.request, 'Access-Control-Request-Headers'), 'authorization')
})

test('server model spot checks against Starlette', () => {
  // Spot values from the full 150-row comparison run on 16 Dec 2026 (all rows matched).
  const list = middleware('list')
  assert.equal(list.preflight('https://app.example.com', 'DELETE', 'authorization,content-type').body, 'Disallowed CORS method, headers')
  assert.equal(list.preflight('https://evil.example', 'PUT', 'authorization').body, 'Disallowed CORS origin, method, headers')
  const star = middleware('star')
  assert.equal(star.preflight('https://evil.example', 'GET', null).status, 200)
  assert.deepEqual(star.actual('https://evil.example').map((x) => x.name), ['Access-Control-Allow-Origin', 'Vary'])
})
