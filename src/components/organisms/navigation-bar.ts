/**
 * <ui-navigation-bar> — UINavigationBar (UINavigationBar.h) + UINavigationItem (UINavigationItem.h)
 * + UINavigationBarAppearance (UINavigationBarAppearance.h, UIBarAppearance.h)
 *
 * Navigation item state is flattened onto the bar: title, prompt, back-button-title,
 * back-button-display-mode, hides-back-button, large-title-display-mode,
 * prefers-large-titles, item-style (UINavigationItem.style: navigator | browser | editor).
 * Slots: leading (leftBarButtonItems), trailing (rightBarButtonItems), title-view, center
 * (centerItemGroups, editor style), search (stacked UISearchBar), bottom (palette).
 *
 * appearance: default | opaque | transparent — configureWithDefaultBackground /
 * configureWithOpaqueBackground / configureWithTransparentBackground.
 * `at-scroll-edge` switches to scrollEdgeAppearance (transparent, no shadow — the iOS 15+ default).
 * `collapse-progress` (0…1) drives the large-title → inline-title transition.
 * Events: backButtonTapped.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { materialCSS } from '../../tokens/materials.js';
import { sysFont, styleFont, behaviors } from '../shared.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import '../atoms/image-view.js';
import '../molecules/bar-button-item.js';
import { presentMenu, type UIMenu } from '../../foundation/menu.js';
import type { UIBarButtonItemGroup } from '../../foundation/bar-button-item-group.js';

/** The groups of a navigation item as the bar lays them out (UINavigationItem.leading/center/trailingItemGroups). */
export interface UINavigationBarItemGroups { leading: UIBarButtonItemGroup<any>[]; center: UIBarButtonItemGroup<any>[]; trailing: UIBarButtonItemGroup<any>[] }

export type UINavigationItemLargeTitleDisplayMode = 'automatic' | 'always' | 'never' | 'inline';
export type UINavigationItemBackButtonDisplayMode = 'default' | 'generic' | 'minimal';
export type UINavigationItemStyle = 'navigator' | 'browser' | 'editor';
export type UIBarAppearanceBackground = 'default' | 'opaque' | 'transparent';

