/**
 * <ui-button> — UIButton (UIButton.h) + UIButton.Configuration (UIButtonConfiguration.h)
 *
 * Configuration styles: plain | tinted | gray | filled | borderless | bordered |
 * borderedTinted | borderedProminent. Without a configuration the button renders as
 * UIButton(type: buttonType) — the legacy `.system` button (15 pt title in tintColor),
 * or `.close`, `.detailDisclosure`, `.infoLight`, `.infoDark`, `.contactAdd`.
 *
 * Every UIButton.Configuration property is settable either on a configuration object
 * (`el.configuration = UIButtonConfiguration.filled()`) or as a flattened attribute.
 */
import type { UIFont } from '../../foundation/font.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { parseDirectionalInsets, type NSDirectionalEdgeInsets, type NSLineBreakMode } from '../../foundation/geometry.js';
import { presentMenu, type UIAction, type UIMenu } from '../../foundation/menu.js';
import { UIImageSymbolConfiguration } from '../../foundation/image.js';
import { metric } from '../../tokens/metrics.js';
import { behaviors, fontDeclarations } from '../shared.js';
import '../../foundation/shape.js';
import './image-view.js';
import './activity-indicator-view.js';

export type UIButtonConfigurationStyle =
  | 'plain' | 'tinted' | 'gray' | 'filled' | 'borderless' | 'bordered' | 'borderedTinted' | 'borderedProminent';
export type UIButtonConfigurationSize = 'mini' | 'small' | 'medium' | 'large';
export type UIButtonConfigurationCornerStyle = 'fixed' | 'dynamic' | 'small' | 'medium' | 'large' | 'capsule';
export type UIButtonConfigurationTitleAlignment = 'automatic' | 'leading' | 'center' | 'trailing';
export type UIButtonConfigurationIndicator = 'automatic' | 'none' | 'popup';
export type UIButtonType = 'custom' | 'system' | 'detailDisclosure' | 'infoLight' | 'infoDark' | 'contactAdd' | 'plain' | 'close';
export type UIButtonRole = 'normal' | 'primary' | 'cancel' | 'destructive';
export type ImagePlacement = 'leading' | 'trailing' | 'top' | 'bottom';

export interface UIBackgroundConfigurationInit {
  backgroundColor?: string | null;
  cornerRadius?: number;
  strokeColor?: string | null;
  strokeWidth?: number;
  strokeOutset?: number;
  visualEffect?: string | null;
}

export class UIButtonConfiguration {
  title: string | null = null;
  subtitle: string | null = null;
  image: string | null = null;
  imagePlacement: ImagePlacement = 'leading';
  imagePadding: number | null = null;
  titlePadding: number | null = null;
  titleAlignment: UIButtonConfigurationTitleAlignment = 'automatic';
  titleLineBreakMode: NSLineBreakMode = 'byTruncatingTail';
  buttonSize: UIButtonConfigurationSize = 'medium';
  cornerStyle: UIButtonConfigurationCornerStyle = 'dynamic';
  baseForegroundColor: string | UIColor | null = null;
  baseBackgroundColor: string | UIColor | null = null;
  contentInsets: NSDirectionalEdgeInsets | null = null;
  showsActivityIndicator = false;
  indicator: UIButtonConfigurationIndicator = 'automatic';
  preferredSymbolConfigurationForImage: UIImageSymbolConfiguration | null = null;
  background: UIBackgroundConfigurationInit = {};
  automaticallyUpdateForSelection = true;

  constructor(readonly style: UIButtonConfigurationStyle) {}
  static plain() { return new UIButtonConfiguration('plain'); }
  static tinted() { return new UIButtonConfiguration('tinted'); }
  static gray() { return new UIButtonConfiguration('gray'); }
  static filled() { return new UIButtonConfiguration('filled'); }
  static borderless() { return new UIButtonConfiguration('borderless'); }
  static bordered() { return new UIButtonConfiguration('bordered'); }
  static borderedTinted() { return new UIButtonConfiguration('borderedTinted'); }
  static borderedProminent() { return new UIButtonConfiguration('borderedProminent'); }
}

/** Resolved appearance for one control state. */
interface Resolved { fg: string; bg: string; stroke: string | null; strokeWidth: number }

