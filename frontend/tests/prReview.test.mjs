import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_PR_MARKS,
  PR_BUG_CLASSES,
  buildPrMarksEventProps,
  canPatchOrRun,
  computeLineDiff,
  matchMarksToBugs,
  togglePrMark,
  updatePrMarkClass,
} from '../src/components/lab/prReview.ts';

test('computeLineDiff marks context, added, and removed lines with 1-based starter line numbers', () => {
  const base = ['import time', 'from fastapi import FastAPI', '', 'app = FastAPI()', ''].join('\n');
  const starter = [
    'import time',
    'from fastapi import FastAPI',
    'from fastapi.middleware.cors import CORSMiddleware',
    '',
    'app = FastAPI()',
    'app.add_middleware(CORSMiddleware, allow_origins=["*"])',
    '',
  ].join('\n');

  const diff = computeLineDiff(base, starter);
  assert.equal(diff.some((d) => d.kind === 'context' && d.lineNumber === 1), true);
  assert.equal(
    diff.some((d) => d.kind === 'add' && d.lineNumber === 3 && d.text.includes('CORSMiddleware')),
    true,
  );
  assert.equal(
    diff.some((d) => d.kind === 'add' && d.lineNumber === 6 && d.text.includes('add_middleware')),
    true,
  );

  // Without base_code, the whole file is rendered as added.
  const allAdded = computeLineDiff(null, 'a = 1\nb = 2');
  assert.deepEqual(
    allAdded.map((d) => [d.kind, d.lineNumber, d.text]),
    [
      ['add', 1, 'a = 1'],
      ['add', 2, 'b = 2'],
    ],
  );
});

test('mark/unmark enforces max 5 marks and gates patch/run until >= 1 mark', () => {
  let marks = [];
  assert.equal(canPatchOrRun(marks), false);

  marks = togglePrMark(marks, 6, 'cors');
  assert.equal(canPatchOrRun(marks), true);
  assert.deepEqual(marks, [{ line: 6, bugClass: 'cors' }]);

  marks = updatePrMarkClass(marks, 6, 'blocking');
  assert.deepEqual(marks, [{ line: 6, bugClass: 'blocking' }]);

  marks = togglePrMark(marks, 10, 'blocking');
  marks = togglePrMark(marks, 12, 'data_leak');
  marks = togglePrMark(marks, 15, 'race');
  marks = togglePrMark(marks, 18, 'validation');
  assert.equal(marks.length, MAX_PR_MARKS);

  // 6th mark is ignored.
  marks = togglePrMark(marks, 20, 'other');
  assert.equal(marks.length, MAX_PR_MARKS);

  // Unmarking works.
  marks = togglePrMark(marks, 6);
  assert.equal(marks.length, 4);
  assert.equal(marks.some((m) => m.line === 6), false);
});

test('matchMarksToBugs uses +/-1 line tolerance and builds flat pr_marks event props', () => {
  const bugs = [
    { line: 6, label: 'Wildcard CORS', fails: 'cors check' },
    { line: 10, label: 'Blocking sleep', fails: 'heartbeat' },
    { line: 14, label: 'PII leaked', fails: 'json_lacks' },
  ];
  const marks = [
    { line: 7, bugClass: 'cors' }, // within +1 of bug 6
    { line: 10, bugClass: 'blocking' }, // exact match
    { line: 20, bugClass: 'other' }, // miss
  ];

  const summary = matchMarksToBugs(marks, bugs);
  assert.equal(summary.flaggedCount, 2);
  assert.equal(summary.totalBugs, 3);
  assert.deepEqual(summary.matchedBugLines, [6, 10]);

  const evt = buildPrMarksEventProps('review-wallet', marks);
  assert.deepEqual(evt, {
    slug: 'review-wallet',
    lines: '7,10,20',
    classes: 'cors,blocking,other',
  });
  assert.equal(PR_BUG_CLASSES.length, 7);
});
