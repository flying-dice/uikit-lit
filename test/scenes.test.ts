/** Behaviour tests: UIMenuSystem / UIMenuBuilder, NSUserActivity restoration, UISceneManager, UIActivityViewController. */
import assert from 'node:assert/strict';
import { UIMenuSystem, UICommand } from '../src/foundation/menu-builder.js';
import { UIMenu, UIMenuAction, menu } from '../src/foundation/menu.js';
import { NSUserActivity, UIStateRestorationStore } from '../src/foundation/user-activity.js';
import { UISceneManager, UISceneDelegate, UIWindowScene, type UISceneSession, type UISceneConnectionOptions } from '../src/foundation/scene.js';
import { UIActivityViewController, UIActivity } from '../src/foundation/activity-view-controller.js';

let n = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok  ${name}`); };
const key = (k: string, m: Partial<Record<'metaKey' | 'shiftKey' | 'altKey' | 'ctrlKey', boolean>> = {}) =>
  ({ key: k, metaKey: false, shiftKey: false, altKey: false, ctrlKey: false, preventDefault() { (this as any).prevented = true; }, ...m }) as unknown as KeyboardEvent;
class MemStorage implements Storage {
  #m = new Map<string, string>();
  get length() { return this.#m.size; }
  clear() { this.#m.clear(); } getItem(k: string) { return this.#m.get(k) ?? null; } key(i: number) { return [...this.#m.keys()][i] ?? null; }
  removeItem(k: string) { this.#m.delete(k); } setItem(k: string, v: string) { this.#m.set(k, v); }
  [name: string]: any;
}

// ── UIMenuBuilder ────────────────────────────────────────────────────────────
await test('buildMenu inserts, replaces and removes menus; rebuild starts from the default menu', () => {
  const sys = new UIMenuSystem();
  let n1 = 0;
  sys.delegate = { buildMenu(b) {
    b.insertChild(menu({ identifier: 'app.issue', options: ['displayInline'], children: [UICommand.keyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], action: () => { n1++; } })] }), { atStartOfMenu: UIMenu.Identifier.file });
    b.insertSibling(menu({ identifier: 'app.project', title: 'Project', children: [] }), { afterMenu: UIMenu.Identifier.view });
    b.remove(UIMenu.Identifier.help);
  } };
  sys.rebuildNow();
  const file = sys.root.children.find((c) => c.kind === 'menu' && c.identifier === UIMenu.Identifier.file) as UIMenu;
  assert.equal((file.children[0] as UIMenu).identifier, 'app.issue');
  assert.deepEqual(sys.root.children.map((c) => (c as UIMenu).identifier).slice(2, 5), [UIMenu.Identifier.edit, UIMenu.Identifier.view, 'app.project']);
  assert.ok(!sys.root.children.some((c) => (c as UIMenu).identifier === UIMenu.Identifier.help));
  sys.rebuildNow();
  assert.equal(sys.root.children.filter((c) => (c as UIMenu).identifier === 'app.project').length, 1);
  assert.equal(sys.rebuildCount, 2);
  void n1;
});
await test('setNeedsRebuild coalesces into one rebuild', async () => {
  const sys = new UIMenuSystem();
  sys.setNeedsRebuild(); sys.setNeedsRebuild(); sys.setNeedsRebuild();
  await Promise.resolve();
  assert.equal(sys.rebuildCount, 1);
});
await test('key equivalents run the matching enabled command; validate can disable it', () => {
  const sys = new UIMenuSystem();
  let ran = 0, canSave = false;
  sys.delegate = {
    buildMenu(b) { b.insertChild(menu({ identifier: 'g', options: ['displayInline'], children: [UICommand.keyCommand({ title: 'Save', input: 's', modifierFlags: ['command'], identifier: 'save', action: () => { ran++; } })] }), { atEndOfMenu: UIMenu.Identifier.file }); },
    validate(c) { if (c.identifier === 'save') c.attributes = canSave ? [] : ['disabled']; },
  };
  sys.rebuildNow();
  const e = key('s', { metaKey: true });
  assert.equal(sys.performKeyEquivalent(e), false);
  assert.equal(ran, 0);
  canSave = true; sys.revalidateNow();
  assert.equal(sys.performKeyEquivalent(e), true);
  assert.equal((e as any).prevented, true);
  assert.equal(ran, 1);
  assert.equal(sys.commands[0].shortcutDisplay, '⌘S');
  assert.equal(sys.performKeyEquivalent(key('s')), false);
});
await test('menuBarMenus hides empty standard menus; builder lookup and replaceChildren', () => {
  const sys = new UIMenuSystem();
  sys.delegate = { buildMenu(b) {
    b.replaceChildren(UIMenu.Identifier.help, () => [new UIMenuAction({ title: 'Docs', identifier: 'docs' })]);
    assert.ok(b.action('docs'));
    assert.equal(b.menu('nope'), null);
  } };
  sys.rebuildNow();
  const titles = sys.menuBarMenus.map((m) => m.title);
  assert.deepEqual(titles, ['Help']);
});

// ── NSUserActivity / restoration ─────────────────────────────────────────────
await test('NSUserActivity round-trips, calls userActivityWillSave, tracks current', () => {
  const a = new NSUserActivity('t.view');
  a.title = 'MOB'; a.userInfo = { id: 'MOB' }; a.needsSave = true;
  a.delegate = { userActivityWillSave(x) { x.addUserInfoEntries({ scroll: 42 }); } };
  const b = NSUserActivity.decode(a.encode())!;
  assert.deepEqual(b.userInfo, { id: 'MOB', scroll: 42 });
  assert.equal(a.needsSave, false);
  assert.equal(NSUserActivity.decode('not json'), null);
  const c = new NSUserActivity('t.other');
  a.becomeCurrent(); c.becomeCurrent();
  assert.ok(!a.isCurrent && c.isCurrent && NSUserActivity.current === c);
  c.invalidate();
  assert.equal(NSUserActivity.current, null);
  c.becomeCurrent(); assert.ok(!c.isCurrent);
});
await test('NSUserActivity carried in a URL query', () => {
  const a = new NSUserActivity('t.view'); a.userInfo = { id: 'a b&c' };
  assert.deepEqual(NSUserActivity.fromURL('?' + a.urlQuery())?.userInfo, { id: 'a b&c' });
  assert.equal(NSUserActivity.fromURL('?x=1'), null);
});
await test('UIStateRestorationStore persists and lists', () => {
  const s = new UIStateRestorationStore(new MemStorage());
  const a = new NSUserActivity('t'); a.userInfo = { k: 1 };
  s.save('one', a);
  assert.deepEqual(s.restore('one')?.userInfo, { k: 1 });
  assert.deepEqual(s.keys(), ['one']);
  s.save('one', null);
  assert.equal(s.restore('one'), null);
});

// ── Scenes ───────────────────────────────────────────────────────────────────
function makeManager(storage: Storage, log: string[]) {
  class Delegate extends UISceneDelegate {
    project = 'none';
    sceneWillConnectTo(scene: UIWindowScene, session: UISceneSession, o: UISceneConnectionOptions) {
      this.project = String((session.stateRestorationActivity ?? o.userActivities[0])?.userInfo.project ?? 'none');
      log.push(`connect ${session.persistentIdentifier} ${this.project}`);
    }
    sceneDidDisconnect() { log.push('disconnect'); }
    sceneDidBecomeActive(s: UIWindowScene) { log.push(`active ${s.session.persistentIdentifier}`); }
    sceneWillResignActive(s: UIWindowScene) { log.push(`resign ${s.session.persistentIdentifier}`); }
    stateRestorationActivity() { const a = new NSUserActivity('t.scene'); a.userInfo = { project: this.project }; return a; }
  }
  return new UISceneManager({ configurationForConnecting: () => ({ name: 'Default', delegateClass: Delegate }) }, new UIStateRestorationStore(storage, 'S.'));
}
await test('multiple scenes: connect, activation hand-over, foreground existing session', () => {
  const log: string[] = [];
  const m = makeManager(new MemStorage(), log);
  const a = new NSUserActivity('t'); a.userInfo = { project: 'MOB' };
  const s1 = m.requestSceneSessionActivation(null, a);
  const s2 = m.requestSceneSessionActivation(null, null);
  assert.equal(m.openSessions.length, 2);
  assert.equal(m.connectedScenes.length, 2);
  assert.equal(s1.scene!.activationState, 'foregroundInactive');
  assert.equal(s2.scene!.activationState, 'foregroundActive');
  assert.ok(log.includes(`resign ${s1.persistentIdentifier}`));
  m.requestSceneSessionActivation(s1, null);
  assert.equal(s1.scene!.activationState, 'foregroundActive');
  assert.equal(m.openSessions.length, 2);
});
await test('disconnect keeps the session; destruction discards it and its state', () => {
  const log: string[] = [];
  const st = new MemStorage();
  const m = makeManager(st, log);
  const s = m.requestSceneSessionActivation(null, null);
  m.disconnect(s.scene as UIWindowScene);
  assert.equal(s.scene, null);
  assert.equal(m.openSessions.length, 1);
  assert.equal(m.connectedScenes.length, 0);
  m.requestSceneSessionActivation(s, null);
  assert.ok(s.scene);
  m.requestSceneSessionDestruction(s);
  assert.equal(m.openSessions.length, 0);
  assert.equal(st.getItem(`S.${s.persistentIdentifier}`), null);
});
await test('state restoration: a new manager reconnects open scenes with their saved activity', () => {
  const st = new MemStorage();
  const first = makeManager(st, []);
  const a = new NSUserActivity('t'); a.userInfo = { project: 'WEB' };
  const s = first.requestSceneSessionActivation(null, a);
  first.sceneDidEnterBackground(s.scene!);
  assert.equal(s.scene!.activationState, 'background');
  const log: string[] = [];
  const second = makeManager(st, log);
  const restored = second.restoreSessions();
  assert.equal(restored.length, 1);
  assert.equal(restored[0].persistentIdentifier, s.persistentIdentifier);
  assert.equal(restored[0].stateRestorationActivity?.userInfo.project, 'WEB');
  assert.ok(log.includes(`connect ${s.persistentIdentifier} WEB`));
});

// ── UIActivityViewController ─────────────────────────────────────────────────
class Fake extends UIActivity {
  performed = 0;
  override get activityType() { return 't.fake'; }
  override get activityTitle() { return 'Fake'; }
  override perform() { this.performed++; this.activityDidFinish(true); }
}
await test('fallback sheet: custom activity performs and completion reports its type', async () => {
  const fake = new Fake();
  const vc = new UIActivityViewController(['hello'], [fake]);
  UIActivityViewController.sheetPresenter = async (_t, acts) => acts.find((a) => a.activityType === 't.fake') ?? null;
  const calls: unknown[][] = [];
  vc.completionWithItemsHandler = (...a) => calls.push(a);
  await vc.present();
  assert.equal(fake.performed, 1);
  assert.deepEqual(calls, [['t.fake', true, null, null]]);
});
await test('cancel completes with null type and completed false; exclusions and canPerform filter the list', async () => {
  const vc = new UIActivityViewController([42 as unknown], [new Fake()]);
  assert.deepEqual(vc.availableActivities.map((a) => a.activityType), ['t.fake']);
  vc.excludedActivityTypes = ['t.fake'];
  assert.equal(vc.availableActivities.length, 0);
  UIActivityViewController.sheetPresenter = async () => null;
  const calls: unknown[][] = [];
  vc.completionWithItemsHandler = (...a) => calls.push(a);
  await vc.present();
  assert.deepEqual(calls, [[null, false, null, null]]);
});
await test('Web Share API is used for string items; AbortError is a cancel', async () => {
  const shared: ShareData[] = [];
  let fail: Error | null = null;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { share: async (d: ShareData) => { if (fail) throw fail; shared.push(d); } } });
  const vc = new UIActivityViewController(['MOB-4 crash', 'https://x.test/MOB-4']);
  const calls: unknown[][] = [];
  vc.completionWithItemsHandler = (...a) => calls.push(a);
  await vc.present();
  assert.deepEqual(shared, [{ url: 'https://x.test/MOB-4', text: 'MOB-4 crash' }]);
  assert.equal(calls[0][1], true);
  fail = Object.assign(new Error('x'), { name: 'AbortError' });
  await vc.present();
  assert.deepEqual(calls[1], [null, false, null, null]);
  fail = new Error('boom');
  await vc.present();
  assert.equal((calls[2][3] as Error).message, 'boom');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: undefined });
});
await test('Share sheet: the More app hands over to the Web Share API; Messages and Mail complete with their activity types', async () => {
  const shared: ShareData[] = [];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { share: async (d: ShareData) => { shared.push(d); } } });
  const vc = new UIActivityViewController(['hello'], [new Fake()]); // an application activity keeps the sheet in front of Web Share
  const calls: unknown[][] = [];
  vc.completionWithItemsHandler = (...a) => calls.push(a);
  UIActivityViewController.sheetPresenter = async () => 'more';
  await vc.present();
  assert.deepEqual(shared, [{ text: 'hello' }]);
  assert.equal(calls[0][0], 'com.apple.UIKit.activity.WebShare');
  UIActivityViewController.sheetPresenter = async () => 'mail';
  await vc.present();
  assert.deepEqual(calls[1], ['com.apple.UIKit.activity.Mail', true, null, null]);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: undefined });
});

console.log(`${n} scene tests passed`);
