/**
 * <ui-view-controller> — UIViewController + its UINavigationItem + toolbarItems.
 *
 * navigationItem: title, prompt, large-title-display-mode, back-button-title,
 *   back-button-display-mode, hides-back-button, item-style (navigator | browser | editor)
 * Light-DOM slots forwarded into the bars:
 *   slot="leading-items"  → navigationItem.leftBarButtonItems
 *   slot="trailing-items" → navigationItem.rightBarButtonItems
 *   slot="title-view"     → navigationItem.titleView
 *   slot="center-items"   → navigationItem.centerItemGroups
 *   slot="search"         → navigationItem.searchController's search bar (stacked)
 *   slot="toolbar-items"  → toolbarItems
 * Content scrolls under translucent bars with automatic content insets
 * (UIScrollView.contentInsetAdjustmentBehavior = .automatic) and drives the large-title
 * collapse and scroll-edge appearance, like UIKit.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import type { UINavigationItemLargeTitleDisplayMode, UINavigationItemBackButtonDisplayMode, UINavigationItemStyle } from '../organisms/navigation-bar.js';
import type { UINavigationController } from './navigation-controller.js';
import { UISheetPresentationController, UIPopoverPresentationController, presentController, dismissController, presentedController, presentingController, syncModality, type UIPresentable, type UIViewControllerPresentationStyle } from './presentation-controller.js';
import type { UISplitViewController } from './split-view-controller.js';
import type { UITabBarController } from './tab-bar-controller.js';
import '../organisms/navigation-bar.js';
import '../organisms/toolbar.js';
import '../molecules/bar-button-item.js';

export class UIViewController extends UIView {
  static override properties = {
    ...UIView.properties,
    title: {},
    prompt: {},
    largeTitleDisplayMode: { attribute: 'large-title-display-mode' },
    backButtonTitle: { attribute: 'back-button-title' },
    backButtonDisplayMode: { attribute: 'back-button-display-mode' },
    hidesBackButton: { type: Boolean, attribute: 'hides-back-button' },
    itemStyle: { attribute: 'item-style' },
    viewBackgroundColor: { attribute: 'view-background-color' },
    scrolls: { type: Boolean, converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    // Set by containers (navigationController / splitViewController / tabBarController):
    inNavigationController: { type: Boolean, attribute: 'in-navigation-controller' },
    resolvedBackTitle: { attribute: false },
    prefersLargeTitles: { attribute: false },
    isNavigationBarHidden: { attribute: false },
    isToolbarHidden: { attribute: false },
    showsDisplayModeButton: { attribute: false },
    contentOffsetY: { state: true },
  };
  override title = '';
  prompt: string | null = null;
  largeTitleDisplayMode: UINavigationItemLargeTitleDisplayMode = 'automatic';
  backButtonTitle: string | null = null;
  backButtonDisplayMode: UINavigationItemBackButtonDisplayMode = 'default';
  hidesBackButton = false;
  itemStyle: UINavigationItemStyle = 'navigator';
  viewBackgroundColor: string | null = null;
  scrolls = true;
  inNavigationController = false;
  resolvedBackTitle: string | null = null;
  prefersLargeTitles = false;
  isNavigationBarHidden = false;
  isToolbarHidden = true;
  showsDisplayModeButton = false;
  /** contentScrollView.contentOffset.y */
  contentOffsetY = 0;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: absolute; inset: 0; overflow: hidden; }
    .scroller { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    :host([scrolls=false]) .scroller { overflow: hidden; }
    .inset { min-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; }
    ::slotted(:not([slot])) { flex: none; }
    /* probe: the bar's origin is navigationBarTop (56.33 on iPhone 16 Pro — not the 62 pt safe-area inset); its background extends up behind the status bar */
    ui-navigation-bar { position: absolute; top: 0; left: 0; right: 0; padding-top: var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)); --ui-safe-area-top-bar: var(--ui-m-navigation-bar-top); }
    ui-toolbar { position: absolute; left: 0; right: 0; bottom: 0; }
    .bar-layer { transition: opacity 0.25s; }
  `];

  private didLoadView = false;

  /**
   * Called once, the first time the controller is connected (-[UIViewController viewDidLoad]). Subclasses build their
   * content here, e.g. with lit's `render(html`…`, this)` into the light DOM.
   */
  viewDidLoad(): void {}

  override connectedCallback() {
    super.connectedCallback();
    if (!this.didLoadView) { this.didLoadView = true; this.viewDidLoad(); }
  }

  /** -[UIViewController viewWillAppear:]: called by containers before the controller becomes visible. */
  viewWillAppear(_animated: boolean): void {}
  /** -[UIViewController viewDidAppear:]: called once the transition that showed the controller has finished. */
  viewDidAppear(_animated: boolean): void {}
  /** -[UIViewController viewWillDisappear:] */
  viewWillDisappear(_animated: boolean): void {}
  /** -[UIViewController viewDidDisappear:] */
  viewDidDisappear(_animated: boolean): void {}

  // ── Presentation (UIViewController.h) ──
  /** UIViewController.modalPresentationStyle */
  modalPresentationStyle: UIViewControllerPresentationStyle = 'automatic';
  /** UIViewController.sheetPresentationController: configure detents before presenting. */
  readonly sheetPresentationController = new UISheetPresentationController();
  /** UIViewController.popoverPresentationController: set sourceView before presenting with .popover. */
  readonly popoverPresentationController = new UIPopoverPresentationController();
  #modalInPresentation = false;
  /** UIViewController.isModalInPresentation: blocks interactive dismissal (the sheet reports didAttemptToDismiss). */
  get isModalInPresentation() { return this.#modalInPresentation; }
  set isModalInPresentation(v: boolean) { this.#modalInPresentation = v; syncModality(this); }
  /** -[UIViewController presentViewController:animated:completion:] */
  present(vc: UIPresentable, animated = true): Promise<void> { return presentController(this, vc, animated); }
  /** -[UIViewController dismissViewControllerAnimated:completion:] */
  dismiss(animated = true): Promise<void> { return dismissController(this, animated); }
  /** UIViewController.presentedViewController */
  get presentedViewController(): UIPresentable | null { return presentedController(this); }
  /** UIViewController.presentingViewController */
  get presentingViewController(): HTMLElement | null { return presentingController(this); }

  /** The nearest ancestor navigation controller (UIViewController.navigationController). */
  get navigationController(): UINavigationController | null { return this.closest('ui-navigation-controller'); }
  /** The nearest ancestor split view controller (UIViewController.splitViewController). */
  get splitViewController(): UISplitViewController | null { return this.closest('ui-split-view-controller'); }
  /** The nearest ancestor tab bar controller (UIViewController.tabBarController). */
  get tabBarController(): UITabBarController | null { return this.closest('ui-tab-bar-controller'); }

  get showsLargeTitle() {
    const m = this.largeTitleDisplayMode;
    return this.inNavigationController && !this.isNavigationBarHidden && (m === 'always' || (m === 'automatic' && this.prefersLargeTitles));
  }

  private onScroll = (e: Event) => { this.contentOffsetY = (e.target as HTMLElement).scrollTop; };

  /** The scroll container (UIViewController.contentScrollView). */
  get contentScrollView(): HTMLElement | null { return this.renderRoot.querySelector('.scroller'); }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.style.background = cssColor(this.viewBackgroundColor, 'var(--ui-color-system-background)');
  }

  protected override render() {
    const showBar = this.inNavigationController && !this.isNavigationBarHidden;
    const showToolbar = this.inNavigationController && !this.isToolbarHidden;
    const large = this.showsLargeTitle;
    const largeH = 52;
    const progress = large ? Math.min(1, Math.max(0, this.contentOffsetY / largeH)) : 0;
    const hasSearch = !!this.querySelector(':scope > [slot=search]');
    const top = showBar
      ? `calc(var(--ui-m-navigation-bar-top, var(--ui-safe-area-top, 0px)) + var(--ui-m-navigation-bar-height) + ${large ? 'var(--ui-m-navigation-bar-large-title-height)' : '0px'}${this.prompt ? ' + 30px' : ''})`
      : 'var(--ui-safe-area-top, 0px)';
    const bottom = showToolbar ? 'calc(var(--ui-m-toolbar-height) + var(--ui-safe-area-bottom, 0px))' : 'var(--ui-safe-area-bottom, 0px)';
    return html`
      <div class="scroller" part="content" @scroll=${this.onScroll}>
        <div class="inset" style="padding-top:${top};padding-bottom:${bottom}">
          ${hasSearch && showBar ? html`<slot name="search"></slot>` : nothing}
          <slot></slot>
        </div>
      </div>
      ${showBar ? html`<ui-navigation-bar class="bar-layer" part="navigation-bar" .title=${this.title} .prompt=${this.prompt}
          .backButtonTitle=${this.hidesBackButton ? null : this.resolvedBackTitle} .backButtonDisplayMode=${this.backButtonDisplayMode}
          .largeTitleDisplayMode=${this.largeTitleDisplayMode} .prefersLargeTitles=${this.prefersLargeTitles} item-style=${this.itemStyle}
          .collapseProgress=${progress} ?at-scroll-edge=${this.contentOffsetY <= 0} extends-into-safe-area>
          ${this.showsDisplayModeButton ? html`<ui-bar-button-item slot="leading" image="sidebar.leading"
              @primaryActionTriggered=${() => this.dispatchEvent(new CustomEvent('displayModeButtonTapped', { bubbles: true, composed: true }))}></ui-bar-button-item>` : nothing}
          <slot name="leading-items" slot="leading"></slot>
          <slot name="trailing-items" slot="trailing"></slot>
          <slot name="title-view" slot="title-view"><span>${this.title}</span></slot>
          <slot name="center-items" slot="center"></slot>
        </ui-navigation-bar>` : nothing}
      ${showToolbar ? html`<ui-toolbar class="bar-layer" part="toolbar" bar-position="bottom"><slot name="toolbar-items"></slot></ui-toolbar>` : nothing}`;
  }
}
define('ui-view-controller', UIViewController);
declare global { interface HTMLElementTagNameMap { 'ui-view-controller': UIViewController } }
