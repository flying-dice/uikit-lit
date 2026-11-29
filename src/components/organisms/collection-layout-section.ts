/**
 * <ui-collection-layout-section> — lays out one compositional-layout section's cells (its children) from an
 * NSCollectionLayoutSection: a grid for horizontal groups, a column for vertical groups, or a horizontally scrolling
 * row of groups for orthogonal scrolling (with snap paging). Created by UICollectionViewDiffableDataSource.
 *
 * As in UIKit, an orthogonal section's horizontal contentInsets are part of its scrolling content (neighbouring groups
 * peek in at the edges), fractional widths are measured against the section's width minus its insets, items'
 * contentInsets inset each item inside its slot, and fractionalHeight groups take the collection view's height.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { NSCollectionLayoutSection, NSCollectionLayoutDimension, NSCollectionLayoutItem, NSCollectionLayoutVisibleItem, NSCollectionLayoutEnvironment } from './compositional-layout.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import '../../foundation/shape.js';

const px = (n: number) => `${n}px`;

/** A dimension as CSS, relative to the layout width (--_w) and the collection view's height (--_h). */
function length(d: NSCollectionLayoutDimension | undefined): string | null {
  if (!d) return null;
  switch (d.kind) {
    case 'absolute': return px(d.value);
    case 'fractionalWidth': return `calc(var(--_w) * ${d.value})`;
    case 'fractionalHeight': return `calc(var(--_h) * ${d.value})`;
    case 'estimated': return null;
  }
}

