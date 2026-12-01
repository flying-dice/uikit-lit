/**
 * UIContextMenuInteraction: attaches a context menu to any view. A pointer's secondary click or a touch long press
 * (500 ms without moving) asks the delegate for a UIContextMenuConfiguration and presents it with `<ui-context-menu>`,
 * the same presentation collection-view cells use.
 *
 *   view.addInteraction(new UIContextMenuInteraction({
 *     configurationForMenuAtLocation: (interaction, location) => new UIContextMenuConfiguration({
 *       actionProvider: () => menu({ children: [action({ title: 'Copy', handler: copy })] }),
 *     }),
 *   }));
 */
import { closestComposed } from '../../foundation/view.js';
import type { CGPoint } from '../../foundation/geometry.js';
import { UIContextMenuConfiguration, type UIContextMenuInteractionCommitAnimator } from '../../foundation/menu.js';
import type { UIContextMenuView } from './context-menu.js';

export interface UIContextMenuInteractionDelegate {
  /** contextMenuInteraction(_:configurationForMenuAtLocation:) — null shows no menu. */
  configurationForMenuAtLocation(interaction: UIContextMenuInteraction, location: CGPoint): UIContextMenuConfiguration | null;
  /** contextMenuInteraction(_:willDisplayMenuFor:animator:) */
  willDisplayMenuFor?(interaction: UIContextMenuInteraction, configuration: UIContextMenuConfiguration): void;
  /** contextMenuInteraction(_:willEndFor:animator:) */
  willEndFor?(interaction: UIContextMenuInteraction, configuration: UIContextMenuConfiguration): void;
  /** contextMenuInteraction(_:willPerformPreviewActionForMenuWith:animator:) */
  willPerformPreviewActionForMenuWith?(interaction: UIContextMenuInteraction, configuration: UIContextMenuConfiguration, animator: UIContextMenuInteractionCommitAnimator): void;
}

const LONG_PRESS_MS = 500, LONG_PRESS_SLOP = 10;

export class UIContextMenuInteraction {
  /** UIInteraction.view */
  view: HTMLElement | null = null;
  #menu: UIContextMenuView | null = null;
  #config: UIContextMenuConfiguration | null = null;
  #cleanup: (() => void) | null = null;

  constructor(readonly delegate: UIContextMenuInteractionDelegate) {}

  /** UIInteraction.didMove(to:) */
  didMove(view: HTMLElement | null) {
    this.#cleanup?.(); this.#cleanup = null;
    if (!view) this.dismissMenu();
    this.view = view;
    if (!view) return;
    const onContext = (e: MouseEvent) => { if (this.presentMenu({ x: e.clientX, y: e.clientY })) e.preventDefault(); };
    let timer: ReturnType<typeof setTimeout> | null = null;
    const clear = () => { if (timer) clearTimeout(timer); timer = null; view.removeEventListener('pointermove', slop); };
    let origin = { x: 0, y: 0 };
    const slop = (e: PointerEvent) => { if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > LONG_PRESS_SLOP) clear(); };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      origin = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => { timer = null; this.presentMenu(origin); }, LONG_PRESS_MS);
      view.addEventListener('pointermove', slop);
    };
    view.addEventListener('contextmenu', onContext);
    view.addEventListener('pointerdown', onDown);
    view.addEventListener('pointerup', clear);
    view.addEventListener('pointercancel', clear);
    this.#cleanup = () => { clear(); view.removeEventListener('contextmenu', onContext); view.removeEventListener('pointerdown', onDown); view.removeEventListener('pointerup', clear); view.removeEventListener('pointercancel', clear); };
  }

  /** location(in:) — a client point in the interaction's view (points from its top-left). */
  location(inView: HTMLElement | null = this.view, client: CGPoint = { x: 0, y: 0 }): CGPoint {
    const r = inView?.getBoundingClientRect();
    return r ? { x: client.x - r.left, y: client.y - r.top } : client;
  }

  /** Asks the delegate for the configuration at a client point (the part of presentMenu that needs no DOM). */
  configuration(client: CGPoint): UIContextMenuConfiguration | null {
    return this.delegate.configurationForMenuAtLocation(this, this.location(this.view, client));
  }

  /** Presents the menu for a client point; false when the delegate gives none. */
  presentMenu(client: CGPoint): boolean {
    const view = this.view;
    if (!view || this.#menu) return false;
    const config = this.configuration(client);
    if (!config) return false;
    const menu = document.createElement('ui-context-menu') as UIContextMenuView;
    menu.configuration = config;
    menu.source = view;
    menu.onCommit = (animator) => this.delegate.willPerformPreviewActionForMenuWith?.(this, config, animator);
    menu.addEventListener('didDismiss', () => { this.#menu = null; this.#config = null; this.delegate.willEndFor?.(this, config); }, { once: true });
    this.#menu = menu; this.#config = config;
    this.delegate.willDisplayMenuFor?.(this, config);
    (closestComposed(view, 'ui-window') ?? document.body).append(menu);
    requestAnimationFrame(() => menu.present());
    return true;
  }

  /** dismissMenu() */
  dismissMenu() { (this.#menu as (UIContextMenuView & { dismiss?: () => void }) | null)?.dismiss?.(); }
  /** The configuration currently displayed, or null. */
  get displayedConfiguration() { return this.#config; }
}
