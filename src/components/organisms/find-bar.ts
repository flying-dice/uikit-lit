/**
 * <ui-find-bar> — the find navigator UIFindInteraction.presentFindNavigator shows over a text view: Done, a search field
 * with the "n of m" result count and a clear button, and previous / next result chevrons; with the replace variant, a second
 * row with a Replace field and a Replace button. Driven by a UIFindInteraction (`.interaction`); typing searches the
 * interaction's UIFindSession, the chevrons highlight the previous / next result, Done dismisses the navigator.
 *
 * <ui-find-highlights> — what UIFindInteraction does to the text it searches: the text view's page dims, and each result
 * sits in a lifted pill (the highlighted result is yellow, larger, with a soft shadow). It draws behind a transparent
 * <ui-text-view>, measuring the results from the text view's own layout, so the text view needs no search hook of its own.
 *
 * Geometry and colours are measured against UIKit (find-navigator fixtures).
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { UIFindInteraction, UIFindSession } from '../../foundation/find-interaction.js';
import type { UITextView } from '../atoms/text-view.js';
import '../atoms/image-view.js';

export class UIFindBar extends UIView {
  static override properties = { ...UIView.properties, showsReplace: { type: Boolean, attribute: 'shows-replace' }, replaceText: { attribute: false } };
  showsReplace = false;
  replaceText = '';
  #interaction: UIFindInteraction | null = null;
  #focused = false;

  get interaction() { return this.#interaction; }
  set interaction(i: UIFindInteraction | null) {
    this.#interaction = i;
    if (i?.session) i.session.onChange = () => this.requestUpdate();
    this.requestUpdate();
  }
  private get session(): UIFindSession | null { return this.#interaction?.session ?? null; }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: absolute; left: 0; right: 0; bottom: 0; z-index: 20; box-sizing: border-box; }
    /* probe: the navigator is the keyboard-height accessory: 49 pt rows (field 40 pt, 7 pt below the row's top) above the home indicator. */
    .bar { background: var(--ui-find-bar-bg); padding-bottom: var(--ui-safe-area-bottom, 34px); }
    .row { position: relative; height: 49px; }
    .done { position: absolute; left: 16px; top: 0; height: 49px; display: flex; align-items: center; font: 600 15px/20px var(--ui-font-family, -apple-system, system-ui); color: var(--ui-color-label); letter-spacing: -0.2px; padding-top: 4px; box-sizing: border-box; }
    .field { position: absolute; left: 77.67px; top: 7px; height: var(--fh, 40px); width: var(--fw, 227px); border-radius: 12px; background: var(--ui-find-field-bg); box-sizing: border-box; }
    .glass { position: absolute; left: 9.6px; top: 0; height: var(--fh, 40px); display: flex; align-items: center; gap: 0; color: var(--ui-color-label); }
    input { all: unset; position: absolute; left: 45.3px; right: 56px; top: 0; height: var(--fh, 40px); font: 400 17px/22px var(--ui-font-family, -apple-system, system-ui); letter-spacing: -0.4px; color: var(--ui-color-label); caret-color: transparent; }
    input::placeholder { color: var(--ui-color-tertiary-label); opacity: 1; letter-spacing: 0; }
    .caret { position: absolute; top: 9px; width: 1.67px; height: 22px; background: var(--ui-color-label); }
    .count { position: absolute; right: 28.3px; top: 0; height: var(--fh, 40px); display: flex; align-items: center; color: var(--ui-color-secondary-label); font: 400 17px/22px var(--ui-font-family, -apple-system, system-ui); }
    .clear { position: absolute; right: 4.5px; top: 0; height: var(--fh, 40px); display: flex; align-items: center; color: var(--ui-find-clear); }
    .nav { position: absolute; top: 1.8px; height: 49px; width: 40px; display: flex; align-items: center; justify-content: center; color: var(--ui-color-label); }
    .up { left: 310.7px; } .down { left: 350.7px; top: 3.1px; }
    .replace { position: absolute; left: 294.8px; width: 97px; height: var(--fh, 40px); top: 7px; display: flex; align-items: center; justify-content: center; font: 600 16px/22px var(--ui-font-family, -apple-system, system-ui); letter-spacing: -0.4px; color: var(--ui-color-label); }
    .pencil { position: absolute; left: 11.3px; top: 0; height: var(--fh, 40px); display: flex; align-items: center; color: var(--ui-color-secondary-label); }
    /* probe (find-navigator-replace): with the Replace row the fields are 214.3 x 38.3 pt, the second row's field 57.7 pt down, and the up chevron moves in with the field's right edge. */
    .bar.rep { --fh: 38.33px; --fw: 214.33px; }
    .bar.rep .up { left: 297.9px; } .bar.rep .row + .row { margin-top: 1.67px; }
    .bar.rep .row:first-child .done { padding-top: 2.6px; }
    .bar.rep .pencil { left: 14px; }
    /* probe: the glyphs of both rows sit 1.3 pt lower than the narrower fields' centres. */
    .bar.rep .field > *, .bar.rep .nav, .bar.rep .done, .bar.rep .replace { translate: 0 1.33px; }
  `];

  protected override firstUpdated() { this.#applyColors(); }
  protected override traitCollectionDidChange() { this.#applyColors(); this.requestUpdate(); }
  #applyColors() {
    const dark = this.traitCollection.isDark;
    // probe (find-navigator, light / dark): measured fills of the navigator, its fields and the clear disc.
    this.style.setProperty('--ui-find-bar-bg', dark ? 'rgb(43,43,43)' : 'rgb(208,210,216)');
    this.style.setProperty('--ui-find-field-bg', dark ? 'rgb(61,61,63)' : 'rgb(197,199,205)');
    this.style.setProperty('--ui-find-clear', dark ? 'rgba(235,235,245,0.3)' : 'rgba(60,60,67,0.3)');
  }

  #search(e: Event) { this.session?.performSearch((e.target as HTMLInputElement).value); this.requestUpdate(); }

  protected override render() {
    const i = this.#interaction, s = this.session;
    if (i && !i.isFindNavigatorVisible) return nothing;
    const replace = this.showsReplace || !!i?.isReplaceVisible;
    const summary = s ? (s.searchText && s.resultCount ? (replace ? `${s.highlightedIndex + 1}/${s.resultCount}` : `${s.highlightedIndex + 1} of ${s.resultCount}`) : s.summary) : '';
    const text = s?.searchText ?? '';
    return html`<div class="bar ${replace ? 'rep' : ''}">
      <div class="row">
        <span class="done" part="done" @click=${() => i?.dismissFindNavigator()}>Done</span>
        <div class="field" part="field">
          <span class="glass"><ui-image-view image="magnifyingglass" point-size="16.5" symbol-weight="regular" tint-color="label"></ui-image-view><ui-image-view image="chevron.down" point-size="8" symbol-weight="bold" tint-color="label" style="margin-left:-3px"></ui-image-view></span>
          <input .value=${text} @input=${this.#search} @focus=${() => { this.#focused = true; this.requestUpdate(); }} @blur=${() => { this.#focused = false; this.requestUpdate(); }} />
          ${this.#focused ? html`<span class="caret" style="left:${this.#caretX(text)}px"></span>` : nothing}
          <span class="count">${summary}</span>
          ${text ? html`<span class="clear" @click=${() => { this.session?.performSearch(''); this.requestUpdate(); }}><ui-image-view image="xmark.circle.fill" point-size="17.5" tint-color="tertiaryLabel"></ui-image-view></span>` : nothing}
        </div>
        <span class="nav up" @click=${() => { i?.findPrevious(); this.requestUpdate(); }}><ui-image-view image="chevron.up" point-size="22" symbol-weight="regular" tint-color="label"></ui-image-view></span>
        <span class="nav down" @click=${() => { i?.findNext(); this.requestUpdate(); }}><ui-image-view image="chevron.down" point-size="22" symbol-weight="regular" tint-color="label"></ui-image-view></span>
      </div>
      ${replace ? html`<div class="row">
        <div class="field"><span class="pencil"><ui-image-view image="pencil" point-size="17" tint-color="secondaryLabel"></ui-image-view></span>
          <input placeholder="Replace" .value=${this.replaceText} @input=${(e: Event) => { this.replaceText = (e.target as HTMLInputElement).value; }} /></div>
        <span class="replace" part="replace" @click=${() => { this.session?.replaceCurrent(this.replaceText); this.requestUpdate(); }}>Replace</span>
      </div>` : nothing}
    </div>`;
  }

  /** The caret sits after the typed text: measured with the input's own font. */
  #caretX(text: string) {
    const c = (UIFindBar.#canvas ??= document.createElement('canvas')).getContext('2d')!;
    c.font = '400 17px -apple-system, system-ui';
    return 45.3 + c.measureText(text).width - 0.4 * text.length;
  }
  static #canvas: HTMLCanvasElement | undefined;

  /** Focus the search field, as presenting the navigator makes it first responder. */
  focusSearchField() { this.updateComplete.then(() => (this.renderRoot as ShadowRoot).querySelector('input')?.focus()); }
}
define('ui-find-bar', UIFindBar);

export class UIFindHighlights extends UIView {
  static override properties = { ...UIView.properties, textView: { attribute: false }, session: { attribute: false } };
  /** The (transparent) text view whose results are drawn; measured from its own layout. */
  textView: UITextView | null = null;
  session: UIFindSession | null = null;
  private rects: { x: number; y: number; w: number; h: number; current: boolean; text: string }[] = [];
  private font = '';

  /**
   * probe: the dim is a black veil over the text view with a hole for each result's pill: alpha 0.2 in light (the page goes
   * 255 -> 204, black text unaffected), 0.48 in dark (white text goes to 133, the black page is unchanged). Pills sit under
   * the text, lifted by a white 0.2 wash in dark (light needs none: the hole shows the white page); the highlighted result is
   * yellow, its glyphs redrawn in black at 0.75. The host sits above the text view, which it veils.
   */
  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: absolute; inset: 0; pointer-events: none; z-index: 2; }
    .pill { position: absolute; border-radius: 6px; background: var(--ui-find-pill); }
    svg.veil { position: absolute; left: 0; top: 0; }
    .cur { position: absolute; border-radius: 8px; background: rgb(255,221,0); box-shadow: 0 6px 12px rgba(0,0,0,0.25); }
    .glyphs { position: absolute; color: rgba(0,0,0,0.75); white-space: pre; }
  `];

  protected override updated(_c: PropertyValues) { this.#measure(); }

  /** Measure the results' rects in the text view's own text node (or a mirror of a textarea's). */
  async #measure() {
    const tv = this.textView, s = this.session;
    if (!tv || !s) return;
    await tv.updateComplete;
    const root = tv.shadowRoot!;
    const host = this.getBoundingClientRect();
    const scale = host.width / this.offsetWidth || 1;
    let node: Node | null = null, mirror: HTMLElement | null = null;
    const div = root.querySelector('.text');
    if (div) node = document.createTreeWalker(div, NodeFilter.SHOW_TEXT).nextNode();
    else {
      const ta = root.querySelector('textarea')!, cs = getComputedStyle(ta);
      mirror = document.createElement('div');
      mirror.style.cssText = `position:fixed;visibility:hidden;white-space:pre-wrap;word-wrap:break-word;box-sizing:border-box;left:${ta.getBoundingClientRect().left}px;top:${ta.getBoundingClientRect().top}px;width:${ta.getBoundingClientRect().width}px;font:${cs.font};line-height:${cs.lineHeight};letter-spacing:${cs.letterSpacing};padding:${cs.padding}`;
      mirror.textContent = tv.text; root.append(mirror); node = mirror.firstChild;
    }
    const out: typeof this.rects = [];
    if (node && node.nodeValue !== null) s.results.forEach((r, k) => {
      const range = document.createRange(); range.setStart(node!, r.location); range.setEnd(node!, r.location + r.length);
      for (const b of range.getClientRects()) out.push({ x: (b.left - host.left) / scale, y: (b.top - host.top) / scale, w: b.width / scale, h: b.height / scale, current: k === s.highlightedIndex, text: (node!.nodeValue ?? '').slice(r.location, r.location + r.length) });
    });
    const cs = getComputedStyle(div ?? root.querySelector('textarea')!);
    this.font = `font:${cs.font};letter-spacing:${cs.letterSpacing};line-height:${cs.lineHeight};`;
    mirror?.remove();
    if (JSON.stringify(out) !== JSON.stringify(this.rects)) { this.rects = out; this.requestUpdate(); }
  }

  protected override render() {
    const dark = this.traitCollection.isDark;
    // probe (find-navigator): result pills are the page (light) / white at 0.2 over black (dark = 51 grey).
    this.style.setProperty('--ui-find-pill', dark ? 'rgba(255,255,255,0.2)' : 'transparent');
    const W = this.offsetWidth, H = this.offsetHeight, rr = 6;
    // probe: a result's pill is its line fragment (0.3 pt above the glyph box, 2.8 pt below); the current one grows 4 pt a side, 4 above, 5.3 below.
    const box = (r: UIFindHighlights['rects'][number]) => {
      const g = r.current ? { dx: 4, dt: 4, db: 5.3 } : { dx: 0, dt: 0.33, db: 2.83 };
      return { x: r.x - g.dx, y: r.y - g.dt, w: r.w + 2 * g.dx, h: r.h + g.dt + g.db };
    };
    const hole = (b: { x: number; y: number; w: number; h: number }) =>
      `M${b.x + rr} ${b.y}H${b.x + b.w - rr}A${rr} ${rr} 0 0 1 ${b.x + b.w} ${b.y + rr}V${b.y + b.h - rr}A${rr} ${rr} 0 0 1 ${b.x + b.w - rr} ${b.y + b.h}H${b.x + rr}A${rr} ${rr} 0 0 1 ${b.x} ${b.y + b.h - rr}V${b.y + rr}A${rr} ${rr} 0 0 1 ${b.x + rr} ${b.y}Z`;
    const normal = this.rects.filter((r) => !r.current).map(box);
    const veil = `M0 0H${W}V${H}H0Z${normal.map(hole).join('')}`;
    return html`${normal.map((b) => html`<div class="pill" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></div>`)}
      <svg class="veil" width=${W} height=${H} viewBox="0 0 ${W} ${H}"><path d=${veil} fill-rule="evenodd" fill=${dark ? 'rgba(0,0,0,0.48)' : 'rgba(0,0,0,0.2)'}></path></svg>
      ${this.rects.filter((r) => r.current).map((r) => {
        const b = box(r);
        return html`<div class="cur" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></div>
          <span class="glyphs" style="left:${r.x}px;top:${r.y}px;height:${r.h}px;${this.font}">${r.text}</span>`;
      })}`;
  }
}
define('ui-find-highlights', UIFindHighlights);
declare global { interface HTMLElementTagNameMap { 'ui-find-bar': UIFindBar; 'ui-find-highlights': UIFindHighlights } }