export class UICollectionLayoutSectionView extends UIView {
  static override properties = {
    ...UIView.properties,
    layoutSection: { attribute: false },
  };
  layoutSection: NSCollectionLayoutSection | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; box-sizing: border-box; container-type: inline-size; }
    .items { position: relative; box-sizing: border-box; }
    .items.grid { display: grid; align-items: stretch; }
    .items.column { display: flex; flex-direction: column; }
    .items.row { display: flex; flex-direction: row; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; overscroll-behavior-x: contain; }
    .items.row::-webkit-scrollbar { display: none; }
    .items.row.snap { scroll-snap-type: x mandatory; }
    .items.row ::slotted(*) { flex: none; scroll-snap-align: var(--_snap, start); }
    .decoration { position: absolute; z-index: 0; }
    ::slotted(*) { position: relative; z-index: 1; min-width: 0; box-sizing: border-box; }
  `];

  private get orthogonal() { return !!this.layoutSection && this.layoutSection.orthogonalScrollingBehavior !== 'none'; }

  /** contentInsetsReference: layout margins (16 / 20 pt), or a readable-content column (672 pt, scaled) within them. */
  private get edge(): string {
    const margin = 'var(--ui-m-layout-margin-horizontal, 16px)';
    const ref = this.layoutSection?.contentInsetsReference;
    return ref === 'layoutMargins' ? margin : ref === 'readableContent' ? `max(${margin}, (100% - var(--ui-readable-width, 672px)) / 2)` : '0px';
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const s = this.layoutSection;
    if (!s) return;
    const i = s.contentInsets;
    // Orthogonal sections keep their horizontal insets inside the scrolling row.
    this.style.padding = this.orthogonal ? `${px(i.top)} 0 ${px(i.bottom)}`
      : `${px(i.top)} calc(${this.edge} + ${px(i.trailing)}) ${px(i.bottom)} calc(${this.edge} + ${px(i.leading)})`;
    // Groups sized to the collection view's height (board columns) make the section that tall.
    const gh = s.group?.layoutSize.heightDimension;
    this.style.height = gh?.kind === 'fractionalHeight' ? `calc(var(--_cv-h, 100vh) * ${gh.value})` : '';
    requestAnimationFrame(() => this.notifyVisibleItems());
  }

  // MARK: visibleItemsInvalidationHandler

  #items: NSCollectionLayoutVisibleItem[] = [];
  private notifyVisibleItems = () => {
    const s = this.layoutSection;
    const handler = s?.visibleItemsInvalidationHandler;
    const row = this.renderRoot.querySelector('.items') as HTMLElement | null;
    const cv = this.closest('ui-collection-view') as (HTMLElement & { traitCollection: UITraitCollection }) | null;
    if (!s || !handler || !row || !cv) return;
    const sectionIndex = [...cv.children].filter((c) => c.localName === 'ui-list-section' || c.localName === 'ui-collection-layout-section').indexOf(this);
    const cells = [...this.children].filter((c) => !c.hasAttribute('slot')) as HTMLElement[];
    const rr = row.getBoundingClientRect();
    const scale = rr.width && row.offsetWidth ? rr.width / row.offsetWidth : 1;
    const offset = { x: row.scrollLeft, y: row.scrollTop };
    const view = { w: row.clientWidth, h: row.clientHeight };
    const items: NSCollectionLayoutVisibleItem[] = [];
    cells.forEach((cell, item) => {
      const r = cell.getBoundingClientRect();
      const x = (r.left - rr.left) / scale + offset.x, y = (r.top - rr.top) / scale + offset.y;
      const width = r.width / scale, height = r.height / scale;
      if (x + width < offset.x || x > offset.x + view.w) return;
      items.push({
        indexPath: { section: sectionIndex, item },
        frame: { x, y, width, height, midX: x + width / 2, midY: y + height / 2 },
        center: { x: x + width / 2, y: y + height / 2 },
        representedElementCategory: 'cell',
        get alpha() { return Number(cell.style.opacity || 1); },
        set alpha(v: number) { cell.style.opacity = String(v); },
        get transform() { return cell.style.transform; },
        set transform(v: string) { cell.style.transform = v; },
        get zIndex() { return Number(cell.style.zIndex || 1); },
        set zIndex(v: number) { cell.style.zIndex = String(v); },
        get isHidden() { return cell.style.visibility === 'hidden'; },
        set isHidden(v: boolean) { cell.style.visibility = v ? 'hidden' : ''; },
      });
    });
    this.#items = items;
    const environment: NSCollectionLayoutEnvironment = {
      container: { contentSize: { width: cv.clientWidth, height: cv.clientHeight }, effectiveContentSize: { width: cv.clientWidth, height: cv.clientHeight } },
      traitCollection: cv.traitCollection,
    };
    handler(items, offset, environment);
  };

  /** @internal The visible items as last reported. */
  get visibleItems(): readonly NSCollectionLayoutVisibleItem[] { return this.#items; }

  /** Item contentInsets as CSS: the item keeps its slot and insets its content. */
  private itemInsets(item: NSCollectionLayoutItem | undefined): { margin: string; horizontal: number } {
    const i = item?.contentInsets;
    if (!i) return { margin: '0px', horizontal: 0 };
    return { margin: `${px(i.top)} ${px(i.trailing)} ${px(i.bottom)} ${px(i.leading)}`, horizontal: i.leading + i.trailing };
  }

  protected override render() {
    const s = this.layoutSection;
    const g = s?.group;
    if (!s || !g) return html`<slot></slot>`;
    const item = g.subitems[0];
    const insets = this.itemInsets(item);
    const deco = s.decorationItems[0];
    const decoration = deco ? html`<ui-shape class="decoration" radius="10" fill="var(--ui-color-secondary-system-grouped-background)"
        style="inset:${px(deco.contentInsets.top)} ${px(deco.contentInsets.trailing)} ${px(deco.contentInsets.bottom)} ${px(deco.contentInsets.leading)}"></ui-shape>` : nothing;
    const ci = s.contentInsets;
    if (this.orthogonal) {
      // Fractions are of the section's width minus its insets; the insets themselves scroll with the content.
      const layoutWidth = `(100cqw - ${px(ci.leading + ci.trailing)} - 2 * ${this.edge})`;
      const base = `--_w:calc(${layoutWidth});--_h:var(--_cv-h, 100vh);`;
      const gw = g.layoutSize.widthDimension;
      const width = gw.kind === 'fractionalWidth' ? `calc(${layoutWidth} * ${gw.value})` : length(gw) ?? 'auto';
      const paging = s.orthogonalScrollingBehavior !== 'continuous';
      const centered = s.orthogonalScrollingBehavior === 'groupPagingCentered';
      const sidePad = centered && gw.kind === 'fractionalWidth' ? `calc(${layoutWidth} * ${(1 - gw.value) / 2})` : '0px';
      const pad = (inset: number) => `calc(${this.edge} + ${px(inset)} + ${sidePad})`;
      return html`${decoration}<div class="items row ${paging ? 'snap' : ''}" part="items" @scroll=${this.notifyVisibleItems}
          style="${base}gap:${px(s.interGroupSpacing)};padding-inline:${pad(ci.leading)} ${pad(ci.trailing)};scroll-padding-inline:${pad(ci.leading)} ${pad(ci.trailing)};--_snap:${centered ? 'center' : 'start'};height:100%">
          <style>::slotted(*) { width: calc(${width} - ${px(insets.horizontal)}); height: auto; align-self: stretch; margin: ${insets.margin}; }</style><slot></slot></div>`;
    }
    const base = `--_w:100cqw;--_h:var(--_cv-h, 100vh);`;
    const fullHeight = g.layoutSize.heightDimension.kind === 'fractionalHeight';
    if (g.axis === 'vertical') {
      const h = length(item?.layoutSize.heightDimension);
      return html`${decoration}<div class="items column" part="items" style="${base}gap:${px(s.interGroupSpacing || g.interItemSpacing)};${fullHeight ? 'height:100%;' : ''}">
          <style>::slotted(*) { margin: ${insets.margin}; ${h ? `height: ${h};` : ''} }</style><slot></slot></div>`;
    }
    // Horizontal groups repeat down the section: a grid whose columns are the group's items.
    const w = item?.layoutSize.widthDimension;
    const columns = g.count ?? (w?.kind === 'fractionalWidth' && w.value > 0 ? Math.max(1, Math.round(1 / w.value)) : null);
    const template = columns ? `repeat(${columns}, minmax(0, 1fr))` : w?.kind === 'absolute' ? `repeat(auto-fill, ${px(w.value)})` : 'repeat(auto-fill, minmax(80px, 1fr))';
    const ih = item?.layoutSize.heightDimension;
    const gh = g.layoutSize.heightDimension;
    const rowHeight = fullHeight ? '100%' : ih?.kind === 'absolute' ? px(ih.value) : gh.kind === 'absolute' ? px(gh.value) : 'auto';
    const square = ih?.kind === 'fractionalWidth' && w?.kind === 'fractionalWidth' ? `aspect-ratio:${w.value / ih.value};` : '';
    return html`${decoration}<div class="items grid" part="items" style="${base}grid-template-columns:${template};grid-auto-rows:${rowHeight};column-gap:${px(g.interItemSpacing)};row-gap:${px(s.interGroupSpacing)};${fullHeight ? 'height:100%;' : ''}">
        <style>::slotted(*) { margin: ${insets.margin}; ${square} }</style><slot></slot></div>`;
  }
}
define('ui-collection-layout-section', UICollectionLayoutSectionView);
declare global { interface HTMLElementTagNameMap { 'ui-collection-layout-section': UICollectionLayoutSectionView } }
