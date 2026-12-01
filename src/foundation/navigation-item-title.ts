/**
 * UINavigationItem title menu and renaming (UINavigationItem.h, iOS 16): `titleMenuProvider` turns the title into a menu
 * button whose menu is built from the system's suggested elements; `renameDelegate` lets the user rename the document by
 * choosing Rename from that menu and typing in the title. `UINavigationItemTitle` models both as state plus delegate calls.
 */
import { UIMenu, UIMenuAction, type UIMenuElement } from './menu.js';

export interface UINavigationItemRenameDelegate {
  /** navigationItemShouldBeginRenaming(_:) */
  navigationItemShouldBeginRenaming?(): boolean;
  /** navigationItem(_:willBeginRenamingWith:selectedRange:) -> text to edit */
  willBeginRenaming?(text: string): string;
  /** navigationItem(_:shouldEndRenamingWith:) */
  shouldEndRenaming?(text: string): boolean;
  /** navigationItem(_:didEndRenamingWith:) */
  didEndRenaming?(text: string): void;
}

export type UINavigationItemTitleMenuProvider = (suggestedActions: UIMenuElement[]) => UIMenu | null;

export class UINavigationItemTitle {
  title: string;
  titleMenuProvider: UINavigationItemTitleMenuProvider | null = null;
  renameDelegate: UINavigationItemRenameDelegate | null = null;
  /** The text being edited while renaming, else null. */
  renamingText: string | null = null;
  /** Called whenever the displayed title changes (the host updates the bar). */
  onTitleChange: ((title: string) => void) | null = null;
  /** Called whenever renaming starts or ends (the host shows or removes the field). */
  onRenamingChange: (() => void) | null = null;

  constructor(title = '') { this.title = title; }

  /** The system's own suggested actions: Rename appears when a renameDelegate is set (UINavigationItem.renameAction). */
  get suggestedActions(): UIMenuElement[] {
    // UIKit hands the system's actions as one inline section, so they sit apart from the app's own elements (probe nav-title-menu-open).
    return this.renameDelegate
      ? [new UIMenu({ options: ['displayInline'], children: [new UIMenuAction({ title: 'Rename', image: 'pencil', handler: () => this.beginRenaming() })] })]
      : [];
  }

  /** The menu shown when the title is tapped, or null (a plain title). */
  get titleMenu(): UIMenu | null { return this.titleMenuProvider ? this.titleMenuProvider(this.suggestedActions) : null; }
  get hasTitleMenu() { return this.titleMenu !== null; }

  /** UINavigationItem.rename(): start in-place editing, subject to the delegate. */
  beginRenaming(): boolean {
    if (this.renamingText !== null || !this.renameDelegate) return false;
    if (this.renameDelegate.navigationItemShouldBeginRenaming?.() === false) return false;
    this.renamingText = this.renameDelegate.willBeginRenaming?.(this.title) ?? this.title;
    this.onRenamingChange?.();
    return true;
  }

  /** Return key: ends renaming if the delegate agrees, sets the title, tells the delegate. */
  commitRenaming(text: string): boolean {
    if (this.renamingText === null || !this.renameDelegate) return false;
    if (this.renameDelegate.shouldEndRenaming?.(text) === false) return false;
    this.renamingText = null; this.title = text; this.onTitleChange?.(text);
    this.onRenamingChange?.();
    this.renameDelegate.didEndRenaming?.(text);
    return true;
  }

  /** Escape / tapping away: end without a change. */
  cancelRenaming() { this.renamingText = null; this.onRenamingChange?.(); }
}
