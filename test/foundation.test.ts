/**
 * Behaviour tests for the DOM-free foundation APIs: UIKeyCommand, UndoManager, UIColor, UIFont, NSAttributedString,
 * UIAccessibility (applyAccessibility against a minimal element), UIImageAsset / UIGraphicsImageRenderer.
 */
import assert from 'node:assert/strict';
import { UIKeyCommand } from '../src/foundation/key-command.js';
import { UndoManager } from '../src/foundation/undo-manager.js';
import { UIColor, cssColor } from '../src/foundation/color.js';
import { UIFont } from '../src/foundation/font.js';
import { NSMutableAttributedString, NSAttributedString, NSMakeRange } from '../src/foundation/attributed-string.js';
import { applyAccessibility, UIAccessibilityCustomAction } from '../src/foundation/accessibility.js';

let n = 0;
const test = async (name: string, fn: () => void | Promise<void>) => { await fn(); n++; console.log(`ok  ${name}`); };
const key = (k: string, m: Partial<Record<'metaKey' | 'shiftKey' | 'altKey' | 'ctrlKey', boolean>> = {}) =>
  ({ key: k, metaKey: false, shiftKey: false, altKey: false, ctrlKey: false, ...m }) as KeyboardEvent;

// ── UIKeyCommand ─────────────────────────────────────────────────────────────
await test('UIKeyCommand matches input and exact modifiers', () => {
  const c = new UIKeyCommand({ title: 'New', input: 'n', modifierFlags: ['command'], action: () => {} });
  assert.ok(c.matches(key('n', { metaKey: true })));
  assert.ok(c.matches(key('N', { metaKey: true })));
  assert.ok(!c.matches(key('n')));
  assert.ok(!c.matches(key('n', { metaKey: true, shiftKey: true })));
});
await test('UIKeyCommand spells Return and Delete as UIKit does', () => {
  assert.ok(new UIKeyCommand({ input: '\r', modifierFlags: ['command'], action: () => {} }).matches(key('Enter', { metaKey: true })));
  assert.ok(new UIKeyCommand({ input: '\u{8}', modifierFlags: ['command'], action: () => {} }).matches(key('Backspace', { metaKey: true })));
  assert.ok(new UIKeyCommand({ input: UIKeyCommand.inputEscape, action: () => {} }).matches(key('Escape')));
});
await test('UIKeyCommand HUD title and shortcut display', () => {
  const c = new UIKeyCommand({ title: 'Move Up', input: UIKeyCommand.inputUpArrow, modifierFlags: ['alternate', 'command'], action: () => {} });
  assert.equal(c.discoverabilityTitle, 'Move Up');
  assert.equal(c.shortcutDisplay, '⌥⌘↑');
  assert.equal(new UIKeyCommand({ input: 's', modifierFlags: ['shift', 'command'], discoverabilityTitle: '', action: () => {} }).discoverabilityTitle, '');
  assert.equal(new UIKeyCommand({ input: 's', modifierFlags: ['shift', 'command'], action: () => {} }).shortcutDisplay, '⇧⌘S');
});

// ── UndoManager ──────────────────────────────────────────────────────────────
await test('UndoManager undo / redo with action names', () => {
  const u = new UndoManager();
  let v = 0;
  const set = (x: number) => { const old = v; v = x; u.registerUndo(null, () => set(old)); };
  u.beginUndoGrouping(); set(1); u.setActionName('Set One'); u.endUndoGrouping();
  assert.equal(u.undoMenuItemTitle, 'Undo Set One');
  u.undo();
  assert.equal(v, 0); assert.ok(u.canRedo && !u.canUndo);
  assert.equal(u.redoMenuItemTitle, 'Redo Set One');
  u.redo();
  assert.equal(v, 1); assert.ok(u.canUndo && !u.canRedo);
});
await test('UndoManager groups one event, reverses in LIFO order, new registration clears redo', async () => {
  const u = new UndoManager();
  const log: string[] = [];
  u.registerUndo(null, () => { log.push('a'); u.registerUndo(null, () => {}); });
  u.registerUndo(null, () => { log.push('b'); u.registerUndo(null, () => {}); });
  await Promise.resolve();
  u.undo();
  assert.deepEqual(log, ['b', 'a']);
  assert.ok(u.canRedo);
  u.registerUndo(null, () => {});
  assert.ok(!u.canRedo);
});
await test('UndoManager levelsOfUndo, removeAllActions, unbalanced end', () => {
  const u = new UndoManager();
  u.levelsOfUndo = 1;
  for (const i of [1, 2]) { u.beginUndoGrouping(); u.registerUndo(null, () => {}); u.setActionName(`n${i}`); u.endUndoGrouping(); }
  assert.equal(u.undoActionName, 'n2');
  u.undo();
  assert.ok(!u.canUndo);
  u.removeAllActions();
  assert.ok(!u.canRedo);
  assert.throws(() => u.endUndoGrouping());
});

