/** Behaviour tests: UIBarButtonItemGroup, title menu / rename, input assistant, spring loading, multiple-selection pan, find. */
import assert from 'node:assert/strict';
import { UIBarButtonItemGroup, layoutBarItems, layoutCenterGroups } from '../src/foundation/bar-button-item-group.js';
import { UINavigationItemTitle } from '../src/foundation/navigation-item-title.js';
import { UITextInputAssistantItem, UIResponderInputAccessory } from '../src/foundation/input-assistant.js';
import { UISpringLoadedInteraction, UIMultipleSelectionInteraction, UICollectionViewInteractionController } from '../src/foundation/spring-loading.js';
import { UITabBarControllerSidebar, UITabSidebarItem, UITabBarController, type UITabBarControllerSidebarDelegate } from '../src/components/templates/tab-bar-controller.js';
import { keyboardReservedHeight, keyboardHeights, keyboardFrame } from '../src/components/templates/window.js';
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

// Collection view wiring (076): the controller the collection view drives from its DOM events, with a fake host.
const fakeCv = (allow = true) => {
  const cells = Array.from({ length: 6 }, (_, i) => ({ id: i, isSelected: false }));
  const log: string[] = [];
  const host = {
    cells: () => cells,
    shouldBeginMultipleSelection: (c: { id: number }) => { log.push(`should${c.id}`); return allow; },
    didBeginMultipleSelection: (c: { id: number }) => log.push(`begin${c.id}`),
    didEndMultipleSelection: () => log.push('end'),
    didSelect: (c: { id: number }) => log.push(`sel${c.id}`),
    didDeselect: (c: { id: number }) => log.push(`desel${c.id}`),
  };
  return { cells, log, ctl: new UICollectionViewInteractionController(host) };
};
test('collection view wiring: spring loading activates the hovered cell after the delay, exit cancels', () => {
  const { cells, ctl } = fakeCv(); const t = fakeTimer(); const hits: unknown[] = [];
  ctl.springHover(cells[0]);   // no interaction installed: nothing happens
  assert.equal(t.pending(), 0);
  ctl.springLoaded = new UISpringLoadedInteraction({ timer: t, handler: (_i, c) => hits.push(c.target) });
  ctl.springHover(cells[1]); ctl.springHover(cells[1]); assert.equal(t.pending(), 1);
  ctl.springHover(null); t.fire(); assert.deepEqual(hits, []);
  ctl.springHover(cells[2]); ctl.springHover(cells[3]); t.fire(); assert.deepEqual(hits, [cells[3]]);
  assert.equal(UISpringLoadedInteraction.activationDelay, 650);   // estimate, see card 076
});
test('collection view wiring: selection pan selects, shrinks, notifies the delegate and ends', () => {
  const { cells, log, ctl } = fakeCv();
  assert.equal(ctl.panBegin(cells[2]), true);
  assert.deepEqual(log, ['should2', 'begin2', 'sel2']);
  ctl.panMove(cells[4]); assert.deepEqual(cells.map((c) => c.isSelected), [false, false, true, true, true, false]);
  ctl.panMove(cells[3]); assert.equal(cells[4].isSelected, false); assert.ok(log.includes('desel4'));
  ctl.panMove(cells[0]); assert.deepEqual(cells.map((c) => c.isSelected), [true, true, true, false, false, false]);
  assert.deepEqual(ctl.panEnd(), [0, 1, 2]); assert.equal(log.at(-1), 'end');
  assert.deepEqual(ctl.panEnd(), []);   // a second end is a no-op
});
test('collection view wiring: a delegate that declines (or is silent: UIKit defaults to no) keeps the pan from starting', () => {
  const { cells, log, ctl } = fakeCv(false);
  assert.equal(ctl.panBegin(cells[1]), false); ctl.panMove(cells[3]);
  assert.deepEqual(log, ['should1']); assert.equal(cells.some((c) => c.isSelected), false);
  assert.equal(ctl.panBegin({ id: 99, isSelected: false } as never), false);   // a cell not in the view
});

