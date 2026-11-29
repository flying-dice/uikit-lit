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
import { html, css, nothing, type PropertyValues } from 'lit';
import { ContextConsumer } from '@lit/context';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { listContext, defaultListEnvironment, cellBackgroundColor, type ListEnvironment } from './list-context.js';
import { parseAccessories, renderAccessory, isAccessoryVisible, accessoryDefaults, type UICellAccessory } from './cell-accessory.js';
import { behaviors } from '../shared.js';
import type { UIListContentConfigurationName } from './list-content-view.js';
import './list-content-view.js';
import { UIListContentConfiguration } from './list-content-configuration.js';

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
  };

  configuration: UIListContentConfigurationName | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  image: string | null = null;
  imageTintColor: string | null = null;
  /** contentConfiguration.textProperties.color */
  textColor: string | null = null;
  /** contentConfiguration.secondaryTextProperties.color */
  secondaryTextColor: string | null = null;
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
  cellBackgroundColor: string | null = null;
  env: ListEnvironment = defaultListEnvironment;
  separatorInset = 0;

  constructor() {
    super();
    new ContextConsumer(this, { context: listContext, subscribe: true, callback: (e) => { this.env = e; } });
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.activate(); } });
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; outline: none; cursor: default; user-select: none; -webkit-user-select: none; }
    .bg { position: absolute; inset: 0; z-index: -1; transition: background-color 0.3s; }
    :host([highlighted]) .bg { transition: none; }
    .row { display: flex; align-items: center; min-height: var(--ui-m-list-cell-min-height); padding-inline: var(--_margin) var(--ui-m-list-inset-grouped-inset); gap: 0; }
    .content { flex: 1; min-width: 0; display: flex; align-items: center; }
    .accessory { display: flex; align-items: center; flex: none; }
    .leading .accessory { margin-inline-end: 12px; }
    .trailing { display: flex; align-items: center; gap: var(--ui-m-list-accessory-spacing); margin-inline-start: var(--ui-m-list-accessory-spacing); }
    .leading { display: flex; align-items: center; }
    .separator { position: absolute; bottom: 0; inset-inline-end: 0; height: var(--ui-hairline); background: var(--ui-color-separator); }
    :host(:last-child) .separator { display: none; }
    :host([sidebar]) { padding-inline: var(--ui-m-sidebar-cell-horizontal-inset); }
    :host([sidebar]) .bg { inset: 0 var(--ui-m-sidebar-cell-horizontal-inset); border-radius: var(--ui-m-sidebar-cell-corner-radius); }
    :host([sidebar]) .bg.selected { box-shadow: 0 var(--ui-m-sidebar-selection-shadow-offset-y) var(--ui-m-sidebar-selection-shadow-radius) rgba(0,0,0,var(--_sel-shadow-opacity, 0.08)); }
    /* probe: glyph centred 22 pt in, text at 46 pt */
    :host([sidebar]) .row { min-height: var(--ui-m-sidebar-cell-min-height); padding-inline: calc(var(--ui-m-sidebar-image-center-x) - 12px) 12px; }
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

  private onDown = (e: PointerEvent) => {
    if (!this.isSelectable || e.button !== 0) return;
    const path = e.composedPath() as HTMLElement[];
    if (path.some((el) => el instanceof HTMLElement && (el.tagName === 'UI-SWITCH' || el.tagName === 'UI-BUTTON' || el.tagName === 'INPUT'))) return;
    this.isHighlighted = true;
    this.dispatchEvent(new CustomEvent('didHighlightItem', { bubbles: true, composed: true }));
    const startY = e.clientY;
    const move = (ev: PointerEvent) => { if (Math.abs(ev.clientY - startY) > 10) cancel(); };
    const cancel = () => { this.isHighlighted = false; cleanup(); };
    const up = () => { const was = this.isHighlighted; this.isHighlighted = false; cleanup(); if (was) this.activate(); };
    const cleanup = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  private activate() {
    if (!this.isSelectable) return;
    if (this.accessories.some((a) => a.type === 'outlineDisclosure')) {
      this.isExpanded = !this.isExpanded;
      this.dispatchEvent(new CustomEvent(this.isExpanded ? 'didExpandItem' : 'didCollapseItem', { bubbles: true, composed: true }));
    }
    this.isSelected = this.editing ? !this.isSelected : true;
    this.dispatchEvent(new CustomEvent(this.isSelected ? 'didSelectItem' : 'didDeselectItem', { bubbles: true, composed: true, detail: { cell: this } }));
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.toggleAttribute('sidebar', this.isSidebar);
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
    const sidebar = this.isSidebar;
    const editing = this.editing;
    const visible = this.accessories.filter((a) => isAccessoryVisible(a, editing));
    const leading = visible.filter((a) => (a.placement ?? accessoryDefaults[a.type].placement) === 'leading');
    const trailing = visible.filter((a) => (a.placement ?? accessoryDefaults[a.type].placement) === 'trailing');
    const sidebarSelected = sidebar && this.isSelected && !editing;
    const fg = sidebarSelected ? 'color-mix(in srgb, var(--ui-color-label) 80%, transparent)' : undefined;
    let bg = cssColor(this.cellBackgroundColor, cellBackgroundColor(this.env.appearance));
    // probe (iPadOS 18): an unfocused sidebar selection is a raised systemBackground pill, not a tint fill
    if (sidebarSelected) bg = this.traitCollection.isDark ? 'var(--ui-color-tertiary-system-background)' : 'var(--ui-color-system-background)';
    else if (this.isHighlighted || (this.isSelected && !editing)) bg = behaviors.cellHighlightColor;
    const state = { selected: this.isSelected, expanded: this.isExpanded, foreground: fg };
    const indent = this.indentationLevel * this.indentationWidth;
    // probe: list cells inset their content by the list's layout margin (same value as the inset-grouped inset)
    const margin = `calc(var(--ui-m-list-inset-grouped-inset) + ${indent}px)`;
    const cfg = this.#contentConfiguration;
    const hasContent = cfg != null || this.text != null || this.image != null || this.secondaryText != null;
    return html`<div class="bg ${sidebarSelected ? 'selected' : ''}" part="background" style="background:${bg}"></div>
      <div class="row" style="--_margin:${margin}">
        <span class="leading">${leading.map((a) => renderAccessory(a, state))}</span>
        <span class="content" part="content">${cfg
          ? html`<ui-list-content-view .contentConfiguration=${cfg} ?selected-foreground=${sidebarSelected}></ui-list-content-view>`
          : hasContent
          ? html`<ui-list-content-view .configuration=${this.configuration ?? (sidebar ? 'sidebarCell' : 'cell')} .text=${this.text}
              .secondaryText=${this.secondaryText} .image=${this.image} .imageTintColor=${this.imageTintColor} .imageCornerRadius=${this.imageCornerRadius}
              .textColor=${this.textColor} .secondaryTextColor=${this.secondaryTextColor}
              .imageMaximumSize=${this.imageMaximumSize} .imageReservedWidth=${this.imageReservedWidth} ?selected-foreground=${sidebarSelected}></ui-list-content-view>`
          : nothing}<slot></slot></span>
        ${trailing.length ? html`<span class="trailing">${trailing.map((a) => renderAccessory(a, state))}</span>` : nothing}
        <slot name="accessory"></slot>
      </div>
      ${this.env.showsSeparators && !this.separatorHidden ? html`<div class="separator" part="separator" style="inset-inline-start:${this.separatorInset}px"></div>` : nothing}`;
  }
}
define('ui-collection-view-list-cell', UICollectionViewListCell);
declare global { interface HTMLElementTagNameMap { 'ui-collection-view-list-cell': UICollectionViewListCell } }
