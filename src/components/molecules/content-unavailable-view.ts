/**
 * <ui-content-unavailable-view> — UIContentUnavailableView.
 *
 *   const view = new UIContentUnavailableView(UIContentUnavailableConfiguration.search());
 *   collectionView.backgroundView = view;
 *
 * `configuration` takes a UIContentUnavailableConfiguration (UIKit), or in markup one of the system presets
 * (`configuration="empty | loading | search"`) with the content as attributes.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define, closestComposed } from '../../foundation/view.js';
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
    layout: { reflect: true },
    headingLevel: { type: Number, attribute: "heading-level" },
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
  /** Compact unavailable states fit in the pane of a multi-column workspace. */
  layout: 'system' | 'compact' = 'system';
  headingLevel: number | undefined;

  /** UIContentUnavailableView(configuration:) */
  constructor(configuration?: UIContentUnavailableConfiguration) {
    super();
    if (configuration) this.configuration = configuration;
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; text-wrap: pretty; padding: var(--ui-m-layout-margin-horizontal);
    padding-top: calc(var(--ui-m-layout-margin-horizontal) + 7px);
    }
    /* probe (Projects search-empty, iPad): inside a view controller whose navigation-bar search controller is presenting full screen, the block centres
       3.5 pt higher than the 7 px of top padding puts it (standalone and popover-hosted views, probe content-unavailable, keep the 7 px) */
    :host([in-search-presentation]) { padding-top: var(--ui-m-layout-margin-horizontal); }
    :host([alignment=natural]) { align-items: flex-start; text-align: start; }
    .img { margin-bottom: calc(var(--ui-m-content-unavailable-image-to-text) + 0.83px); }
    .sec { margin-top: calc(var(--ui-m-content-unavailable-text-to-secondary) + 0.33px); }
    :host([layout=compact]) { padding: 24px 16px; color: var(--ui-unavailable-secondary, var(--ui-color-secondary-label)); }
    :host([layout=compact]) .img { margin-bottom: 10px; }
    :host([layout=compact]) .sec { margin-top: 8px; overflow-wrap: anywhere; }
    .btn { margin-top: calc(var(--ui-m-content-unavailable-text-to-button) + 0.33px); display: flex; flex-direction: column; gap: 8px; align-items: center; }
    :host([layout=compact]) .btn { margin-top: 16px; }
    /* A slotted control (an app's own button, with its own test id) sits where the configured button would. */
    :host([layout=compact]) ::slotted(*) { margin-top: 16px; }
  `];

  #host: HTMLElement | null = null;
  #sync = () => { this.requestUpdate(); };
  override connectedCallback() {
    super.connectedCallback();
    // The view controller whose content area hosts this view (the view is in its shadow root, as a sibling of the search bar).
    const root = this.getRootNode();
    this.#host = root instanceof ShadowRoot && 'navigationSearchController' in root.host ? root.host as unknown as HTMLElement : null;
    for (const t of ['textDidBeginEditing', 'cancelButtonClicked']) this.#host?.addEventListener(t, this.#sync);
  }
  override disconnectedCallback() {
    super.disconnectedCallback();
    for (const t of ['textDidBeginEditing', 'cancelButtonClicked']) this.#host?.removeEventListener(t, this.#sync);
  }
  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    const sc = (this.#host as (HTMLElement & { navigationSearchController?: { isActive: boolean; hidesNavigationBarDuringPresentation: boolean } | null }) | null)?.navigationSearchController;
    this.toggleAttribute('in-search-presentation', !!sc && sc.isActive && sc.hidesNavigationBarDuringPresentation && !closestComposed(this, 'ui-popover'));
  }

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
    const compact = this.layout === 'compact';
    const titleStyle = compact
      ? 'font:inherit;font-size:17px;font-weight:650;color:var(--ui-unavailable-heading,var(--ui-color-label))'
      : `${fontDeclarations(cfg?.textProperties.font ?? (isLoading ? 'body' : 'title2.emphasized'))};color:${cssColor(cfg?.textProperties.color, `var(--ui-color-${isLoading ? 'secondary-label' : 'label'})`)}`;
    const secondaryStyle = compact
      ? 'font:inherit;font-size:15px;line-height:1.37'
      : `${fontDeclarations(cfg?.secondaryTextProperties.font ?? 'subheadline')};color:${cssColor(cfg?.secondaryTextProperties.color, 'var(--ui-color-secondary-label)')};${this.traitCollection.horizontalSizeClass === 'regular' ? '' : 'max-width:342px'}`;
    return html`
      ${isLoading ? html`<ui-activity-indicator-view class="img" indicator-style="medium"></ui-activity-indicator-view>` : nothing}
      ${image && !isLoading ? html`<ui-image-view class="img" part="image" .image=${image} .pointSize=${compact ? 44 : 48} tint-color=${compact ? 'var(--ui-unavailable-secondary, var(--ui-color-secondary-label))' : 'secondaryLabel'} aria-hidden="true"></ui-image-view>` : nothing}
      ${text ? html`<div part="text" role=${this.headingLevel ? 'heading' : nothing} aria-level=${this.headingLevel ?? nothing} style=${titleStyle}>${text}</div>` : nothing}
      ${secondaryText ? html`<div class="sec" part="secondary-text" style=${secondaryStyle}><div style=${compact ? '' : wrappingLineCSS(cfg?.secondaryTextProperties.font ?? 'subheadline', this.traitCollection)}>${secondaryText}</div></div>` : nothing}
      ${buttonTitle || this.secondaryButtonTitle ? html`<div class="btn" style=${!compact && buttonTitle && buttonStyle !== 'plain' ? 'margin-top:var(--ui-m-content-unavailable-text-to-filled-button)' : nothing}>
        ${buttonTitle ? html`<ui-button configuration=${buttonStyle} .title=${buttonTitle} @primaryActionTriggered=${tapped}></ui-button>` : nothing}
        ${this.secondaryButtonTitle ? html`<ui-button configuration="plain" button-size="small" .title=${this.secondaryButtonTitle}></ui-button>` : nothing}</div>` : nothing}
      <slot></slot>`;
  }
}
define('ui-content-unavailable-view', UIContentUnavailableView);
declare global { interface HTMLElementTagNameMap { 'ui-content-unavailable-view': UIContentUnavailableView } }
