import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Calendar, UndoManager } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { Rank } from '../Sources/Store/Rank.js';
import { StoreChange } from '../Sources/Store/StoreChange.js';
import { StoreDocument, isEqual, type UUID } from '../Sources/Model/StoreDocument.js';
import { IssueDraft } from '../Sources/Model/IssueDraft.js';
import { IssueFilter } from '../Sources/Model/IssueFilter.js';
import { IssueType } from '../Sources/Model/IssueType.js';
import { IssueStatus } from '../Sources/Model/IssueStatus.js';
import { IssuePriority } from '../Sources/Model/IssuePriority.js';
import type { Issue } from '../Sources/Model/Issue.js';

/**
 * M2 acceptance at the store level: create, edit, rank, change status and delete, each
 * round-tripping through undo and redo.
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
  const issue = (key: string): Issue => store.document.issues.find((i) => store.key(i) === key)!;
  /** The Backlog as displayed: open issues by rank. */
  const backlogKeys = () => store.issues(mobile().id).filter((i) => i.status.isOpen).map((i) => store.key(i));
  const column = (status: IssueStatus) => store.issues(mobile().id).filter((i) => i.status === status).map((i) => store.key(i));
  return { store, undoManager, step, mobile, issue, backlogKeys, column };
}

// MARK: - Create

test('create goes to the bottom with the next number', () => {
  const { store, undoManager, step, mobile, backlogKeys } = setUp();
  const draft = new IssueDraft({ type: IssueType.bug, title: '  Pin trails\nto Home Screen  ' });
  draft.priority = IssuePriority.high;
  let id: UUID | null = null;
  step(() => { id = store.createIssue({ in: mobile().id, draft, undoManager, now }); });
  const created = store.issue(id!)!;
  assert.equal(store.key(created), 'MOB-10');
  assert.equal(created.title, 'Pin trails to Home Screen', 'trimmed, single line');
  assert.equal(created.rank, 6144 + 1024);
  assert.equal(backlogKeys().at(-1), 'MOB-10');
  assert.equal(undoManager.undoActionName, 'New Issue');
});

test('undoing a create never reuses the number', () => {
  const { store, undoManager, step, mobile } = setUp();
  step(() => { store.createIssue({ in: mobile().id, draft: new IssueDraft({ title: 'First' }), undoManager, now }); });
  undoManager.undo();
  assert.equal(store.issues(mobile().id).length, 9);
  assert.equal(mobile().nextIssueNumber, 11, 'numbers are never decremented');
  let id: UUID | null = null;
  step(() => { id = store.createIssue({ in: mobile().id, draft: new IssueDraft({ title: 'Second' }), undoManager, now }); });
  assert.equal(store.key(store.issue(id!)!), 'MOB-11');
});

// MARK: - Edit

test('edit saves every field as one step', () => {
  const { store, undoManager, step, issue } = setUp();
  const original = issue('MOB-6');
  const ben = store.document.people.find((p) => p.name === 'Ben Okafor')!;
  const draft = new IssueDraft({ issue: original });
  draft.title = 'Ask for location when the map opens';
  draft.status = IssueStatus.inProgress;
  draft.priority = IssuePriority.high;
  draft.assigneeId = ben.id;
  draft.dueDate = '2026-12-01';
  step(() => { store.updateIssue(original.id, { with: draft, undoManager, now }); });
  const edited = store.issue(original.id)!;
  assert.equal(edited.title, draft.title);
  assert.equal(edited.status, IssueStatus.inProgress);
  assert.equal(edited.assigneeId, ben.id);
  assert.equal(edited.rank, original.rank, 'editing keeps rank');
  assert.equal(edited.updatedAt.getTime(), now.getTime());
  assert.equal(undoManager.undoActionName, 'Edit Issue');
  undoManager.undo();
  assert.ok(isEqual(store.issue(original.id), original), 'one undo restores every field');
  undoManager.redo();
  assert.equal(store.issue(original.id)?.title, draft.title);
});

test('field changes are separate undoable steps', () => {
  const { store, undoManager, step, issue } = setUp();
  const id = issue('MOB-7').id;
  step(() => { store.setPriority(IssuePriority.high, { forIssue: id, undoManager }); });
  step(() => { store.setLabels(store.document.labels.slice(0, 12).map((l) => l.id), { forIssue: id, undoManager }); });
  assert.equal(store.issue(id)?.labelIds.length, 10, 'at most 10 labels');
  undoManager.undo();
  assert.equal(store.issue(id)?.labelIds.length, 1);
  assert.equal(store.issue(id)?.priority, IssuePriority.high);
  undoManager.undo();
  assert.equal(store.issue(id)?.priority, IssuePriority.medium);
});

// MARK: - Rank

test('reorder takes the midpoint of the visible neighbours', () => {
  const { store, undoManager, step, issue, backlogKeys } = setUp();
  // Drag MOB-8 between MOB-4 and MOB-5.
  step(() => { store.moveIssues([issue('MOB-8').id], { after: issue('MOB-4').id, before: issue('MOB-5').id, actionName: 'Reorder', undoManager }); });
  assert.equal(issue('MOB-8').rank, 1536);
  assert.deepEqual(backlogKeys(), ['MOB-4', 'MOB-8', 'MOB-5', 'MOB-6', 'MOB-7', 'MOB-9']);
  undoManager.undo();
  assert.deepEqual(backlogKeys(), ['MOB-4', 'MOB-5', 'MOB-6', 'MOB-7', 'MOB-8', 'MOB-9']);
});

