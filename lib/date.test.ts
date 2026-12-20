import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocalDateKey } from './date.ts';

test('getLocalDateKey uses local calendar fields', () => {
  const date = new Date(2026, 11, 20, 23, 59, 59);
  assert.equal(getLocalDateKey(date), '2026-12-20');
});

test('getLocalDateKey pads month and day', () => {
  const date = new Date(2026, 0, 5, 12);
  assert.equal(getLocalDateKey(date), '2026-01-05');
});
