/**
 * <ui-collection-layout-section> — lays out one compositional-layout section's cells (its children) from an
 * NSCollectionLayoutSection: a grid for horizontal groups, a column for vertical groups, or a horizontally scrolling
 * row of groups for orthogonal scrolling (with snap paging). Created by UICollectionViewDiffableDataSource.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { NSCollectionLayoutSection, NSCollectionLayoutDimension, NSCollectionLayoutItem } from './compositional-layout.js';
import '../../foundation/shape.js';

const px = (n: number) => `${n}px`;

/** A dimension as CSS, relative to the section's content width (100cqw) and the collection view's height (--_cv-h). */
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
    .items { position: relative; }
    .items.grid { display: grid; align-items: stretch; }
    .items.column { display: flex; flex-direction: column; }
    .items.row { display: flex; flex-direction: row; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; overscroll-behavior-x: contain; }
    .items.row::-webkit-scrollbar { display: none; }
    .items.row.snap { scroll-snap-type: x mandatory; }
    .items.row ::slotted(*) { flex: none; scroll-snap-align: var(--_snap, start); }
    .decoration { position: absolute; z-index: 0; }
    ::slotted(*) { position: relative; z-index: 1; min-width: 0; }
  `];

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const s = this.layoutSection;
    if (!s) return;
    const i = s.contentInsets;
    // contentInsetsReference: layout margins (16 / 20 pt), or the readable-content column (672 pt at the default text
    // size, scaled with Dynamic Type) centred within them.
    const margin = 'var(--ui-m-layout-margin-horizontal, 16px)';
    const edge = s.contentInsetsReference === 'layoutMargins' ? margin
      : s.contentInsetsReference === 'readableContent' ? `max(${margin}, (100% - var(--ui-readable-width, 672px)) / 2)` : '0px';
    this.style.padding = `${px(i.top)} calc(${edge} + ${px(i.trailing)}) ${px(i.bottom)} calc(${edge} + ${px(i.leading)})`;
    // Section height for groups sized to the collection view's height (board columns).
    const gh = s.group?.layoutSize.heightDimension;
    this.style.height = gh?.kind === 'fractionalHeight' && s.orthogonalScrollingBehavior !== 'none' ? `calc(var(--_cv-h, 100vh) * ${gh.value})` : '';
  }

  private itemCSS(item: NSCollectionLayoutItem | undefined): string {
    if (!item) return '';
    const h = length(item.layoutSize.heightDimension);
    return h ? `--_item-h:${h};` : '';
  }

  protected override render() {
    const s = this.layoutSection;
    const g = s?.group;
    if (!s || !g) return html`<slot></slot>`;
    const item = g.subitems[0];
    const deco = s.decorationItems[0];
    const decoration = deco ? html`<ui-shape class="decoration" radius="10" fill="var(--ui-color-secondary-system-grouped-background)"
        style="inset:${px(deco.contentInsets.top)} ${px(deco.contentInsets.trailing)} ${px(deco.contentInsets.bottom)} ${px(deco.contentInsets.leading)}"></ui-shape>` : nothing;
    // Width the items lay out against (section content width), and the collection view height.
    const base = `--_w:100cqw;--_h:var(--_cv-h, 100vh);`;
    if (s.orthogonalScrollingBehavior !== 'none') {
      // A horizontally scrolling row of groups; each group (one item) takes the group's width.
      const gw = g.layoutSize.widthDimension;
      const width = gw.kind === 'fractionalWidth' ? `calc(100cqw * ${gw.value})` : length(gw) ?? 'auto';
      const paging = s.orthogonalScrollingBehavior !== 'continuous';
      const centered = s.orthogonalScrollingBehavior === 'groupPagingCentered';
      const sidePad = centered && gw.kind === 'fractionalWidth' ? `calc(100cqw * ${(1 - gw.value) / 2})` : '0px';
      return html`${decoration}<div class="items row ${paging ? 'snap' : ''}" part="items"
          style="${base}gap:${px(s.interGroupSpacing)};padding-inline:${sidePad};--_snap:${centered ? 'center' : 'start'};height:100%;box-sizing:border-box">
          <style>::slotted(*) { width: ${width}; height: 100%; }</style><slot></slot></div>`;
    }
    if (g.axis === 'vertical') {
      return html`${decoration}<div class="items column" part="items" style="${base}gap:${px(s.interGroupSpacing || g.interItemSpacing)};${this.itemCSS(item)}"><slot></slot></div>`;
    }
    // Horizontal groups repeat down the section: a grid whose columns are the group's items.
    const w = item?.layoutSize.widthDimension;
    const columns = g.count ?? (w?.kind === 'fractionalWidth' && w.value > 0 ? Math.max(1, Math.round(1 / w.value)) : null);
    const template = columns ? `repeat(${columns}, minmax(0, 1fr))` : w?.kind === 'absolute' ? `repeat(auto-fill, ${px(w.value)})` : 'repeat(auto-fill, minmax(80px, 1fr))';
    const ih = item?.layoutSize.heightDimension;
    const rowHeight = ih?.kind === 'absolute' ? px(ih.value) : g.layoutSize.heightDimension.kind === 'absolute' ? px(g.layoutSize.heightDimension.value) : 'auto';
    const square = ih?.kind === 'fractionalWidth' && w?.kind === 'fractionalWidth' ? `aspect-ratio:${w.value / ih.value}` : '';
    return html`${decoration}<div class="items grid" part="items" style="${base}grid-template-columns:${template};grid-auto-rows:${rowHeight};column-gap:${px(g.interItemSpacing)};row-gap:${px(s.interGroupSpacing)}">
        ${square ? html`<style>::slotted(*) { ${square}; }</style>` : nothing}<slot></slot></div>`;
  }
}
define('ui-collection-layout-section', UICollectionLayoutSectionView);
declare global { interface HTMLElementTagNameMap { 'ui-collection-layout-section': UICollectionLayoutSectionView } }
