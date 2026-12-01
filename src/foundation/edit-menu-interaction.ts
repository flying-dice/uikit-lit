/**
 * UIEditMenuInteraction (iOS 16): the edit menu of a view — Cut, Copy, Paste and the app's additions — presented at a
 * point. UITextView uses one for its text and asks its delegate's textView(_:editMenuForTextIn:suggestedActions:).
 *
 *   const interaction = new UIEditMenuInteraction(delegate);
 *   view.addInteraction(interaction);
 *   interaction.presentEditMenu(UIEditMenuConfiguration.configuration(null, { x, y }));
 *
 * A pointer's secondary click shows the menu vertically at the pointer, as iPadOS and Mac Catalyst do. A touch or pen
 * long-press shows UIKit's horizontal bar above the point (components/organisms/edit-menu-bar.ts, which must be
 * imported; the kit's index does). `configuration.preferredPresentation` forces either.
 */
import type { CGPoint } from './geometry.js';
import { presentMenu, UIMenu, type UIMenuElement } from './menu.js';

/** UIEditMenuConfiguration(identifier:sourcePoint:): where the menu points, in the interaction's view. */
export class UIEditMenuConfiguration {
  /**
   * How the menu shows: 'bar' is UIKit's horizontal bar above the point (touch), 'menu' the vertical menu at the
   * pointer (iPadOS / Mac Catalyst), 'automatic' picks by the last pointer used (touch and pen: bar).
   */
  preferredPresentation: 'automatic' | 'bar' | 'menu' = 'automatic';
  constructor(readonly identifier: string | null, readonly sourcePoint: CGPoint) {}
  /** UIEditMenuConfiguration.configuration(identifier:sourcePoint:) */
  static configuration(identifier: string | null, sourcePoint: CGPoint): UIEditMenuConfiguration {
    return new UIEditMenuConfiguration(identifier, sourcePoint);
  }
}

/** UIEditMenuInteractionDelegate */
export interface UIEditMenuInteractionDelegate {
  /** editMenuInteraction(_:menuFor:suggestedActions:) — the menu to show; null shows the suggested actions. */
  menuFor?(interaction: UIEditMenuInteraction, configuration: UIEditMenuConfiguration, suggestedActions: UIMenuElement[]): UIMenu | null;
  /** editMenuInteraction(_:willPresentMenuFor:animator:) */
  willPresentMenuFor?(interaction: UIEditMenuInteraction, configuration: UIEditMenuConfiguration): void;
  /** editMenuInteraction(_:willDismissMenuFor:animator:) */
  willDismissMenuFor?(interaction: UIEditMenuInteraction, configuration: UIEditMenuConfiguration): void;
}

/** Installed by components/organisms/edit-menu-bar.ts (avoids an import cycle with the view layer). */
type EditMenuBarPresenter = (menu: UIMenu, anchor: HTMLElement) => HTMLElement | undefined;
let barPresenter: EditMenuBarPresenter | null = null;
export function setEditMenuBarPresenter(fn: EditMenuBarPresenter) { barPresenter = fn; }

/** The pointer type of the last pointerdown: touch and pen present the bar. */
let lastPointerType = 'mouse';
if (typeof addEventListener === 'function' && typeof document !== 'undefined') addEventListener('pointerdown', (e) => { lastPointerType = (e as PointerEvent).pointerType || 'mouse'; }, true);
/** Whether `configuration` presents the horizontal bar (when the bar presenter is loaded). */
export function usesEditMenuBar(configuration: { preferredPresentation: 'automatic' | 'bar' | 'menu' }, pointerType = lastPointerType): boolean {
  return configuration.preferredPresentation === 'bar' || (configuration.preferredPresentation === 'automatic' && pointerType !== 'mouse');
}

/** A view that can host interactions (UIView.addInteraction(_:)). */
interface InteractionHost extends HTMLElement { readonly shadowRoot: ShadowRoot | null }

export class UIEditMenuInteraction {
  /** UIInteraction.view: set by addInteraction(_:). */
  view: HTMLElement | null = null;
  #anchor: HTMLElement | null = null;
  #menu: HTMLElement | null = null;

  constructor(readonly delegate: UIEditMenuInteractionDelegate | null) {}

  /** UIInteraction.willMove(to:) / didMove(to:) — called by addInteraction / removeInteraction. */
  didMove(view: HTMLElement | null) {
    if (view === null) this.dismissMenu();
    this.view = view;
  }

  /**
   * presentEditMenu(with:) — shows the delegate's menu (or `suggestedActions`) at the configuration's source point.
   * `suggestedActions` are the standard actions the view offers (UITextView passes Cut, Copy, Paste, Select All).
   */
  presentEditMenu(configuration: UIEditMenuConfiguration, suggestedActions: UIMenuElement[] = []) {
    const view = this.view as InteractionHost | null;
    if (!view) return;
    this.dismissMenu();
    const menu = this.delegate?.menuFor?.(this, configuration, suggestedActions) ?? new UIMenu({ children: suggestedActions });
    if (!menu.children.length) return;
    this.delegate?.willPresentMenuFor?.(this, configuration);
    // A zero-size anchor at the source point, in the view's own coordinate space.
    const anchor = this.#anchor ?? document.createElement('span');
    anchor.setAttribute('aria-hidden', 'true');
    Object.assign(anchor.style, { position: 'absolute', width: '0', height: '0', pointerEvents: 'none',
      left: `${configuration.sourcePoint.x}px`, top: `${configuration.sourcePoint.y}px` });
    if (!anchor.isConnected) (view.shadowRoot ?? view).append(anchor);
    this.#anchor = anchor;
    const bar = barPresenter && usesEditMenuBar(configuration);
    const el = (bar ? barPresenter!(menu, anchor) : presentMenu(menu, anchor, { dimsSource: false })) ?? null;
    this.#menu = el;
    // Tell the delegate when the menu goes (the menu element leaves the document after its dismissal).
    if (el) {
      const watch = new MutationObserver(() => {
        if (el.isConnected) return;
        watch.disconnect();
        if (this.#menu === el) this.#menu = null;
        this.delegate?.willDismissMenuFor?.(this, configuration);
      });
      watch.observe(el.parentNode ?? document.body, { childList: true });
    }
  }

  /** dismissMenu() */
  dismissMenu() {
    const el = this.#menu as (HTMLElement & { dismiss?: () => void }) | null;
    el?.dismiss?.();
    this.#menu = null;
  }
}
