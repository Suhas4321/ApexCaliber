import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/curriculum/rotation.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } })
const { simulateRotation, normalise, formatTime, SCENARIOS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const statuses = (run) => run.steps.map((s) => s.status)

// Rules: RFC 9700 § 4.14.2 (rotation; reuse of an invalidated token revokes the active one) and
// Auth0's documented family revocation and overlap period. An independent Python reference gave the
// same answer on all 92 steps of the 4 scenarios × 4 server settings (16 Dec 2026).

test('reuse detection: the thief presenting a spent token revokes the whole family', () => {
  const run = simulateRotation({ scenario: 'thief-second', server: 'detect' })
  assert.deepEqual(statuses(run), ['ok', 'info', 'ok', 'revoked', 'rejected', 'rejected'])
  assert.equal(run.revokedAt, 40 * 60)
  assert.deepEqual(run.family.map((t) => t.state), ['revoked', 'revoked'])
  assert.equal(run.steps[5].answer, '400 invalid_grant: this family is revoked')
  assert.equal(run.client.signedIn, false)
  assert.equal(run.thief.signedIn, false)
  assert.equal(run.verdict, 'thief-locked-out')
})

test('thief first: the real app trips the alarm, and the thief keeps only a live access token', () => {
  const run = simulateRotation({ scenario: 'thief-first', server: 'detect' })
  assert.deepEqual(statuses(run), ['ok', 'info', 'ok', 'revoked', 'ok', 'rejected'])
  assert.match(run.steps[4].why, /works until it expires at 00:20/)
  assert.equal(run.family.find((t) => t.id === 'R2').issuedTo, 'thief')
  assert.match(run.explanation, /from 00:05 until reuse was detected at 00:15/)
})

test('rotation without reuse detection signs the real user out and leaves the thief in', () => {
  const run = simulateRotation({ scenario: 'thief-first', server: 'rotate' })
  assert.deepEqual(statuses(run), ['ok', 'info', 'ok', 'rejected', 'ok', 'ok'])
  assert.equal(run.client.signedIn, false)
  assert.equal(run.thief.signedIn, true)
  assert.equal(run.thief.rt, 'R3')
  assert.equal(run.verdict, 'thief-keeps-access')
})

test('no rotation: the copy works forever and nothing is ever detected', () => {
  for (const scenario of ['thief-second', 'thief-first', 'quiet-user']) {
    const run = simulateRotation({ scenario, server: 'static' })
    assert.equal(run.family.length, 1, scenario)
    assert.equal(run.detected, false, scenario)
    assert.equal(run.verdict, 'thief-keeps-access', scenario)
  }
})

test('quiet user: detection waits until the real app comes back three days later', () => {
  const run = simulateRotation({ scenario: 'quiet-user', server: 'detect' })
  assert.equal(run.revokedAt, 3 * 86400)
  assert.equal(formatTime(run.revokedAt), 'day 4 00:00')
  assert.deepEqual(run.family.map((t) => t.issuedTo), ['client', 'thief', 'thief', 'thief'])
  assert.equal(run.steps[6].answer, '401: access token expired')
})

test('lost reply: without overlap an honest retry looks like a replay', () => {
  const strict = simulateRotation({ scenario: 'lost-reply', server: 'detect', leeway: 0 })
  assert.deepEqual(statuses(strict), ['ok', 'ok', 'revoked', 'rejected'])
  assert.equal(strict.verdict, 'user-logged-out')
  assert.equal(strict.family[1].issuedTo, 'lost')

  const relaxed = simulateRotation({ scenario: 'lost-reply', server: 'detect', leeway: 30 })
  assert.deepEqual(statuses(relaxed), ['ok', 'ok', 'ok', 'ok'])
  assert.match(relaxed.steps[2].why, /3 s ago, inside the 30 s overlap/)
  assert.equal(relaxed.client.rt, 'R3')
  assert.equal(relaxed.verdict, 'all-good')
})

test('overlap only forgives the token just replaced, and only inside the window', () => {
  // A thief presenting R1 25 minutes after the real app replaced it is outside any 30 s overlap.
  const run = simulateRotation({ scenario: 'thief-second', server: 'detect', leeway: 30 })
  assert.equal(run.steps[3].status, 'revoked')
})

test('stepping: partial runs report progress and never a verdict', () => {
  const run = simulateRotation({ scenario: 'thief-second' }, 3)
  assert.equal(run.steps.length, 3)
  assert.equal(run.done, false)
  assert.equal(run.verdict, 'in-progress')
  assert.equal(run.client.rt, 'R2')
  assert.equal(run.thief.rt, 'R1')
})

test('normalise: unknown values fall back, and overlap is ignored unless reuse detection is on', () => {
  assert.deepEqual(normalise({ scenario: 'nope', server: 'nope', leeway: 30 }), { scenario: 'thief-second', server: 'detect', leeway: 30 })
  assert.deepEqual(normalise({ server: 'rotate', leeway: 30 }), { scenario: 'thief-second', server: 'rotate', leeway: 0 })
  assert.equal(SCENARIOS.length, 4)
})
