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
import { fontDeclarations, attributedRunStyle, wrappingLineCSS, attachmentBoundsCSS, middleTruncated, middleTruncationCSS } from '../shared.js';
import type { NSLineBreakMode } from '../../foundation/geometry.js';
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
    textLineBreakMode: { attribute: 'text-line-break-mode' },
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
    selectedTint: { type: Boolean, attribute: 'selected-tint' },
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

  /** UIKit lays a label out on a device-pixel origin (rounded half up, relative to its cell); WebKit draws a fractional
   *  origin a pixel high when the fraction is just under .5 (probe: list-inset-grouped, 11.83 pt in a 44 pt row is 12.0). */
  #snap = () => {
    const texts = this.shadowRoot?.querySelector<HTMLElement>('.texts');
    const text = this.shadowRoot?.querySelector<HTMLElement>('.text');
    if (!texts || !text) return;
    texts.style.top = '';
    const scale = this.traitCollection.displayScale || 1;
    // Measured in layout units: an ancestor transform that is still running (the app's launch zoom runs for ~0.5 s, after the last
    // update) scales the rects, which skewed the snap by up to 0.25 pt and flipped rows a pixel between captures. The cell's
    // computed height is its untransformed size, so rect / layout gives the scale to divide out.
    const cell = ((this.getRootNode() as ShadowRoot).host as HTMLElement | undefined) ?? this;
    const cellRect = cell.getBoundingClientRect();
    const layoutH = parseFloat(getComputedStyle(cell).height);
    const k = layoutH > 0 && cellRect.height > 0 ? cellRect.height / layoutH : 1;
    const y = (text.getBoundingClientRect().top - cellRect.top) / k - (parseFloat(getComputedStyle(text).marginTop) || 0);
    // Layout is in 1/64 pt, so a tie (11.75 pt at 2x) must round up whatever float noise the scale division left (up to ~5e-5).
    const delta = Math.round(y * scale + 1e-3) / scale - y;
    // Whole 1/64 units, or the divided-out scale's float noise tips the offset into the next layout unit (a 1/64 pt step moved a
    // text origin across a device pixel in some captures and not others).
    const exact = Math.round(delta * 64) / 64;
    if (Math.abs(exact) > 1e-3 && Math.abs(delta) < 0.5) texts.style.top = `${exact}px`;
  };
  #snapObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.#snap());
  protected override firstUpdated(changed: PropertyValues) {
    super.firstUpdated(changed);
    this.#snapObserver?.observe(this);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.#snapObserver?.disconnect(); }
  override connectedCallback() { super.connectedCallback(); if (this.hasUpdated) this.#snapObserver?.observe(this); }
  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.#snap();
    // The cell may still move after this pass (its list lays rows out, then measures and repositions them): snap again once the frame
    // and the fonts have settled.
    requestAnimationFrame(() => requestAnimationFrame(() => this.#snap()));
    document.fonts?.ready.then(() => this.#snap());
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
  /** textProperties.lineBreakMode (null: byTruncatingTail) */
  textLineBreakMode: NSLineBreakMode | null = null;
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
    this.textLineBreakMode = c.textProperties.lineBreakMode ?? null;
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
  /** With selectedForeground: the selected row's text and symbol take the tint colour (the tab bar controller's sidebar) rather than 80% label. */
  selectedTint = false;

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; align-items: center; min-width: 0; flex: 1; }
    .image { flex: none; display: flex; align-items: center; justify-content: center; }
    /* probe (list-sidebar, list-inset-grouped): a large-scale symbol (26–26.7 pt) sits centred in a 44 pt row,
       8.7–9 pt from its edges — inside the 11 pt text margins — without growing the row (a zero-height slot: the glyph overflows it, centred). */
    .image.symbol { height: 0; overflow: visible; }
    .image img { display: block; object-fit: cover; }
    .texts { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; }
    /* prefersSideBySideTextAndSecondaryText: side by side when both fit unbroken, else the secondary text wraps under the
       text, leading-aligned (UIKit stacks them, as at accessibility sizes). */
    .texts.side { flex-direction: row; flex-wrap: wrap; align-items: baseline; justify-content: space-between; }
    .text, .secondary { min-width: 0; overflow-wrap: anywhere; }
    .texts.side .secondary { text-align: end; flex: 0 1 auto; }
    .texts.side .text { flex: 1 0 auto; max-width: 100%; }
    .clamp { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
    /* numberOfLines 1: one line truncated at its end, mid-word as UILabel's byTruncatingTail does. A one-line clamp
       would wrap at a word and drop it. */
    .single { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .attachment { display: inline-flex; vertical-align: -0.12em; }
    ${middleTruncationCSS}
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
      // A newline in attributed text breaks the line, as in UILabel (inline spans would fold it into a space).
      const lines = r.text.split(/\n|\u2028/);
      return html`<span style=${attributedRunStyle(r.attributes)}>${lines.map((line, n) => (n === 0 ? line : html`<br>${line}`))}</span>`;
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
    // probe (iPadOS 18 tab bar controller sidebar): the selected row is tint-coloured, text and symbol, at the same medium weight
    const selColor = this.selectedTint ? 'var(--ui-tint)' : 'color-mix(in srgb, var(--ui-color-label) 80%, transparent)';
    // probe (tab bar controller sidebar, dark): the selected row's text stays label white while its symbol takes the tint
    const textSel = this.selectedTint && this.traitCollection.isDark ? 'var(--ui-color-label)' : selColor;
    const textColor = sel ? textSel : cssColor(this.textColor ?? d.text.color);
    // probe (tab bar controller sidebar, dark): the selected row's secondary text keeps secondaryLabel (165,165,172 on the pill)
    const secSel = this.selectedTint && this.traitCollection.isDark ? 'var(--ui-color-secondary-label)' : textSel;
    const secColor = sel ? secSel : cssColor(this.secondaryTextColor ?? d.secondary.color);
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
    // 1/64 pt of the bottom margin moves to the top: a block centred in a 44 pt row (4.656 pt) then lands on UIKit's 4.667 pt
    // device pixel instead of the one above it, which WebKit snaps text down to.
    // A grouped header / footer label has no trimmed margins to round up: its line box lands 1/64 pt short of UIKit's
    // pixel-ceiled 15.667 pt, so the block keeps the bottom margin whole (the 38.667 pt header, cells 0.01 pt late).
    this.style.paddingBlock = `${mt + 1 / 64}px ${noLeading ? mb : mb - 1 / 64}px`;
    // A standalone content view hosted in a list cell's contentView (light DOM) carries the cell's own horizontal layout
    // margins (UIListContentView.directionalLayoutMargins: the row's leading / trailing inset), as UIKit's does.
    const hostCell = this.parentElement as (HTMLElement & { autoLayoutMargins?(): { leading: number; trailing: number } }) | null;
    const hm = hostCell?.shadowRoot?.querySelector('.row') ? hostCell.autoLayoutMargins?.() : undefined;
    this.style.paddingInline = hm ? `${hm.leading}px ${hm.trailing}px` : '';
    // XCUITest frames (project-home-new-project): a cell-hosted content view is at least the 44 pt list-cell height (text 42.7 pt + 4 pt margins grew the row 1 pt short)
    this.style.minHeight = hm && !sidebarish ? 'var(--ui-m-list-cell-min-height)' : '';
    const textTransform = transform === 'capitalized' ? 'capitalize' : transform;
    const textFont = sel ? 'system:17:medium' : (this.textFont ?? d.text.font);
    // probe (tab bar controller sidebar, selected row): the medium weight is the row's body text style at another weight, so its line
    // box keeps body's metrics (22 pt pitch, leading trimmed); a bare system font has no leading and sat the title 1 px low.
    // The sidebar header is the same (body, medium): measured, its label sat 1 px low with a bare 17 pt system font's 20.5 pt line.
    const lineFont = this.textFont ?? (d === listContentDefaults.sidebarHeader ? 'body' : d.text.font);
    const secondaryFont = this.secondaryTextFont ?? d.secondary.font;
    const clamp = lines > 1 ? `-webkit-line-clamp:${lines};` : '';
    // An explicit imageProperties.tintColor survives selection (the Swift build's tinted project symbols).
    // probe (Projects move-page / labels picker behind a sheet): tintAdjustmentMode = .dimmed greys an explicit
    // imageProperties.tintColor too, to the same neutral as the inherited tint (--ui-tint).
    const dimmed = this.traitEnvironment.tintAdjustmentMode === 'dimmed' && !!this.imageTintColor;
    // UIKit measured on the Labels picker / Move Page sheets (symbol pixels after the dim layer): a dimmed explicit tint is
    // the colour's luma (Rec. 601) as a grey, lifted by 48 levels in light, before the dim layer (post-dim 0.88 x luma + 42 light,
    // about 0.71-0.77 x luma dark; green / red / blue symbols 167 / 143 / 132 light, 107 / 85 / 78 dark).
    const luma = (k: number) => `rgb(from ${cssColor(this.imageTintColor)} calc(0.299 * r + 0.587 * g + 0.114 * b + ${k}) calc(0.299 * r + 0.587 * g + 0.114 * b + ${k}) calc(0.299 * r + 0.587 * g + 0.114 * b + ${k}))`;
    const imgTint = dimmed ? `light-dark(${luma(48)}, ${luma(0)})` : sel && !this.imageTintColor ? selColor : cssColor(this.imageTintColor ?? d.imageTint);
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
      <span class="text ${lines === 1 ? 'single' : clamp ? 'clamp' : ''}" part="text" style="${fontDeclarations(textFont)};${lines === 1 || noLeading ? '' : lineUnits(wrappingLineCSS(lineFont, this.traitCollection))}color:${textColor};text-transform:${textTransform};text-align:${align(this.textAlignment)};${clamp}">${this.attributedText ? this.renderAttributed(this.attributedText) : lines === 1 ? (this.text !== null && this.textLineBreakMode === 'byTruncatingMiddle' ? middleTruncated(this.text) : this.text ?? nothing) : noOrphan(this.text)}<slot></slot></span>
      ${hasSecondary ? html`<span class="secondary ${secondaryLines === 1 ? 'single' : secondaryClamp ? 'clamp' : ''}" part="secondary-text" style="${fontDeclarations(secondaryFont)};${secondaryLines === 1 ? '' : lineUnits(wrappingLineCSS(secondaryFont, this.traitCollection))}color:${secColor};text-align:${align(this.secondaryTextAlignment)};${secondaryClamp}">${this.secondaryAttributedText ? this.renderAttributed(this.secondaryAttributedText) : secondaryLines === 1 ? this.secondaryText : noOrphan(this.secondaryText)}</span>` : nothing}
    </span>`;
  }
}
/** WebKit lays out in 1/64 px and truncates a negative margin toward zero, so each trimmed label came out up to 0.03 pt too
 *  tall (a 34.667 pt text block laid out 34.719, rows 46.375 instead of 46.333 and the list ending 1 px low). Rounding the
 *  top margin down and the bottom one up to 1/64 lays each label out 0.01 pt above UIKit's pixel-ceiled height, never below
 *  (below, rows after the first drifted across a device pixel and drew 1 px high). */
function lineUnits(css: string): string {
  return css.replace(/margin-block:(-?[\d.]+)px (-?[\d.]+)px/, (_, a, b) => {
    const top = Math.floor(Number(a) * 64 + 1e-6);
    const total = Math.ceil((Number(a) + Number(b)) * 64 - 1e-6);
    return `margin-block:${top / 64}px ${(total - top) / 64}px`;
  });
}
/** UILabel's line breaking is greedy but never leaves a single word alone on the last line (probe: list-subtitle-lines,
 *  list-inset-grouped-sections): the last two words are kept together, which CSS `text-wrap: pretty` only approximates. */
function noOrphan(text: string | null) {
  const m = text?.match(/^(.*\S)\s+(\S+\s+\S+)$/s);
  return m ? html`${m[1]} <span style="white-space:nowrap">${m[2]}</span>` : text ?? nothing;
}
/** TextProperties.alignment as CSS (natural follows the writing direction). */
function align(alignment: UIListContentTextAlignment | null): string {
  return alignment === 'center' ? 'center' : alignment === 'justified' ? 'justify' : 'start';
}

define('ui-list-content-view', UIListContentView);
declare global { interface HTMLElementTagNameMap { 'ui-list-content-view': UIListContentView } }