test('move to top and bottom use the project-wide extremes', () => {
  const { store, undoManager, step, issue, backlogKeys } = setUp();
  step(() => { store.moveIssueToTop(issue('MOB-9').id, { undoManager }); });
  assert.equal(issue('MOB-9').rank, 256 - 1024, 'min over the whole project, done issues included');
  assert.equal(backlogKeys()[0], 'MOB-9');
  step(() => { store.moveIssueToBottom(issue('MOB-4').id, { undoManager }); });
  assert.equal(issue('MOB-4').rank, 5120 + 1024, 'MOB-9 left the top, so MOB-8 is the highest');
  assert.equal(backlogKeys().at(-1), 'MOB-4');
  undoManager.undo();
  undoManager.undo();
  assert.deepEqual(backlogKeys(), ['MOB-4', 'MOB-5', 'MOB-6', 'MOB-7', 'MOB-8', 'MOB-9']);
});

test('tiny gaps renumber the whole project in one step', () => {
  const { store, undoManager, step, mobile, issue, backlogKeys } = setUp();
  // Squeeze two issues 1e-10 apart, then drop a third between them.
  const a = issue('MOB-6').id, b = issue('MOB-7').id, moved = issue('MOB-9').id;
  store.updateIssues([b], { actionName: 'Setup', undoManager: null }, (i) => { i.rank = 3072 + 1e-10; });
  const before = store.document;
  step(() => { store.moveIssues([moved], { after: a, before: b, actionName: 'Reorder', undoManager }); });
  const ranks = store.issues(mobile().id).map((i) => i.rank);
  assert.deepEqual(ranks, Rank.rebalanced(9), 'every issue in the project renumbered to index × 1024');
  assert.deepEqual(backlogKeys(), ['MOB-4', 'MOB-5', 'MOB-6', 'MOB-9', 'MOB-7', 'MOB-8']);
  undoManager.undo();
  assert.ok(StoreDocument.changes(before, store.document).equals(new StoreChange()), 'the rebalance undoes with the move');
});

test('several issues move together keeping their order', () => {
  const { store, undoManager, step, issue, backlogKeys } = setUp();
  step(() => { store.moveIssues([issue('MOB-8').id, issue('MOB-9').id], { after: null, before: issue('MOB-4').id, actionName: 'Reorder', undoManager }); });
  assert.deepEqual(backlogKeys(), ['MOB-8', 'MOB-9', 'MOB-4', 'MOB-5', 'MOB-6', 'MOB-7']);
});

// MARK: - Status

test('status change tracks completion and keeps rank', () => {
  const { store, undoManager, step, issue, backlogKeys } = setUp();
  const id = issue('MOB-5').id;
  step(() => { store.setStatus(IssueStatus.done, { forIssue: id, undoManager, now }); });
  assert.equal(store.issue(id)?.completedAt?.getTime(), now.getTime());
  assert.equal(store.issue(id)?.rank, 2048);
  assert.ok(!backlogKeys().includes('MOB-5'));
  step(() => { store.setStatus(IssueStatus.todo, { forIssue: id, undoManager, now }); });
  assert.equal(store.issue(id)?.completedAt, null, 'cleared when it leaves Done');
  undoManager.undo();
  undoManager.undo();
  assert.equal(store.issue(id)?.status, IssueStatus.inProgress);
  assert.equal(store.issue(id)?.completedAt, null);
});

test('batch status change is one step', () => {
  const { store, undoManager, step, issue, column } = setUp();
  const ids = ['MOB-6', 'MOB-7', 'MOB-8'].map((key) => issue(key).id);
  step(() => { store.updateIssues(ids, { actionName: 'Change Status', undoManager, now }, (i) => { i.status = IssueStatus.done; }); });
  assert.equal(column(IssueStatus.done).length, 6);
  undoManager.undo();
  assert.equal(column(IssueStatus.done).length, 3);
});

// MARK: - Delete

test('delete several and undo restores them all', () => {
  const { store, undoManager, step, issue } = setUp();
  const ids = ['MOB-6', 'MOB-7'].map((key) => issue(key).id);
  const originals = ids.map((id) => store.issue(id)!);
  step(() => { store.deleteIssues(ids, { undoManager }); });
  assert.equal(undoManager.undoActionName, 'Delete Issues');
  assert.equal(store.issue(ids[0]), null);
  undoManager.undo();
  assert.ok(isEqual(ids.map((id) => store.issue(id)!), originals));
});

// MARK: - Filter

test('filter matches type and assignee', () => {
  const { store, mobile } = setUp();
  const dev = store.document.people.find((p) => p.name === 'Dev Patel')!;
  let filter = new IssueFilter();
  assert.ok(!filter.isActive);
  filter.types = new Set([IssueType.bug]);
  filter.assignee = { person: dev.id };
  assert.ok(filter.isActive);
  const matching = store.issues(mobile().id).filter((i) => filter.matches(i)).map((i) => store.key(i));
  assert.deepEqual(matching, ['MOB-5']);
  filter = new IssueFilter();
  filter.assignee = 'unassigned';
  assert.deepEqual(store.issues(mobile().id).filter((i) => filter.matches(i)).map((i) => store.key(i)), ['MOB-6', 'MOB-8']);
});
