/**
 * <ui-list-content-view> — UIListContentView + UIListContentConfiguration
 * (UIListContentConfiguration.h, UIListContentTextProperties.h, UIListContentImageProperties.h)
 *
 * configuration: cell | subtitleCell | valueCell | sidebarCell | sidebarSubtitleCell |
 *   accompaniedSidebarCell | accompaniedSidebarSubtitleCell | plainHeader | plainFooter |
 *   groupedHeader | groupedFooter | prominentInsetGroupedHeader |
 *   extraProminentInsetGroupedHeader | sidebarHeader | header | footer
 *
 * Each configuration's defaults (fonts, colors, transforms, paddings) live in
 * `listContentDefaults` below so the probe/generator can replace them wholesale.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { fontDeclarations, attributedRunStyle, wrappingLineCSS, attachmentBoundsCSS } from '../shared.js';
import type { NSAttributedString } from '../../foundation/attributed-string.js';
import type { UIImageSymbolConfiguration } from '../../foundation/image.js';
import { UIFont } from '../../foundation/font.js';
import '../atoms/image-view.js';
import { toImage, type UIImage } from '../../foundation/image.js';
import type { UIListContentConfiguration, UIListContentTextAlignment } from './list-content-configuration.js';
import { ContextConsumer } from '@lit/context';
import { listContext, type ListEnvironment } from './list-context.js';

export type UIListContentConfigurationName =
  | 'cell' | 'subtitleCell' | 'valueCell' | 'sidebarCell' | 'sidebarSubtitleCell'
  | 'accompaniedSidebarCell' | 'accompaniedSidebarSubtitleCell'
  | 'plainHeader' | 'plainFooter' | 'groupedHeader' | 'groupedFooter'
  | 'prominentInsetGroupedHeader' | 'extraProminentInsetGroupedHeader' | 'sidebarHeader'
  | 'header' | 'footer';

export type UIListContentTextTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalized';

interface TextDefaults { font: string; color: string; transform: UIListContentTextTransform; numberOfLines: number }
interface ConfigDefaults {
  text: TextDefaults;
  secondary: TextDefaults;
  imageTint: string;
  sideBySide: boolean;
  /** vertical layout margins (top, bottom) in points */
  margins: [number, number];
  source: string;
}

const T = (font: string, color: string, transform: UIListContentTextTransform = 'none', numberOfLines = 0): TextDefaults => ({ font, color, transform, numberOfLines });

