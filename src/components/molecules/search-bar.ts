/**
 * <ui-search-bar> — UISearchBar (UISearchBar.h)
 * text, placeholder, prompt, showsCancelButton, showsBookmarkButton, scopeButtonTitles,
 * selectedScopeButtonIndex, showsScopeBar, searchBarStyle (default | prominent | minimal).
 * Events: textDidChange, searchButtonClicked, cancelButtonClicked, selectedScopeButtonIndexDidChange
 * (UISearchBarDelegate method names).
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { sysFont } from '../shared.js';
import '../atoms/search-text-field.js';
import '../atoms/segmented-control.js';
import type { UISearchTextField } from '../atoms/search-text-field.js';

export class UISearchBar extends UIView {
  static override properties = {
    ...UIView.properties,
    text: {},
    placeholder: {},
    prompt: {},
    showsCancelButton: { type: Boolean, attribute: 'shows-cancel-button' },
    showsBookmarkButton: { type: Boolean, attribute: 'shows-bookmark-button' },
    scopeButtonTitles: { attribute: 'scope-button-titles', converter: { fromAttribute: (v: string | null) => (v ? v.split(',').map((s) => s.trim()) : []) } },
    selectedScopeButtonIndex: { type: Number, attribute: 'selected-scope-button-index' },
    showsScopeBar: { type: Boolean, attribute: 'shows-scope-bar' },
    searchBarStyle: { attribute: 'search-bar-style' },
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
  };
  text = '';
  placeholder = 'Search';
  prompt: string | null = null;
  showsCancelButton = false;
  showsBookmarkButton = false;
  scopeButtonTitles: string[] = [];
  selectedScopeButtonIndex = 0;
  showsScopeBar = false;
  searchBarStyle: 'default' | 'prominent' | 'minimal' = 'default';
  isEnabled = true;

  get searchTextField(): UISearchTextField | null { return this.renderRoot.querySelector('ui-search-text-field'); }
  override get canBecomeFirstResponder() { return true; }
  /** becomeFirstResponder(): focuses the search field. */
  override becomeFirstResponder() { return this.searchTextField?.becomeFirstResponder() ?? false; }
  override resignFirstResponder() { return this.searchTextField?.resignFirstResponder() ?? true; }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; padding: var(--ui-m-search-bar-field-inset-v) var(--ui-m-search-bar-field-inset-h); }
    .row { display: flex; align-items: center; gap: 12px; }
    ui-search-text-field { flex: 1; --ui-m-search-field-height: calc(var(--ui-m-search-bar-height) - 2 * var(--ui-m-search-bar-field-inset-v)); }
    .cancel { all: unset; color: var(--ui-tint); ${sysFont(17)}; white-space: nowrap; cursor: default; }
    .cancel:active { opacity: 0.2; }
    .prompt { text-align: center; ${sysFont(13)}; color: var(--ui-color-secondary-label); padding-bottom: 8px; }
    .scope { margin-top: 10px; display: flex; }
    .scope ui-segmented-control { flex: 1; }
  `];

  protected override render() {
    return html`
      ${this.prompt ? html`<div class="prompt" part="prompt">${this.prompt}</div>` : nothing}
      <div class="row">
        <ui-search-text-field part="search-field" .text=${this.text} .placeholder=${this.placeholder} ?disabled=${!this.isEnabled}
          @editingChanged=${(e: CustomEvent) => { e.stopPropagation(); this.text = e.detail.text; this.dispatchEvent(new CustomEvent('textDidChange', { detail: { text: this.text }, bubbles: true, composed: true })); }}
          @primaryActionTriggered=${(e: Event) => { e.stopPropagation(); this.dispatchEvent(new CustomEvent('searchButtonClicked', { bubbles: true, composed: true })); }}
          @editingDidBegin=${() => this.dispatchEvent(new CustomEvent('textDidBeginEditing', { bubbles: true, composed: true }))}
          @editingDidEnd=${() => this.dispatchEvent(new CustomEvent('textDidEndEditing', { bubbles: true, composed: true }))}></ui-search-text-field>
        ${this.showsCancelButton ? html`<button class="cancel" part="cancel-button" @click=${() => this.dispatchEvent(new CustomEvent('cancelButtonClicked', { bubbles: true, composed: true }))}>Cancel</button>` : nothing}
      </div>
      ${this.showsScopeBar && this.scopeButtonTitles.length ? html`<div class="scope" part="scope-bar">
        <ui-segmented-control .items=${this.scopeButtonTitles.map((title) => ({ title }))} .selectedSegmentIndex=${this.selectedScopeButtonIndex}
          @valueChanged=${(e: CustomEvent) => { e.stopPropagation(); this.selectedScopeButtonIndex = e.detail.selectedSegmentIndex; this.dispatchEvent(new CustomEvent('selectedScopeButtonIndexDidChange', { detail: { selectedScope: this.selectedScopeButtonIndex }, bubbles: true, composed: true })); }}></ui-segmented-control></div>` : nothing}`;
  }
}
define('ui-search-bar', UISearchBar);
declare global { interface HTMLElementTagNameMap { 'ui-search-bar': UISearchBar } }