// ── UIColor ──────────────────────────────────────────────────────────────────
await test('UIColor resolves, alpha-wraps and stays dynamic in CSS', () => {
  assert.equal(UIColor.rgba(1, 0, 0).resolvedColor(), 'rgba(255,0,0,1)');
  assert.equal(UIColor.systemBlue.cssValue, 'var(--ui-color-system-blue)');
  assert.match(UIColor.label.withAlphaComponent(0.5).cssValue, /^color-mix\(in srgb, var\(--ui-color-label\) 50%, transparent\)$/);
  assert.equal(UIColor.tintColor.cssValue, 'var(--ui-tint)');
  assert.equal(cssColor('secondaryLabel'), 'var(--ui-color-secondary-label)');
  assert.equal(cssColor('#123456'), '#123456');
  assert.equal(cssColor(null, 'red'), 'red');
});

// ── UIFont ───────────────────────────────────────────────────────────────────
await test('UIFont text styles, weights and monospaced digits', () => {
  const body = UIFont.preferredFont('body');
  assert.equal(body.pointSize, 14); // Fleet's scale (UIKit's was 17)
  assert.equal(body.leading > 0, true);
  const emph = body.bold();
  assert.ok(emph.emphasized);
  assert.ok(UIFont.systemFont(17, 'bold').symbolicTraitsOf().includes('traitBold'));
  assert.ok(UIFont.monospacedDigitSystemFont(17, 'regular').monospacedDigits);
  assert.match(UIFont.monospacedDigitSystemFont(17, 'regular').cssDeclarations, /tabular-nums/);
  assert.equal(UIFont.systemFont(20).withSize(30).pointSize, 30);
});

// ── NSAttributedString ───────────────────────────────────────────────────────
await test('NSMutableAttributedString append / attributes / replace', () => {
  const s = new NSMutableAttributedString('Hello ', { underlineStyle: 1 } as never);
  s.append('world', { link: 'https://example.com' } as never);
  assert.equal(s.string, 'Hello world');
  assert.equal((s.attributes(7) as { link?: string }).link, 'https://example.com');
  assert.equal(s.attributedSubstring(NSMakeRange(6, 5)).string, 'world');
  s.replaceCharacters(NSMakeRange(0, 5), 'Howdy');
  assert.equal(s.string, 'Howdy world');
  assert.equal(new NSAttributedString(s).string, 'Howdy world');
});

// ── UIAccessibility ──────────────────────────────────────────────────────────
class FakeEl {
  attrs = new Map<string, string>(); tabIndex = -1;
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  removeAttribute(k: string) { this.attrs.delete(k); }
  hasAttribute(k: string) { return this.attrs.has(k); }
}
await test('applyAccessibility maps UIKit properties onto ARIA', () => {
  const el = new FakeEl();
  applyAccessibility(el as never, {
    isAccessibilityElement: true, accessibilityLabel: 'MOB-12', accessibilityValue: 'High priority', accessibilityHint: 'Opens the issue',
    accessibilityTraits: ['button', 'selected'], accessibilityCustomActions: [new UIAccessibilityCustomAction('Move', () => true)],
  });
  assert.equal(el.getAttribute('role'), 'button');
  assert.equal(el.getAttribute('aria-label'), 'MOB-12, High priority');
  assert.equal(el.getAttribute('aria-selected'), 'true');
  assert.equal(el.getAttribute('aria-description'), 'Opens the issue. Actions available');
  assert.equal(el.tabIndex, 0);
  const slider = new FakeEl();
  applyAccessibility(slider as never, { isAccessibilityElement: true, accessibilityLabel: 'Volume', accessibilityValue: '40%', accessibilityHint: null, accessibilityTraits: ['adjustable'], accessibilityCustomActions: [] });
  assert.equal(slider.getAttribute('aria-label'), 'Volume');
  assert.equal(slider.getAttribute('aria-valuetext'), '40%');
});

console.log(`${n} foundation tests passed`);
