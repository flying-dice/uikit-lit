/**
 * UINavigationItem (UINavigationItem.h): a view controller's navigation-bar state, as an object. Each property maps
 * onto the controller's own properties or its slotted bar items, so `navigationItem.rightBarButtonItems = [a, b]`
 * reads as it does in Swift. rightBarButtonItems[0] is the outermost item.
 */
import type { UIViewController } from './view-controller.js';
import type { UISearchController } from './search-controller.js';
import { UINavigationItemTitle, type UINavigationItemRenameDelegate, type UINavigationItemTitleMenuProvider } from '../../foundation/navigation-item-title.js';
import { UIBarButtonItemGroup } from '../../foundation/bar-button-item-group.js';
import type { UINavigationItemLargeTitleDisplayMode, UINavigationItemBackButtonDisplayMode, UINavigationItemStyle } from '../organisms/navigation-bar.js';

function slotted(host: HTMLElement, slot: string): HTMLElement[] {
  return [...host.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.slot === slot);
}

function replaceSlotted(host: HTMLElement, slot: string, items: HTMLElement[]) {
  for (const old of slotted(host, slot)) if (!items.includes(old)) old.remove();
  for (const item of items) { item.slot = slot; host.append(item); }
}

type GroupItem = HTMLElement & { width?: number; isHidden?: boolean };

export class UINavigationItem {
  constructor(private readonly vc: UIViewController) {}

  /** titleMenuProvider / renameDelegate state (UINavigationItem.titleMenuProvider, renameDelegate). */
  readonly titleState = new UINavigationItemTitle();
  get titleMenuProvider(): UINavigationItemTitleMenuProvider | null { return this.titleState.titleMenuProvider; }
  set titleMenuProvider(v: UINavigationItemTitleMenuProvider | null) {
    this.titleState.titleMenuProvider = v;
    this.vc.titleMenuProvider = v ? () => { this.titleState.title = this.vc.title; return this.titleState.titleMenu; } : null;
  }
  get renameDelegate(): UINavigationItemRenameDelegate | null { return this.titleState.renameDelegate; }
  set renameDelegate(v: UINavigationItemRenameDelegate | null) {
    this.titleState.renameDelegate = v; this.titleState.onTitleChange = v ? (t) => { this.vc.title = t; } : null;
    this.titleState.onRenamingChange = () => { this.vc.renamingText = this.titleState.renamingText; };
  }
  /** UINavigationItem.rename(): begin renaming the title (a no-op without a renameDelegate). */
  rename() { this.titleState.title = this.vc.title; const ok = this.titleState.beginRenaming(); this.vc.renamingText = this.titleState.renamingText; return ok; }

  /** leadingItemGroups / centerItemGroups (editor style) / trailingItemGroups: groups laid out in the bar's slots. */
  #groups: { leading: UIBarButtonItemGroup<GroupItem>[]; center: UIBarButtonItemGroup<GroupItem>[]; trailing: UIBarButtonItemGroup<GroupItem>[] } = { leading: [], center: [], trailing: [] };
  #setGroups(which: 'leading' | 'center' | 'trailing', groups: UIBarButtonItemGroup<GroupItem>[]) {
    this.#groups[which] = groups;
    // Trailing items stack outermost-first (rightBarButtonItems[0] is the outermost), so the DOM runs right to left there.
    const ordered = which === 'trailing' ? [...groups].reverse() : groups;
    const items = ordered.flatMap((g) => {
      const own = which === 'trailing' ? [...g.barButtonItems].reverse() : g.barButtonItems;
      if (g.representativeItem) g.representativeItem.isHidden = true;
      return g.representativeItem ? [...own, g.representativeItem] : own;
    });
    replaceSlotted(this.vc, which === 'center' ? 'center-items' : `${which}-items`, items);
    this.vc.itemGroups = { ...this.#groups };
  }
  get centerItemGroups() { return this.#groups.center; }
  set centerItemGroups(groups: UIBarButtonItemGroup<GroupItem>[]) { this.#setGroups('center', groups); }
  get leadingItemGroups() { return this.#groups.leading; }
  set leadingItemGroups(groups: UIBarButtonItemGroup<GroupItem>[]) { this.#setGroups('leading', groups); }
  get trailingItemGroups() { return this.#groups.trailing; }
  set trailingItemGroups(groups: UIBarButtonItemGroup<GroupItem>[]) { this.#setGroups('trailing', groups); }

  get title() { return this.vc.title; }
  set title(v: string) { this.vc.title = v; }
  get prompt() { return this.vc.prompt; }
  set prompt(v: string | null) { this.vc.prompt = v; }
  get largeTitleDisplayMode() { return this.vc.largeTitleDisplayMode; }
  set largeTitleDisplayMode(v: UINavigationItemLargeTitleDisplayMode) { this.vc.largeTitleDisplayMode = v; }
  get backButtonTitle() { return this.vc.backButtonTitle; }
  set backButtonTitle(v: string | null) { this.vc.backButtonTitle = v; }
  get backButtonDisplayMode() { return this.vc.backButtonDisplayMode; }
  set backButtonDisplayMode(v: UINavigationItemBackButtonDisplayMode) { this.vc.backButtonDisplayMode = v; }
  get hidesBackButton() { return this.vc.hidesBackButton; }
  set hidesBackButton(v: boolean) { this.vc.hidesBackButton = v; }
  /** leftItemsSupplementBackButton: show left bar items beside the back button instead of in its place. */
  get leftItemsSupplementBackButton() { return this.vc.leftItemsSupplementBackButton; }
  set leftItemsSupplementBackButton(v: boolean) { this.vc.leftItemsSupplementBackButton = v; }
  /** UINavigationItem.style (navigator | browser | editor) */
  get style() { return this.vc.itemStyle; }
  set style(v: UINavigationItemStyle) { this.vc.itemStyle = v; }

  get rightBarButtonItems(): HTMLElement[] { return slotted(this.vc, 'trailing-items'); }
  set rightBarButtonItems(items: HTMLElement[]) { replaceSlotted(this.vc, 'trailing-items', items); }
  get rightBarButtonItem(): HTMLElement | null { return this.rightBarButtonItems[0] ?? null; }
  set rightBarButtonItem(item: HTMLElement | null) { this.rightBarButtonItems = item ? [item] : []; }

  get leftBarButtonItems(): HTMLElement[] { return slotted(this.vc, 'leading-items'); }
  set leftBarButtonItems(items: HTMLElement[]) { replaceSlotted(this.vc, 'leading-items', items); }
  get leftBarButtonItem(): HTMLElement | null { return this.leftBarButtonItems[0] ?? null; }
  set leftBarButtonItem(item: HTMLElement | null) { this.leftBarButtonItems = item ? [item] : []; }

  /** UINavigationItem.searchController */
  get searchController(): UISearchController | null { return this.vc.navigationSearchController; }
  set searchController(sc: UISearchController | null) { this.vc.navigationSearchController = sc; }
  get hidesSearchBarWhenScrolling() { return this.vc.hidesSearchBarWhenScrolling; }
  set hidesSearchBarWhenScrolling(v: boolean) { this.vc.hidesSearchBarWhenScrolling = v; }
  get preferredSearchBarPlacement() { return this.vc.preferredSearchBarPlacement; }
  set preferredSearchBarPlacement(v: UIViewController['preferredSearchBarPlacement']) { this.vc.preferredSearchBarPlacement = v; }

  get titleView(): HTMLElement | null { return slotted(this.vc, 'title-view')[0] ?? null; }
  set titleView(view: HTMLElement | null) { replaceSlotted(this.vc, 'title-view', view ? [view] : []); }
}
