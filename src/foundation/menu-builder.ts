/**
 * UIMenuBuilder / UIMenuSystem (UIMenuBuilder.h, UIMenuSystem.h): the main menu (the macOS / iPadOS menu bar). The web
 * twin is a model of the menu bar: `UIMenuSystem.main` owns a root menu (Application, File, Edit, View, Window, Help),
 * asks the app delegate to customise it through `buildMenu(with:)`, and routes hardware key presses to the command whose
 * key equivalent matches (UIKeyCommand).
 *
 *   UIMenuSystem.main.delegate = { buildMenu(builder) {
 *     builder.insertChild(menu({ identifier: 'app.issue', options: ['displayInline'], children: [
 *       UICommand.keyCommand({ title: 'New Issue', input: 'n', modifierFlags: ['command'], action: () => newIssue() }),
 *     ] }), { atStartOfMenu: UIMenu.Identifier.file });
 *   } };
 *   UIMenuSystem.main.setNeedsRebuild();            // coalesced; rebuildNow() builds synchronously
 *   window.addEventListener('keydown', (e) => UIMenuSystem.main.performKeyEquivalent(e));
 *
 * Validation: `validate(command)` runs on every command when the menu is revalidated (setNeedsRevalidate) so a command
 * can disable itself, as `validateCommand(_:)` does. Not visually measured: UIKit has no menu-bar probe on iOS.
 */
import { UIMenu, UIMenuAction, type UIActionInit, type UIMenuElement } from './menu.js';
import { UIKeyCommand, type UIKeyModifierFlag } from './key-command.js';

/** UICommand / UIKeyCommand in a menu: an action with a key equivalent. */
export class UICommand extends UIMenuAction {
  keyCommand: UIKeyCommand | null;
  constructor(init: UIActionInit & { keyCommand?: UIKeyCommand | null }) {
    super(init);
    this.keyCommand = init.keyCommand ?? null;
  }
  /** UIKeyCommand(title:action:input:modifierFlags:) as a menu element. */
  static keyCommand(init: { title: string; input: string; modifierFlags?: UIKeyModifierFlag[]; identifier?: string; attributes?: UIActionInit['attributes']; action: () => void }): UICommand {
    const key = new UIKeyCommand({ title: init.title, input: init.input, modifierFlags: init.modifierFlags, action: () => init.action() });
    const c = new UICommand({ title: init.title, identifier: init.identifier, attributes: init.attributes, keyCommand: key, handler: () => init.action() });
    return c;
  }
  /** Shortcut as drawn at the trailing edge of a menu row. */
  get shortcutDisplay(): string | null { return this.keyCommand?.shortcutDisplay ?? null; }
}

/** UIMenu.Identifier: the standard menus. */
const identifiers = {
  application: 'com.apple.menu.application', about: 'com.apple.menu.about', preferences: 'com.apple.menu.preferences',
  services: 'com.apple.menu.services', hide: 'com.apple.menu.hide', quit: 'com.apple.menu.quit',
  file: 'com.apple.menu.file', newScene: 'com.apple.menu.newScene', close: 'com.apple.menu.close', share: 'com.apple.menu.share', print: 'com.apple.menu.print',
  edit: 'com.apple.menu.edit', undoRedo: 'com.apple.menu.undoRedo', standardEdit: 'com.apple.menu.standardEdit', find: 'com.apple.menu.find',
  view: 'com.apple.menu.view', fullscreen: 'com.apple.menu.fullscreen',
  window: 'com.apple.menu.window', minimizeAndZoom: 'com.apple.menu.minimizeAndZoom', bringAllToFront: 'com.apple.menu.bringAllToFront',
  help: 'com.apple.menu.help',
} as const;
(UIMenu as unknown as { Identifier: typeof identifiers }).Identifier = identifiers;
declare module './menu.js' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace UIMenu { const Identifier: typeof identifiers; }
}

export type UIMenuPlacement = { atStartOfMenu: string } | { atEndOfMenu: string } | { beforeMenu: string } | { afterMenu: string };

/** UIMenuBuilder: handed to buildMenu(with:) and validate; edits are applied to the system's root menu. */
export class UIMenuBuilder {
  constructor(public system: UIMenuBuilderRoot) {}
  /** UIMenuBuilder.menu(for:) */
  menu(forIdentifier: string): UIMenu | null { return find(this.system.root, forIdentifier)?.menu ?? null; }
  /** UIMenuBuilder.action(for:) */
  action(forIdentifier: string): UIMenuAction | null {
    let found: UIMenuAction | null = null;
    walk(this.system.root, (el) => { if (el.kind === 'action' && el.identifier === forIdentifier) found = el; });
    return found;
  }
  /** insertChild(_:atStartOfMenu:) and atEndOfMenu */
  insertChild(child: UIMenu, placement: { atStartOfMenu: string } | { atEndOfMenu: string }) {
    const id = 'atStartOfMenu' in placement ? placement.atStartOfMenu : placement.atEndOfMenu;
    const target = this.menu(id);
    if (!target) return;
    if ('atStartOfMenu' in placement) target.children.unshift(child); else target.children.push(child);
  }
  /** insertSibling(_:beforeMenu:) and afterMenu */
  insertSibling(sibling: UIMenu, placement: { beforeMenu: string } | { afterMenu: string }) {
    const id = 'beforeMenu' in placement ? placement.beforeMenu : placement.afterMenu;
    const hit = find(this.system.root, id);
    if (!hit?.parent) return;
    const i = hit.parent.children.indexOf(hit.menu);
    hit.parent.children.splice('beforeMenu' in placement ? i : i + 1, 0, sibling);
  }
  /** remove(menu:) */
  remove(menu: string) {
    const hit = find(this.system.root, menu);
    if (hit?.parent) hit.parent.children.splice(hit.parent.children.indexOf(hit.menu), 1);
  }
  /** replace(menu:with:) */
  replace(menu: string, withMenu: UIMenu) {
    const hit = find(this.system.root, menu);
    if (hit?.parent) hit.parent.children.splice(hit.parent.children.indexOf(hit.menu), 1, withMenu);
  }
  /** replaceChildren(ofMenu:from:) — the transform gets the current children. */
  replaceChildren(ofMenu: string, from: (children: UIMenuElement[]) => UIMenuElement[]) {
    const m = this.menu(ofMenu);
    if (m) m.children = from(m.children);
  }
}
export interface UIMenuBuilderRoot { root: UIMenu }

