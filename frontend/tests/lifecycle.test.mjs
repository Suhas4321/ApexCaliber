import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LIFECYCLE_STAGE_IDS,
  STAGES,
  buildLifecycleEventProps,
  getLifecycleLayoutClass,
  isValidLifecycleStage,
  lifecycleStorageKey,
  loadLifecyclePrediction,
  resolveStageKey,
  saveLifecyclePrediction,
} from '../src/components/lab/lifecycle.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, '../../backend/app/curriculum_schema.py');

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test('STAGES matches backend LIFECYCLE_STAGES in order and IDs', () => {
  const schemaText = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  const match = schemaText.match(/LIFECYCLE_STAGES\s*=\s*\(([\s\S]*?)\)/);
  assert.ok(match, 'LIFECYCLE_STAGES tuple not found in backend/app/curriculum_schema.py');
  const pyStages = Array.from(match[1].matchAll(/"([a-z_]+)"/g), (m) => m[1]);
  assert.deepEqual([...LIFECYCLE_STAGE_IDS], pyStages);
  assert.deepEqual(
    STAGES.map((s) => s.id),
    pyStages,
  );
  assert.equal(STAGES.length, 8);
  for (let i = 0; i < STAGES.length; i++) {
    assert.equal(STAGES[i].index, i + 1);
    assert.ok(STAGES[i].label.length > 0);
    assert.ok(STAGES[i].job.length > 0);
    assert.ok(STAGES[i].examples.length > 0);
  }
});

test('predict, reveal, and restore from localStorage', () => {
  const storage = createMemoryStorage();
  const lessonId = 'backend-m2-cors';
  assert.equal(loadLifecyclePrediction(lessonId, storage), null);

  saveLifecyclePrediction(lessonId, 'routing', storage);
  assert.equal(storage.getItem(lifecycleStorageKey(lessonId)) !== null, true);

  const restored = loadLifecyclePrediction(lessonId, storage);
  assert.deepEqual(restored, { guess: 'routing', revealed: true });

  const eventProps = buildLifecycleEventProps(lessonId, 'routing', 'middleware');
  assert.deepEqual(eventProps, {
    lesson_id: 'backend-m2-cors',
    guess: 'routing',
    correct: false,
  });

  const correctEvent = buildLifecycleEventProps(lessonId, 'middleware', 'middleware');
  assert.equal(correctEvent.correct, true);
});

test('keyboard 1 to 8 and arrow navigation resolve expected stages', () => {
  assert.equal(resolveStageKey('1', null), 'server');
  assert.equal(resolveStageKey('2', null), 'middleware');
  assert.equal(resolveStageKey('8', null), 'serialization');
  assert.equal(resolveStageKey('9', null), null);

  assert.equal(resolveStageKey('ArrowRight', null), 'server');
  assert.equal(resolveStageKey('ArrowRight', 'server'), 'middleware');
  assert.equal(resolveStageKey('ArrowRight', 'serialization'), 'server');
  assert.equal(resolveStageKey('ArrowLeft', 'server'), 'serialization');
});

test('unknown stage id fails validation and layout switches at 375px vs desktop', () => {
  assert.equal(isValidLifecycleStage('middleware'), true);
  assert.equal(isValidLifecycleStage('nonexistent_stage'), false);
  assert.equal(isValidLifecycleStage(null), false);

  assert.equal(getLifecycleLayoutClass(375), 'lc-strip-vertical');
  assert.equal(getLifecycleLayoutClass(767), 'lc-strip-vertical');
  assert.equal(getLifecycleLayoutClass(768), 'lc-strip-horizontal');
  assert.equal(getLifecycleLayoutClass(1440), 'lc-strip-horizontal');
});