// Sidebar delegate hooks (008): UITabBarControllerSidebar with a fake tab bar controller; tabs are plain objects (no DOM here).
const fakeTbc = () => { const t = { sidebarHidden: false, updates: 0, requestUpdate() { t.updates++; }, updateComplete: Promise.resolve() }; return t; };
const tabOf = (identifier: string, o: Record<string, unknown> = {}) => ({ identifier, title: identifier.toUpperCase(), subtitle: null, image: null, badgeValue: null, ...o }) as never;
const sidebarOf = (delegate: UITabBarControllerSidebarDelegate | null = null) => { const tbc = fakeTbc(); const sb = new UITabBarControllerSidebar(tbc as never); sb.delegate = delegate; return { tbc, sb }; };
test('sidebar hooks: itemFor runs once per tab, its item is reused, and no delegate gives the default item', () => {
  const calls: string[] = []; const a = tabOf('a'), b = tabOf('b');
  const { sb } = sidebarOf({ itemFor: (_t, _s, r) => { calls.push(r.content.kind === 'tab' ? r.content.tab.identifier : 'action'); return new UITabSidebarItem(r); } });
  const first = sb.item({ kind: 'tab', tab: a }, false);
  assert.equal(sb.item({ kind: 'tab', tab: a }, false), first); sb.item({ kind: 'tab', tab: b }, false);
  assert.deepEqual(calls, ['a', 'b']);
  assert.equal(sidebarOf().sb.item({ kind: 'tab', tab: a }, false).content.kind, 'tab');
});
test('sidebar hooks: updateItem fires on selection change and reconfigureItem, not on a plain re-render', () => {
  const log: string[] = []; const a = tabOf('a');
  const { sb, tbc } = sidebarOf({ updateItem: (_t, _s, item) => log.push(`update:${item.configurationState.isSelected}`) });
  sb.item({ kind: 'tab', tab: a }, false); assert.deepEqual(log, []);   // creation does not call update
  sb.item({ kind: 'tab', tab: a }, false); assert.deepEqual(log, []);
  sb.item({ kind: 'tab', tab: a }, true); assert.deepEqual(log, ['update:true']);
  sb.item({ kind: 'tab', tab: a }, true); assert.deepEqual(log, ['update:true']);
  const before = tbc.updates; sb.reconfigureItem(a); assert.equal(tbc.updates, before + 1);
  sb.item({ kind: 'tab', tab: a }, true); assert.deepEqual(log, ['update:true', 'update:true']);
  sb.reconfigureItem(tabOf('never-shown')); sb.item({ kind: 'tab', tab: a }, true); assert.equal(log.length, 2);   // an unknown tab is ignored
});
test('sidebar hooks: item tint/content: a custom contentConfiguration and accessories override the default, and the default follows the tab', () => {
  const t = tabOf('a', { title: 'Alpha', subtitle: 'sub' }) as unknown as { title: string };
  const { sb } = sidebarOf({ itemFor: (_t, _s, r) => { const i = new UITabSidebarItem(r); i.accessories = [{ type: 'label', text: '3' } as never]; return i; } });
  const item = sb.item({ kind: 'tab', tab: t as never }, false);
  assert.equal(item.contentConfiguration.text, 'Alpha'); assert.equal(item.contentConfiguration.secondaryText, 'sub');
  t.title = 'Renamed'; assert.equal(item.contentConfiguration.text, 'Renamed');   // default is kept current with the tab
  const custom = item.defaultContentConfiguration(); custom.text = 'Custom'; item.contentConfiguration = custom;
  t.title = 'Again'; assert.equal(item.contentConfiguration.text, 'Custom');
  custom.text = 'mutated'; assert.equal(item.contentConfiguration.text, 'Custom');   // a copy, as a value type
  assert.equal(item.accessories?.length, 1);
  item.contentConfiguration = null; assert.equal(item.contentConfiguration.text, 'Again');
});
test('sidebar hooks: an action row defaults to a tinted title; footer content is a copy and requests a render', () => {
  const action = { title: 'Settings', image: 'gear' } as never;
  const { sb, tbc } = sidebarOf();
  const c = sb.item({ kind: 'action', action }, false).contentConfiguration;
  assert.equal(c.text, 'Settings'); assert.equal(c.textProperties.color, 'tint'); assert.equal(c.imageProperties.tintColor, 'tint');
  assert.equal(sb.footerContentConfiguration, null);
  const footer = c.copy(); footer.text = 'On This Device'; const before = tbc.updates;
  sb.footerContentConfiguration = footer; assert.equal(tbc.updates, before + 1);
  footer.text = 'changed'; assert.equal(sb.footerContentConfiguration?.text, 'On This Device');
  sb.footerContentConfiguration = null; assert.equal(sb.footerContentConfiguration, null);
});
test('sidebar hooks: contextMenuConfigurationFor gets the tab of the pressed row; unknown rows and no delegate give nil', () => {
  const a = tabOf('a'); const seen: unknown[] = []; const config = { title: 'menu' } as never;
  const mk = (delegate: UITabBarControllerSidebarDelegate | null) => {
    const { sb } = sidebarOf(delegate);
    return (id: string | undefined) => (UITabBarController.prototype as unknown as { sidebarContextMenu(c: unknown): unknown }).sidebarContextMenu.call(
      { sidebar: sb, tab: (i: string) => (i === 'a' ? a : null) }, { dataset: id ? { tab: id } : {} });
  };
  const press = mk({ contextMenuConfigurationFor: (_t, _s, tab) => { seen.push(tab); return config; } });
  assert.equal(press('a'), config); assert.deepEqual(seen, [a]);
  assert.equal(press('zzz'), null); assert.equal(press(undefined), null); assert.equal(seen.length, 1);
  assert.equal(mk(null)('a'), null); assert.equal(mk({})('a'), null);
});
test('sidebar hooks: visibility changes tell the delegate, run its animations, and a no-op change is silent', () => {
  const log: string[] = [];
  const { sb, tbc } = sidebarOf({ sidebarVisibilityWillChange: (_t, _s, an) => { log.push('will'); an.addAnimations(() => log.push('anim')); an.addCompletion(() => log.push('done')); } });
  sb.isHidden = false; assert.deepEqual(log, []);
  sb.isHidden = true; assert.deepEqual(log, ['will', 'anim']); assert.equal(tbc.sidebarHidden, true); assert.equal(sb.isHidden, true);
});

