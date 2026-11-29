import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Calendar, UndoManager } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { StoreChange } from '../Sources/Store/StoreChange.js';
import { StoreDocument, isEqual, type UUID } from '../Sources/Model/StoreDocument.js';
import type { Page } from '../Sources/Model/Page.js';

/**
 * M4 acceptance at the store level: the tree reorganises by drag (sibling placement and
 * nesting) and by menu (Move…, Move Up, Move Down) with undo, and edits persist.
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
  const page = (title: string): Page => store.document.pages.find((p) => p.title === title && p.projectId === mobile().id)!;
  const children = (title: string | null): string[] =>
    store.childPages(title !== null ? page(title).id : null, { inProject: mobile().id }).map((p) => p.title);
  return { store, undoManager, step, mobile, page, children };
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

// MARK: - Create, rename, edit

test('new pages go last among siblings', () => {
  const { store, undoManager, step, mobile, page, children } = setUp();
  let id: UUID | null = null;
  step(() => { id = store.createPage({ in: mobile().id, parentID: page('Architecture').id, title: '  Caching  ', undoManager, now }); });
  assert.deepEqual(children('Architecture'), ['Data Model', 'Offline Maps', 'Caching']);
  assert.equal(store.page(id!)?.title, 'Caching', 'trimmed');
  step(() => { store.createPage({ in: mobile().id, parentID: null, title: '   ', undoManager, now }); });
  assert.equal(children(null).at(-1), 'Untitled', 'an empty title becomes Untitled');
  undoManager.undo();
  undoManager.undo();
  assert.deepEqual(children('Architecture'), ['Data Model', 'Offline Maps']);
});

test('rename and edit bump updatedAt but moves do not', () => {
  const { store, undoManager, step, page } = setUp();
  const original = page('Personas');
  step(() => { store.renamePage(original.id, { to: 'Personae', undoManager, now }); });
  assert.equal(store.page(original.id)?.updatedAt.getTime(), now.getTime());
  assert.equal(undoManager.undoActionName, 'Rename Page');
  step(() => { store.updatePageBody(original.id, { to: '## Hiker\nNew body', undoManager, now }); });
  assert.equal(store.page(original.id)?.bodyMarkdown, '## Hiker\nNew body');
  assert.equal(undoManager.undoActionName, 'Edit Page');
  const edited = store.page(original.id)!;
  step(() => { store.movePage(original.id, { toParent: null, undoManager }); });
  assert.equal(store.page(original.id)?.updatedAt.getTime(), edited.updatedAt.getTime(), "moving doesn't bump updatedAt");
  undoManager.undo();
  undoManager.undo();
  undoManager.undo();
  assert.ok(isEqual(store.page(original.id), original));
});

// MARK: - Reorganise

test('drop between rows places a sibling before the row below', () => {
  const { store, undoManager, step, page, children } = setUp();
  // Drag Offline Maps into the gap above Release Plan: a child of Product Brief, before Release Plan.
  step(() => { store.movePage(page('Offline Maps').id, { toParent: page('Release Plan').parentId, before: page('Release Plan').id,
    undoManager }); });
  assert.deepEqual(children('Product Brief'), ['Personas', 'Offline Maps', 'Release Plan']);
  assert.deepEqual(children('Architecture'), ['Data Model']);
  assert.equal(undoManager.undoActionName, 'Move Page');
  undoManager.undo();
  assert.deepEqual(children('Architecture'), ['Data Model', 'Offline Maps']);
});

test('drop onto a row nests as the last child', () => {
  const { store, undoManager, step, page, children } = setUp();
  step(() => { store.movePage(page('Personas').id, { toParent: page('Meeting Notes').id, undoManager }); });
  assert.deepEqual(children('Meeting Notes'), ['Weekly Sync', 'Personas']);
  // At the very end: the last top-level page.
  step(() => { store.movePage(page('Data Model').id, { toParent: null, undoManager }); });
  assert.deepEqual(children(null), ['Product Brief', 'Architecture', 'Meeting Notes', 'Data Model']);
});

test("a page can't move into itself or its descendants", () => {
  const { store, undoManager, page } = setUp();
  const architecture = page('Architecture').id;
  assert.equal(store.canMovePage(architecture, { toParent: architecture }), false);
  assert.equal(store.canMovePage(architecture, { toParent: page('Offline Maps').id }), false);
  assert.equal(store.canMovePage(architecture, { toParent: page('Product Brief').id }), true);
  store.movePage(architecture, { toParent: page('Data Model').id, undoManager });
  assert.equal(page('Architecture').parentId, null, 'a cycle is refused');
});

test('move up and down swap with siblings', () => {
  const { store, undoManager, step, page, children } = setUp();
  step(() => { store.movePage(page('Release Plan').id, { bySiblings: -1, undoManager }); });
  assert.deepEqual(children('Product Brief'), ['Release Plan', 'Personas']);
  step(() => { store.movePage(page('Product Brief').id, { bySiblings: 1, undoManager }); });
  assert.deepEqual(children(null), ['Architecture', 'Product Brief', 'Meeting Notes']);
  store.movePage(page('Meeting Notes').id, { bySiblings: 1, undoManager: null });
  assert.equal(children(null).at(-1), 'Meeting Notes', "the last sibling can't move down");
  undoManager.undo();
  undoManager.undo();
  assert.deepEqual(children(null), ['Product Brief', 'Architecture', 'Meeting Notes']);
  assert.deepEqual(children('Product Brief'), ['Personas', 'Release Plan']);
});

test('deleting a page deletes its subtree and undo restores it', () => {
  const { store, undoManager, step, mobile, page } = setUp();
  const before = store.document;
  step(() => { store.deletePage(page('Architecture').id, { undoManager }); });
  assert.equal(store.pages(mobile().id).length, 5);
  assert.equal(undoManager.undoActionName, 'Delete Pages');
  undoManager.undo();
  assert.ok(StoreDocument.changes(before, store.document).equals(new StoreChange()));
});

test('breadcrumb ancestors', () => {
  const { store, page } = setUp();
  assert.deepEqual(store.ancestorPages(page('Offline Maps').id).map((p) => p.title), ['Architecture']);
  assert.deepEqual(store.descendantPages(page('Architecture').id).map((p) => p.title), ['Data Model', 'Offline Maps']);
});

test('issue keys resolve only in active projects', () => {
  const { store, mobile } = setUp();
  assert.notEqual(store.issueWithKey('MOB-4'), null);
  assert.notEqual(store.issueWithKey('mob-4'), null);
  assert.equal(store.issueWithKey('MOB-99'), null);
  store.archiveProject(mobile().id, { undoManager: null });
  assert.equal(store.issueWithKey('MOB-4'), null, "archived projects don't link");
});

// MARK: - Persistence

test('page edits persist across launches', () => {
  const storage = new MemoryStorage();
  (globalThis as { localStorage?: Storage }).localStorage = storage;
  try {
    const url = `${crypto.randomUUID()}/store.json`;
    const first = new Store({ storageKey: url, now });
    const personas = first.document.pages.find((p) => p.title === 'Personas')!.id;
    first.updatePageBody(personas, { to: 'Edited on device', undoManager: null });
    first.movePage(personas, { toParent: null, undoManager: null });
    first.flush();
    const second = new Store({ storageKey: url });
    assert.equal(second.page(personas)?.bodyMarkdown, 'Edited on device');
    assert.equal(second.page(personas)?.parentId, null);
  } finally {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});
