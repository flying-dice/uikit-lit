/**
 * <ui-collection-view> — UICollectionView with
 * UICollectionViewCompositionalLayout.list(using: UICollectionLayoutListConfiguration)
 * <ui-list-section> — one NSCollectionLayoutSection of that list (header/footer supplementaries).
 *
 *   <ui-collection-view list-appearance="insetGrouped">
 *     <ui-list-section header="Network" footer="…">
 *       <ui-collection-view-list-cell text="Wi-Fi" accessories="label:Home disclosureIndicator"></…>
 *     </ui-list-section>
 *   </ui-collection-view>
 *
 * Header/footer content uses the UIListContentConfiguration UIKit picks for the appearance
 * (groupedHeader/groupedFooter, plainHeader/plainFooter, sidebarHeader), or
 * prominentInsetGroupedHeader / extraProminentInsetGroupedHeader via `header-style`.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { ContextConsumer, ContextProvider } from '@lit/context';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';
import { listInsetForWidth } from '../../tokens/metrics.js';
import { listContext, defaultListEnvironment, listBackgroundColor, cellBackgroundColor, type ListEnvironment, type UICollectionLayoutListAppearance } from '../molecules/list-context.js';
import '../molecules/list-content-view.js';
import '../molecules/collection-view-list-cell.js';
import type { UICollectionViewListCell } from '../molecules/collection-view-list-cell.js';

export class UICollectionView extends UIView {
  static override properties = {
    ...UIView.properties,
    listAppearance: { attribute: 'list-appearance' },
    showsSeparators: { type: Boolean, attribute: 'shows-separators', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    listBackgroundColor: { attribute: 'list-background-color' },
    isEditing: { type: Boolean, attribute: 'editing' },
    scrolls: { type: Boolean, converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    allowsMultipleSelection: { type: Boolean, attribute: 'allows-multiple-selection' },
  };
  listAppearance: UICollectionLayoutListAppearance = 'insetGrouped';
  showsSeparators = true;
  listBackgroundColor: string | null = null;
  isEditing = false;
  scrolls = true;
  /** UICollectionView.allowsMultipleSelection: when false (the default), selecting a cell deselects the others. */
  allowsMultipleSelection = false;

  /** Cells that belong to this collection view (not to one nested inside it). */
  get cells(): UICollectionViewListCell[] {
    return [...this.querySelectorAll<UICollectionViewListCell>('ui-collection-view-list-cell')].filter((c) => c.closest('ui-collection-view') === this);
  }
  /** UICollectionView.indexPathsForSelectedItems, as cells. */
  get selectedCells(): UICollectionViewListCell[] { return this.cells.filter((c) => c.isSelected); }
  /** -[UICollectionView deselectItemAtIndexPath:animated:] */
  deselectItem(cell: UICollectionViewListCell) { cell.isSelected = false; }

  private onSelect = (e: Event) => {
    const cell = (e as CustomEvent<{ cell?: UICollectionViewListCell }>).detail?.cell;
    if (!cell || cell.closest('ui-collection-view') !== this || this.allowsMultipleSelection || this.isEditing) return;
    for (const c of this.cells) if (c !== cell && c.isSelected) c.isSelected = false;
  };

  private listProvider = new ContextProvider(this, { context: listContext, initialValue: defaultListEnvironment });

  static override styles = [UIView.baseStyles, css`
    :host { display: block; overflow: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    :host([scrolls=false]) { overflow: visible; }
    .content { padding-bottom: var(--_bottom, 0); padding-top: var(--_top, 0); }
  `];

  private widthObserver?: ResizeObserver;
  private observedWidth = 0;

  override connectedCallback() {
    super.connectedCallback();
    this.addEventListener('didSelectItem', this.onSelect);
    this.widthObserver ??= new ResizeObserver(([entry]) => {
      this.observedWidth = entry.contentRect.width;
      this.applyWidthInset();
    });
    this.widthObserver.observe(this);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener('didSelectItem', this.onSelect);
    this.widthObserver?.disconnect();
  }

  /** The section inset tracks the list's own width (layout margins), not the window's. */
  private applyWidthInset() {
    if (!this.observedWidth) return;
    const inset = listInsetForWidth(this.traitCollection.metricIdiom, this.observedWidth);
    this.style.setProperty('--ui-m-list-inset-grouped-inset', `${inset}px`);
  }

  protected override layoutSubviews() {
    super.layoutSubviews();
    this.applyWidthInset();
  }

  /** -[UICollectionView setEditing:] (UICollectionView.isEditing, iOS 14) */
  setEditing(editing: boolean) { this.isEditing = editing; }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    this.listProvider.setValue({ appearance: this.listAppearance, showsSeparators: this.showsSeparators, isEditing: this.isEditing } satisfies ListEnvironment);
  }

  protected override render() {
    this.style.background = cssColor(this.listBackgroundColor, listBackgroundColor(this.listAppearance));
    this.setAttribute('role', 'list');
    const grouped = this.listAppearance === 'grouped' || this.listAppearance === 'insetGrouped';
    return html`<div class="content" part="content" style="--_top:${grouped ? '0px' : '0px'};--_bottom:${grouped ? 'var(--ui-m-list-grouped-section-spacing)' : '0px'}"><slot></slot></div>`;
  }
}
define('ui-collection-view', UICollectionView);

export type ListHeaderStyle = 'automatic' | 'prominent' | 'extraProminent';

