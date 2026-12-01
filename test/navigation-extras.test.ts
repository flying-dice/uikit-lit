/** Behaviour tests: UIBarButtonItemGroup, title menu / rename, input assistant, spring loading, multiple-selection pan, find. */
import assert from 'node:assert/strict';
import { UIBarButtonItemGroup, layoutBarItems, layoutCenterGroups } from '../src/foundation/bar-button-item-group.js';
import { UINavigationItemTitle } from '../src/foundation/navigation-item-title.js';
import { UITextInputAssistantItem, UIResponderInputAccessory } from '../src/foundation/input-assistant.js';
import { UISpringLoadedInteraction, UIMultipleSelectionInteraction } from '../src/foundation/spring-loading.js';
import { UIFindInteraction, UIFindSession, UIPlainTextSearching } from '../src/foundation/find-interaction.js';

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log(`ok  ${name}`); };
const item = (width: number) => ({ width });

test('layoutBarItems: flexible spaces share the remainder', () => {
  const p = layoutBarItems([item(40), { isSpace: 'flexible' }, item(40), { isSpace: 'flexible' }, item(40)], 320);
  assert.deepEqual(p.map((x) => [x.x, x.width]), [[0, 40], [40, 100], [140, 40], [180, 100], [280, 40]]);
});
test('layoutBarItems: fixedSpace keeps its width', () => {
  const p = layoutBarItems([item(40), { isSpace: 'fixed', width: 8 }, item(40)], 200);
  assert.equal(p[2].x, 48);
});
test('group collapses to its representative item when it does not fit', () => {
  const rep = item(44), g = UIBarButtonItemGroup.movableGroup('fmt', rep, [item(44), item(44), item(44)]);
  assert.deepEqual(g.fit(200), g.barButtonItems); assert.equal(g.isDisplayingRepresentativeItem, false);
  assert.deepEqual(g.fit(100), [rep]); assert.equal(g.isDisplayingRepresentativeItem, true);
});
test('fixed groups never collapse; centre groups collapse from the end', () => {
  const a = UIBarButtonItemGroup.fixedGroup([item(100)]);
  const rep = item(30), b = UIBarButtonItemGroup.optionalGroup('b', [item(100)]); b.representativeItem = rep;
  assert.deepEqual(layoutCenterGroups([a, b], 150), [a.barButtonItems[0], rep]);
  assert.deepEqual(layoutCenterGroups([a, b], 300), [a.barButtonItems[0], b.barButtonItems[0]]);
});

test('optionalGroup carries a representative item that replaces it when it does not fit', () => {
  const rep = item(44), g = UIBarButtonItemGroup.optionalGroup('o', [item(44), item(44)], true, rep);
  assert.equal(g.representativeItem, rep); assert.deepEqual(g.fit(50), [rep]);
});

test('title menu: provider receives Rename once a renameDelegate exists', () => {
  const t = new UINavigationItemTitle('Doc'); assert.equal(t.hasTitleMenu, false);
  let seen = -1; t.titleMenuProvider = (s) => { seen = s.length; return null; };
  t.renameDelegate = {}; void t.titleMenu; assert.equal(seen, 1);
});
test('title menu: the system Rename action is one inline section, apart from the app elements', () => {
  const t = new UINavigationItemTitle('Doc'); t.renameDelegate = {};
  const [section] = t.suggestedActions as any[];
  assert.equal(section.kind, 'menu'); assert.equal(section.displaysInline, true);
  assert.equal(section.children[0].title, 'Rename');
});
test('rename: onRenamingChange fires when renaming starts, commits and cancels', () => {
  const t = new UINavigationItemTitle('Doc'); let n = 0; t.onRenamingChange = () => { n++; };
  t.renameDelegate = {}; t.beginRenaming(); t.commitRenaming('A'); t.beginRenaming(); t.cancelRenaming();
  assert.equal(n, 4);
});
test('rename: delegate can veto begin and end, then sets the title', () => {
  const log: string[] = []; const t = new UINavigationItemTitle('Doc');
  let allow = false;
  t.renameDelegate = { navigationItemShouldBeginRenaming: () => allow, shouldEndRenaming: (x) => x !== '', didEndRenaming: (x) => log.push(x) };
  assert.equal(t.beginRenaming(), false); allow = true;
  assert.equal(t.beginRenaming(), true); assert.equal(t.renamingText, 'Doc');
  assert.equal(t.commitRenaming(''), false); assert.equal(t.renamingText, 'Doc');
  assert.equal(t.commitRenaming('New'), true); assert.equal(t.title, 'New'); assert.deepEqual(log, ['New']);
  assert.equal(t.renamingText, null);
});

