import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank, starsFor } from '../src/progress.ts';

test('stars reward a careful search, and a lucky guess does not get three', () => {
  assert.equal(starsFor(2, 2, false, 0), 3);
  assert.equal(starsFor(0, 2, false, 0), 1);
  assert.equal(starsFor(0, 0, false, 0), 3);
  assert.equal(starsFor(2, 2, true, 0), 2);
  assert.equal(starsFor(9, 2, false, 0), 1);
  assert.equal(starsFor(2, 2, false, 2), 1);
});

test('ranks go up with stars', () => {
  assert.equal(rank(0).name, 'New here');
  assert.equal(rank(6).name, 'Apprentice');
  assert.equal(rank(500).next, undefined);
});
