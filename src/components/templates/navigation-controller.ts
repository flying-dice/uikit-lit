/**
 * <ui-navigation-controller> — UINavigationController (UINavigationController.h)
 *
 * Child <ui-view-controller>s form the stack (last = topViewController).
 * prefers-large-titles (navigationBar.prefersLargeTitles), navigation-bar-hidden, toolbar-hidden.
 * pushViewController(vc, animated) / popViewController(animated) / popToRootViewController(animated)
 * / setViewControllers(vcs, animated). Back button and left-edge swipe pop.
 * Push/pop use UIKit's parallax: incoming content slides from the trailing edge, outgoing
 * moves 30% and dims, bars cross-fade (timing: systemTransitions.navigationPush).
 */
import type { CGSize } from '../../foundation/geometry.js';
import { html, css, type PropertyValues } from 'lit';
import { UIView, define, uikitKind, type UIKitKind } from '../../foundation/view.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import { UIViewController } from './view-controller.js';
import { UISheetPresentationController, UIPopoverPresentationController, presentController, dismissController, presentedController, presentingController, presentationControllerFor, syncModality, type UIPresentationController, type UIPresentable, type UIPresentableController, type UIViewControllerPresentationStyle } from './presentation-controller.js';

export class UINavigationController extends UIView {
  static [uikitKind]: UIKitKind = 'navigationController';
  static override properties = {
    ...UIView.properties,
    prefersLargeTitles: { type: Boolean, attribute: 'prefers-large-titles' },
    isNavigationBarHidden: { type: Boolean, attribute: 'navigation-bar-hidden' },
    isToolbarHidden: { type: Boolean, attribute: 'toolbar-hidden', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    showsDisplayModeButton: { attribute: false },
  };
  prefersLargeTitles = false;
  isNavigationBarHidden = false;
  isToolbarHidden = true;
  showsDisplayModeButton = false;
  private transitioning = false;
  private mo?: MutationObserver;
  /** @internal Set while presented: the presentation calls the appearance methods. */
  appearanceDrivenByPresentation = false;
  /** The controller that has received viewDidAppear (UIKit's appearance bookkeeping). */
  private appeared: UIViewController | null = null;

  get viewControllers(): UIViewController[] {
    return Array.from(this.children).filter((c): c is UIViewController => c instanceof UIViewController);
  }
  /** UINavigationController.viewControllers: assigning replaces the stack without animation (setViewControllers). */
  set viewControllers(vcs: UIViewController[]) { this.setViewControllers(vcs, false); }
  get topViewController(): UIViewController | null { return this.viewControllers.at(-1) ?? null; }

  /** UINavigationController(rootViewController:) */
  constructor(rootViewController?: UIViewController) {
    super();
    if (rootViewController) this.append(rootViewController);
  }

  /**
   * UINavigationController.navigationBar: the bar's settings shared by the stack (prefersLargeTitles). Each
   * controller draws its own bar from them.
   */
  readonly navigationBar = ((nav: UINavigationController) => ({
    get prefersLargeTitles() { return nav.prefersLargeTitles; },
    set prefersLargeTitles(v: boolean) { nav.prefersLargeTitles = v; },
  }))(this);

  #didLoadView = false;
  /** -[UIViewController viewDidLoad]: called once, the first time the navigation controller is connected. */
  viewDidLoad(): void {}

  // ── Presentation (UIViewController.h) ──
  /** UIViewController.modalPresentationStyle */
  modalPresentationStyle: UIViewControllerPresentationStyle = 'automatic';
  /** UIViewController.sheetPresentationController: configure detents before presenting. */
  readonly sheetPresentationController = new UISheetPresentationController();
  /** UIViewController.popoverPresentationController: set sourceView before presenting with .popover. */
  readonly popoverPresentationController = new UIPopoverPresentationController();
  /** UIViewController.preferredContentSize: the size a popover shows this stack at (0 = the default for that side). */
  preferredContentSize: CGSize = { width: 0, height: 0 };
  #modalInPresentation = false;
  /** UIViewController.isModalInPresentation: blocks interactive dismissal (the sheet reports didAttemptToDismiss). */
  get isModalInPresentation() { return this.#modalInPresentation; }
  set isModalInPresentation(v: boolean) { this.#modalInPresentation = v; syncModality(this); }
  /** -[UIViewController presentViewController:animated:completion:] */
  present(vc: UIPresentableController, animated = true): Promise<void> { return presentController(this, vc, animated); }
  /** -[UIViewController dismissViewControllerAnimated:completion:] */
  dismiss(animated = true): Promise<void> { return dismissController(this, animated); }
  /** UIViewController.presentedViewController */
  get presentedViewController(): UIPresentable | null { return presentedController(this); }
  /** UIViewController.presentingViewController */
  get presentingViewController(): UIView | null { return presentingController(this); }
  /** UIViewController.presentationController: the presentation's controller (its delegate hears dismiss attempts). */
  get presentationController(): UIPresentationController { return presentationControllerFor(this); }


  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; overflow: hidden; height: 100%; }
    ::slotted([view-controller]) { display: none; }
    ::slotted([view-controller][data-visible]) { display: block; }
  `];

  override connectedCallback() {
    this.toggleAttribute('navigation-controller', true);
    super.connectedCallback();
    if (!this.#didLoadView) { this.#didLoadView = true; this.viewDidLoad(); }
    this.mo = new MutationObserver(() => { if (!this.transitioning) this.configureChildren(); });
    this.mo.observe(this, { childList: true });
    this.addEventListener('backButtonTapped', this.onBack);
    this.addEventListener('pointerdown', this.onEdgeSwipe);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.mo?.disconnect(); }

  private onBack = (e: Event) => { e.stopPropagation(); this.popViewController(true); };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.configureChildren();
    // First appearance of the root controller, once the stack is on screen (a stack in an unselected tab appears
    // when its tab is selected: the tab bar controller forwards the appearance calls below; a presented stack appears
    // when its presentation transition ends, and the presentation calls them).
    const top = this.topViewController;
    if (!this.appeared && top && this.checkVisibility() && !this.appearanceDrivenByPresentation) { top.viewWillAppear(false); top.viewDidAppear(false); this.appeared = top; }
  }

  // Appearance forwarded from a container (a tab bar controller switching tabs), as UINavigationController forwards
  // its own appearance to its top view controller.
  viewWillAppear(animated: boolean) { const top = this.topViewController; if (top && top !== this.appeared) top.viewWillAppear(animated); }
  viewDidAppear(animated: boolean) { const top = this.topViewController; if (top && top !== this.appeared) { top.viewDidAppear(animated); this.appeared = top; } }
  viewWillDisappear(animated: boolean) { this.appeared?.viewWillDisappear(animated); }
  viewDidDisappear(animated: boolean) { const a = this.appeared; this.appeared = null; a?.viewDidDisappear(animated); }

  private configureChildren() {
    const vcs = this.viewControllers;
    vcs.forEach((vc, i) => {
      vc.inNavigationController = true;
      vc.prefersLargeTitles = this.prefersLargeTitles;
      vc.isNavigationBarHidden = this.isNavigationBarHidden;
      vc.isToolbarHidden = this.isToolbarHidden;
      const prev = vcs[i - 1];
      vc.resolvedBackTitle = prev ? (prev.backButtonTitle ?? (prev.title || 'Back')) : null;
      vc.showsDisplayModeButton = i === 0 && this.showsDisplayModeButton;
      if (!this.transitioning) vc.toggleAttribute('data-visible', i === vcs.length - 1);
    });
  }

  private animateTransition(el: HTMLElement, from: string, to: string, opts: { content?: boolean; dim?: [number, number] } = {}) {
    const { easing, duration } = springEasing(systemTransitions.navigationPush);
    const target = (opts.content ? el.shadowRoot?.querySelector('.scroller') : el) as HTMLElement | null;
    if (!target) return Promise.resolve();
    const a = target.animate([{ transform: from }, { transform: to }], { duration, easing, fill: 'none' });
    const bar = el.shadowRoot?.querySelectorAll('.bar-layer');
    bar?.forEach((b) => (b as HTMLElement).animate(opts.dim ? [{ opacity: opts.dim[0] }, { opacity: opts.dim[1] }] : [{ opacity: 1 }, { opacity: 1 }], { duration: duration * 0.6, easing: 'ease-out' }));
    return a.finished.catch(() => undefined);
  }

  /** -[UINavigationController pushViewController:animated:] */
  async pushViewController(vc: UIViewController, animated = true) {
    const from = this.topViewController;
    this.transitioning = true;
    this.appendChild(vc);
    vc.toggleAttribute('data-visible', true);
    this.transitioning = false;
    this.configureChildren();
    const anim = animated && !!from;
    from?.viewWillDisappear(anim);
    vc.viewWillAppear(anim);
    const finish = () => { from?.viewDidDisappear(anim); vc.viewDidAppear(anim); this.appeared = vc; };
    if (!anim) { from?.toggleAttribute('data-visible', false); finish(); return; }
    this.transitioning = true;
    from.toggleAttribute('data-visible', true);
    vc.style.zIndex = '2';
    const rtl = this.traitCollection.isRTL ? -1 : 1;
    await Promise.all([
      this.animateTransition(vc, `translateX(${100 * rtl}%)`, 'translateX(0)', { content: true, dim: [0, 1] }),
      this.animateTransition(from, 'translateX(0)', `translateX(${-30 * rtl}%)`, { content: true, dim: [1, 0] }),
    ]);
    vc.style.zIndex = '';
    from!.toggleAttribute('data-visible', false);
    this.transitioning = false;
    finish();
  }

  /** -[UINavigationController popViewControllerAnimated:] */
  async popViewController(animated = true): Promise<UIViewController | null> {
    const vcs = this.viewControllers;
    if (vcs.length < 2) return null;
    const top = vcs[vcs.length - 1];
    const below = vcs[vcs.length - 2];
    this.transitioning = true;
    below.toggleAttribute('data-visible', true);
    top.viewWillDisappear(animated);
    below.viewWillAppear(animated);
    if (animated) {
      top.style.zIndex = '2';
      const rtl = this.traitCollection.isRTL ? -1 : 1;
      await Promise.all([
        this.animateTransition(top, 'translateX(0)', `translateX(${100 * rtl}%)`, { content: true, dim: [1, 0] }),
        this.animateTransition(below, `translateX(${-30 * rtl}%)`, 'translateX(0)', { content: true, dim: [0, 1] }),
      ]);
    }
    top.remove();
    this.transitioning = false;
    this.configureChildren();
    top.viewDidDisappear(animated);
    below.viewDidAppear(animated);
    this.appeared = below;
    this.dispatchEvent(new CustomEvent('didShow', { bubbles: true, composed: true, detail: { viewController: below } }));
    return top;
  }

  /**
   * popToViewController(_:animated:) — pops the controllers above `viewController` (the top one animates out) and
   * returns them, or null when it isn't in the stack.
   */
  async popToViewController(viewController: UIViewController, animated = true): Promise<UIViewController[] | null> {
    const vcs = this.viewControllers;
    const index = vcs.indexOf(viewController);
    if (index < 0) return null;
    const popped = vcs.slice(index + 1);
    for (const vc of popped.slice(0, -1)) vc.remove();
    if (popped.length) await this.popViewController(animated);
    return popped;
  }

  /** -[UINavigationController popToRootViewControllerAnimated:] */
  async popToRootViewController(animated = true) {
    const vcs = this.viewControllers;
    for (const vc of vcs.slice(1, -1)) vc.remove();
    if (this.viewControllers.length > 1) await this.popViewController(animated);
  }

  /** setToolbarHidden(_:animated:) */
  setToolbarHidden(hidden: boolean, _animated = true) { this.isToolbarHidden = hidden; this.configureChildren(); }
  /** setNavigationBarHidden(_:animated:) */
  setNavigationBarHidden(hidden: boolean, _animated = true) { this.isNavigationBarHidden = hidden; this.configureChildren(); }

  /** -[UINavigationController setViewControllers:animated:] */
  setViewControllers(vcs: UIViewController[], _animated = false) {
    const old = this.topViewController;
    const next = vcs.at(-1) ?? null;
    if (old && old !== next) old.viewWillDisappear(false);
    this.transitioning = true;
    this.viewControllers.forEach((v) => v.remove());
    vcs.forEach((v) => this.appendChild(v));
    this.transitioning = false;
    this.configureChildren();
    if (old && old !== next) old.viewDidDisappear(false);
    if (next && next !== old) { next.viewWillAppear(false); next.viewDidAppear(false); }
    this.appeared = next;
  }

  /** UINavigationController.interactivePopGestureRecognizer: the left-edge swipe that pops (disable it while editing). */
  readonly interactivePopGestureRecognizer = { isEnabled: true };

  private onEdgeSwipe = (e: PointerEvent) => {
    if (!this.interactivePopGestureRecognizer.isEnabled) return;
    const r = this.getBoundingClientRect();
    const rtl = this.traitCollection.isRTL;
    const edge = rtl ? r.right - e.clientX : e.clientX - r.left;
    if (edge > 20 || this.viewControllers.length < 2 || this.transitioning) return;
    const top = this.viewControllers.at(-1)!;
    const below = this.viewControllers.at(-2)!;
    const topContent = top.shadowRoot?.querySelector('.scroller') as HTMLElement | null;
    const belowContent = below.shadowRoot?.querySelector('.scroller') as HTMLElement | null;
    if (!topContent || !belowContent) return;
    below.toggleAttribute('data-visible', true);
    top.style.zIndex = '2';
    const sign = rtl ? -1 : 1;
    const move = (ev: PointerEvent) => {
      const dx = Math.max(0, (ev.clientX - e.clientX) * sign);
      const p = Math.min(1, dx / r.width);
      topContent.style.transform = `translateX(${p * 100 * sign}%)`;
      belowContent.style.transform = `translateX(${(-30 + 30 * p) * sign}%)`;
    };
    const up = async (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      const p = Math.max(0, (ev.clientX - e.clientX) * sign) / r.width;
      topContent.style.transform = ''; belowContent.style.transform = '';
      top.style.zIndex = '';
      if (p > 0.5) await this.popViewController(false);
      else below.toggleAttribute('data-visible', false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  protected override render() { return html`<slot></slot>`; }
}
define('ui-navigation-controller', UINavigationController);
declare global { interface HTMLElementTagNameMap { 'ui-navigation-controller': UINavigationController } }
