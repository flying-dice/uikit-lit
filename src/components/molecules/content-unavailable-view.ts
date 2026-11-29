/**
 * <ui-content-unavailable-view> — UIContentUnavailableView + UIContentUnavailableConfiguration
 * configuration: empty | loading | search
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { fontDeclarations } from '../shared.js';
import '../atoms/image-view.js';
import '../atoms/button.js';
import '../atoms/activity-indicator-view.js';

export class UIContentUnavailableView extends UIView {
  static override properties = {
    ...UIView.properties,
    configuration: {},
    image: {},
    text: {},
    secondaryText: { attribute: 'secondary-text' },
    buttonTitle: { attribute: 'button-title' },
    buttonStyle: { attribute: 'button-style' },
    secondaryButtonTitle: { attribute: 'secondary-button-title' },
    alignment: {},
  };
  configuration: 'empty' | 'loading' | 'search' = 'empty';
  image: string | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  buttonTitle: string | null = null;
  /** The button's UIButton.Configuration style. */
  buttonStyle: 'plain' | 'filled' | 'tinted' | 'gray' = 'plain';
  secondaryButtonTitle: string | null = null;
  alignment: 'center' | 'natural' = 'center';

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; text-wrap: pretty; padding: var(--ui-m-layout-margin-horizontal); }
    :host([alignment=natural]) { align-items: flex-start; text-align: start; }
    .img { margin-bottom: var(--ui-m-content-unavailable-image-to-text); }
    .sec { margin-top: var(--ui-m-content-unavailable-text-to-secondary); }
    .btn { margin-top: var(--ui-m-content-unavailable-text-to-button); display: flex; flex-direction: column; gap: 8px; align-items: center; }
  `];

  protected override render() {
    const isSearch = this.configuration === 'search';
    const isLoading = this.configuration === 'loading';
    const text = this.text ?? (isSearch ? 'No Results' : isLoading ? 'Loading…' : null);
    const image = this.image ?? (isSearch ? 'magnifyingglass' : null);
    return html`
      ${isLoading ? html`<ui-activity-indicator-view class="img" indicator-style="medium"></ui-activity-indicator-view>` : nothing}
      ${image && !isLoading ? html`<ui-image-view class="img" part="image" .image=${image} point-size="48" tint-color="secondaryLabel"></ui-image-view>` : nothing}
      ${text ? html`<div part="text" style="${fontDeclarations(isLoading ? 'body' : 'title2.emphasized')};color:var(--ui-color-${isLoading ? 'secondary-label' : 'label'})">${text}</div>` : nothing}
      ${this.secondaryText ? html`<div class="sec" part="secondary-text" style="${fontDeclarations('subheadline')};color:var(--ui-color-secondary-label)">${this.secondaryText}</div>` : nothing}
      ${this.buttonTitle || this.secondaryButtonTitle ? html`<div class="btn">
        ${this.buttonTitle ? html`<ui-button configuration=${this.buttonStyle} .title=${this.buttonTitle} @primaryActionTriggered=${() => this.dispatchEvent(new CustomEvent('buttonTapped', { bubbles: true, composed: true }))}></ui-button>` : nothing}
        ${this.secondaryButtonTitle ? html`<ui-button configuration="plain" button-size="small" .title=${this.secondaryButtonTitle}></ui-button>` : nothing}</div>` : nothing}
      <slot></slot>`;
  }
}
define('ui-content-unavailable-view', UIContentUnavailableView);
declare global { interface HTMLElementTagNameMap { 'ui-content-unavailable-view': UIContentUnavailableView } }
