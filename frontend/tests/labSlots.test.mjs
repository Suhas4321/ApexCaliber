import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

import {
  labScaffold,
  labSlots,
  labWithSlot,
  mergeDraftWithStarter,
  parseSlots,
  stitch,
} from '../src/lib/labSlots.ts'

const vectorsPath = resolve(import.meta.dirname, '../src/lib/__fixtures__/lab-slots.json')
const vectors = JSON.parse(readFileSync(vectorsPath, 'utf8'))

test('lab-slots fixture has 12 cases and TS matches Python on every one', () => {
  assert.equal(vectors.length, 12)
  for (const v of vectors) {
    assert.deepEqual(labSlots(v.code), v.slots, `labSlots mismatch on ${v.name}`)
    assert.equal(labScaffold(v.code), v.scaffold, `labScaffold mismatch on ${v.name}`)
    if (v.replace_slot !== null) {
      assert.equal(
        labWithSlot(v.code, v.replace_slot, v.replacement),
        v.with_slot,
        `labWithSlot mismatch on ${v.name}`,
      )
    }
  }
})

test('parseSlots and stitch round-trip without altering scaffold chunks or line numbers', () => {
  const src = [
    'from fastapi import FastAPI',
    'app = FastAPI()',
    '',
    '# TODO-BEGIN core',
    '    x = 1',
    '    return x',
    '# TODO-END core',
    '',
    '# done',
  ].join('\n')

  const parsed = parseSlots(src)
  assert.equal(parsed.chunks.length, 2)
  assert.equal(parsed.slots.length, 1)
  assert.equal(parsed.slots[0].id, 'core')
  assert.equal(parsed.slots[0].body, '    x = 1\n    return x')
  assert.equal(parsed.slots[0].startLine, 5)
  assert.equal(
    stitch(parsed.chunks, parsed.slots.map((s) => s.body)),
    src,
  )
  // Editing a slot keeps surrounding chunks unchanged and lets empty bodies stay parseable
  const emptied = stitch(parsed.chunks, [''])
  assert.deepEqual(labSlots(emptied), { core: '' })
  assert.equal(parseSlots(emptied).chunks[0], parsed.chunks[0])
})

test('mergeDraftWithStarter preserves learner slot bodies when exercise scaffold changes', () => {
  const oldStarter = 'v = 1\n# TODO-BEGIN core\n    pass\n# TODO-END core\nend = 1\n'
  const newStarter = 'v = 2\n# TODO-BEGIN core\n    pass\n# TODO-END core\nend = 2\n'
  const draft = 'v = 1\n# TODO-BEGIN core\n    return 42\n# TODO-END core\nend = 1\n'

  assert.deepEqual(mergeDraftWithStarter(oldStarter, draft), {
    code: draft,
    scaffoldChanged: false,
  })
  assert.deepEqual(mergeDraftWithStarter(newStarter, draft), {
    code: 'v = 2\n# TODO-BEGIN core\n    return 42\n# TODO-END core\nend = 2\n',
    scaffoldChanged: true,
  })
})
