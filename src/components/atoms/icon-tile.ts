/**
 * <ui-icon-tile> — the Fleet app layer's pale tile with a glyph (not a UIKit class).
 *
 * The NeoCloud cards draw an item's kind as a rounded tile on a pale wash of a tone with the glyph in that tone: list
 * rows (Containers, Services, DNS, Keychain, Skills, Pages), sidebars and inspector headers. Each app used to copy the
 * same `IconTile.svelte`; this is that tile once:
 *
 *   <ui-icon-tile image="cube.fill" point-size="28" data-tone="green"></ui-icon-tile>
 *
 * - `image`: the symbol (a UIImage system name, or a UIImage), drawn by `<ui-image-view>` in the tile's tone.
 * - `point-size`: the glyph's point size (17 by default).
 * - `data-tone`: green, red, orange, purple, blue, teal, mint, violet, gray or tint (fleet-list's tones); the window's
 *   tint without one.
 * - Size and corners are the same hooks as `.ui-list-icon-tile`: `--ui-icon-tile-size` (29) and `--ui-icon-tile-radius`
 *   (10), read from the tile or any ancestor (a list, an inspector header).
 *
 * It is decorative (`aria-hidden`): the row or header it sits in names the item.
 */
import { LitElement, html, css, nothing } from 'lit';
import type { UIImage } from '../../foundation/image.js';
import './image-view.js';

export class UIIconTile extends LitElement {
  static override properties = {
    image: {},
    pointSize: { type: Number, attribute: 'point-size' },
  };
  image: string | UIImage | null = null;
  pointSize = 17;

  static override styles = css`
    :host {
      box-sizing: border-box; display: inline-grid; place-items: center; flex: none; vertical-align: middle;
      width: var(--ui-icon-tile-size, 29px); height: var(--ui-icon-tile-size, 29px); border-radius: var(--ui-icon-tile-radius, 10px);
      /* A wash over whatever it sits on, so it still shows on a selected row's wash. */
      background: color-mix(in srgb, var(--ui-tone, var(--ui-tint, var(--fleet-tint, #0066cc))) 13%, transparent);
      color: var(--ui-tone, var(--ui-tint, var(--fleet-tint, #0066cc)));
    }
    ui-image-view { flex: none; }
  `;

  override connectedCallback() {
    super.connectedCallback();
    if (!this.hasAttribute('aria-hidden')) this.setAttribute('aria-hidden', 'true');
  }

  protected override render() {
    return this.image
      ? html`<ui-image-view .image=${this.image} point-size=${this.pointSize} tint-color="currentColor"></ui-image-view>`
      : nothing;
  }
}
if (!customElements.get('ui-icon-tile')) customElements.define('ui-icon-tile', UIIconTile);
declare global { interface HTMLElementTagNameMap { 'ui-icon-tile': UIIconTile } }
