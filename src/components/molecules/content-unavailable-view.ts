/**
 * <ui-content-unavailable-view> — UIContentUnavailableView.
 *
 *   const view = new UIContentUnavailableView(UIContentUnavailableConfiguration.search());
 *   collectionView.backgroundView = view;
 *
 * `configuration` takes a UIContentUnavailableConfiguration (UIKit), or in markup one of the system presets
 * (`configuration="empty | loading | search"`) with the content as attributes.
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { fontDeclarations, wrappingLineCSS } from '../shared.js';
import { cssColor } from '../../foundation/color.js';
import '../atoms/image-view.js';
import '../atoms/button.js';
import '../atoms/activity-indicator-view.js';
import type { UIContentUnavailableConfiguration } from './content-unavailable-configuration.js';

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
  configuration: 'empty' | 'loading' | 'search' | UIContentUnavailableConfiguration = 'empty';
  image: string | null = null;
  text: string | null = null;
  secondaryText: string | null = null;
  buttonTitle: string | null = null;
  /** The button's UIButton.Configuration style. */
  buttonStyle: 'plain' | 'filled' | 'tinted' | 'gray' = 'plain';
  secondaryButtonTitle: string | null = null;
  alignment: 'center' | 'natural' = 'center';

  /** UIContentUnavailableView(configuration:) */
  constructor(configuration?: UIContentUnavailableConfiguration) {
    super();
    if (configuration) this.configuration = configuration;
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; text-wrap: pretty; padding: var(--ui-m-layout-margin-horizontal); }
    :host([alignment=natural]) { align-items: flex-start; text-align: start; }
    .img { margin-bottom: var(--ui-m-content-unavailable-image-to-text); }
    .sec { margin-top: var(--ui-m-content-unavailable-text-to-secondary); }
    .btn { margin-top: var(--ui-m-content-unavailable-text-to-button); display: flex; flex-direction: column; gap: 8px; align-items: center; }
  `];

  protected override render() {
    const cfg = typeof this.configuration === 'object' ? this.configuration : null;
    const kind = cfg ? cfg.kind : this.configuration;
    const isSearch = kind === 'search';
    const isLoading = kind === 'loading';
    const text = (cfg ? cfg.text : this.text) ?? (isSearch ? 'No Results' : isLoading ? 'Loading…' : null);
    const image = (cfg ? cfg.image : this.image) ?? (isSearch ? 'magnifyingglass' : null);
    const secondaryText = cfg ? cfg.secondaryText : this.secondaryText;
    const buttonTitle = cfg ? cfg.button.title : this.buttonTitle;
    const buttonStyle = cfg ? cfg.button.style : this.buttonStyle;
    const tapped = () => {
      const a = cfg?.buttonProperties.primaryAction;
      if (a) a.handler?.(a);
      else this.dispatchEvent(new CustomEvent('buttonTapped', { bubbles: true, composed: true }));
    };
    return html`
      ${isLoading ? html`<ui-activity-indicator-view class="img" indicator-style="medium"></ui-activity-indicator-view>` : nothing}
      ${image && !isLoading ? html`<ui-image-view class="img" part="image" .image=${image} point-size="48" tint-color="secondaryLabel"></ui-image-view>` : nothing}
      ${text ? html`<div part="text" style="${fontDeclarations(cfg?.textProperties.font ?? (isLoading ? 'body' : 'title2.emphasized'))};color:${cssColor(cfg?.textProperties.color, `var(--ui-color-${isLoading ? 'secondary-label' : 'label'})`)}">${text}</div>` : nothing}
      ${secondaryText ? html`<div class="sec" part="secondary-text" style="${this.traitCollection.horizontalSizeClass === 'regular' ? '' : 'max-width:342px;'}${fontDeclarations(cfg?.secondaryTextProperties.font ?? 'subheadline')};color:${cssColor(cfg?.secondaryTextProperties.color, 'var(--ui-color-secondary-label)')}"><div style="${wrappingLineCSS(cfg?.secondaryTextProperties.font ?? 'subheadline', this.traitCollection)}">${secondaryText}</div></div>` : nothing}
      ${buttonTitle || this.secondaryButtonTitle ? html`<div class="btn" style=${buttonTitle && buttonStyle !== 'plain' ? 'margin-top:var(--ui-m-content-unavailable-text-to-filled-button)' : nothing}>
        ${buttonTitle ? html`<ui-button configuration=${buttonStyle} .title=${buttonTitle} @primaryActionTriggered=${tapped}></ui-button>` : nothing}
        ${this.secondaryButtonTitle ? html`<ui-button configuration="plain" button-size="small" .title=${this.secondaryButtonTitle}></ui-button>` : nothing}</div>` : nothing}
      <slot></slot>`;
  }
}
define('ui-content-unavailable-view', UIContentUnavailableView);
declare global { interface HTMLElementTagNameMap { 'ui-content-unavailable-view': UIContentUnavailableView } }
