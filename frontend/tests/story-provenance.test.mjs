import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/lib/storySeeds.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { storyCitation, isIllustrative, storyProvenance, deckProvenanceBadge } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
)

const cited = {
  source_label: 'Details of the Cloudflare outage on July 2, 2019 (read 17 Dec 2026)',
  source_url: 'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/',
}
// The API sends null for a story with no source.
const illustrative = { source_label: null, source_url: null }
// A linked page with no read date, like the two world 9 Cloudflare stories before step 9d worlds 6 to 10.
const undated = {
  source_label: 'Cloudflare outage report, 2 July 2019 (regex backtracking)',
  source_url: 'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/',
}

test('a story is cited only with both an https link and a label', () => {
  assert.deepEqual(storyCitation(cited), { label: cited.source_label, url: cited.source_url })
  assert.equal(storyCitation(illustrative), null)
  assert.equal(storyCitation({}), null)
  assert.equal(storyCitation({ source_url: cited.source_url, source_label: null }), null)
  assert.equal(storyCitation({ source_url: null, source_label: cited.source_label }), null)
  assert.equal(storyCitation({ source_url: '  ', source_label: cited.source_label }), null)
  assert.equal(storyCitation({ ...cited, source_url: 'http://blog.cloudflare.com/x/' }), null)
  assert.equal(storyCitation({ ...cited, source_url: 'javascript:alert(1)' }), null)
})

test('a story is illustrative unless its linked page carries a read date', () => {
  assert.equal(isIllustrative(cited), false)
  assert.equal(isIllustrative(illustrative), true)
  assert.equal(isIllustrative(undated), true)
  assert.deepEqual(storyCitation(undated), { label: undated.source_label, url: undated.source_url })
  assert.equal(storyCitation({ ...cited, source_url: 'HTTPS://blog.cloudflare.com/x/' }), null)
})

test('a screen reader hears "Illustrative scenario" or "Source: <label>"', () => {
  assert.equal(storyProvenance(illustrative), 'Illustrative scenario')
  assert.equal(storyProvenance(cited), `Source: ${cited.source_label}`)
  assert.equal(storyProvenance(undated), `Illustrative scenario. Source: ${undated.source_label}`)
})

test('the deck badge says illustrative only when no story cites a page', () => {
  assert.equal(deckProvenanceBadge([illustrative, illustrative, {}]), 'Illustrative')
  assert.equal(deckProvenanceBadge([illustrative, undated, illustrative]), 'Illustrative')
  assert.equal(deckProvenanceBadge([cited, cited]), 'Cited')
  assert.equal(deckProvenanceBadge([illustrative, cited, illustrative]), '2 illustrative · 1 cited')
})