test('input assistant: shortcuts hide first, accessory shows only for first responder', () => {
  const a = new UITextInputAssistantItem(); a.shortcutWidth = 100;
  a.leadingBarButtonGroups = [UIBarButtonItemGroup.fixedGroup([item(100)])];
  assert.equal(a.layout(250).shortcutsHidden, false); assert.equal(a.layout(150).shortcutsHidden, true);
  a.allowsHidingShortcuts = false; assert.equal(a.layout(150).shortcutsHidden, false);
  const r = new UIResponderInputAccessory<string>(); r.inputAccessoryView = 'bar';
  assert.equal(r.visibleAccessoryView, null); r.isFirstResponder = true; assert.equal(r.visibleAccessoryView, 'bar');
});

const fakeTimer = () => {
  const q = new Map<number, () => void>(); let id = 0;
  return { set: (fn: () => void) => { q.set(++id, fn); return id; }, clear: (h: unknown) => { q.delete(h as number); }, fire: () => { const f = [...q.values()]; q.clear(); f.forEach((x) => x()); }, pending: () => q.size };
};
test('spring loading: hover then timer activates once', () => {
  const t = fakeTimer(); const hits: unknown[] = []; const phases: string[] = [];
  const s = new UISpringLoadedInteraction({ timer: t, handler: (_i, c) => hits.push(c.target), effect: { didChange: (c) => phases.push(c.state) } });
  s.dragHover('A'); s.dragHover('A'); assert.equal(t.pending(), 1); assert.equal(s.state, 'pending');
  t.fire(); assert.deepEqual(hits, ['A']); assert.equal(s.state, 'inactive');
  assert.deepEqual(phases, ['pending', 'activated', 'inactive']);
});
test('spring loading: leaving cancels, moving restarts, behavior can veto', () => {
  const t = fakeTimer(); const hits: unknown[] = [];
  const s = new UISpringLoadedInteraction({ timer: t, handler: (_i, c) => hits.push(c.target), behavior: { shouldAllow: (c) => c.target !== 'no' } });
  s.dragHover('A'); s.dragExit(); t.fire(); assert.deepEqual(hits, []);
  s.dragHover('A'); s.dragHover('B'); assert.equal(t.pending(), 1); t.fire(); assert.deepEqual(hits, ['B']);
  s.dragHover('no'); assert.equal(t.pending(), 0); assert.equal(s.state, 'inactive');
});
test('multiple-selection pan selects the inclusive range either direction', () => {
  const m = new UIMultipleSelectionInteraction(); let began = -1; m.didBegin = (i) => { began = i; };
  assert.equal(m.begin(3), true); assert.equal(began, 3);
  m.move(6); assert.deepEqual([...m.selection], [3, 4, 5, 6]);
  m.move(1); assert.deepEqual([...m.selection].sort(), [1, 2, 3]);
  m.move(9, 5); assert.deepEqual([...m.selection], [3, 4]);
  assert.deepEqual(m.end(), [3, 4]); assert.equal(m.isActive, false);
  m.shouldBegin = () => false; assert.equal(m.begin(0), false);
});

test('find: case, word options, wrap-around, summary', () => {
  const s = new UIFindSession(new UIPlainTextSearching('Cat catalog cat'));
  s.performSearch('cat'); assert.equal(s.resultCount, 3); assert.equal(s.summary, '1 of 3');
  s.setOptions({ caseSensitive: true }); assert.equal(s.resultCount, 2);
  s.setOptions({ caseSensitive: false, wordMatchMethod: 'fullWord' }); assert.equal(s.resultCount, 2);
  s.setOptions({ wordMatchMethod: 'startsWith' }); assert.equal(s.resultCount, 3);
  s.highlightPreviousResult(); assert.equal(s.highlightedIndex, 2); s.highlightNextResult(); assert.equal(s.highlightedIndex, 0);
  s.performSearch('zzz'); assert.equal(s.summary, 'No results');
});
test('find: replace current and all', () => {
  const src = new UIPlainTextSearching('a b a b a'); const s = new UIFindSession(src);
  s.performSearch('a'); s.replaceCurrent('x'); assert.equal(src.text, 'x b a b a'); assert.equal(s.resultCount, 2);
  s.replaceAll('y'); assert.equal(src.text, 'x b y b y'); assert.equal(s.resultCount, 0);
  const ro = new UIFindSession(new UIPlainTextSearching('a'), false); ro.performSearch('a'); ro.replaceAll('z'); assert.equal(ro.resultCount, 1);
});
test('find interaction: session lives while the navigator is presented', () => {
  let made = 0; const f = new UIFindInteraction({ makeSession: () => { made++; return new UIFindSession(new UIPlainTextSearching('a')); } });
  f.presentFindNavigator(true); f.presentFindNavigator(); assert.equal(made, 1); assert.equal(f.isFindNavigatorVisible, true);
  f.dismissFindNavigator(); assert.equal(f.session, null);
});
console.log(`${n} passed`);
