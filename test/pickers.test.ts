/** Behaviour tests: UIPickerView model, UIRefreshControl state machine, UIPageViewController paging, UICalendarView selection. */
import assert from 'node:assert/strict';
import { UIPickerViewModel, pickerRowForOffset, pickerOffsetForRow, wheelRowStyle } from '../src/foundation/picker-model.js';
import { UIRefreshControlModel, refreshMetrics } from '../src/foundation/refresh-model.js';
import { UIPageViewControllerModel, swipeOutcome } from '../src/foundation/page-model.js';
import { UICalendarSelectionSingleDate, UICalendarSelectionMultiDate, DateInterval, dcFromDate, dateFromDC } from '../src/foundation/calendar-selection.js';

const test = (name: string, fn: () => void) => { fn(); console.log(`ok  ${name}`); };

test('UIPickerView: components, rows, selection clamps, empty component is -1', () => {
  const rows = [['a', 'b', 'c'], []];
  const m = new UIPickerViewModel();
  m.dataSource = { numberOfComponents: () => 2, numberOfRowsInComponent: (c) => rows[c].length };
  m.delegate = { titleForRow: (r, c) => rows[c][r] };
  assert.equal(m.numberOfComponents, 2);
  assert.equal(m.selectedRow(0), 0);
  assert.equal(m.selectedRow(1), -1);
  m.selectRow(9, 0); assert.equal(m.selectedRow(0), 2);
  m.selectRow(-3, 0); assert.equal(m.selectedRow(0), 0);
  assert.equal(m.titleForRow(1, 0), 'b');
  assert.equal(m.rowSize(0), 32);
});
test('UIPickerView: programmatic selection is silent, user selection calls didSelectRow once per change', () => {
  const calls: [number, number][] = [];
  const m = new UIPickerViewModel();
  m.dataSource = { numberOfComponents: () => 1, numberOfRowsInComponent: () => 5 };
  m.delegate = { didSelectRow: (r, c) => calls.push([r, c]) };
  m.selectRow(2, 0);
  assert.equal(calls.length, 0);
  assert.equal(m.userSelected(2, 0), false);
  assert.equal(m.userSelected(4, 0), true);
  assert.deepEqual(calls, [[4, 0]]);
});
test('UIPickerView: reload clamps selection when rows shrink', () => {
  let n = 10;
  const m = new UIPickerViewModel();
  m.dataSource = { numberOfComponents: () => 1, numberOfRowsInComponent: () => n };
  m.selectRow(8, 0); n = 4; m.reloadComponent(0);
  assert.equal(m.selectedRow(0), 3);
});
test('UIPickerView: wheel geometry', () => {
  assert.equal(pickerRowForOffset(63, 32, 10), 2);
  assert.equal(pickerRowForOffset(5000, 32, 10), 9);
  assert.equal(pickerRowForOffset(-20, 32, 10), 0);
  assert.equal(pickerOffsetForRow(3, 32), 96);
  assert.equal(wheelRowStyle(0).scale, 1);
  assert.ok(wheelRowStyle(3).opacity < wheelRowStyle(1).opacity);
});

test('UIRefreshControl: release below the threshold cancels, past it refreshes and fires once', () => {
  const m = new UIRefreshControlModel();
  let fired = 0; m.onRefresh = () => fired++;
  m.drag(80); assert.equal(m.phase, 'pulling'); m.release();
  assert.equal(m.phase, 'idle'); assert.equal(fired, 0);
  m.drag(200); assert.equal(m.phase, 'armed'); m.release();
  assert.equal(m.phase, 'refreshing'); assert.equal(m.pull, refreshMetrics.restingInset); assert.equal(fired, 1);
  m.drag(300); m.release(); assert.equal(fired, 1);
  m.endRefreshing(); assert.equal(m.phase, 'idle'); assert.equal(m.pull, 0);
});
test('UIRefreshControl: beginRefreshing does not send valueChanged; progress is clamped', () => {
  const m = new UIRefreshControlModel();
  let fired = 0; m.onRefresh = () => fired++;
  m.beginRefreshing(); assert.ok(m.isRefreshing); assert.equal(fired, 0);
  m.endRefreshing();
  m.drag(1000); assert.equal(m.progress, 1);
});

test('UIPageViewController: paging through the dataSource, delegate callbacks, ends', () => {
  const pages = ['A', 'B', 'C'];
  const log: string[] = [];
  const m = new UIPageViewControllerModel<string>();
  m.dataSource = { viewControllerBefore: (v) => pages[pages.indexOf(v) - 1] ?? null, viewControllerAfter: (v) => pages[pages.indexOf(v) + 1] ?? null, presentationCount: () => 3, presentationIndex: () => 0 };
  m.delegate = { willTransitionTo: (p) => log.push(`will ${p[0]}`), didFinishAnimating: (f, prev, ok) => log.push(`did ${prev[0]} ${ok}`) };
  m.setViewControllers(['A']);
  assert.equal(m.swipe('reverse', true), null);            // no page before the first
  assert.equal(m.swipe('forward', false), null);           // cancelled
  assert.deepEqual(m.viewControllers, ['A']);
  assert.equal(m.swipe('forward', true), 'B');
  assert.deepEqual(m.viewControllers, ['B']);
  assert.deepEqual(log, ['will B', 'did A false', 'will B', 'did A true']);
  assert.equal(m.presentationCount, 3);
});
test('UIPageViewController: swipe outcome commits past half a page or on a flick', () => {
  assert.deepEqual(swipeOutcome(-200, 300), { direction: 'forward', completed: true });
  assert.deepEqual(swipeOutcome(100, 300), { direction: 'reverse', completed: false });
  assert.equal(swipeOutcome(-20, 300, -1)?.completed, true);
  assert.equal(swipeOutcome(0, 300), null);
});

test('UICalendarView: single-date selection; re-tapping keeps it; delegate and canSelectDate', () => {
  const got: number[] = [];
  const s = new UICalendarSelectionSingleDate({ dateSelection: (d) => got.push(d!.day!), canSelectDate: (d) => d!.day !== 13 });
  assert.equal(s.tap({ year: 2026, month: 5, day: 12 }), true);
  assert.equal(s.tap({ year: 2026, month: 5, day: 12 }), false);
  assert.equal(s.tap({ year: 2026, month: 5, day: 13 }), false);
  assert.deepEqual(got, [12]);
  assert.equal(s.selectedDate?.day, 12);
});
test('UICalendarView: multi-date selection toggles and calls select / deselect', () => {
  const log: string[] = [];
  const s = new UICalendarSelectionMultiDate({ multiDateSelection: (d) => log.push(`+${d.day}`), multiDateSelection2: (d) => log.push(`-${d.day}`) });
  s.tap({ year: 2026, month: 5, day: 1 }); s.tap({ year: 2026, month: 5, day: 2 }); s.tap({ year: 2026, month: 5, day: 1 });
  assert.deepEqual(log, ['+1', '+2', '-1']);
  assert.deepEqual(s.selectedDates.map((d) => d.day), [2]);
  assert.ok(s.isSelected({ year: 2026, month: 5, day: 2 }));
});
test('UICalendarView: date components round trip and available range', () => {
  const d = new Date(2026, 4, 9);
  assert.deepEqual(dcFromDate(d), { year: 2026, month: 5, day: 9 });
  assert.equal(dateFromDC({ year: 2026, month: 5, day: 9 }).getTime(), d.getTime());
  const r = new DateInterval(new Date(2026, 0, 1), new Date(2026, 11, 31));
  assert.ok(r.contains(d)); assert.ok(!r.contains(new Date(2027, 0, 1)));
});