function find(root: UIMenu, id: string, parent: UIMenu | null = null): { menu: UIMenu; parent: UIMenu | null } | null {
  if (root.identifier === id) return { menu: root, parent };
  for (const c of root.children) if (c.kind === 'menu') { const r = find(c, id, root); if (r) return r; }
  return null;
}
function walk(menu: UIMenu, visit: (el: UIMenuElement) => void) {
  for (const c of menu.children) { visit(c); if (c.kind === 'menu') walk(c, visit); }
}

export interface UIMenuSystemDelegate {
  /** UIResponder.buildMenu(with:) — called on rebuild, once, for the main system. */
  buildMenu?(builder: UIMenuBuilder): void;
  /** UIResponder.validate(_:) — a command may set `attributes` to enable / disable / hide itself. */
  validate?(command: UICommand): void;
}

export class UIMenuSystem implements UIMenuBuilderRoot {
  /** UIMenuSystem.main */
  static readonly main = new UIMenuSystem();
  delegate: UIMenuSystemDelegate | null = null;
  root: UIMenu = UIMenuSystem.defaultMenu();
  /** Called after each rebuild (the menu bar view redraws). */
  onChange: (() => void) | null = null;
  rebuildCount = 0;
  #pendingRebuild = false;
  #pendingValidate = false;

  /** The system menu before the app customises it: the standard bar, each menu with its standard groups. */
  static defaultMenu(): UIMenu {
    const id = identifiers;
    const m = (identifier: string, title: string, children: UIMenuElement[] = [], inline = false) =>
      new UIMenu({ identifier, title, options: inline ? ['displayInline'] : [], children });
    return new UIMenu({ identifier: 'com.apple.menu.root', title: '', children: [
      m(id.application, 'App', [m(id.about, '', [], true), m(id.preferences, '', [], true), m(id.services, '', [], true), m(id.hide, '', [], true), m(id.quit, '', [], true)]),
      m(id.file, 'File', [m(id.newScene, '', [], true), m(id.close, '', [], true), m(id.share, '', [], true), m(id.print, '', [], true)]),
      m(id.edit, 'Edit', [m(id.undoRedo, '', [], true), m(id.standardEdit, '', [], true), m(id.find, '', [], true)]),
      m(id.view, 'View', [m(id.fullscreen, '', [], true)]),
      m(id.window, 'Window', [m(id.minimizeAndZoom, '', [], true), m(id.bringAllToFront, '', [], true)]),
      m(id.help, 'Help'),
    ] });
  }

  /** setNeedsRebuild(): coalesced into one rebuild on the next microtask. */
  setNeedsRebuild() {
    if (this.#pendingRebuild) return;
    this.#pendingRebuild = true;
    queueMicrotask(() => { if (this.#pendingRebuild) this.rebuildNow(); });
  }
  /** setNeedsRevalidate(): coalesced; runs validate(_:) over every command. */
  setNeedsRevalidate() {
    if (this.#pendingValidate) return;
    this.#pendingValidate = true;
    queueMicrotask(() => { if (this.#pendingValidate) this.revalidateNow(); });
  }
  rebuildNow() {
    this.#pendingRebuild = false;
    this.root = UIMenuSystem.defaultMenu();
    this.delegate?.buildMenu?.(new UIMenuBuilder(this));
    this.rebuildCount += 1;
    this.revalidateNow();
  }
  revalidateNow() {
    this.#pendingValidate = false;
    for (const c of this.commands) this.delegate?.validate?.(c);
    this.onChange?.();
  }

  /** Every command in the menu, in menu order. */
  get commands(): UICommand[] {
    const out: UICommand[] = [];
    walk(this.root, (el) => { if (el instanceof UICommand) out.push(el); });
    return out;
  }
  /** Menu bar entries (the top-level menus that have something to show). */
  get menuBarMenus(): UIMenu[] {
    const hasContent = (m: UIMenu): boolean => m.children.some((c) => c.kind === 'action' || (c.kind === 'menu' && hasContent(c)));
    return this.root.children.filter((c): c is UIMenu => c.kind === 'menu' && (hasContent(c) || c.identifier === identifiers.help));
  }

  /**
   * Route a key press to the command whose key equivalent matches, as the system does before the responder chain.
   * Returns true when handled (the caller should preventDefault). Disabled and hidden commands don't fire.
   */
  performKeyEquivalent(event: KeyboardEvent): boolean {
    for (const c of this.commands) {
      if (!c.keyCommand || c.isDisabled || c.isHidden || !c.keyCommand.matches(event)) continue;
      event.preventDefault?.();
      c.performWithSender(null);
      return true;
    }
    return false;
  }
}
