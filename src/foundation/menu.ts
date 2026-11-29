/**
 * UIMenu / UIAction / UIMenuElement (UIMenu.h, UIAction.h, UIMenuElement.h).
 * Plain data — presented by <ui-menu> (see components/organisms/menu.ts).
 */
export type UIMenuElementState = 'off' | 'on' | 'mixed';
export type UIMenuElementAttribute = 'disabled' | 'destructive' | 'hidden' | 'keepsMenuPresented';
export type UIMenuElementSize = 'small' | 'medium' | 'large' | 'automatic';
export type UIMenuOption = 'displayInline' | 'destructive' | 'singleSelection' | 'displayAsPalette';

export interface UIActionInit {
  title: string;
  subtitle?: string;
  image?: string | null;
  identifier?: string;
  discoverabilityTitle?: string;
  attributes?: UIMenuElementAttribute[];
  state?: UIMenuElementState;
  handler?: (action: UIMenuAction) => void;
}

export class UIMenuAction {
  readonly kind = 'action' as const;
  title: string;
  subtitle: string | null;
  image: string | null;
  identifier: string;
  attributes: UIMenuElementAttribute[];
  state: UIMenuElementState;
  handler: ((action: UIMenuAction) => void) | null;
  constructor(init: UIActionInit) {
    this.title = init.title;
    this.subtitle = init.subtitle ?? null;
    this.image = init.image ?? null;
    this.identifier = init.identifier ?? `action-${Math.random().toString(36).slice(2)}`;
    this.attributes = init.attributes ?? [];
    this.state = init.state ?? 'off';
    this.handler = init.handler ?? null;
  }
  get isDestructive() { return this.attributes.includes('destructive'); }
  get isDisabled() { return this.attributes.includes('disabled'); }
  get isHidden() { return this.attributes.includes('hidden'); }
}

export interface UIMenuInit {
  title?: string;
  subtitle?: string;
  image?: string | null;
  identifier?: string;
  options?: UIMenuOption[];
  preferredElementSize?: UIMenuElementSize;
  children: UIMenuElement[];
}

export class UIMenu {
  readonly kind = 'menu' as const;
  title: string;
  subtitle: string | null;
  image: string | null;
  identifier: string;
  options: UIMenuOption[];
  preferredElementSize: UIMenuElementSize;
  children: UIMenuElement[];
  constructor(init: UIMenuInit) {
    this.title = init.title ?? '';
    this.subtitle = init.subtitle ?? null;
    this.image = init.image ?? null;
    this.identifier = init.identifier ?? `menu-${Math.random().toString(36).slice(2)}`;
    this.options = init.options ?? [];
    this.preferredElementSize = init.preferredElementSize ?? 'large';
    this.children = init.children;
  }
  get displaysInline() { return this.options.includes('displayInline'); }
  get isSingleSelection() { return this.options.includes('singleSelection'); }
  /** UIMenu.selectedElements */
  get selectedElements(): UIMenuAction[] {
    return this.children.flatMap((c) => (c.kind === 'action' ? (c.state === 'on' ? [c] : []) : c.displaysInline ? c.selectedElements : []));
  }
}

export type UIMenuElement = UIMenu | UIMenuAction;

/** Convenience constructors matching Swift spelling: UIAction(title:image:handler:), UIMenu(title:children:) */
export const action = (init: UIActionInit) => new UIMenuAction(init);
export const menu = (init: UIMenuInit) => new UIMenu(init);

/** Presentation hook, installed by components/organisms/menu.ts (avoids an import cycle). */
type MenuPresenter = (menu: UIMenu, source: HTMLElement, options?: { preferredEdge?: 'top' | 'bottom' | 'auto' }) => void;
let presenter: MenuPresenter | null = null;
export function setMenuPresenter(fn: MenuPresenter) { presenter = fn; }
export function presentMenu(menu: UIMenu, source: HTMLElement, options?: { preferredEdge?: 'top' | 'bottom' | 'auto' }) {
  if (!presenter) { console.warn('[uikit-lit] import components/organisms/menu to present menus'); return; }
  presenter(menu, source, options);
}
