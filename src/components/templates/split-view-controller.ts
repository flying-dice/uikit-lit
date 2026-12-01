/**
 * <ui-split-view-controller> — UISplitViewController (UISplitViewController.h), column-style API.
 *
 * split-style: doubleColumn | tripleColumn   (UISplitViewController.style — `style` is the CSS attribute)
 * preferred-display-mode: automatic | secondaryOnly | oneBesideSecondary | oneOverSecondary |
 *   twoBesideSecondary | twoOverSecondary | twoDisplaceSecondary
 * preferred-split-behavior: automatic | tile | overlay | displace
 * primary-background-style: none | sidebar
 * preferred-primary-column-width, preferred-supplementary-column-width (points; win over the fractions),
 * preferred-primary-column-width-fraction, minimum-primary-column-width, maximum-primary-column-width, and the same three
 * for the supplementary column (the fraction is of the split view's width, then clamped to the minimum and maximum),
 * display-mode-button-visibility: automatic | never | always, primary-edge: leading | trailing
 *
 * Columns are children with slot="primary" | "supplementary" | "secondary" | "compact".
 * In compact width the split collapses: the `compact` column (or primary) is shown alone.
 * Events: willChangeToDisplayMode { displayMode }, didCollapse, didExpand.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define, isKind, uikitKind, type UIKitKind } from '../../foundation/view.js';
import { springEasing, systemTransitions } from '../../foundation/timing.js';
import { metric } from '../../tokens/metrics.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { UIViewController } from './view-controller.js';
import type { UINavigationController } from './navigation-controller.js';

export type UISplitViewControllerStyle = 'unspecified' | 'doubleColumn' | 'tripleColumn';
export type UISplitViewControllerDisplayMode =
  | 'automatic' | 'secondaryOnly' | 'oneBesideSecondary' | 'oneOverSecondary'
  | 'twoBesideSecondary' | 'twoOverSecondary' | 'twoDisplaceSecondary';
export type UISplitViewControllerSplitBehavior = 'automatic' | 'tile' | 'overlay' | 'displace';

export class UISplitViewController extends UIView {
  static [uikitKind]: UIKitKind = 'splitViewController';
  static override properties = {
    ...UIView.properties,
    splitStyle: { attribute: 'split-style' },
    preferredDisplayMode: { attribute: 'preferred-display-mode' },
    preferredSplitBehavior: { attribute: 'preferred-split-behavior' },
    primaryBackgroundStyle: { attribute: 'primary-background-style' },
    preferredPrimaryColumnWidth: { type: Number, attribute: 'preferred-primary-column-width' },
    preferredSupplementaryColumnWidth: { type: Number, attribute: 'preferred-supplementary-column-width' },
    preferredPrimaryColumnWidthFraction: { type: Number, attribute: 'preferred-primary-column-width-fraction' },
    minimumPrimaryColumnWidth: { type: Number, attribute: 'minimum-primary-column-width' },
    maximumPrimaryColumnWidth: { type: Number, attribute: 'maximum-primary-column-width' },
    preferredSupplementaryColumnWidthFraction: { type: Number, attribute: 'preferred-supplementary-column-width-fraction' },
    minimumSupplementaryColumnWidth: { type: Number, attribute: 'minimum-supplementary-column-width' },
    maximumSupplementaryColumnWidth: { type: Number, attribute: 'maximum-supplementary-column-width' },
    displayModeButtonVisibility: { attribute: 'display-mode-button-visibility' },
    primaryEdge: { attribute: 'primary-edge' },
    presentsWithGesture: { type: Boolean, attribute: 'presents-with-gesture', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    displayMode: { state: true },
  };
  splitStyle: UISplitViewControllerStyle = 'doubleColumn';
  preferredDisplayMode: UISplitViewControllerDisplayMode = 'automatic';
  preferredSplitBehavior: UISplitViewControllerSplitBehavior = 'automatic';
  primaryBackgroundStyle: 'none' | 'sidebar' = 'sidebar';
  preferredPrimaryColumnWidth: number | null = null;
  preferredSupplementaryColumnWidth: number | null = null;
  /** UISplitViewController.preferredPrimaryColumnWidthFraction (null: automaticDimension). */
  preferredPrimaryColumnWidthFraction: number | null = null;
  /** UISplitViewController.minimumPrimaryColumnWidth / maximumPrimaryColumnWidth (null: automaticDimension). */
  minimumPrimaryColumnWidth: number | null = null;
  maximumPrimaryColumnWidth: number | null = null;
  /** UISplitViewController.preferredSupplementaryColumnWidthFraction (null: automaticDimension). */
  preferredSupplementaryColumnWidthFraction: number | null = null;
  /** UISplitViewController.minimumSupplementaryColumnWidth / maximumSupplementaryColumnWidth (null: automaticDimension). */
  minimumSupplementaryColumnWidth: number | null = null;
  maximumSupplementaryColumnWidth: number | null = null;
  #width = 0;
  #ro?: ResizeObserver;

  /**
   * A column's width: the preferred width in points when set, else the fraction of the split view's width, else the
   * system's; then clamped to the minimum and maximum (UISplitViewController.primaryColumnWidth et al.).
   */
  #columnWidth(preferred: number | null, fraction: number | null, min: number | null, max: number | null, system: number): number {
    let w = preferred ?? (fraction !== null && this.#width > 0 ? fraction * this.#width : system);
    if (min !== null) w = Math.max(w, min);
    if (max !== null) w = Math.min(w, max);
    return Math.round(w * 2) / 2;
  }
  /** UISplitViewController.primaryColumnWidth: the primary column's current width. */
  get primaryColumnWidth(): number {
    return this.#columnWidth(this.preferredPrimaryColumnWidth, this.preferredPrimaryColumnWidthFraction, this.minimumPrimaryColumnWidth,
      this.maximumPrimaryColumnWidth, metric('sidebarWidth', this.traitCollection.metricIdiom));
  }
  /** UISplitViewController.supplementaryColumnWidth: the supplementary column's current width. */
  get supplementaryColumnWidth(): number {
    // probe (13" iPad, twoBesideSecondary): primary 320, supplementary 375
    return this.#columnWidth(this.preferredSupplementaryColumnWidth, this.preferredSupplementaryColumnWidthFraction,
      this.minimumSupplementaryColumnWidth, this.maximumSupplementaryColumnWidth, 375);
  }
  displayModeButtonVisibility: 'automatic' | 'never' | 'always' = 'automatic';
  primaryEdge: 'leading' | 'trailing' = 'leading';
  presentsWithGesture = true;
  /** Current UISplitViewController.displayMode */
  displayMode: UISplitViewControllerDisplayMode = 'automatic';

  get isCollapsed() { return this.traitCollection.horizontalSizeClass === 'compact'; }

  /** UISplitViewController.splitBehavior resolved for .automatic (tile in landscape on large iPads). */
  get splitBehavior(): Exclude<UISplitViewControllerSplitBehavior, 'automatic'> {
    if (this.preferredSplitBehavior !== 'automatic') return this.preferredSplitBehavior;
    const w = this.getBoundingClientRect().width || 1024;
    return w >= 1000 ? 'tile' : this.splitStyle === 'tripleColumn' ? 'displace' : 'overlay';
  }

  private resolvedDisplayMode(): UISplitViewControllerDisplayMode {
    if (this.displayMode !== 'automatic') return this.displayMode;
    if (this.preferredDisplayMode !== 'automatic') return this.preferredDisplayMode;
    const behavior = this.splitBehavior;
    if (this.splitStyle === 'tripleColumn') return behavior === 'tile' ? 'twoBesideSecondary' : behavior === 'displace' ? 'twoDisplaceSecondary' : 'oneBesideSecondary';
    return behavior === 'tile' ? 'oneBesideSecondary' : 'secondaryOnly';
  }

  /** -[UISplitViewController showColumn:] */
  showColumn(column: 'primary' | 'supplementary' | 'secondary') {
    // The primary appears as the split behavior lays it out: beside the secondary (tile), over it (overlay), or pushing
    // it aside (displace).
    const triple = this.splitStyle === 'tripleColumn';
    const behavior = this.splitBehavior;
    const primary: UISplitViewControllerDisplayMode = triple
      ? (behavior === 'tile' ? 'twoBesideSecondary' : behavior === 'overlay' ? 'twoOverSecondary' : 'twoDisplaceSecondary')
      : (behavior === 'overlay' ? 'oneOverSecondary' : 'oneBesideSecondary');
    this.displayMode = column === 'secondary' ? 'secondaryOnly' : column === 'primary' ? primary : 'oneBesideSecondary';
    this.dispatchEvent(new CustomEvent('willChangeToDisplayMode', { bubbles: true, composed: true, detail: { displayMode: this.displayMode } }));
  }
  /**
   * -[UISplitViewController showDetailViewController:sender:]. Collapsed (compact width): pushes `vc` onto the
   * navigation controller in the compact or primary column. Expanded: replaces the secondary column's content (the
   * root of its navigation controller, if it has one).
   */
  showDetailViewController(vc: UIViewController, animated = true) {
    const nav = (slot: string) => ([...this.children].find((c) => isKind(c, 'navigationController') && c.slot === slot) as UINavigationController | undefined) ?? null;
    if (this.isCollapsed) {
      const stack = nav('compact') ?? nav('primary');
      if (stack) { void stack.pushViewController(vc, animated); return; }
    }
    const secondary = nav('secondary');
    if (secondary) { secondary.setViewControllers([vc]); return; }
    const old = this.querySelector(':scope > [slot=secondary]') as UIViewController | null;
    old?.viewWillDisappear?.(false);
    vc.viewWillAppear(false);
    old?.remove();
    vc.slot = 'secondary';
    this.append(vc);
    old?.viewDidDisappear?.(false);
    vc.viewDidAppear(false);
  }

  /** -[UISplitViewController hideColumn:] */
  hideColumn(column: 'primary' | 'supplementary') {
    this.displayMode = column === 'primary' && this.splitStyle === 'tripleColumn' ? 'oneBesideSecondary' : 'secondaryOnly';
    this.dispatchEvent(new CustomEvent('willChangeToDisplayMode', { bubbles: true, composed: true, detail: { displayMode: this.displayMode } }));
  }

  private toggle = () => {
    const mode = this.resolvedDisplayMode();
    // A triple-column split shows its primary in the two-column modes only (oneBesideSecondary is the supplementary).
    const primaryVisible = this.splitStyle === 'tripleColumn' ? mode.startsWith('two') : mode !== 'secondaryOnly';
    if (primaryVisible) this.hideColumn('primary');
    else this.showColumn('primary');
  };

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; height: 100%; overflow: hidden; }
    .col { position: absolute; top: 0; bottom: 0; overflow: hidden; }
    .sep { position: absolute; top: 0; bottom: 0; width: var(--ui-hairline); background: var(--ui-color-opaque-separator); z-index: 3; }
    .dim { position: absolute; inset: 0; background: rgba(0,0,0,0.1); z-index: 4; }
    .overlay { z-index: 5; box-shadow: 0 0 40px rgba(0,0,0,0.15); }
    ::slotted(*) { position: absolute !important; inset: 0; }
  `];

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('displayModeButtonTapped', (e) => { e.stopPropagation(); this.toggle(); });
    // Fractions are of the split view's own width: lay the columns out again when it changes.
    this.#ro ??= new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (Math.abs(w - this.#width) < 0.5) return;
      this.#width = w;
      if (this.preferredPrimaryColumnWidthFraction !== null || this.preferredSupplementaryColumnWidthFraction !== null) this.requestUpdate();
    });
    this.#ro.observe(this);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.#ro?.disconnect(); this.#ro = undefined; }

  protected override traitCollectionDidChange(previous: UITraitCollection) {
    if (previous.horizontalSizeClass !== this.traitCollection.horizontalSizeClass) {
      this.dispatchEvent(new CustomEvent(this.isCollapsed ? 'didCollapse' : 'didExpand', { bubbles: true, composed: true }));
    }
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    // probe (iPadOS 18): the displayModeButtonItem (sidebar.leading) sits in the leading bar of the first visible column —
    // the primary column while it shows, else the supplementary (triple column), else the secondary.
    const mode = this.resolvedDisplayMode();
    const want = this.displayModeButtonVisibility !== 'never' && !this.isCollapsed;
    const primaryVisible = this.splitStyle === 'tripleColumn' ? mode.startsWith('two') : mode !== 'secondaryOnly';
    const target = primaryVisible ? 'primary' : this.splitStyle === 'tripleColumn' && mode !== 'secondaryOnly' ? 'supplementary' : 'secondary';
    for (const slot of ['primary', 'supplementary', 'secondary']) {
      const el = this.querySelector(`:scope > [slot=${slot}]`) as (HTMLElement & { showsDisplayModeButton?: boolean }) | null;
      if (el && 'showsDisplayModeButton' in el) el.showsDisplayModeButton = want && slot === target;
    }
  }

  protected override render() {
    if (this.isCollapsed) {
      const hasCompact = !!this.querySelector(':scope > [slot=compact]');
      return html`<div class="col" style="left:0;right:0"><slot name=${hasCompact ? 'compact' : 'primary'}></slot></div>`;
    }
    const pw = this.primaryColumnWidth;
    const sw = this.supplementaryColumnWidth;
    const mode = this.resolvedDisplayMode();
    const triple = this.splitStyle === 'tripleColumn';
    const showPrimary = mode !== 'secondaryOnly' && !(triple && mode === 'oneBesideSecondary') && !(triple && mode === 'oneOverSecondary');
    const showSupp = triple && mode !== 'secondaryOnly';
    const overlay = mode === 'oneOverSecondary' || mode === 'twoOverSecondary';
    const displace = mode === 'twoDisplaceSecondary';
    const { easing, duration } = springEasing(systemTransitions.navigationPush);
    const t = `transform ${duration}ms ${easing}, left ${duration}ms ${easing}, right ${duration}ms ${easing}`;
    const sidebarBg = this.primaryBackgroundStyle === 'sidebar' ? 'var(--ui-color-secondary-system-background)' : 'var(--ui-color-system-background)';
    const primaryLeft = showPrimary ? 0 : -pw;
    // twoOverSecondary layers the primary and the supplementary side by side over the secondary.
    const suppLeft = showSupp ? (showPrimary && (!overlay || mode === 'twoOverSecondary') ? pw : 0) : -sw;
    // tile: secondary starts after visible columns; overlay: columns float above; displace: secondary keeps its width and is pushed aside.
    const secondaryLeft = overlay ? 0 : (showPrimary ? pw : 0) + (showSupp ? sw : 0);
    return html`
      <div class="col ${overlay ? 'overlay' : ''}" part="primary" style="left:${primaryLeft}px;width:${pw}px;background:${sidebarBg};transition:${t};z-index:${overlay ? 6 : 1}"><slot name="primary"></slot></div>
      ${triple ? html`<div class="col ${overlay && mode === 'twoOverSecondary' ? 'overlay' : ''}" part="supplementary" style="left:${suppLeft}px;width:${sw}px;transition:${t};z-index:${overlay ? 5 : 1}"><slot name="supplementary"></slot></div>` : nothing}
      <div class="col" part="secondary" style="left:${secondaryLeft}px;right:${displace ? -pw : 0}px;transition:${t}"><slot name="secondary"></slot></div>
      ${!overlay && showPrimary ? html`<div class="sep" style="left:${pw}px"></div>` : nothing}
      ${!overlay && showSupp ? html`<div class="sep" style="left:${suppLeft + sw}px"></div>` : nothing}
      ${overlay ? html`<div class="dim" @click=${() => this.hideColumn('primary')}></div>` : nothing}`;
  }
}
define('ui-split-view-controller', UISplitViewController);
declare global { interface HTMLElementTagNameMap { 'ui-split-view-controller': UISplitViewController } }