export class UINavigationBar extends UIView {
  static override properties = {
    ...UIView.properties,
    title: {},
    prompt: {},
    backButtonTitle: { attribute: 'back-button-title' },
    pushed: { type: Boolean },
    backButtonDisplayMode: { attribute: 'back-button-display-mode' },
    hidesBackButton: { type: Boolean, attribute: 'hides-back-button' },
    largeTitleDisplayMode: { attribute: 'large-title-display-mode' },
    prefersLargeTitles: { type: Boolean, attribute: 'prefers-large-titles' },
    itemStyle: { attribute: 'item-style' },
    titleLayout: { attribute: 'title-layout', reflect: true },
    appearance: {},
    scrollEdgeAppearance: { attribute: 'scroll-edge-appearance' },
    atScrollEdge: { type: Boolean, attribute: 'at-scroll-edge' },
    collapseProgress: { type: Number, attribute: 'collapse-progress' },
    barTintColor: { attribute: 'bar-tint-color' },
    isTranslucent: { type: Boolean, attribute: 'is-translucent', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    extendsIntoSafeArea: { type: Boolean, attribute: 'extends-into-safe-area' },
    edgeImage: { state: true },
    titleMenuProvider: { attribute: false },
    renamingText: { attribute: false },
    itemGroups: { attribute: false },
  };
  override title = '';
  /** Whether the outermost leading / trailing slotted item is an image item (measured on slotchange). */
  edgeImage = { leading: false, trailing: false };
  /** UINavigationItem.titleMenuProvider, resolved by the controller: the title shows a chevron and a tap presents the menu. */
  titleMenuProvider: (() => UIMenu | null) | null = null;
  /** The text being edited while the title is being renamed (UINavigationItem.renameDelegate), else null. */
  renamingText: string | null = null;
  /** Bar button item groups: those that do not fit collapse to their representativeItem. */
  itemGroups: UINavigationBarItemGroups | null = null;
  prompt: string | null = null;
  backButtonTitle: string | null = null;
  /** The screen is pushed on a navigation stack (not its root): under the iPad floating tab bar its title takes its own row. */
  pushed = false;
  backButtonDisplayMode: UINavigationItemBackButtonDisplayMode = 'default';
  hidesBackButton = false;
  largeTitleDisplayMode: UINavigationItemLargeTitleDisplayMode = 'automatic';
  prefersLargeTitles = false;
  itemStyle: UINavigationItemStyle = 'navigator';
  /** Use the available space between the leading and trailing actions for an inline title. */
  titleLayout: 'centered' | 'between-items' = 'centered';
  appearance: UIBarAppearanceBackground = 'default';
  scrollEdgeAppearance: UIBarAppearanceBackground | null = null;
  atScrollEdge = false;
  collapseProgress = 0;
  barTintColor: string | null = null;
  isTranslucent = true;
  /** Paint the bar background up through the status bar (barPosition = .topAttached). */
  extendsIntoSafeArea = false;

  get showsLargeTitle() {
    const m = this.largeTitleDisplayMode;
    return m === 'always' || (m === 'automatic' && this.prefersLargeTitles);
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; z-index: 10; }
    .bg { position: absolute; inset: 0; z-index: -1; transition: opacity 0.2s; }
    :host([extends-into-safe-area]) .bg { top: calc(-1 * var(--ui-safe-area-top-bar, var(--ui-safe-area-top, 0px))); }
    .shadow { position: absolute; left: 0; right: 0; bottom: 0; height: var(--ui-hairline); transition: opacity 0.2s; }
    .prompt { height: 34px; box-sizing: border-box; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 8.5px; ${sysFont(13)}; color: var(--ui-color-secondary-label); }
    .bar { height: var(--ui-m-navigation-bar-height); display: flex; align-items: center; position: relative; padding-inline: var(--ui-m-navigation-bar-edge-inset); }
    /* Items sit in a 44 pt row, centred in a taller bar (a sheet's 56 pt bar) as in UIKit. */
    .leading, .trailing { display: flex; align-items: center; gap: var(--ui-m-navigation-bar-inter-item-spacing); height: min(100%, 44px); position: relative; z-index: 1; min-width: 0; }
    /* rightBarButtonItems[0] is the outermost item */
    .trailing { margin-inline-start: auto; flex-direction: row-reverse; }
    /* image items are padded on both sides; at the bar edge the glyph still sits at the edge inset */
    /* XCUITest frames (Projects parity): the outermost bar button item at each edge reaches 8 pt into the edge inset
       (its edge-side padding is 8 pt, see bar-button-item), so its glyph or title stays at the edge inset. */
    .leading.edge-item { margin-inline-start: -8px; }
    /* XCUITest frames (Pages parity, iPad): a left bar button item sits 6 pt after the back button, not the 8 pt between items. */
    .leading.has-items .back { margin-inline-end: -2px; }
    .trailing.edge-item { margin-inline-end: -8px; }
    /* Centred with auto margins (not left: 50% and a translate, which caps a shrink-to-fit title at half the bar). */
    /* --ui-navigation-bar-title-alignment: where a title between the items sits (start for the leading pane titles
       of the Notebooks iPad card); centred by default. */
    .title { position: absolute; inset-inline: 0; margin-inline: auto; width: fit-content; top: 0; bottom: 0; display: var(--ui-nav-inline-title-display, flex); align-items: center; justify-content: var(--ui-navigation-bar-title-alignment, center);
      max-width: 60%; ${sysFont(17, 'semibold')}; color: var(--ui-color-label); white-space: nowrap; transition: opacity 0.15s; pointer-events: none; }
    /* Under the iPad floating tab bar a pushed screen's title moves to its own row below the bar row. */
    .title.with-back { display: var(--ui-nav-back-title-display, var(--ui-nav-inline-title-display, flex)); top: var(--ui-nav-back-title-top, 0); bottom: var(--ui-nav-back-title-bottom, 0); height: var(--ui-nav-title-row, auto); }
    .title-row { height: var(--ui-nav-title-row, 0px); }
    .title > * { pointer-events: auto; }
    .title span { overflow: hidden; text-overflow: ellipsis; }
    :host([title-layout=between-items]) .title {
      position: static; flex: 1; min-width: 0; max-width: none; width: auto; margin-inline: 0; height: 100%;
    }
    :host([title-layout=between-items]) :is(.leading, .trailing) { flex: none; }
    :host([title-layout=between-items]) ::slotted([slot=title-view]) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    :host([item-style=browser]) .title, :host([item-style=editor]) .title { position: static; transform: none; justify-content: flex-start; max-width: none; margin-inline: 8px 0; width: auto; flex: 0 1 auto; }
    .center { position: absolute; left: 50%; transform: translateX(-50%); display: flex; gap: var(--ui-m-navigation-bar-inter-item-spacing); align-items: center; height: 100%; }
    /* XCUITest frames (Projects parity): the back button's box starts at the bar's leading edge, its chevron
       backIndicatorLeading in, so the button is as wide as its content plus that inset. */
    .back { all: unset; display: flex; align-items: center; height: 44px; color: var(--ui-tint); cursor: default; margin-inline-start: calc(-1 * var(--ui-m-navigation-bar-edge-inset));
      padding-inline-start: var(--ui-m-back-indicator-leading); transition: opacity 0.15s linear; }
    .back.icon-only { min-width: 44px; box-sizing: border-box; }
    /* Fleet: an icon-only back button is a neutral circle like the other icon buttons */
    .back.icon-only { justify-content: center; padding-inline-start: 0; width: 40px; min-width: 40px; height: 40px; margin-inline-start: 0; border-radius: 50%; background: var(--ui-color-secondary-system-fill); }
    /* probe (iPad, sidebar over the content): the back button collapses to its 44 pt chevron */
    .back { min-width: var(--ui-nav-back-min-width, 0px); box-sizing: border-box; }
    .back:active { opacity: ${behaviors.systemButtonHighlightAlpha}; transition: none; }
    .back span { display: var(--ui-nav-back-label-display, inline); ${sysFont(17)}; margin-inline-start: var(--ui-m-back-indicator-title-spacing); white-space: nowrap; max-width: 160px; overflow: hidden; text-overflow: ellipsis; }
    :host(:dir(rtl)) .back ui-image-view { transform: scaleX(-1); }
    .large { overflow: hidden; padding-inline: var(--ui-m-layout-margin-horizontal); display: flex; align-items: flex-end; }
    .large span { ${styleFont('largeTitle', true)}; color: var(--ui-color-label); padding-bottom: var(--ui-m-navigation-bar-large-title-bottom-inset); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transform-origin: left bottom; }
    .search, .bottom { position: relative; }
    .title.has-menu { pointer-events: auto; cursor: default; }
    /* probe (nav-title-menu): the title menu's chevron is a 17.5 pt secondarySystemFill disc, 8 pt after the title, holding a bold chevron.down in secondaryLabel */
    .chevron { flex: none; width: 17.5px; height: 17.5px; margin-inline: 8px 1.5px; padding-top: 1px; box-sizing: border-box; border-radius: 50%; background: var(--ui-color-secondary-system-fill); color: var(--ui-color-secondary-label); display: flex; align-items: center; justify-content: center; }
    /* probe (nav-title-rename): a 34 pt tertiarySystemFill field. Compact width: the full bar between its edge insets, text centred in what the clear button leaves;
       regular width: 280 pt wide, its 7 pt text inset starting at the title's own leading edge, text leading. */
    .rename { position: absolute; top: 50%; translate: 0 -50%; height: 34px; box-sizing: border-box; display: flex; align-items: center; background: var(--ui-color-tertiary-system-fill); border-radius: 10px; z-index: 2; }
    /* probe: in compact width the rename field takes the whole bar, the bar items step aside */
    .bar.renaming-compact .leading, .bar.renaming-compact .trailing { visibility: hidden; }
    .rename.compact { left: var(--ui-m-navigation-bar-edge-inset); right: var(--ui-m-navigation-bar-edge-inset); }
    .rename.regular { width: 280px; padding-inline-start: 7px; }
    .rename input { all: unset; flex: 1; min-width: 0; ${sysFont(17, 'semibold')}; color: var(--ui-color-label); caret-color: var(--ui-tint); margin-inline-end: 4px; }
    .rename.compact input { text-align: center; margin-inline-end: 5.5px; }
    .rename input::selection { background: var(--_sel); }
    .rename .clear { flex: none; width: 16.5px; height: 16.5px; border-radius: 50%; background: var(--_clear); display: flex; align-items: center; justify-content: center; margin-inline-end: 6.5px; }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private backgroundFor(kind: UIBarAppearanceBackground): { bg: string; shadow: string } {
    if (kind === 'transparent') return { bg: 'background: transparent;', shadow: 'transparent' };
    if (kind === 'opaque' || !this.isTranslucent) {
      return { bg: `background: ${this.barTintColor ?? 'var(--ui-color-system-background)'};`, shadow: 'var(--ui-color-separator)' };
    }
    const m = materialCSS('systemChromeMaterial', this.traitCollection.isDark);
    const tint = this.barTintColor ? `linear-gradient(${this.barTintColor}, ${this.barTintColor}), ` : '';
    return { bg: `-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};background:${tint}${m.background};`, shadow: 'var(--ui-color-separator)' };
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'navigation');
    if (changed.has('backButtonTitle') || changed.has('title') || changed.has('backButtonDisplayMode')) this.#backTitleStage = 0;
    if (changed.has('itemGroups') || changed.has('itemStyle')) this.#fitGroupsSoon();
    this.fitTitle();
    if (changed.has('renamingText') && this.renamingText !== null) {
      const input = this.renderRoot.querySelector<HTMLInputElement>('.rename input');
      const field = this.renderRoot.querySelector<HTMLElement>('.rename');
      const title = this.renderRoot.querySelector<HTMLElement>('.title');
      const bar = this.renderRoot.querySelector<HTMLElement>('.bar');
      if (field && title && bar && !this.#compact) {
        const scale = bar.getBoundingClientRect().width / (bar.clientWidth || 1) || 1;
        field.style.left = `${(title.getBoundingClientRect().left - bar.getBoundingClientRect().left) / scale - 7}px`;
      }
      input?.focus(); input?.select();
    }
    if (!this.#barObserver && typeof ResizeObserver !== 'undefined') {
      this.#barObserver = new ResizeObserver(() => {
        const width = this.offsetWidth;
        if (width === this.#observedWidth) return;
        this.#observedWidth = width;
        this.#backTitleStage = 0;
        this.#fitGroupsSoon();
        this.requestUpdate();
      });
      this.#barObserver.observe(this);
    }
    // The title makes room for the items: refit when they arrive or change size (a bar button item renders after the
    // bar, and a controller can set its items after its title).
    if (!this.#itemsObserver && typeof ResizeObserver !== 'undefined') {
      this.#itemsObserver = new ResizeObserver(() => this.fitTitle());
      for (const side of ['.leading', '.trailing']) {
        const el = this.renderRoot.querySelector(side);
        if (el) this.#itemsObserver.observe(el);
      }
    }
  }
  #itemsObserver: ResizeObserver | null = null;

  /**
   * As UIKit makes room for the title (a wide titleView, such as the board's segmented control): the title gets the
   * width between the leading and trailing items, and a back button that would overlap it drops its title, first to
   * "Back", then to the chevron alone (0 full title, 1 "Back", 2 chevron).
   */
  #backTitleStage: 0 | 1 | 2 = 0;
  #barObserver: ResizeObserver | null = null;
  #observedWidth = 0;

  private fitTitle() {
    const bar = this.renderRoot.querySelector('.bar') as HTMLElement | null;
    const title = this.renderRoot.querySelector('.title') as HTMLElement | null;
    const leading = this.renderRoot.querySelector('.leading') as HTMLElement | null;
    const trailing = this.renderRoot.querySelector('.trailing') as HTMLElement | null;
    if (!bar || !title || !leading || !trailing || this.itemStyle === 'browser' || this.itemStyle === 'editor') return;
    const width = bar.clientWidth;
    if (!width) return;
    if (this.titleLayout === 'between-items') {
      title.style.removeProperty('max-width');
      title.style.removeProperty('inset-inline-start');
      title.style.removeProperty('inset-inline-end');
      title.style.removeProperty('margin-inline');
      return;
    }
    // Measure the items themselves (not their containers' padding), in the bar's unscaled coordinates.
    const barRect = bar.getBoundingClientRect();
    const scale = barRect.width / width || 1;
    const items = (name: 'leading' | 'trailing') => ((this.renderRoot.querySelector(`slot[name=${name}]`) as HTMLSlotElement | null)
      ?.assignedElements({ flatten: true }) ?? []).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    const trailingLeft = Math.min(width, ...items('trailing').map((r) => (r.left - barRect.left) / scale));
    const back = this.renderRoot.querySelector('.back') as HTMLElement | null;
    const leadingRects = [...items('leading'), ...(back && this.#backTitleStage === 2 ? [back.getBoundingClientRect()] : [])];
    const leadingRight = Math.max(0, ...leadingRects.map((r) => (r.right - barRect.left) / scale));
    const side = Math.max(width - trailingLeft, leadingRight);
    const symmetric = Math.max(0, width - 2 * side - 12);
    // UIKit centres the title when it fits between the items symmetrically; when it does not it takes the room between the
    // leading edge (or leading items) and the trailing items, truncated to it (probe nav-bar-groups-overflow).
    // Start from the centred title each time (the browser may keep a leading placement as the inset-inline shorthand).
    for (const name of ['max-width', 'inset-inline', 'inset-inline-start', 'inset-inline-end', 'margin-inline']) title.style.removeProperty(name);
    title.style.maxWidth = 'none';
    const natural = title.getBoundingClientRect().width / scale;
    if (natural > symmetric && trailingLeft < width && leadingRight < trailingLeft) {
      const inset = parseFloat(getComputedStyle(bar).paddingInlineStart) || 0;
      const left = leadingRight > 0 ? leadingRight + 8 : inset;
      title.style.cssText += `;inset-inline-start:${left}px;inset-inline-end:auto;margin-inline:0;max-width:${Math.max(0, trailingLeft - 8 - left)}px`;
    } else title.style.maxWidth = `${symmetric}px`;
    if (!back || this.#backTitleStage === 2) return;
    const titleLeft = (width - title.offsetWidth) / 2;
    if ((back.getBoundingClientRect().right - barRect.left) / scale > titleLeft - 6) {
      this.#backTitleStage = (this.#backTitleStage + 1) as 1 | 2;
      this.requestUpdate();
    }
  }

  /** Compact width (a phone): renaming fills the bar. */
  get #compact() { return this.traitCollection.horizontalSizeClass === 'compact'; }
  #fitScheduled = false;
  #fitGroupsSoon() {
    if (this.#fitScheduled) return;
    this.#fitScheduled = true;
    // Items measure only once their symbols have rendered.
    const g = this.itemGroups;
    const items = g ? [...g.leading, ...g.center, ...g.trailing].flatMap((grp) => [...grp.barButtonItems, ...(grp.representativeItem ? [grp.representativeItem] : [])]) : [];
    const ready = Promise.all(items.map(async (it: any) => { await it.updateComplete; await it.shadowRoot?.querySelector('ui-image-view')?.updateComplete; }));
    void ready.then(() => requestAnimationFrame(() => { this.#fitScheduled = false; this.fitGroups(); }));
  }

  /**
   * As UIKit lays out bar button item groups: each shows its items while the bar has room, and a group that does not
   * fit collapses to its representativeItem, last group first (fixed groups never collapse). The title keeps at
   * least `--ui-m-navigation-bar-min-title-width` before a group gives way.
   */
  fitGroups() {
    const g = this.itemGroups;
    if (!g) return;
    const all = [...g.trailing].reverse().concat([...g.center].reverse(), [...g.leading].reverse());
    if (!all.length) return;
    const show = (grp: UIBarButtonItemGroup<any>, collapsed: boolean) => {
      grp.isDisplayingRepresentativeItem = collapsed;
      const set = (it: HTMLElement & { isHidden?: boolean }, hidden: boolean) => { it.isHidden = hidden; it.style.display = hidden ? 'none' : ''; };
      for (const it of grp.barButtonItems) set(it, collapsed);
      if (grp.representativeItem) set(grp.representativeItem, !collapsed);
    };
    for (const grp of all) show(grp, false);
    const bar = this.renderRoot.querySelector('.bar') as HTMLElement | null;
    const title = this.renderRoot.querySelector('.title') as HTMLElement | null;
    if (!bar || !title) return;
    const scale = bar.getBoundingClientRect().width / (bar.clientWidth || 1) || 1;
    const itemsWidth = () => {
      let w = 0;
      for (const name of ['leading', 'trailing', 'center'] as const) {
        const slot = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name=${name}]`);
        for (const el of slot?.assignedElements({ flatten: true }) ?? []) { const r = el.getBoundingClientRect(); w += r.width / scale; }
      }
      return w;
    };
    const titleWidth = () => Math.min(title.scrollWidth, 100);
    const room = () => bar.clientWidth - itemsWidth() - titleWidth();
    for (const grp of all) {
      if (room() >= 0) break;
      if (grp.kind !== 'fixed' && grp.representativeItem) show(grp, true);
    }
    this.fitTitle();
  }

  #onTitleTap = () => {
    const menu = this.titleMenuProvider?.();
    if (menu) presentMenu(menu, this.renderRoot.querySelector('.title') as HTMLElement, { alignment: 'center' });
  };

  #commitRename = (e: Event) => {
    const input = e.target as HTMLInputElement;
    this.dispatchEvent(new CustomEvent('renameCommit', { detail: { text: input.value }, bubbles: true, composed: true }));
  };

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.#barObserver?.disconnect();
    this.#barObserver = null;
    this.#itemsObserver?.disconnect();
    this.#itemsObserver = null;
  }

  private measureEdges() {
    const outermost = (name: 'leading' | 'trailing') => {
      const slot = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name=${name}]`);
      const items = (slot?.assignedElements({ flatten: true }) ?? []).filter((el) => (el as HTMLElement).style.display !== 'none');
      return items[0] as (HTMLElement & { displaysImageOnly?: boolean }) | undefined;
    };
    // The outermost bar button item at each edge knows it's there (its edge-side padding is 8 pt).
    const isItem = (el: HTMLElement | undefined) => el?.localName === 'ui-bar-button-item';
    const next = { leading: isItem(outermost('leading')), trailing: isItem(outermost('trailing')) };
    for (const name of ['leading', 'trailing'] as const) {
      const slot = this.renderRoot.querySelector<HTMLSlotElement>(`slot[name=${name}]`);
      const edge = outermost(name);
      for (const el of slot?.assignedElements({ flatten: true }) ?? []) {
        if (el === edge && isItem(edge)) el.setAttribute('bar-edge', name); else el.removeAttribute('bar-edge');
      }
    }
    if (next.leading !== this.edgeImage.leading || next.trailing !== this.edgeImage.trailing) this.edgeImage = next;
  }

  protected override render() {
    const large = this.showsLargeTitle;
    const p = Math.min(1, Math.max(0, this.collapseProgress));
    // iOS 15+: every navigation bar uses scrollEdgeAppearance (transparent by default) at the scroll edge.
    const edge = this.atScrollEdge;
    const appearance = edge ? (this.scrollEdgeAppearance ?? 'transparent') : this.appearance;
    const { bg, shadow } = this.backgroundFor(appearance);
    const mode = this.#backTitleStage === 2 ? 'minimal' : this.#backTitleStage === 1 && this.backButtonDisplayMode === 'default' ? 'generic' : this.backButtonDisplayMode;
    const backTitle = mode === 'minimal' ? '' : mode === 'generic' ? 'Back' : this.backButtonTitle;
    const hasMenu = !!this.titleMenuProvider?.();
    const showBack = this.backButtonTitle !== null && !this.hidesBackButton;
    const hasLeadingSlot = !!this.querySelector(':scope > [slot=leading]');
    const inlineTitleOpacity = large ? (p >= 1 ? 1 : 0) : 1;
    const largeHeight = large ? `calc((var(--ui-m-navigation-bar-large-title-height)${this.pushed ? '' : ' + var(--ui-nav-large-extra, 0px)'}) * ${1 - p})` : '0px';
    return html`
      <div class="bg" part="background" style=${bg}></div>
      ${this.prompt ? html`<div class="prompt" part="prompt">${this.prompt}</div>` : nothing}
      <div class="bar ${this.renamingText !== null && this.#compact ? 'renaming-compact' : ''}" part="bar">
        <div class="leading ${this.edgeImage.leading && !showBack ? 'edge-item' : ''} ${showBack && hasLeadingSlot ? 'has-items' : ''}" part="leading" @slotchange=${() => this.measureEdges()}>
          ${showBack ? html`<button class="back ${backTitle ? '' : 'icon-only'}" part="back-button" aria-label=${this.backButtonTitle || 'Back'}
              @click=${() => this.dispatchEvent(new CustomEvent('backButtonTapped', { bubbles: true, composed: true }))}>
              <ui-image-view image="chevron.backward" point-size="17" symbol-weight="semibold" symbol-scale="large"></ui-image-view>
              ${backTitle ? html`<span>${backTitle}</span>` : nothing}</button>` : nothing}
          ${!showBack || hasLeadingSlot ? html`<slot name="leading"></slot>` : nothing}
        </div>
        <div class="title ${this.pushed ? 'with-back' : ''} ${hasMenu ? 'has-menu' : ''}" part="title" style="opacity:${this.renamingText !== null ? 0 : inlineTitleOpacity}" @click=${hasMenu ? this.#onTitleTap : nothing}><slot name="title-view" @slotchange=${() => { this.#backTitleStage = 0; this.requestUpdate(); }}><span>${this.title}</span></slot>${hasMenu ? html`<span class="chevron" part="title-menu-indicator"><ui-image-view image="chevron.down" point-size="12.5" symbol-weight="bold" symbol-scale="small" tint-color="var(--ui-color-secondary-label)"></ui-image-view></span>` : nothing}</div>
        ${this.renamingText !== null ? html`<div class="rename ${this.#compact ? 'compact' : 'regular'}" part="rename-field" style=${this.traitCollection.isDark ? '--_sel:rgb(18,48,78);--_clear:rgb(73,73,76);--_knock:rgb(28,28,31)' : '--_sel:rgb(191,208,225);--_clear:rgb(191,191,192);--_knock:rgb(239,239,240)'}>
          <input .value=${this.renamingText} aria-label="Rename" @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') this.#commitRename(e); else if (e.key === 'Escape') this.dispatchEvent(new CustomEvent('renameCancel', { bubbles: true, composed: true })); }}>
          <span class="clear"><ui-image-view image="xmark" point-size="8" symbol-weight="heavy" tint-color="var(--_knock)"></ui-image-view></span></div>` : nothing}
        ${this.itemStyle === 'editor' ? html`<div class="center"><slot name="center"></slot></div>` : nothing}
        <div class="trailing ${this.edgeImage.trailing ? 'edge-item' : ''}" part="trailing" @slotchange=${() => this.measureEdges()}><slot name="trailing"></slot></div>
      </div>
      ${this.pushed ? html`<div class="title-row"></div>` : nothing}
      ${large ? html`<div class="large" part="large-title" style="height:${largeHeight};opacity:${1 - p}"><span>${this.title}</span></div>` : nothing}
      <div class="search"><slot name="search"></slot></div>
      <div class="bottom"><slot name="bottom"></slot></div>
      <div class="shadow" part="shadow" style="background:${shadow};opacity:${edge ? 0 : 1}"></div>`;
  }
}
define('ui-navigation-bar', UINavigationBar);
declare global { interface HTMLElementTagNameMap { 'ui-navigation-bar': UINavigationBar } }
