import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rank } from '../Sources/Store/Rank.js';

const UUID = () => crypto.randomUUID();

test('between neighbours is the midpoint', () => {
  assert.equal(Rank.between(1024, 2048), 1536);
});

test('top, bottom and empty', () => {
  assert.equal(Rank.between(null, 256), 256 - 1024);
  assert.equal(Rank.between(6144, null), 6144 + 1024);
  assert.equal(Rank.between(null, null), 0);
});

test('after and before', () => {
  assert.equal(Rank.after([256, 6144, 1024]), 7168);
  assert.equal(Rank.before([256, 6144, 1024]), -768);
  assert.equal(Rank.after([]), 0);
  assert.equal(Rank.before([]), 0);
});

test('place changes only the moved item', () => {
  const a = UUID(), b = UUID(), c = UUID();
  const values = new Map([[a, 1024], [b, 2048], [c, 3072]]);
  // c moved between a and b.
  assert.deepEqual(Rank.place(c, { in: [a, c, b], values }), new Map([[c, 1536]]));
  // c moved to the top.
  assert.deepEqual(Rank.place(c, { in: [c, a, b], values }), new Map([[c, 0]]));
});

test('place rebalances when the gap is too small', () => {
  const a = UUID(), b = UUID(), c = UUID();
  const values = new Map([[a, 1.0], [b, 1.0 + 1e-10], [c, 5.0]]);
  const updates = Rank.place(c, { in: [a, c, b], values });
  assert.deepEqual(updates, new Map([[a, 0], [c, 1024], [b, 2048]]));
});

test('rebalanced keeps order', () => {
  assert.deepEqual(Rank.rebalanced(3), [0, 1024, 2048]);
});
