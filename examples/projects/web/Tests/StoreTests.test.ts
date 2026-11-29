import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Calendar, NotificationCenter, UndoManager, type NSNotification } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { StoreChange } from '../Sources/Store/StoreChange.js';
import { StoreDocument, isEqual } from '../Sources/Model/StoreDocument.js';
import { Project } from '../Sources/Model/Project.js';
import { Label } from '../Sources/Model/Label.js';
import { Person } from '../Sources/Model/Person.js';
import { IssueStatus } from '../Sources/Model/IssueStatus.js';

/** Sunday 29 Nov 2026, 10:00 local: the date the §5 wireframes assume. */
const now = Calendar.current.date({ year: 2026, month: 11, day: 29, hour: 10 })!;

function makeStore(): Store {
  return new Store({ document: SeedData.document(now) });
}

function makeUndoManager(): UndoManager {
  const undoManager = new UndoManager();
  undoManager.groupsByEvent = false;
  return undoManager;
}

function step(undoManager: UndoManager, body: () => void) {
  undoManager.beginUndoGrouping();
  body();
  undoManager.endUndoGrouping();
}

function project(store: Store, key: string) {
  return store.document.projects.find((p) => p.key === key)!;
}

function issue(store: Store, key: string) {
  return store.document.issues.find((i) => store.key(i) === key)!;
}

/** The temporary directory: an in-memory localStorage for the disk round trip. */
class MemoryStorage implements Storage {
  #items = new Map<string, string>();
  get length() { return this.#items.size; }
  clear() { this.#items.clear(); }
  getItem(key: string) { return this.#items.get(key) ?? null; }
  key(index: number) { return [...this.#items.keys()][index] ?? null; }
  removeItem(key: string) { this.#items.delete(key); }
  setItem(key: string, value: string) { this.#items.set(key, String(value)); }
}

// MARK: - Seed (§9)

test('seed counts', () => {
  const store = makeStore();
  assert.equal(store.document.projects.length, 3);
  assert.equal(store.document.issues.length, 18);
  assert.equal(store.document.pages.length, 12);
  assert.equal(store.document.people.length, 4);
  assert.equal(store.document.labels.length, 11);
  assert.equal(store.document.issues.filter((i) => i.status === IssueStatus.todo).length, 9);
  assert.equal(store.document.issues.filter((i) => i.status === IssueStatus.inProgress).length, 4);
  assert.equal(store.document.issues.filter((i) => i.status === IssueStatus.done).length, 5);
  assert.deepEqual(store.document.seededAt, now);
});

test('seed resulting state', () => {
  const store = makeStore();
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['MOB', 'WEB', 'HOME']);
  assert.deepEqual(store.activeProjects.map((p) => p.nextIssueNumber), [10, 6, 5]);
  assert.deepEqual(store.activeProjects.map((p) => store.openIssueCount(p.id)), [6, 4, 3]);
  assert.deepEqual(store.activeProjects.map((p) => store.overdueCount(p.id, { today: now })), [0, 0, 1]);
  const mobile = project(store, 'MOB');
  assert.equal(store.pages(mobile.id).length, 8);
  assert.equal(store.issues(mobile.id).filter((i) => i.status === IssueStatus.done).length, 3);
});

test('seed relative dates', () => {
  const store = makeStore();
  assert.equal(issue(store, 'MOB-4').dueDate, '2026-12-12');
  assert.equal(issue(store, 'HOME-3').dueDate, '2026-11-27');
  assert.deepEqual(issue(store, 'MOB-4').lastViewedAt, new Date(now.getTime() - 30 * 60 * 1000));
  assert.ok(issue(store, 'HOME-3').isOverdue(now));
  assert.equal(store.person(issue(store, 'MOB-4').assigneeId!)?.initials, 'AS');
  assert.deepEqual(issue(store, 'MOB-8').labelIds.flatMap((id) => store.label(id)?.name ?? []).sort(), ['accessibility', 'ipad']);
});

test('recent order', () => {
  const store = makeStore();
  const titles = store.recentItems().map((item) => {
    switch (item.kind) {
      case 'issue': return store.key(store.issue(item.id)!);
      case 'page': return store.page(item.id)!.title;
    }
  });
  assert.deepEqual(titles, ['MOB-4', 'Offline Maps', 'MOB-5', 'Release Plan', 'WEB-2', 'Budget']);
});

test('restore sample data adds projects with fresh keys', () => {
  const store = makeStore();
  store.restoreSampleData({ undoManager: null, now });
  assert.equal(store.activeProjects.length, 6);
  assert.deepEqual(store.activeProjects.slice(-3).map((p) => p.key), ['MOB2', 'WEB2', 'HOME2']);
  assert.equal(store.document.people.length, 4);
  assert.equal(store.document.labels.length, 11);
  assert.equal(store.document.issues.length, 36);
});

// MARK: - Undo (§4.1.7)

test('archive round-trips through undo', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const web = project(store, 'WEB');
  step(undoManager, () => store.archiveProject(web.id, { undoManager, now }));
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['MOB', 'HOME']);
  assert.equal(undoManager.undoActionName, 'Archive Project');

  undoManager.undo();
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['MOB', 'WEB', 'HOME']);
  assert.ok(isEqual(store.project(web.id), web), 'unarchive restores the old sortIndex');
  assert.equal(undoManager.redoActionName, 'Archive Project');

  undoManager.redo();
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['MOB', 'HOME']);
});

test('delete issue restores same id, number and rank', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const original = issue(store, 'MOB-4');
  step(undoManager, () => store.deleteIssue(original.id, { undoManager }));
  assert.equal(store.issue(original.id), null);
  undoManager.undo();
  assert.ok(isEqual(store.issue(original.id), original));
});

test('delete person unassigns and undo restores', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const before = store.document;
  const ana = store.document.people.find((p) => p.name === 'Ana Silva')!;
  assert.equal(store.assignedIssueCount(ana.id), 3);
  step(undoManager, () => store.deletePerson(ana.id, { undoManager, now }));
  assert.equal(store.person(ana.id), null);
  assert.ok(!store.document.issues.some((i) => i.assigneeId === ana.id));
  undoManager.undo();
  assert.equal(store.assignedIssueCount(ana.id), 3);
  assert.ok(StoreDocument.changes(before, store.document).equals(new StoreChange()));
});

