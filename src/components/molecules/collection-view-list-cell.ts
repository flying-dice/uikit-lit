/**
 * <ui-collection-view-list-cell> — UICollectionViewListCell (UICollectionViewListCell.h)
 *
 * Default content is a UIListContentView configured from the flattened attributes
 * (configuration, text, secondary-text, image …); slot your own content to replace it.
 * Background follows UIBackgroundConfiguration.listCell() for the enclosing list's
 * appearance; accessories follow UICellAccessory placement rules; the separator aligns to
 * the text's leading edge (UIListContentView.textLayoutGuide), as UIKit does.
 *
 * Events: `didHighlightItem`, `didSelectItem`, `didDeselectItem` (bubbling).
 */
import type { UIImage } from '../../foundation/image.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { ContextConsumer } from '@lit/context';
import { UIView, define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { listContext, defaultListEnvironment, cellBackgroundColor, type ListEnvironment } from './list-context.js';
import { parseAccessories, renderAccessory, isAccessoryVisible, accessoryDefaults, type UICellAccessory } from './cell-accessory.js';
import { behaviors } from '../shared.js';
import type { UIListContentConfigurationName } from './list-content-view.js';
import './list-content-view.js';
import { UIListContentConfiguration } from './list-content-configuration.js';
import type { UIBackgroundConfiguration } from './collection-view-cell.js';
import type { UISwipeActionsConfiguration, UIContextualAction } from './swipe-actions.js';
import { sysFont } from '../shared.js';
import '../atoms/image-view.js';
import { presentMenu } from '../../foundation/menu.js';

/** The swipe-action providers of a UICollectionLayoutListConfiguration. */
type SwipeProviders = {
  leadingSwipeActionsConfigurationProvider?: ((ip: never) => UISwipeActionsConfiguration | null) | null;
  trailingSwipeActionsConfigurationProvider?: ((ip: never) => UISwipeActionsConfiguration | null) | null;
};

export class UICollectionViewListCell extends UIView {
  static override properties = {
    ...UIView.properties,
    configuration: {},
    text: {},
    secondaryText: { attribute: 'secondary-text' },
    image: {},
    imageTintColor: { attribute: 'image-tint-color' },
    // contentConfiguration.textProperties / secondaryTextProperties
    textColor: { attribute: 'text-color' },
    secondaryTextColor: { attribute: 'secondary-text-color' },
    // contentConfiguration.imageProperties
    imageCornerRadius: { type: Number, attribute: 'image-corner-radius' },
    imageMaximumSize: { type: Number, attribute: 'image-maximum-size' },
    imageReservedWidth: { type: Number, attribute: 'image-reserved-width' },
    accessories: { converter: { fromAttribute: parseAccessories } },
    isSelected: { type: Boolean, attribute: 'selected', reflect: true },
    isHighlighted: { type: Boolean, attribute: 'highlighted', reflect: true },
    isExpanded: { type: Boolean, attribute: 'expanded', reflect: true },
    isEditing: { type: Boolean, attribute: 'editing' },
    isSelectable: { type: Boolean, attribute: 'selectable', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    indentationLevel: { type: Number, attribute: 'indentation-level' },
    indentationWidth: { type: Number, attribute: 'indentation-width' },
    separatorHidden: { type: Boolean, attribute: 'separator-hidden' },
    cellBackgroundColor: { attribute: 'cell-background-color' },
    env: { state: true },
    separatorInset: { state: true },
    swipeOffset: { state: true },
    swipeAnimating: { state: true },
  };

  configuration: UIListContentConfigurationName | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  image: string | UIImage | null = null;
  imageTintColor: string | UIColor | null = null;
  /** contentConfiguration.textProperties.color */
  textColor: string | UIColor | null = null;
  /** contentConfiguration.secondaryTextProperties.color */
  secondaryTextColor: string | UIColor | null = null;
  /** contentConfiguration.imageProperties.cornerRadius */
  imageCornerRadius = 0;
  /** contentConfiguration.imageProperties.maximumSize (square) */
  imageMaximumSize: number | null = null;
  /** contentConfiguration.imageProperties.reservedLayoutSize.width */
  imageReservedWidth: number | null = null;
  accessories: UICellAccessory[] = [];
  isSelected = false;
  isHighlighted = false;
  isExpanded = false;
  isEditing = false;
  isSelectable = true;
  indentationLevel = 0;
  /** UITableViewCell.indentationWidth default (10 pt, documented). */
  indentationWidth = 10;
  separatorHidden = false;
  /** backgroundConfiguration.backgroundColor override */
  cellBackgroundColor: string | UIColor | null = null;
  #backgroundConfiguration: UIBackgroundConfiguration | null = null;
  /**
   * UICollectionViewCell.backgroundConfiguration (a copy, like UIKit's value type). `.listCell()` follows the list's
   * appearance; `.clear()` and explicit colours replace it.
   */
  get backgroundConfiguration(): UIBackgroundConfiguration | null { return this.#backgroundConfiguration; }
  set backgroundConfiguration(c: UIBackgroundConfiguration | null) { this.#backgroundConfiguration = c?.copy() ?? null; this.requestUpdate(); }
  env: ListEnvironment = defaultListEnvironment;
  separatorInset = 0;
  /** Horizontal offset of the content while swiping: negative reveals trailing actions, positive leading ones. */
  swipeOffset = 0;
  swipeAnimating = false;
  private swipeConfig: UISwipeActionsConfiguration | null = null;
  private static readonly actionWidth = 74;

  constructor() {
    super();
    new ContextConsumer(this, { context: listContext, subscribe: true, callback: (e) => { this.env = e; } });
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('contextmenu', (e) => {
      if (this.requestContextMenu({ x: e.clientX, y: e.clientY })) e.preventDefault();
    });
    this.addEventListener('keydown', (e) => {
      // A text field (or other editable view) in the cell is the first responder: it keeps its keys, as in UIKit.
      const origin = e.composedPath()[0];
      if (origin instanceof HTMLElement && (origin.isContentEditable || origin.localName === 'input' || origin.localName === 'textarea' || origin.localName === 'select')) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.activate(); }
      // Outline rows: → expands, ← collapses (list keyboard navigation).
      else if (this.accessories.some((a) => a.type === 'outlineDisclosure') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault(); this.setExpanded((e.key === 'ArrowRight') !== this.traitCollection.isRTL);
      }
    });
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; outline: none; cursor: default; user-select: none; -webkit-user-select: none; }
    .slide { position: relative; isolation: isolate; z-index: 1; }
    /* Constraint-laid-out content (contentView subviews): the row box spans the cell's solved height. */
    :host([auto-layout]) .slide { height: 100%; }
    :host([auto-layout]) .row { height: 100%; box-sizing: border-box; }
    .bg { position: absolute; inset: 0; z-index: -1; transition: background-color 0.3s; }
    :host([swiping]) { overflow: hidden; }
    .swipe { position: absolute; top: 0; bottom: 0; z-index: 0; display: flex; overflow: hidden; }
    .swipe-trailing { inset-inline-end: 0; }
    .swipe-leading { inset-inline-start: 0; }
    .swipe-action { all: unset; flex: 1 1 0; min-width: 0; display: flex; align-items: center; justify-content: center; color: #fff;
      ${sysFont(15)}; white-space: nowrap; overflow: hidden; transition: flex-grow 0.2s; }
    :host([highlighted]) .bg { transition: none; }
    .row { display: flex; align-items: center; min-height: var(--ui-m-list-cell-min-height); padding-inline: var(--_margin) var(--ui-m-list-inset-grouped-inset); gap: 0; }
    .content { flex: 1; min-width: 0; display: flex; align-items: center; }
    .accessory { display: flex; align-items: center; flex: none; }
    .leading .accessory { margin-inline-end: 12px; }
    /* probe (backlog-editing): the selection circle is a 25.7 pt box 3.2 pt inside the margin, 7.1 pt before the content */
    .leading .accessory.multiselect { min-width: 25.7px; justify-content: center; margin-inline: -0.8px 14.8px; }
    /* XCUITest frames (pages-editing): the remove control is a 25.67 pt box 0.8 pt inside the margin, text starts 128 pt in at level 0 */
    .leading .accessory[data-accessory=delete] { min-width: 25.7px; justify-content: center; margin-inline: -0.8px 14.8px; }
    /* probe (backlog-editing): the reorder control sits in its own 40 pt region 8.5 pt after the content, behind a hairline, 12 pt from the edge */
    .reorder-region { align-self: stretch; flex: none; display: flex; align-items: center; justify-content: center; width: 40px; margin-inline-start: 8.5px; border-inline-start: var(--ui-hairline) solid var(--ui-color-separator); }
    .row.has-reorder { padding-inline-end: 12px; }
    /* XCUITest frames (iPad projects-list-editing): at regular width the reorder button ends 14.5 pt from the cell edge, 4 pt closer than at compact (18.5) */
    .row.has-reorder.regular { padding-inline-end: 8px; }
    .trailing { display: flex; align-items: center; gap: var(--ui-m-list-accessory-spacing); margin-inline-start: 8px; }
    /* Swift app (backlog, projects-list, recent): custom-view and label accessories sit 8 pt from the next accessory; the 7.166 token is the probe's detail-to-disclosure gap */
    .trailing .accessory:is([data-accessory="customView"], [data-accessory="label"]):not(:last-child) { margin-inline-end: calc(8px - var(--ui-m-list-accessory-spacing)); }
    .leading { display: flex; align-items: center; }
    .separator { position: absolute; bottom: 0; inset-inline-end: 0; height: var(--ui-hairline); background: var(--ui-color-separator); }
    :host(:last-child) .separator:not(.top) { display: none; }
    /* A plain list draws a separator above its first row too (UIKit's topSeparatorVisibility .automatic). */
    .separator.top { top: 0; bottom: auto; display: none; }
    :host([first-in-section]) .separator.top { display: block; }
    :host([sidebar]) { margin-inline: var(--ui-m-sidebar-cell-horizontal-inset); }
    /* probe: the selection pill spans the row inside the host's 16 pt inset (the .slide box), not a second inset */
    :host([sidebar]) .bg { inset: 0; border-radius: var(--ui-m-sidebar-cell-corner-radius); }
    :host([sidebar]) .bg.selected { box-shadow: 0 var(--ui-m-sidebar-selection-shadow-offset-y) var(--ui-m-sidebar-selection-shadow-radius) rgba(0,0,0,var(--_sel-shadow-opacity, 0.08)); }
    /* probe: glyph centred 22 pt in, text at 46 pt */
    :host([sidebar]) .row { min-height: var(--ui-m-sidebar-cell-min-height); padding-inline: calc(var(--ui-m-sidebar-image-center-x) - 12px) 8px; }
    :host([sidebar]) .separator { display: none; }
    :host(:focus-visible) .bg { outline: 3px solid color-mix(in srgb, var(--ui-tint) 50%, transparent); outline-offset: -3px; }
  `];

  #contentConfiguration: UIListContentConfiguration | null = null;
  /** -[UICollectionViewListCell defaultContentConfiguration]: the list's default cell style, ready to fill in. */
  defaultContentConfiguration(): UIListContentConfiguration {
    return this.isSidebar ? UIListContentConfiguration.sidebarCell() : UIListContentConfiguration.cell();
  }
  /** UICollectionViewCell.contentConfiguration (stored as a copy, like UIKit's value types). */
  get contentConfiguration(): UIListContentConfiguration | null { return this.#contentConfiguration; }
  set contentConfiguration(c: UIListContentConfiguration | null) { this.#contentConfiguration = c ? c.copy() : null; this.requestUpdate(); }

  private get isSidebar() { return this.env.appearance === 'sidebar' || this.env.appearance === 'sidebarPlain'; }
  private get editing() { return this.isEditing || this.env.isEditing; }

  /** A header or footer view from a supplementary registration (slotted into its section's header / footer). */
  get isSupplementary() { return this.slot === 'header' || this.slot === 'footer'; }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 || this.isSupplementary) return;
    const path = e.composedPath() as HTMLElement[];
    if (path.some((el) => el instanceof HTMLElement && el.classList?.contains('swipe-action'))) return;
    // Accessories with their own action (an outline chevron, a detail button) don't select the row.
    if (path.some((el) => el instanceof HTMLElement && el.hasAttribute?.('data-action'))) return;
    if (path.some((el) => el instanceof HTMLElement && (el.tagName === 'UI-SWITCH' || el.tagName === 'UI-BUTTON' || el.tagName === 'INPUT'))) return;
    const selectable = this.isSelectable && !this.swipeOffset;
    if (selectable) {
      this.isHighlighted = true;
      this.dispatchEvent(new CustomEvent('didHighlightItem', { bubbles: true, composed: true }));
    }
    const startX = e.clientX, startY = e.clientY, startOffset = this.swipeOffset;
    let swiping = false;
    let longPressed = false;
    const list = this.closest('ui-collection-view') as (HTMLElement & { canBeginDrag?(c: HTMLElement): boolean; beginDrag?(c: HTMLElement, e: PointerEvent): boolean }) | null;
    const draggable = !!list?.canBeginDrag?.(this);
    const mouse = e.pointerType === 'mouse';
    let lifted = false;
    // Long press: lifts a draggable cell (move to drag, release for the menu), otherwise opens the context menu.
    const press = setTimeout(() => {
      if (swiping || startOffset) return;
      if (draggable && !mouse) { lifted = true; this.isHighlighted = false; return; }
      if (this.requestContextMenu({ x: startX, y: startY })) { longPressed = true; this.isHighlighted = false; cleanup(); }
    }, 500);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) clearTimeout(press);
      if (draggable && (mouse || lifted) && !swiping && Math.hypot(dx, dy) > 6) {
        cleanup();
        this.isHighlighted = false;
        if (list?.beginDrag?.(this, e)) { longPressed = true; return; }
      }
      if (!swiping && !(mouse && draggable) && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2 && this.beginSwipe(startOffset + dx)) {
        swiping = true;
        this.isHighlighted = false;
      }
      if (swiping) { this.swipeOffset = this.clampSwipe(startOffset + dx); return; }
      if (Math.abs(dy) > 10 || Math.abs(dx) > 10) cancel();
    };
    const cancel = () => { this.isHighlighted = false; cleanup(); };
    const up = () => {
      const was = this.isHighlighted;
      this.isHighlighted = false;
      cleanup();
      if (longPressed) return;
      if (lifted) { this.requestContextMenu({ x: startX, y: startY }); return; }
      if (swiping) this.endSwipe();
      else if (startOffset) this.closeSwipe();
      else if (was) this.activate();
    };
    const cleanup = () => { clearTimeout(press); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  /** UICollectionViewListCell.contentView: custom subviews go here (the cell's own light DOM). */
  get contentView(): UIView { return this; }

  /** contentView.layoutMargins for constraints: the row's leading / trailing padding and the list cell's vertical margin. */
  override autoLayoutMargins() {
    const row = this.shadowRoot?.querySelector('.row') as HTMLElement | null;
    const cs = row ? getComputedStyle(row) : null;
    // contentView's vertical layout margins are 8 pt (the 11 pt list-content margin is UIListContentConfiguration's own):
    // the Swift TextFieldCell (a ≥ 28 pt field pinned to the margins) is 44 pt with its separator, ProjectSummaryCell 76.7 pt.
    const vertical = 8;
    // The accessories sit outside contentView: its constraints end where the leading / trailing accessories begin.
    const width = (sel: string) => { const e = this.shadowRoot?.querySelector(sel) as HTMLElement | null; return e ? e.getBoundingClientRect().width / (this.getBoundingClientRect().width / (this.offsetWidth || 1) || 1) : 0; };
    // probe (backlog-quick-add): contentView ends one accessory-spacing before the first trailing accessory
    // (a detail button's 26 pt box sits 1.17 pt inside the 20 pt padding of UIKit's 25.67 pt image, 7.17 pt past the field: 52 pt from the edge, 6 pt of gap here)
    const gap = (sel: string) => { const e = this.shadowRoot?.querySelector(sel) as HTMLElement | null; return e ? (parseFloat(getComputedStyle(e).marginInlineStart) || 0) - (e.querySelector('.accessory')?.getAttribute('data-accessory') === 'detail' ? 2 : 0) : 0; };
    const inset = (a: number, b: number) => (cs ? a || b : b);
    return { top: vertical, leading: inset(parseFloat(cs?.paddingInlineStart ?? ''), 16) + width('.leading'),
      bottom: vertical, trailing: inset(parseFloat(cs?.paddingInlineEnd ?? ''), 16) + width('.trailing') + gap('.trailing') };
  }

  /** Asks the containing collection view to show this cell's context menu. */
  private requestContextMenu(point: { x: number; y: number }): boolean {
    if (this.editing) return false;
    const list = this.closest('ui-collection-view') as (HTMLElement & { presentContextMenu?(c: HTMLElement, p: { x: number; y: number }): boolean }) | null;
    return list?.presentContextMenu?.(this, point) ?? false;
  }

  // ── Swipe actions (UICollectionLayoutListConfiguration leading/trailing swipe-actions providers) ──

  private get rtlSign() { return this.traitCollection.isRTL ? -1 : 1; }

  /** Asks the list for the configuration on the side being revealed. Returns false when there is none. */
  private beginSwipe(offset: number): boolean {
    if (this.editing) return false;
    const list = this.closest('ui-collection-view') as (HTMLElement & {
      indexPathForCell(c: HTMLElement): unknown;
      collectionViewLayout: { listConfiguration: SwipeProviders | null } | null;
    }) | null;
    // The section's own configuration (from a section provider), else the list layout's.
    const sectionConfig = (this.closest('ui-list-section') as (HTMLElement & { listConfiguration?: SwipeProviders | null }) | null)?.listConfiguration;
    const cfg = sectionConfig ?? list?.collectionViewLayout?.listConfiguration;
    const indexPath = list?.indexPathForCell(this);
    if (!cfg || !indexPath) return false;
    const trailing = offset * this.rtlSign < 0;
    const provider = trailing ? cfg.trailingSwipeActionsConfigurationProvider : cfg.leadingSwipeActionsConfigurationProvider;
    const config = provider?.(indexPath as never) ?? null;
    if (!config?.actions.length) return false;
    this.swipeConfig = config;
    this.swipeAnimating = false;
    this.toggleAttribute('swiping', true);
    return true;
  }

  private get revealWidth() { return (this.swipeConfig?.actions.length ?? 0) * UICollectionViewListCell.actionWidth; }

  private clampSwipe(offset: number): number {
    const width = this.getBoundingClientRect().width;
    const max = this.swipeConfig?.performsFirstActionWithFullSwipe ? width : this.revealWidth * 1.15;
    const sign = Math.sign(this.swipeOffset || offset);
    return sign * Math.min(Math.abs(offset), max);
  }

  private endSwipe() {
    const width = this.getBoundingClientRect().width;
    const amount = Math.abs(this.swipeOffset);
    const sign = Math.sign(this.swipeOffset);
    this.swipeAnimating = true;
    if (this.swipeConfig?.performsFirstActionWithFullSwipe && amount > width * 0.6) {
      this.swipeOffset = sign * width;
      this.perform(this.swipeConfig.actions[0]);
    } else if (amount > this.revealWidth / 2) {
      this.swipeOffset = sign * this.revealWidth;
      window.addEventListener('pointerdown', this.closeOnOutsidePointer, true);
    } else this.closeSwipe();
  }

  private closeOnOutsidePointer = (e: PointerEvent) => {
    if ((e.composedPath() as Element[]).some((el) => el instanceof HTMLElement && el.classList?.contains('swipe-action'))) return;
    this.closeSwipe();
  };

  /** Hide the swipe actions (UICollectionView resets swipe state after an action completes). */
  closeSwipe() {
    window.removeEventListener('pointerdown', this.closeOnOutsidePointer, true);
    this.swipeAnimating = true;
    this.swipeOffset = 0;
    setTimeout(() => { if (!this.swipeOffset) { this.swipeConfig = null; this.toggleAttribute('swiping', false); this.requestUpdate(); } }, 300);
  }

  private perform(action: UIContextualAction) {
    action.handler(action, this, () => this.closeSwipe());
  }

  /** The outline disclosure accessory's style resolves to .header (explicitly, or a header content configuration). */
  private get outlineIsHeaderStyle(): boolean {
    const outline = this.accessories.find((a) => a.type === 'outlineDisclosure');
    if (!outline) return false;
    if (outline.style === 'header') return true;
    if (outline.style === 'cell') return false;
    return /header/i.test(this.contentConfiguration?.style ?? this.configuration ?? '');
  }
  /** Expands or collapses (an outline row): a hierarchical data source updates its section snapshot. */
  private setExpanded(expanded: boolean) {
    if (expanded === this.isExpanded) return;
    this.isExpanded = expanded;
    this.dispatchEvent(new CustomEvent(expanded ? 'didExpandItem' : 'didCollapseItem', { bubbles: true, composed: true }));
  }

  /** An outline chevron toggles expansion when tapped (unless the app gave it its own actionHandler). */
  private withOutlineToggle(a: UICellAccessory): UICellAccessory {
    return a.type === 'outlineDisclosure' && !a.actionHandler ? { ...a, actionHandler: () => this.setExpanded(!this.isExpanded) } : a;
  }

  /**
   * Compact width (XCUIElement frames, iPhone): the pull-down hangs off the whole row like regular width, but its trailing
   * edge sits 4 pt inside the row's and it starts 0.35 pt below the row's bottom edge.
   */
  private compactMenuFrame() {
    const r = this.getBoundingClientRect();
    const rtl = getComputedStyle(this).direction === 'rtl';
    const w = 250;
    return { left: rtl ? r.left + 4 : r.right - 4 - w, top: r.bottom + 0.35, width: w };
  }

  private activate() {
    if (!this.isSelectable) return;
    // UICellAccessory.popUpMenu: the cell acts as a pop-up button, showing the menu from the accessory.
    const popUp = this.editing ? undefined : this.accessories.find((a) => a.type === 'popUpMenu' && a.menu && !a.isHidden && (a.displayed ?? 'always') !== 'whenEditing');
    if (popUp?.menu) {
      const anchor = this.shadowRoot?.querySelector('[data-accessory=popUpMenu]') as HTMLElement | null;
      // Regular width (iPad): the pull-down hangs off the whole row, trailing edges flush, 1 pt below it (XCUIElement frames).
      const regular = this.traitCollection.horizontalSizeClass === 'regular';
      const menuEl = regular
        ? presentMenu(popUp.menu, this, { preferredEdge: 'auto', alignment: 'trailing', spacing: 1 })
        : presentMenu(popUp.menu, this, { preferredEdge: 'auto', alignment: 'trailing', spacing: 0.35, frame: this.compactMenuFrame() });
      menuEl?.addEventListener('menuActionTriggered', () => {
        this.requestUpdate();
        popUp.selectedElementDidChangeHandler?.(popUp.menu!);
      });
      return;
    }
    // Header-style outline rows toggle when tapped (and don't select); cell-style rows select, and their chevron toggles.
    if (this.outlineIsHeaderStyle) { this.setExpanded(!this.isExpanded); return; }
    this.isSelected = this.editing ? !this.isSelected : true;
    this.dispatchEvent(new CustomEvent(this.isSelected ? 'didSelectItem' : 'didDeselectItem', { bubbles: true, composed: true, detail: { cell: this } }));
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.toggleAttribute('sidebar', this.isSidebar);
    if (this.isSupplementary) {
      if (!this.accessibilityTraits.includes('header')) this.removeAttribute('role');
      this.tabIndex = -1;
      return;
    }
    this.setAttribute('role', 'listitem');
    if (!this.hasAttribute('tabindex')) this.tabIndex = this.isSelectable ? 0 : -1;
    requestAnimationFrame(() => this.measureSeparator());
  }

  /** Align separator with the text layout guide of the content view. */
  private measureSeparator() {
    const content = this.renderRoot.querySelector('ui-list-content-view');
    const text = content?.shadowRoot?.querySelector('.text') as HTMLElement | null;
    const host = this.getBoundingClientRect();
    let inset: number;
    if (text) {
      const r = text.getBoundingClientRect();
      inset = getComputedStyle(this).direction === 'rtl' ? host.right - r.right : r.left - host.left;
    } else {
      inset = parseFloat(getComputedStyle(this).getPropertyValue('--ui-m-layout-margin-horizontal')) || 16;
    }
    if (Math.abs(inset - this.separatorInset) > 0.25) this.separatorInset = inset;
  }

  protected override render() {
    // As a section header or footer: just the content (UIBackgroundConfiguration.listHeader() is clear).
    if (this.isSupplementary) {
      return this.#contentConfiguration ? html`<ui-list-content-view part="content" .contentConfiguration=${this.#contentConfiguration}></ui-list-content-view>` : html`<slot></slot>`;
    }
    const sidebar = this.isSidebar;
    const editing = this.editing;
    const visible = this.accessories.filter((a) => isAccessoryVisible(a, editing));
    const leading = visible.filter((a) => (a.placement ?? accessoryDefaults[a.type].placement) === 'leading');
    // UICellAccessory.Placement.trailing()'s default position puts custom views at the start of the trailing
    // accessories, before the system ones (the Swift issue row reads "!!! AS 13:15 >" for [label, priority, avatar,
    // disclosure]); system accessories keep their order.
    const reorder = visible.find((a) => a.type === 'reorder');
    const trailing = visible.filter((a) => (a.placement ?? accessoryDefaults[a.type].placement) === 'trailing' && a.type !== 'reorder')
      .sort((a, b) => Number(b.type === 'customView') - Number(a.type === 'customView'));
    const sidebarSelected = sidebar && this.isSelected && !editing;
    const fg = sidebarSelected ? 'color-mix(in srgb, var(--ui-color-label) 80%, transparent)' : undefined;
    const b = this.#backgroundConfiguration;
    const listBackground = cellBackgroundColor(this.env.appearance);
    let bg = cssColor(this.cellBackgroundColor, b ? (b.adaptsToList ? listBackground : cssColor(b.backgroundColor, 'transparent')) : listBackground);
    // probe (iPadOS 18): an unfocused sidebar selection is a raised systemBackground pill, not a tint fill
    if (sidebarSelected) bg = this.traitCollection.isDark ? 'var(--ui-color-tertiary-system-background)' : 'var(--ui-color-system-background)';
    // A selected cell keeps the selection background while editing too (multiple selection: systemGray4, as on iOS 18).
    else if (this.isHighlighted || this.isSelected) bg = behaviors.cellHighlightColor;
    const state = { selected: this.isSelected, expanded: this.isExpanded, foreground: fg };
    const indent = this.indentationLevel * this.indentationWidth;
    // probe: list cells inset their content by the list's layout margin (same value as the inset-grouped inset)
    const margin = `calc(var(--ui-m-list-inset-grouped-inset) + ${indent}px)`;
    const cfg = this.#contentConfiguration;
    const hasContent = cfg != null || this.text != null || this.image != null || this.secondaryText != null;
    const swipeTransition = this.swipeAnimating ? 'transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
    return html`${this.renderSwipeActions(swipeTransition)}
      <div class="slide" style="transform:translateX(${this.swipeOffset}px);transition:${swipeTransition}">
      <div class="bg ${sidebarSelected ? 'selected' : ''}" part="background" style="background:${bg}"></div>
      <div class="row ${reorder ? 'has-reorder' : ''} ${this.traitCollection.horizontalSizeClass === 'regular' ? 'regular' : ''}" style="--_margin:${margin}">
        <span class="leading">${leading.map((a) => renderAccessory(this.withOutlineToggle(a), state))}</span>
        <span class="content" part="content">${cfg
          ? html`<ui-list-content-view .contentConfiguration=${cfg} ?selected-foreground=${sidebarSelected}></ui-list-content-view>`
          : hasContent
          ? html`<ui-list-content-view .configuration=${this.configuration ?? (sidebar ? 'sidebarCell' : 'cell')} .text=${this.text}
              .secondaryText=${this.secondaryText} .image=${this.image} .imageTintColor=${this.imageTintColor} .imageCornerRadius=${this.imageCornerRadius}
              .textColor=${this.textColor} .secondaryTextColor=${this.secondaryTextColor}
              .imageMaximumSize=${this.imageMaximumSize} .imageReservedWidth=${this.imageReservedWidth} ?selected-foreground=${sidebarSelected}></ui-list-content-view>`
          : nothing}<slot></slot></span>
        ${trailing.length ? html`<span class="trailing">${trailing.map((a) => renderAccessory(this.withOutlineToggle(a), state))}</span>` : nothing}
        ${reorder ? html`<span class="reorder-region">${renderAccessory(reorder, state)}</span>` : nothing}
        <slot name="accessory"></slot>
      </div>
      ${this.env.showsSeparators && !this.separatorHidden ? html`<div class="separator" part="separator" style="inset-inline-start:${this.separatorInset}px"></div>` : nothing}
      ${this.env.showsSeparators && !this.separatorHidden && this.env.appearance === 'plain'
        ? html`<div class="separator top" part="top-separator" style="inset-inline-start:${this.separatorInset}px"></div>` : nothing}
      </div>`;
  }

  /** The revealed buttons: each grows with the swipe; a full swipe gives everything to the first action. */
  private renderSwipeActions(transition: string) {
    const cfg = this.swipeConfig;
    if (!cfg || !this.swipeOffset) return nothing;
    const trailing = this.swipeOffset * this.rtlSign < 0;
    const width = Math.abs(this.swipeOffset);
    const full = cfg.performsFirstActionWithFullSwipe && width > this.revealWidth * 1.15;
    // Trailing actions are laid out from the edge inward: actions[0] is outermost.
    const ordered = trailing ? [...cfg.actions].reverse() : cfg.actions;
    return html`<div class="swipe ${trailing ? 'swipe-trailing' : 'swipe-leading'}" style="width:${width}px;transition:${transition === 'none' ? 'none' : transition.replace('transform', 'width')}">
      ${ordered.map((a) => {
        const first = a === cfg.actions[0];
        const grow = full ? (first ? 1 : 0) : 1;
        const bg = cssColor(a.backgroundColor, a.style === 'destructive' ? 'var(--ui-color-system-red)' : 'var(--ui-color-system-gray)');
        return html`<button class="swipe-action" style="flex-grow:${grow};background:${bg}" aria-label=${a.title ?? ''}
            @click=${(e: Event) => { e.stopPropagation(); this.perform(a); }}>
          ${a.image ? html`<ui-image-view .image=${a.image} point-size="20" tint-color="#fff"></ui-image-view>` : html`<span>${a.title}</span>`}</button>`;
      })}</div>`;
  }
}
define('ui-collection-view-list-cell', UICollectionViewListCell);
declare global { interface HTMLElementTagNameMap { 'ui-collection-view-list-cell': UICollectionViewListCell } }
