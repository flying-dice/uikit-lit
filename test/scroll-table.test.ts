/** Behaviour tests for UIScrollView's geometry and UITableView's row bookkeeping (DOM-free). */
import assert from 'node:assert/strict';
import { contentOffsetRange, clampContentOffset, pagedContentOffset, pageIndex, offsetToReveal, offsetForRow } from '../src/foundation/scroll-geometry.js';
import { readTableCounts, allRows, nextRow, previousRow, validSelection, tableRowId, UITableIndexPath } from '../src/foundation/table-model.js';
import { CGRectMake } from '../src/foundation/geometry.js';

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log(`ok  ${name}`); };
const none = { top: 0, left: 0, bottom: 0, right: 0 };
const bounds = { width: 100, height: 200 };
const content = { width: 300, height: 1000 };

test('contentOffset range respects insets and short content', () => {
  assert.deepEqual(contentOffsetRange(content, bounds, none), { minX: 0, minY: 0, maxX: 200, maxY: 800 });
  assert.deepEqual(contentOffsetRange(content, bounds, { top: 50, left: 0, bottom: 30, right: 0 }), { minX: 0, minY: -50, maxX: 200, maxY: 830 });
  assert.equal(contentOffsetRange({ width: 10, height: 10 }, bounds, none).maxY, 0);
});
test('clampContentOffset keeps the offset inside the content', () => {
  assert.deepEqual(clampContentOffset({ x: -20, y: 5000 }, content, bounds, none), { x: 0, y: 800 });
  assert.deepEqual(clampContentOffset({ x: 50, y: 50 }, content, bounds, none), { x: 50, y: 50 });
});
test('paging settles on the nearest page, or one page along a fling', () => {
  assert.deepEqual(pagedContentOffset({ x: 130, y: 0 }, { x: 0, y: 0 }, bounds, content, none), { x: 100, y: 0 });
  assert.deepEqual(pagedContentOffset({ x: 130, y: 0 }, { x: 0.5, y: 0 }, bounds, content, none), { x: 200, y: 0 });
  assert.deepEqual(pagedContentOffset({ x: 130, y: 0 }, { x: -0.5, y: 0 }, bounds, content, none), { x: 100, y: 0 });
  assert.deepEqual(pagedContentOffset({ x: 290, y: 0 }, { x: 0, y: 0 }, bounds, content, none), { x: 200, y: 0 });
  assert.equal(pageIndex(210, 100), 2);
});
test('scrollRectToVisible does the least scroll and leaves visible rects alone', () => {
  const cur = { x: 0, y: 100 };
  assert.deepEqual(offsetToReveal(CGRectMake(0, 150, 50, 20), cur, bounds, content, none), cur);
  assert.deepEqual(offsetToReveal(CGRectMake(0, 400, 50, 20), cur, bounds, content, none), { x: 0, y: 220 });
  assert.deepEqual(offsetToReveal(CGRectMake(0, 20, 50, 20), cur, bounds, content, none), { x: 0, y: 20 });
  assert.deepEqual(offsetToReveal(CGRectMake(0, 5000, 50, 20), cur, bounds, content, none), { x: 0, y: 800 });
});
test('scrollToRow positions', () => {
  const rect = CGRectMake(0, 440, 100, 44), cur = { x: 0, y: 0 };
  assert.equal(offsetForRow(rect, 'top', cur, bounds, content, none).y, 440);
  assert.equal(offsetForRow(rect, 'bottom', cur, bounds, content, none).y, 284);
  assert.equal(offsetForRow(rect, 'middle', cur, bounds, content, none).y, 362);
  assert.equal(offsetForRow(rect, 'none', cur, bounds, content, none).y, 284);
});
test('table counts default to one section and ignore negatives', () => {
  assert.deepEqual(readTableCounts({ numberOfRowsInSection: () => 3 }), [3]);
  assert.deepEqual(readTableCounts({ numberOfSections: () => 2, numberOfRowsInSection: (s) => (s === 0 ? 2 : -1) }), [2, 0]);
});
test('row navigation crosses sections; selection survives only for existing rows', () => {
  const counts = [2, 0, 1];
  assert.equal(allRows(counts).length, 3);
  assert.ok(nextRow(counts, new UITableIndexPath(0, 1))?.equals(new UITableIndexPath(2, 0)));
  assert.equal(nextRow(counts, new UITableIndexPath(2, 0)), null);
  assert.ok(previousRow(counts, new UITableIndexPath(2, 0))?.equals(new UITableIndexPath(0, 1)));
  const kept = validSelection([2, 1], [new UITableIndexPath(0, 1), new UITableIndexPath(1, 1), new UITableIndexPath(3, 0)]);
  assert.equal(kept.length, 1);
  assert.equal(tableRowId(1, 2), '1.2');
});
console.log(`${n} scroll/table tests passed`);