test('status change keeps rank and tracks completion', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const original = issue(store, 'MOB-6');
  step(undoManager, () => store.setStatus(IssueStatus.done, { forIssue: original.id, undoManager, now }));
  assert.equal(store.issue(original.id)?.status, IssueStatus.done);
  assert.deepEqual(store.issue(original.id)?.completedAt, now);
  assert.equal(store.issue(original.id)?.rank, original.rank);
  undoManager.undo();
  assert.ok(isEqual(store.issue(original.id), original));
});

test('steps undo in order without touching unrelated changes', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const mobile = project(store, 'MOB');
  const ids = store.activeProjects.map((p) => p.id);
  step(undoManager, () => store.moveProject(mobile.id, { in: [ids[1], ids[2], ids[0]], undoManager }));
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['WEB', 'HOME', 'MOB']);
  // A non-undoable change between steps survives the undo.
  const issueID = issue(store, 'WEB-3').id;
  store.markIssueViewed(issueID, { now });
  undoManager.undo();
  assert.deepEqual(store.activeProjects.map((p) => p.key), ['MOB', 'WEB', 'HOME']);
  assert.deepEqual(store.issue(issueID)?.lastViewedAt, now);
});

test('clear recents is undoable', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  step(undoManager, () => store.clearRecents({ undoManager }));
  assert.equal(store.recentItems().length, 0);
  undoManager.undo();
  assert.equal(store.recentItems().length, 6);
});

test('delete project permanently cascades and clears undo', () => {
  const store = makeStore();
  const undoManager = makeUndoManager();
  const home = project(store, 'HOME');
  step(undoManager, () => store.archiveProject(home.id, { undoManager, now }));
  store.deleteProjectPermanently(home.id, { undoManager });
  assert.equal(store.project(home.id), null);
  assert.ok(!store.document.issues.some((i) => i.projectId === home.id));
  assert.ok(!store.document.pages.some((p) => p.projectId === home.id));
  assert.equal(undoManager.canUndo, false);
});

// MARK: - Notifications and persistence (§2.7)

test('one notification carries the changed IDs', () => {
  const store = makeStore();
  const ana = store.document.people.find((p) => p.name === 'Ana Silva')!;
  const received: StoreChange[] = [];
  const token = NotificationCenter.default.addObserver({ forName: Store.didChangeNotification, object: store, queue: null }, (note: NSNotification) => {
    received.push(note.userInfo?.[Store.changeKey] as StoreChange);
  });
  try {
    store.deletePerson(ana.id, { undoManager: null, now });
    assert.equal(received.length, 1);
    assert.deepEqual(received[0]?.personIDs, new Set([ana.id]));
    assert.equal(received[0]?.issueIDs.size, 3);
  } finally {
    NotificationCenter.default.removeObserver(token);
  }
});

test('document round-trips through disk', () => {
  const storage = new MemoryStorage();
  (globalThis as { localStorage?: Storage }).localStorage = storage;
  try {
    const key = `${crypto.randomUUID()}/store.json`;
    const first = new Store({ storageKey: key, now });
    assert.ok(storage.getItem(key) !== null, 'first launch seeds and writes');
    first.archiveProject(project(first, 'WEB').id, { undoManager: null, now });
    first.flush();
    const second = new Store({ storageKey: key });
    assert.ok(isEqual(second.document, first.document));
    const json = JSON.parse(storage.getItem(key)!) as Record<string, unknown>;
    assert.equal(json.schemaVersion, 1);
    assert.deepEqual(new Set(Object.keys(json)), new Set(['schemaVersion', 'projects', 'issues', 'pages', 'people', 'labels', 'seededAt']));
  } finally {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});

// MARK: - Model rules

test('key rules and suggestions', () => {
  assert.ok(Project.isValidKey('MOB'));
  assert.ok(Project.isValidKey('A1'));
  assert.ok(!Project.isValidKey('1A'));
  assert.ok(!Project.isValidKey('M'));
  assert.ok(!Project.isValidKey('TOOLONG'));
  assert.equal(Project.suggestedKey('Website Relaunch'), 'WR');
  assert.equal(Project.suggestedKey('Mobile'), 'MOB');
  assert.equal(Label.normalizedName('#Offline Maps'), 'offline-maps');
  assert.equal(new Person({ id: crypto.randomUUID(), name: 'Dev', createdAt: now }).initials, 'D');
});
