/**
 * UITextInputAssistantItem (UITextInput.h) and inputAccessoryView: the formatting bar that sits above the keyboard.
 * The kit has no functional keyboard, so this is the model only: the leading / trailing bar-button groups the shortcuts
 * bar would show, and an accessory view slot. The bar's visuals above the reserved keyboard skeleton are a logged gap
 * (no UIKit probe exists for it).
 */
import { UIBarButtonItemGroup, layoutCenterGroups, type UIBarItemLike } from './bar-button-item-group.js';

export class UITextInputAssistantItem<Item extends UIBarItemLike = UIBarItemLike> {
  /** allowsHidingShortcuts: the system may hide the shortcuts to make room for the groups. Default true. */
  allowsHidingShortcuts = true;
  leadingBarButtonGroups: UIBarButtonItemGroup<Item>[] = [];
  trailingBarButtonGroups: UIBarButtonItemGroup<Item>[] = [];
  /** Systems shortcuts (undo / redo / paste) that remain when there is room. */
  shortcutWidth = 0;

  /** What the assistant bar shows for `available` points: leading groups, then trailing, with shortcuts hidden first. */
  layout(available: number): { leading: Item[]; trailing: Item[]; shortcutsHidden: boolean } {
    const groupsWidth = [...this.leadingBarButtonGroups, ...this.trailingBarButtonGroups].reduce((w, g) => w + g.naturalWidth, 0);
    const shortcutsHidden = this.allowsHidingShortcuts && groupsWidth + this.shortcutWidth > available;
    const room = available - (shortcutsHidden ? 0 : this.shortcutWidth);
    const lead = layoutCenterGroups(this.leadingBarButtonGroups, room);
    const trail = layoutCenterGroups(this.trailingBarButtonGroups, Math.max(0, room - lead.reduce((w, i) => w + (i.width ?? 0), 0)));
    return { leading: lead, trailing: trail, shortcutsHidden };
  }
}

/** The responder-side properties of a text input: inputAccessoryView, inputView and the assistant item. */
export class UIResponderInputAccessory<View = unknown, Item extends UIBarItemLike = UIBarItemLike> {
  inputAccessoryView: View | null = null;
  inputView: View | null = null;
  readonly inputAssistantItem = new UITextInputAssistantItem<Item>();
  /** reloadInputViews(): fires when the accessory or input view should be re-read. */
  onReloadInputViews: (() => void) | null = null;
  reloadInputViews() { this.onReloadInputViews?.(); }
  /** The accessory view is shown only while the responder is first responder. */
  isFirstResponder = false;
  get visibleAccessoryView(): View | null { return this.isFirstResponder ? this.inputAccessoryView : null; }
}
