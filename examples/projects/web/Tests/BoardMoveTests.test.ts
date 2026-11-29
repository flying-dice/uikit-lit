import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Calendar, UndoManager } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { isEqual, type UUID } from '../Sources/Model/StoreDocument.js';
import { IssueStatus } from '../Sources/Model/IssueStatus.js';

/**
 * M3 acceptance at the store level: every §4.9 move route gives the same data result, and the
 * Backlog order reflects board drops (one rank shared by the Backlog and every column, D7).
 */
const now = Calendar.current.date({ year: 2026, month: 11, day: 29, hour: 10 })!;

/** setUp(): a seeded store and an undo manager that groups explicitly. */
function setUp() {
  const store = new Store({ document: SeedData.document(now) });
  const undoManager = new UndoManager();
  undoManager.groupsByEvent = false;
  const step = (body: () => void) => {
    undoManager.beginUndoGrouping();
    body();
    undoManager.endUndoGrouping();
  };
  const mobile = () => store.document.projects.find((p) => p.key === 'MOB')!;
  const id = (key: string): UUID => store.document.issues.find((i) => store.key(i) === key)!.id;
  const column = (status: IssueStatus) => store.issues(mobile().id).filter((i) => i.status === status).map((i) => store.key(i));
  const backlog = () => store.issues(mobile().id).filter((i) => i.status.isOpen).map((i) => store.key(i));
  /** The board's drop: status from the column, rank from the destination neighbours. */
  const drop = (keys: string[], into: IssueStatus, at: number, target: Store) => {
    const ids = keys.map(id);
    const order = target.issues(mobile().id).filter((i) => i.status === into && !ids.includes(i.id)).map((i) => i.id);
    target.moveIssues(ids, { after: at > 0 ? order[at - 1] : null, before: at < order.length ? order[at] : null,
      status: into, actionName: 'Move Issue', undoManager, now });
  };
  return { store, undoManager, step, mobile, id, column, backlog, drop };
}

test('drop between cards sets status and rank', () => {
  const { store, undoManager, step, id, column, backlog, drop } = setUp();
  step(() => drop(['MOB-6'], IssueStatus.inProgress, 1, store));
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-4', 'MOB-6', 'MOB-5']);
  assert.equal(store.issue(id('MOB-6'))?.rank, 1536);
  assert.deepEqual(column(IssueStatus.todo), ['MOB-7', 'MOB-8', 'MOB-9']);
  assert.deepEqual(backlog(), ['MOB-4', 'MOB-6', 'MOB-5', 'MOB-7', 'MOB-8', 'MOB-9'], 'the Backlog reflects the drop');
  assert.equal(undoManager.undoActionName, 'Move Issue');
  undoManager.undo();
  assert.deepEqual(column(IssueStatus.todo), ['MOB-6', 'MOB-7', 'MOB-8', 'MOB-9']);
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-4', 'MOB-5']);
});

/**
 * Menu, VoiceOver ("Move to In Progress") and keyboard (⌥⌘→) all change status keeping rank.
 * A drop at the position that rank implies gives the same issue.
 */
test('every route to the same place gives the same issue', () => {
  const { store, step, id, drop } = setUp();
  const menuStore = new Store({ document: store.document });
  menuStore.setStatus(IssueStatus.inProgress, { forIssue: id('MOB-6'), undoManager: null, now });

  const dropStore = new Store({ document: store.document });
  step(() => drop(['MOB-6'], IssueStatus.inProgress, 2, dropStore));

  const menuIssue = menuStore.issue(id('MOB-6'))!.copy();
  const dropIssue = dropStore.issue(id('MOB-6'))!;
  assert.equal(menuIssue.status, IssueStatus.inProgress);
  assert.equal(menuIssue.rank, 3072, 'menu routes keep rank (D8)');
  assert.equal(dropIssue.rank, 3072, 'the drop after MOB-5 lands on the same rank');
  menuIssue.updatedAt = dropIssue.updatedAt;
  assert.ok(isEqual(menuIssue, dropIssue));
  const ranks = (s: Store) => [...s.document.issues].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((i) => i.rank);
  assert.deepEqual(ranks(menuStore), ranks(dropStore));
});

test('dropping into Done completes and leaving Done reopens', () => {
  const { store, step, id, column, backlog, drop } = setUp();
  step(() => drop(['MOB-4'], IssueStatus.done, 0, store));
  assert.equal(store.issue(id('MOB-4'))?.completedAt?.getTime(), now.getTime());
  assert.equal(column(IssueStatus.done)[0], 'MOB-4');
  assert.ok(!backlog().includes('MOB-4'));
  step(() => drop(['MOB-1'], IssueStatus.todo, 0, store));
  assert.equal(store.issue(id('MOB-1'))?.completedAt, null);
  assert.equal(column(IssueStatus.todo)[0], 'MOB-1');
});

test('moving within a column keeps status', () => {
  const { store, step, id, column, backlog, drop } = setUp();
  // Move Up: MOB-5 swaps with MOB-4 in In Progress.
  step(() => drop(['MOB-5'], IssueStatus.inProgress, 0, store));
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-5', 'MOB-4']);
  assert.equal(store.issue(id('MOB-5'))?.status, IssueStatus.inProgress);
  assert.deepEqual(backlog().slice(0, 2), ['MOB-5', 'MOB-4']);
});

test('several cards land together in order', () => {
  const { store, undoManager, step, column, drop } = setUp();
  step(() => drop(['MOB-8', 'MOB-6'], IssueStatus.inProgress, 1, store));
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-4', 'MOB-8', 'MOB-6', 'MOB-5']);
  undoManager.undo();
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-4', 'MOB-5']);
  assert.deepEqual(column(IssueStatus.todo), ['MOB-6', 'MOB-7', 'MOB-8', 'MOB-9']);
});

test('move to top and bottom act within the column', () => {
  const { store, undoManager, step, id, column } = setUp();
  step(() => { store.moveIssueToTop(id('MOB-9'), { undoManager }); });
  assert.equal(column(IssueStatus.todo)[0], 'MOB-9');
  step(() => { store.moveIssueToBottom(id('MOB-4'), { undoManager }); });
  assert.deepEqual(column(IssueStatus.inProgress), ['MOB-5', 'MOB-4']);
});