export const listContentDefaults: Record<Exclude<UIListContentConfigurationName, 'header' | 'footer'>, ConfigDefaults> = {
  cell: { text: T('body', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [11, 11], source: 'EST' },
  // probe: secondary text caption1 in label color, no vertical padding between text and secondary text
  // probe (list-subtitle-lines): 4 pt above and below the text, centred in the 44 pt minimum row (so 4.5–4.67 pt with a
  // caption1 secondary); 46.33 pt with a subheadline secondary, 68.33 pt when the title wraps to two lines.
  subtitleCell: { text: T('body', 'label'), secondary: T('caption1', 'label'), imageTint: 'tint', sideBySide: false, margins: [4, 4], source: 'probe iOS 18.2' },
  valueCell: { text: T('body', 'label'), secondary: T('body', 'secondaryLabel'), imageTint: 'tint', sideBySide: true, margins: [11, 11], source: 'EST' },
  sidebarCell: { text: T('body', 'label'), secondary: T('footnote', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [11, 11], source: 'probe iOS 18.6' },
  sidebarSubtitleCell: { text: T('body', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [8, 8], source: 'EST' },
  accompaniedSidebarCell: { text: T('body', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [11, 11], source: 'EST' },
  accompaniedSidebarSubtitleCell: { text: T('body', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [8, 8], source: 'EST' },
  // probe: 15 pt semibold secondaryLabel, 26 pt tall
  plainHeader: { text: T('subheadline.emphasized', 'secondaryLabel'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [4, 4], source: 'probe iOS 18.6' },
  // Like the plain header: 15 pt semibold secondaryLabel (the Swift Backlog footer, iOS 18 simulator at 3x).
  plainFooter: { text: T('subheadline.emphasized', 'secondaryLabel'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [4, 4], source: 'Swift M2 shot' },
  groupedHeader: { text: T('footnote', 'secondaryLabel', 'uppercase'), secondary: T('footnote', 'secondaryLabel'), imageTint: 'secondaryLabel', sideBySide: false, margins: [17, 6], source: 'probe iOS 18.6' },
  groupedFooter: { text: T('footnote', 'secondaryLabel'), secondary: T('footnote', 'secondaryLabel'), imageTint: 'secondaryLabel', sideBySide: false, margins: [6, 12], source: 'probe iOS 18.6' },
  prominentInsetGroupedHeader: { text: T('title3.emphasized', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [8, 11], source: 'probe iOS 18.6' },
  extraProminentInsetGroupedHeader: { text: T('title2.emphasized', 'label'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [21, 10], source: 'EST' },
  // probe: 17 pt medium secondaryLabel, 44 pt row
  sidebarHeader: { text: T('system:17:medium', 'secondaryLabel'), secondary: T('subheadline', 'secondaryLabel'), imageTint: 'tint', sideBySide: false, margins: [11.75, 11.75], source: 'probe iOS 18.6' },
};

export class UIListContentView extends UIView {
  static override properties = {
    ...UIView.properties,
    configuration: {},
    text: {},
    secondaryText: { attribute: 'secondary-text' },
    image: {},
    imageTintColor: { attribute: 'image-tint-color' },
    imageCornerRadius: { type: Number, attribute: 'image-corner-radius' },
    imageReservedWidth: { type: Number, attribute: 'image-reserved-width' },
    imageMaximumSize: { type: Number, attribute: 'image-maximum-size' },
    textFont: { attribute: 'text-font' },
    textColor: { attribute: 'text-color' },
    secondaryTextFont: { attribute: 'secondary-text-font' },
    secondaryTextColor: { attribute: 'secondary-text-color' },
    textTransform: { attribute: 'text-transform' },
    numberOfLines: { type: Number, attribute: 'number-of-lines' },
    textAlignment: { attribute: 'text-alignment' },
    secondaryTextAlignment: { attribute: 'secondary-text-alignment' },
    prefersSideBySideTextAndSecondaryText: { type: Boolean, attribute: 'prefers-side-by-side-text-and-secondary-text' },
    imageToTextPadding: { type: Number, attribute: 'image-to-text-padding' },
    textToSecondaryTextHorizontalPadding: { type: Number, attribute: 'text-to-secondary-text-horizontal-padding' },
    textToSecondaryTextVerticalPadding: { type: Number, attribute: 'text-to-secondary-text-vertical-padding' },
    directionalLayoutMargins: { attribute: false },
    attributedText: { attribute: false },
    secondaryAttributedText: { attribute: false },
    secondaryNumberOfLines: { attribute: false },
    preferredSymbolConfiguration: { attribute: false },
    selectedForeground: { type: Boolean, attribute: 'selected-foreground' },
  };

  /** UIListContentView.configuration: a UIListContentConfiguration (as in UIKit), or in markup a style name. */
  configuration: UIListContentConfigurationName | UIListContentConfiguration = 'cell';
  private get styleName(): UIListContentConfigurationName { return typeof this.configuration === 'string' ? this.configuration : this.configuration.style; }

  /** The enclosing list's environment, which .header() / .footer() adapt to. */
  private listEnvironment: ListEnvironment | null = null;

  /** UIListContentView(configuration:) */
  constructor(configuration?: UIListContentConfiguration) {
    super();
    new ContextConsumer(this, { context: listContext, subscribe: true, callback: (e) => { this.listEnvironment = e; this.requestUpdate(); } });
    if (configuration) this.contentConfiguration = configuration;
  }

  protected override willUpdate(changed: PropertyValues) {
    if (changed.has('configuration') && typeof this.configuration === 'object') this.contentConfiguration = this.configuration;
    super.willUpdate(changed);
  }
  text: string | null = null;
  secondaryText: string | null = null;
  image: string | UIImage | null = null;
  imageTintColor: string | UIColor | null = null;
  imageCornerRadius = 0;
  imageReservedWidth: number | null = null;
  imageMaximumSize: number | null = null;
  textFont: string | UIFont | null = null;
  textColor: string | UIColor | null = null;
  secondaryTextFont: string | UIFont | null = null;
  secondaryTextColor: string | UIColor | null = null;
  textTransform: UIListContentTextTransform | null = null;
  numberOfLines: number | null = null;
  /** textProperties.alignment */
  textAlignment: UIListContentTextAlignment | null = null;
  /** secondaryTextProperties.alignment */
  secondaryTextAlignment: UIListContentTextAlignment | null = null;
  prefersSideBySideTextAndSecondaryText: boolean | null = null;
  attributedText: NSAttributedString | null = null;
  secondaryAttributedText: NSAttributedString | null = null;
  /** secondaryTextProperties.numberOfLines (0 = unlimited) */
  secondaryNumberOfLines: number | null = null;
  /** imageProperties.preferredSymbolConfiguration */
  preferredSymbolConfiguration: UIImageSymbolConfiguration | null = null;
  imageToTextPadding: number | null = null;
  textToSecondaryTextHorizontalPadding: number | null = null;
  textToSecondaryTextVerticalPadding: number | null = null;
  directionalLayoutMargins: { top: number; bottom: number } | null = null;

  /** UIListContentView.configuration: copies every field of a UIListContentConfiguration onto this view. */
  set contentConfiguration(c: UIListContentConfiguration | null) {
    if (!c) return;
    this.configuration = c.style;
    this.text = c.text;
    this.secondaryText = c.secondaryText;
    this.attributedText = c.attributedText;
    this.secondaryAttributedText = c.secondaryAttributedText;
    this.image = c.image;
    this.textFont = c.textProperties.font;
    this.textColor = c.textProperties.color;
    this.numberOfLines = c.textProperties.numberOfLines;
    this.textTransform = c.textProperties.transform;
    this.textAlignment = c.textProperties.alignment;
    this.secondaryTextAlignment = c.secondaryTextProperties.alignment;
    this.secondaryTextFont = c.secondaryTextProperties.font;
    this.secondaryTextColor = c.secondaryTextProperties.color;
    this.secondaryNumberOfLines = c.secondaryTextProperties.numberOfLines;
    this.imageTintColor = c.imageProperties.tintColor;
    this.imageCornerRadius = c.imageProperties.cornerRadius;
    this.imageMaximumSize = c.imageProperties.maximumSize;
    this.imageReservedWidth = c.imageProperties.reservedLayoutWidth;
    this.preferredSymbolConfiguration = c.imageProperties.preferredSymbolConfiguration;
    this.imageToTextPadding = c.imageToTextPadding;
    this.textToSecondaryTextHorizontalPadding = c.textToSecondaryTextHorizontalPadding;
    this.textToSecondaryTextVerticalPadding = c.textToSecondaryTextVerticalPadding;
    this.prefersSideBySideTextAndSecondaryText = c.prefersSideBySideTextAndSecondaryText;
    this.directionalLayoutMargins = c.directionalLayoutMargins;
  }
  /** Set by sidebar cells when selected: foreground becomes white (UIConfigurationColorTransformer). */
  selectedForeground = false;

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; align-items: center; min-width: 0; flex: 1; }
    .image { flex: none; display: flex; align-items: center; justify-content: center; }
    /* probe (list-sidebar, list-inset-grouped): a large-scale symbol (26–26.7 pt) sits centred in a 44 pt row,
       8.7–9 pt from its edges — inside the 11 pt text margins — without growing the row (a zero-height slot: the glyph overflows it, centred). */
    .image.symbol { height: 0; overflow: visible; }
    .image img { display: block; object-fit: cover; }
    .texts { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    /* prefersSideBySideTextAndSecondaryText: side by side when both fit unbroken, else the secondary text wraps under the
       text, leading-aligned (UIKit stacks them, as at accessibility sizes). */
    .texts.side { flex-direction: row; flex-wrap: wrap; align-items: baseline; justify-content: space-between; }
    .text, .secondary { min-width: 0; overflow-wrap: anywhere; text-wrap: pretty; }
    .texts.side .secondary { text-align: end; flex: 0 1 auto; }
    .texts.side .text { flex: 1 0 auto; max-width: 100%; }
    .clamp { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
    /* numberOfLines 1: one line truncated at its end, mid-word as UILabel's byTruncatingTail does. A one-line clamp
       would wrap at a word and drop it. */
    .single { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .attachment { display: inline-flex; vertical-align: -0.12em; }
  `];

  /** Attributed runs inline: styled spans, and image attachments as symbols sized like the text. */
  private renderAttributed(s: NSAttributedString) {
    return s.runs.map((r) => {
      const attachment = r.attributes.attachment;
      if (attachment) {
        return html`<ui-image-view class="attachment" .image=${attachment.image} role="img" aria-label=${attachment.accessibilityLabel ?? nothing}
          style=${attachmentBoundsCSS(attachment.bounds) || nothing}
          tint-color=${r.attributes.foregroundColor ? cssColor(r.attributes.foregroundColor) : 'currentColor'}></ui-image-view>`;
      }
      return html`<span style=${attributedRunStyle(r.attributes)}>${r.text}</span>`;
    });
  }

  get defaults(): ConfigDefaults {
    // iOS 18 .header() / .footer() adapt to the list they're in (grouped, plain or sidebar).
    const style = this.styleName;
    const a = this.listEnvironment?.appearance;
    const grouped = a === 'grouped' || a === 'insetGrouped';
    const name = style === 'header' ? (grouped ? 'groupedHeader' : a === 'sidebar' || a === 'sidebarPlain' ? 'sidebarHeader' : 'plainHeader')
      : style === 'footer' ? (grouped ? 'groupedFooter' : 'plainFooter')
      : style === 'cell' && (a === 'sidebar' || a === 'sidebarPlain') ? 'sidebarCell' : style; // .cell() adapts to a sidebar list
    return listContentDefaults[name] ?? listContentDefaults.cell;
  }

  protected override render() {
    const d = this.defaults;
    const sel = this.selectedForeground;
    // probe (iPadOS 18 sidebar, unfocused selection): label at 80% alpha, medium weight
    const selColor = 'color-mix(in srgb, var(--ui-color-label) 80%, transparent)';
    const textColor = sel ? selColor : cssColor(this.textColor ?? d.text.color);
    const secColor = sel ? selColor : cssColor(this.secondaryTextColor ?? d.secondary.color);
    const transform = this.textTransform ?? d.text.transform;
    const lines = this.numberOfLines ?? d.text.numberOfLines;
    // probe (Settings footer, 2 lines = 31.67 pt): a grouped header/footer's wrapped lines sit lineHeight apart, with no
    // font leading between them (unlike a cell's label).
    const noLeading = d === listContentDefaults.groupedFooter || d === listContentDefaults.groupedHeader;
    const side = this.prefersSideBySideTextAndSecondaryText ?? d.sideBySide;
    // probe: a symbol slot is 24 pt, glyph centred, text 16 pt later (12 in sidebars); a bitmap takes its own width unless reservedLayoutWidth is set
    const sidebarish = this.styleName.startsWith('sidebar') || this.styleName.startsWith('accompanied') || d === listContentDefaults.sidebarCell;
    const imgPad = this.imageToTextPadding ?? (sidebarish ? 12 : 16);
    const reserved = this.imageReservedWidth ?? 24;
    const vPad = this.textToSecondaryTextVerticalPadding ?? (sidebarish ? 3 : 0);
    const hPad = this.textToSecondaryTextHorizontalPadding ?? 8;
    const [mt, mb] = this.directionalLayoutMargins ? [this.directionalLayoutMargins.top, this.directionalLayoutMargins.bottom] : d.margins;
    this.style.paddingBlock = `${mt}px ${mb}px`;
    // A standalone content view hosted in a list cell's contentView (light DOM) carries the cell's own horizontal layout
    // margins (UIListContentView.directionalLayoutMargins: the row's leading / trailing inset), as UIKit's does.
    const hostCell = this.parentElement as (HTMLElement & { autoLayoutMargins?(): { leading: number; trailing: number } }) | null;
    const hm = hostCell?.shadowRoot?.querySelector('.row') ? hostCell.autoLayoutMargins?.() : undefined;
    this.style.paddingInline = hm ? `${hm.leading}px ${hm.trailing}px` : '';
    // XCUITest frames (project-home-new-project): a cell-hosted content view is at least the 44 pt list-cell height (text 42.7 pt + 4 pt margins grew the row 1 pt short)
    this.style.minHeight = hm && !sidebarish ? 'var(--ui-m-list-cell-min-height)' : '';
    const textTransform = transform === 'capitalized' ? 'capitalize' : transform;
    const textFont = sel ? 'system:17:medium' : (this.textFont ?? d.text.font);
    const secondaryFont = this.secondaryTextFont ?? d.secondary.font;
    const clamp = lines > 1 ? `-webkit-line-clamp:${lines};` : '';
    // An explicit imageProperties.tintColor survives selection (the Swift build's tinted project symbols).
    const imgTint = sel && !this.imageTintColor ? selColor : cssColor(this.imageTintColor ?? d.imageTint);
    const img = toImage(this.image);
    const isSymbol = !!img?.isSymbolImage;
    // imageProperties.preferredSymbolConfiguration replaces the cell's default (the text style at large scale), as in UIKit.
    const pref = this.preferredSymbolConfiguration;
    // Non-symbol images keep their size up to imageProperties.maximumSize (29 pt when the size is unknown).
    const natural = img && !isSymbol ? img.size : null;
    const max = this.imageMaximumSize;
    const w = natural?.width ? (max ? Math.min(max, natural.width) : natural.width) : (max ?? 29);
    const h = natural?.height ? (max ? Math.min(max, natural.height) : natural.height) : (max ?? 29);
    const image = img ? html`<span class="image ${isSymbol ? 'symbol' : ''}" part="image" style="margin-inline-end:${imgPad}px;width:${isSymbol || this.imageReservedWidth != null ? Math.max(reserved, isSymbol ? 0 : w) : w}px;">
        ${isSymbol
          ? html`<ui-image-view .image=${img} text-style=${pref ? nothing : 'body'} symbol-scale=${pref ? nothing : 'large'} .preferredSymbolConfiguration=${pref} tint-color=${imgTint}></ui-image-view>`
          : html`<ui-image-view .image=${img} style="width:${w}px;height:${h}px;border-radius:${this.imageCornerRadius}px;overflow:hidden;display:block"></ui-image-view>`}
      </span>` : nothing;
    const hasSecondary = !!this.secondaryText || !!this.secondaryAttributedText?.length;
    const secondaryLines = this.secondaryNumberOfLines ?? d.secondary.numberOfLines;
    const secondaryClamp = secondaryLines > 1 ? `-webkit-line-clamp:${secondaryLines};` : '';
    return html`${image}<span class="texts ${side ? 'side' : ''}" style="column-gap:${hasSecondary ? hPad : 0}px;row-gap:${hasSecondary ? vPad : 0}px">
      <span class="text ${lines === 1 ? 'single' : clamp ? 'clamp' : ''}" part="text" style="${fontDeclarations(textFont)};${lines === 1 || noLeading ? '' : wrappingLineCSS(textFont, this.traitCollection)}color:${textColor};text-transform:${textTransform};text-align:${align(this.textAlignment)};${clamp}">${this.attributedText ? this.renderAttributed(this.attributedText) : this.text ?? nothing}<slot></slot></span>
      ${hasSecondary ? html`<span class="secondary ${secondaryLines === 1 ? 'single' : secondaryClamp ? 'clamp' : ''}" part="secondary-text" style="${fontDeclarations(secondaryFont)};${secondaryLines === 1 ? '' : wrappingLineCSS(secondaryFont, this.traitCollection)}color:${secColor};text-align:${align(this.secondaryTextAlignment)};${secondaryClamp}">${this.secondaryAttributedText ? this.renderAttributed(this.secondaryAttributedText) : this.secondaryText}</span>` : nothing}
    </span>`;
  }
}
/** TextProperties.alignment as CSS (natural follows the writing direction). */
function align(alignment: UIListContentTextAlignment | null): string {
  return alignment === 'center' ? 'center' : alignment === 'justified' ? 'justify' : 'start';
}

define('ui-list-content-view', UIListContentView);
declare global { interface HTMLElementTagNameMap { 'ui-list-content-view': UIListContentView } }