// Keyboard reservation (119): the window's pure height/frame logic.
test('keyboard skeleton: reserved heights are 336 pt on iPhone and 405.5 pt on iPad in portrait, only while typing', () => {
  assert.equal(keyboardReservedHeight(true, 'portrait', 'phone'), 336);
  assert.equal(keyboardReservedHeight(true, 'portrait', 'pad'), 405.5);
  assert.deepEqual(keyboardHeights, { phone: 336, pad: 405.5 });
  assert.equal(keyboardReservedHeight(false, 'portrait', 'phone'), 0);   // no text input first responder
  assert.equal(keyboardReservedHeight(true, 'landscape', 'phone'), 0);   // landscape reserves nothing (estimate)
  assert.equal(keyboardReservedHeight(true, 'landscape', 'pad'), 0);
  assert.equal(keyboardReservedHeight(true, 'portrait', 'tv'), 0);       // unknown idiom
});
test('keyboard skeleton: the keyboard frame docks to the screen bottom, as keyboardFrameEndUserInfoKey reports', () => {
  assert.deepEqual(keyboardFrame({ width: 402, height: 874 }, 336), { x: 0, y: 538, width: 402, height: 336 });
  assert.deepEqual(keyboardFrame({ width: 1032, height: 1376 }, 405.5), { x: 0, y: 970.5, width: 1032, height: 405.5 });
  assert.equal(keyboardFrame({ width: 402, height: 874 }, 0).y, 874);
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
