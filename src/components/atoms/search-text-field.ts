/**
 * <ui-search-text-field> — UISearchTextField (UISearchTextField.h)
 * 36 pt field, continuous 10 pt corners, tertiarySystemFill background, magnifyingglass
 * leftView, clearButtonMode = .whileEditing, placeholder "Search".
 */
import { html, css } from 'lit';
import { UITextField } from './text-field.js';
import { define } from '../../foundation/view.js';

export class UISearchTextField extends UITextField {
  constructor() {
    super();
    this.placeholder = 'Search';
    this.clearButtonMode = 'whileEditing';
    this.returnKeyType = 'search';
    this.keyboardType = 'webSearch';
  }

  static override styles = [UITextField.styles, css`
    :host { height: var(--ui-m-search-field-height); padding-inline: var(--ui-m-search-field-icon-leading) 8px; }
    .glass { display: flex; align-items: center; margin-inline-end: var(--ui-m-search-field-icon-text-spacing); }
    /* probe: UISearchBarTextFieldLabel color = placeholderText */
  `];

  protected override renderBorder() {
    // Fleet: the same bordered field as a text field, with the accent ring while editing.
    return html`<ui-shape part="background" .radius=${6} fill="var(--ui-color-system-background)" stroke=${this.isEditing ? 'var(--ui-tint)' : 'color-mix(in srgb, var(--ui-color-label) 22%, transparent)'} stroke-width=${this.isEditing ? 2 : 1}></ui-shape>`;
  }

  protected override renderLeading() {
    return html`<span class="glass"><ui-image-view image="magnifyingglass" point-size="17" symbol-weight="regular" tint-color="secondaryLabel"></ui-image-view></span>`;
  }
}
define('ui-search-text-field', UISearchTextField);
declare global { interface HTMLElementTagNameMap { 'ui-search-text-field': UISearchTextField } }