export class UIButton extends UIControl {
  /** UIButton.Configuration */
  static Configuration = UIButtonConfiguration;
  static override properties = {
    ...UIControl.properties,
    configuration: { converter: { fromAttribute: (v: string | null) => (v ? new UIButtonConfiguration(v as UIButtonConfigurationStyle) : null) } },
    buttonType: { attribute: 'button-type' },
    buttonRole: { attribute: 'button-role' },
    title: {},
    subtitle: {},
    image: {},
    imagePlacement: { attribute: 'image-placement' },
    imagePadding: { type: Number, attribute: 'image-padding' },
    titlePadding: { type: Number, attribute: 'title-padding' },
    titleAlignment: { attribute: 'title-alignment' },
    buttonSize: { attribute: 'button-size' },
    cornerStyle: { attribute: 'corner-style' },
    baseForegroundColor: { attribute: 'base-foreground-color' },
    baseBackgroundColor: { attribute: 'base-background-color' },
    contentInsets: { attribute: 'content-insets', converter: { fromAttribute: (v: string | null) => parseDirectionalInsets(v) } },
    showsActivityIndicator: { type: Boolean, attribute: 'shows-activity-indicator' },
    indicator: {},
    symbolPointSize: { type: Number, attribute: 'symbol-point-size' },
    symbolWeight: { attribute: 'symbol-weight' },
    symbolScale: { attribute: 'symbol-scale' },
    font: {},
    menu: { attribute: false },
    showsMenuAsPrimaryAction: { type: Boolean, attribute: 'shows-menu-as-primary-action' },
    changesSelectionAsPrimaryAction: { type: Boolean, attribute: 'changes-selection-as-primary-action' },
  };

  configuration: UIButtonConfiguration | null = null;
  buttonType: UIButtonType = 'system';
  /** UIButton.role (renamed: `role` is the ARIA role on HTMLElement). */
  buttonRole: UIButtonRole = 'normal';
  /** UIButton.Configuration.title (note: also HTMLElement.title, which browsers show as a hover tooltip). */
  override title = '';
  subtitle: string | null = null;
  image: string | null = null;
  imagePlacement: ImagePlacement | null = null;
  imagePadding: number | null = null;
  titlePadding: number | null = null;
  titleAlignment: UIButtonConfigurationTitleAlignment | null = null;
  buttonSize: UIButtonConfigurationSize | null = null;
  cornerStyle: UIButtonConfigurationCornerStyle | null = null;
  baseForegroundColor: string | UIColor | null = null;
  baseBackgroundColor: string | UIColor | null = null;
  contentInsets: NSDirectionalEdgeInsets | null = null;
  showsActivityIndicator = false;
  indicator: UIButtonConfigurationIndicator | null = null;
  symbolPointSize: number | null = null;
  symbolWeight: string | null = null;
  symbolScale: string | null = null;
  /** Legacy (non-configuration) titleLabel.font */
  font: string | UIFont | null = null;
  menu: UIMenu | null = null;
  showsMenuAsPrimaryAction = false;
  changesSelectionAsPrimaryAction = false;