export class UIListSection extends UIView {
  static override properties = {
    ...UIView.properties,
    header: {},
    footer: {},
    headerStyle: { attribute: 'header-style' },
    headerMode: { attribute: 'header-mode' },
    collapsible: { type: Boolean },
    isExpanded: { type: Boolean, attribute: 'expanded', reflect: true },
    env: { state: true },
  };
  header: string | null = null;
  footer: string | null = null;
  headerStyle: ListHeaderStyle = 'automatic';
  /** UICollectionLayoutListConfiguration.HeaderMode */
  headerMode: 'none' | 'supplementary' | 'firstItemInSection' = 'supplementary';
  /** Sidebar sections with an outline disclosure header. */
  collapsible = false;
  isExpanded = true;
  env: ListEnvironment = defaultListEnvironment;
  private corners?: ContinuousCorners;

  constructor() {
    super();
    new ContextConsumer(this, { context: listContext, subscribe: true, callback: (e) => { this.env = e; } });
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; }
    .cells { position: relative; }
    :host([appearance=insetGrouped]) .cells { margin-inline: var(--ui-m-list-inset-grouped-inset); }
    :host([appearance=grouped]) .cells::before, :host([appearance=grouped]) .cells::after {
      content: ''; position: absolute; left: 0; right: 0; height: var(--ui-hairline); background: var(--ui-color-separator); z-index: 1; }
    :host([appearance=grouped]) .cells::before { top: 0; }
    :host([appearance=grouped]) .cells::after { bottom: 0; }
    .header, .footer { padding-inline: var(--ui-m-list-inset-grouped-inset); }
    :host([appearance=insetGrouped]) .header, :host([appearance=insetGrouped]) .footer { padding-inline: calc(var(--ui-m-list-inset-grouped-inset) * 2); }
    :host([appearance=insetGrouped]) .header.prominent { padding-inline: calc(var(--ui-m-list-inset-grouped-inset) + var(--ui-m-list-prominent-header-leading)); }
    :host([appearance=plain]) .header { position: sticky; top: 0; z-index: 2; background: var(--ui-color-system-background); }
    :host([appearance=plain]:first-of-type) { padding-top: var(--ui-m-list-plain-header-top-padding); }
    :host([appearance^=sidebar]) .header { padding-inline: calc(var(--ui-m-sidebar-cell-horizontal-inset) + var(--ui-m-sidebar-header-text-leading)) calc(var(--ui-m-sidebar-cell-horizontal-inset) + 12px); display: flex; align-items: center; cursor: default; }
    .chev { margin-inline-start: auto; transition: transform 0.25s; }
    .spacer { height: var(--ui-m-list-grouped-section-spacing); }
    :host(:not([expanded])) .cells { display: none; }
  `];

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('appearance', this.env.appearance);
    const cells = this.renderRoot.querySelector('.cells') as HTMLElement | null;
    if (cells && this.env.appearance === 'insetGrouped') {
      if (!this.corners) { this.corners = new ContinuousCorners(cells, 10, 'continuous'); this.corners.attach(); }
    } else if (this.corners) { this.corners.detach(); this.corners = undefined; if (cells) cells.style.clipPath = ''; }
  }

  private headerConfig() {
    const a = this.env.appearance;
    if (a === 'sidebar' || a === 'sidebarPlain') return 'sidebarHeader';
    if (a === 'insetGrouped' && this.headerStyle === 'prominent') return 'prominentInsetGroupedHeader';
    if (a === 'insetGrouped' && this.headerStyle === 'extraProminent') return 'extraProminentInsetGroupedHeader';
    if (a === 'plain') return 'plainHeader';
    return 'groupedHeader';
  }

  protected override render() {
    const a = this.env.appearance;
    const grouped = a === 'grouped' || a === 'insetGrouped';
    const hasHeaderSlot = !!this.querySelector(':scope > [slot=header]');
    const headerCfg = this.headerConfig();
    const prominent = headerCfg.startsWith('prominent') || headerCfg.startsWith('extra');
    const sidebar = a.startsWith('sidebar');
    const header = this.header && this.headerMode !== 'none'
      ? html`<div class="header ${prominent ? 'prominent' : ''}" part="header" role="heading"
            @click=${() => { if (this.collapsible) this.isExpanded = !this.isExpanded; }}>
          <ui-list-content-view configuration=${headerCfg} .text=${this.header}></ui-list-content-view>
          ${sidebar && this.collapsible ? html`<ui-image-view class="chev" image="chevron.forward" point-size="14" symbol-weight="semibold" tint-color="tint"
              style="transform:rotate(${this.isExpanded ? 90 : 0}deg)"></ui-image-view>` : nothing}</div>`
      : grouped && !hasHeaderSlot ? html`<div class="spacer"></div>` : nothing;
    const footer = this.footer
      ? html`<div class="footer" part="footer"><ui-list-content-view configuration=${grouped ? 'groupedFooter' : 'plainFooter'} .text=${this.footer}></ui-list-content-view></div>`
      : nothing;
    return html`<slot name="header">${header}</slot>
      <div class="cells" part="cells" style="background:${cellBackgroundColor(a)}" role="group"><slot></slot></div>
      <slot name="footer">${footer}</slot>`;
  }
}
define('ui-list-section', UIListSection);

declare global {
  interface HTMLElementTagNameMap { 'ui-collection-view': UICollectionView; 'ui-list-section': UIListSection }
}