  /**
   * UIButton(configuration:primaryAction:) — `new UIButton({ configuration: UIButtonConfiguration.plain(), primaryAction })`.
   * With no arguments, a system button configured through its properties or attributes.
   */
  constructor(init: { configuration?: UIButtonConfiguration | null; primaryAction?: UIAction | null } = {}) {
    super();
    if (init.configuration) this.configuration = init.configuration;
    if (init.primaryAction) this.primaryAction = init.primaryAction;
  }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-flex; position: relative; vertical-align: middle; cursor: default; user-select: none; -webkit-user-select: none; outline: none; min-width: 0; }
    :host(:focus-visible) .content { outline: 3px solid var(--ui-focus-ring, color-mix(in srgb, var(--ui-tint) 50%, transparent)); outline-offset: 2px; }
    /* The focus ring follows the drawn shape: a configuration's corners, otherwise the host's (a round glass icon). */
    .content { position: relative; display: flex; align-items: center; justify-content: center; flex: 1; min-width: 0; isolation: isolate; border-radius: inherit; }
    .content.vertical { flex-direction: column; }
    ui-shape { z-index: -1; }
    .titles { display: flex; flex-direction: column; min-width: 0; }
    .title, .subtitle { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .fade { transition: opacity 0.15s linear; }
    :host([highlighted]) .fade.dims { opacity: var(--_hl-alpha, 0.2); transition: none; }
    .legacy-glyph { display: flex; }
    .image-slot { display: flex; align-items: center; height: 0; overflow: visible; flex: none; }
  `];

  /** The effective configuration with flattened attributes applied (≈ updatedConfigurationForButton:). */
  get effectiveConfiguration(): UIButtonConfiguration | null {
    const base = this.configuration;
    if (!base) return null;
    const c = Object.assign(new UIButtonConfiguration(base.style), base);
    if (this.title) c.title = this.title;
    if (this.subtitle != null) c.subtitle = this.subtitle;
    if (this.image != null) c.image = this.image;
    if (this.imagePlacement) c.imagePlacement = this.imagePlacement;
    if (this.imagePadding != null) c.imagePadding = this.imagePadding;
    if (this.titlePadding != null) c.titlePadding = this.titlePadding;
    if (this.titleAlignment) c.titleAlignment = this.titleAlignment;
    if (this.buttonSize) c.buttonSize = this.buttonSize;
    if (this.cornerStyle) c.cornerStyle = this.cornerStyle;
    if (this.baseForegroundColor) c.baseForegroundColor = this.baseForegroundColor;
    if (this.baseBackgroundColor) c.baseBackgroundColor = this.baseBackgroundColor;
    if (this.contentInsets) c.contentInsets = this.contentInsets;
    if (this.showsActivityIndicator) c.showsActivityIndicator = true;
    if (this.indicator) c.indicator = this.indicator;
    if (this.symbolPointSize || this.symbolWeight || this.symbolScale) {
      c.preferredSymbolConfigurationForImage = new UIImageSymbolConfiguration(
        this.symbolPointSize, (this.symbolWeight ?? 'unspecified') as never, (this.symbolScale ?? 'unspecified') as never,
      ).applying(base.preferredSymbolConfigurationForImage);
    }
    return c;
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'button');
    if (!this.hasAttribute('tabindex')) this.tabIndex = this.effectivelyEnabled ? 0 : -1;
  }

  override sendActions(event: Parameters<UIControl['sendActions']>[0], detail?: unknown) {
    if (event === 'primaryActionTriggered' && this.menu && this.showsMenuAsPrimaryAction) {
      presentMenu(this.menu, this);
    }
    if (event === 'primaryActionTriggered' && this.changesSelectionAsPrimaryAction && !this.menu) this.isSelected = !this.isSelected;
    super.sendActions(event, detail);
  }

  private sizeMetrics(size: UIButtonConfigurationSize, idiom: 'phone' | 'pad') {
    const k = size[0].toUpperCase() + size.slice(1);
    return {
      insetV: metric(`button${k}InsetV` as never, idiom),
      insetH: metric(`button${k}InsetH` as never, idiom),
      radius: metric(`button${k}CornerRadius` as never, idiom),
      // probe: mini & small titles are 15 pt (subheadline), medium & large 17 pt (body)
      font: ({ mini: 'subheadline', small: 'subheadline', medium: 'body', large: 'body' } as const)[size],
      subtitleFont: ({ mini: 'caption2', small: 'caption2', medium: 'footnote', large: 'subheadline' } as const)[size],
    };
  }

  private resolveColors(c: UIButtonConfiguration): Resolved {
    const disabled = !this.effectivelyEnabled;
    const destructive = this.buttonRole === 'destructive';
    const tint = destructive ? 'var(--ui-color-system-red)' : 'var(--ui-tint)';
    const fgBase = c.baseForegroundColor ? cssColor(c.baseForegroundColor) : null;
    const bgBase = c.baseBackgroundColor ? cssColor(c.baseBackgroundColor) : null;
    const explicitBg = c.background.backgroundColor ? cssColor(c.background.backgroundColor) : null;
    let fg: string; let bg: string;
    switch (c.style) {
      case 'filled': case 'borderedProminent':
        fg = fgBase ?? 'var(--ui-color-white)'; bg = bgBase ?? tint; break;
      case 'tinted': case 'borderedTinted':
        fg = fgBase ?? tint; bg = bgBase ? `color-mix(in srgb, ${bgBase} ${behaviors.tintedBackgroundAlpha * 100}%, transparent)` : `color-mix(in srgb, ${tint} ${behaviors.tintedBackgroundAlpha * 100}%, transparent)`; break;
      case 'gray':
        fg = fgBase ?? tint; bg = bgBase ?? 'var(--ui-color-secondary-system-fill)'; break;
      case 'bordered': // Fleet: an outlined secondary button on the surface
        fg = fgBase ?? 'var(--ui-color-label)'; bg = bgBase ?? 'transparent'; break;
      default:
        fg = fgBase ?? tint; bg = bgBase ?? 'transparent';
    }
    if (explicitBg) bg = explicitBg;
    if (disabled) {
      fg = 'var(--ui-color-tertiary-label)';
      if (bg !== 'transparent') bg = 'var(--ui-color-tertiary-system-fill)';
    } else if (this.isHighlighted && bg !== 'transparent') {
      const toward = this.traitCollection.isDark ? 'white' : 'black';
      bg = `color-mix(in srgb, ${bg}, ${toward} ${behaviors.filledHighlightMix * 100}%)`;
    }
    if (this.isSelected && c.automaticallyUpdateForSelection && c.style !== 'filled' && !disabled) {
      // Selected configuration buttons invert: filled background in tint, white foreground.
      bg = bgBase ?? tint; fg = 'var(--ui-color-white)';
    }
    const outlined = c.style === 'bordered' && !c.background.strokeColor;
    return {
      fg, bg,
      stroke: c.background.strokeColor ? cssColor(c.background.strokeColor) : outlined ? 'color-mix(in srgb, var(--ui-color-label) 22%, transparent)' : null,
      strokeWidth: c.background.strokeWidth ?? (outlined ? 1 : 0),
    };
  }

  private renderImage(name: string | null, symbolConfig: UIImageSymbolConfiguration | null, fg: string, textStyle: string) {
    if (!name) return nothing;
    // probe: a configuration button's image view is the symbol's large-scale box (star.fill 28 × 26.667 at body)
    const cfg = symbolConfig ?? UIImageSymbolConfiguration.withTextStyle(textStyle as never).applying(UIImageSymbolConfiguration.withScale('large'));
    return html`<ui-image-view part="image" .image=${name} .preferredSymbolConfiguration=${cfg} tint-color=${fg}></ui-image-view>`;
  }

  protected override render() {
    const c = this.effectiveConfiguration;
    if (!c) return this.renderLegacy();
    const idiom = this.traitCollection.metricIdiom;
    const sm = this.sizeMetrics(c.buttonSize, idiom);
    const insets = c.contentInsets ?? { top: sm.insetV, leading: sm.insetH, bottom: sm.insetV, trailing: sm.insetH };
    const col = this.resolveColors(c);
    const radius: number | 'capsule' = (() => {
      switch (c.cornerStyle) {
        case 'capsule': return 'capsule';
        case 'fixed': return c.background.cornerRadius ?? 0;
        case 'small': return metric('buttonSmallCornerRadius', idiom) - 2;
        case 'medium': return metric('buttonMediumCornerRadius', idiom);
        case 'large': return metric('buttonLargeCornerRadius', idiom);
        default: return sm.radius;
      }
    })();
    const vertical = c.imagePlacement === 'top' || c.imagePlacement === 'bottom';
    const imgFirst = c.imagePlacement === 'leading' || c.imagePlacement === 'top';
    const imagePadding = c.imagePadding ?? metric('buttonImagePadding', idiom);
    const hasTitle = !!(c.title || c.subtitle);
    const emphasized = this.buttonRole === 'primary' || this.buttonRole === 'cancel';
    const titleFont = fontDeclarations(emphasized ? `${sm.font}.emphasized` : sm.font);
    // probe (button-filled-subtitle): .automatic aligns title and subtitle to the leading edge of the text block
    const align = c.titleAlignment === 'leading' ? 'start' : c.titleAlignment === 'trailing' ? 'end'
      : c.titleAlignment === 'center' ? 'center' : c.subtitle ? 'start' : 'center';
    const rawImage = c.showsActivityIndicator
      ? html`<ui-activity-indicator-view color=${col.fg}></ui-activity-indicator-view>`
      : this.renderImage(c.image, c.preferredSymbolConfigurationForImage, col.fg, sm.font);
    // probe (button-filled-image): beside a title the image view (27 pt) overflows the 7 pt insets — it is centred
    // on the title and does not grow the button, so its slot takes no height of its own.
    const image = rawImage !== nothing && (c.title || c.subtitle) && !vertical
      ? html`<span class="image-slot">${rawImage}</span>`
      // An image-only button is no taller than its text style's line (the plus of a plain "Add Issue" button is 34.33 pt
      // in UIKit, 7 + 20.33 + 7, though the large-scale symbol box is 21.5); the image is centred on that line.
      : rawImage !== nothing && !hasTitle && c.image
        ? html`<span class="image-slot" style="${fontDeclarations(sm.font)};height:1lh">${rawImage}</span>` : rawImage;
    const titles = hasTitle ? html`<span class="titles" style="text-align:${align};align-items:${align === 'center' ? 'center' : align === 'start' ? 'flex-start' : 'flex-end'};gap:${c.titlePadding ?? (c.subtitle ? metric('buttonTitlePadding', idiom) : 0)}px">
        ${c.title ? html`<span class="title" part="title" style=${titleFont}>${c.title}</span>` : nothing}
        ${c.subtitle ? html`<span class="subtitle" part="subtitle" style=${fontDeclarations(sm.subtitleFont)}>${c.subtitle}</span>` : nothing}
      </span>` : html`<slot></slot>`;
    const popup = (c.indicator === 'popup' || (c.indicator === 'automatic' && this.menu && this.changesSelectionAsPrimaryAction))
      ? html`<ui-image-view image="chevron.up.chevron.down" text-style="footnote" symbol-weight="semibold" symbol-scale="small" tint-color=${col.fg} style="margin-inline-start:${imagePadding}px"></ui-image-view>`
      : nothing;
    const gap = image !== nothing && hasTitle ? imagePadding : 0;
    const dims = col.bg === 'transparent';
    return html`<div class="content ${vertical ? 'vertical' : ''} fade ${dims ? 'dims' : ''}" part="content"
        style="padding:${insets.top}px ${insets.trailing}px ${insets.bottom}px ${insets.leading}px;color:${col.fg};gap:${gap}px;border-radius:${radius === 'capsule' ? '999px' : `${radius}px`};--_hl-alpha:${behaviors.systemButtonHighlightAlpha}">
      <ui-shape part="background" .radius=${radius} fill=${col.bg} stroke=${col.stroke ?? ''} stroke-width=${col.strokeWidth}></ui-shape>
      ${imgFirst ? image : nothing}${titles}${imgFirst ? nothing : image}${popup}
    </div>`;
  }

  /** UIButton(type:) without a configuration. */
  private renderLegacy() {
    const disabled = !this.effectivelyEnabled;
    const fg = disabled ? 'var(--ui-color-tertiary-label)' : (this.buttonRole === 'destructive' ? 'var(--ui-color-system-red)' : 'var(--ui-tint)');
    switch (this.buttonType) {
      case 'close':
        return html`<div class="content" part="content" style="width:30px;height:30px">
          <ui-shape radius="capsule" fill="var(--ui-color-tertiary-system-fill)"></ui-shape>
          <ui-image-view image="xmark" point-size="15" symbol-weight="bold" tint-color="var(--ui-color-secondary-label)"></ui-image-view></div>`;
      case 'detailDisclosure': case 'infoLight': case 'infoDark':
        return html`<div class="content fade dims" part="content" style="color:${fg}"><ui-image-view image="info.circle" point-size="22" tint-color=${fg}></ui-image-view></div>`;
      case 'contactAdd':
        return html`<div class="content fade dims" part="content" style="color:${fg}"><ui-image-view image="plus.circle" point-size="22" tint-color=${fg}></ui-image-view></div>`;
      default: {
        const font = this.font ? fontDeclarations(this.font) : fontDeclarations('system:15');
        const custom = this.buttonType === 'custom';
        // probe: UIButton(type: .system) with a 15 pt title is 30 pt tall (6 pt above/below the label)
        return html`<div class="content fade ${custom ? '' : 'dims'}" part="content" style="color:${custom ? 'inherit' : fg};${font};gap:4px;min-height:30px">
          ${this.image ? html`<ui-image-view .image=${this.image} tint-color=${fg}></ui-image-view>` : nothing}
          <span class="title" part="title">${this.title || nothing}<slot></slot></span></div>`;
      }
    }
  }
}
define('ui-button', UIButton);
declare global { interface HTMLElementTagNameMap { 'ui-button': UIButton } }
