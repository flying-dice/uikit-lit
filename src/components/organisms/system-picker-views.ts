/**
 * UIColorPickerViewController and UIFontPickerViewController: the controllers (state + delegate) and the picker
 * views they present. Present the view in a sheet (<ui-sheet>) as UIKit does.
 *
 *   const picker = new UIColorPickerViewController();
 *   picker.selectedColor = '#ff9500';
 *   picker.supportsAlpha = true;
 *   picker.delegate = { colorPickerViewControllerDidSelectColor: (p, color, continuously) => paint(color) };
 *   sheet.append(picker.view);
 *
 * The visuals are the kit's own (swatch grid, sliders, family list built from kit tokens); they are not measured
 * against UIKit's system pickers, which are out-of-process OS UI.
 */
import { LitElement, html, css, nothing } from 'lit';
import { define } from '../../foundation/view.js';

// ── colour maths (UIColor getHue:saturation:brightness:alpha: and friends) ──

export interface RGBA { r: number; g: number; b: number; a: number }
export interface HSBA { h: number; s: number; b: number; a: number }

export function hsbToRGB({ h, s, b, a }: HSBA): RGBA {
  const f = (n: number) => { const k = (n + h * 6) % 6; return b - b * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return { r: f(5), g: f(3), b: f(1), a };
}
export function rgbToHSB({ r, g, b, a }: RGBA): HSBA {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return { h, s: max ? d / max : 0, b: max, a };
}
export function parseColor(css: string): RGBA | null {
  const hex = css.trim().match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let v = hex[1];
    if (v.length === 3 || v.length === 4) v = [...v].map((c) => c + c).join('');
    if (v.length !== 6 && v.length !== 8) return null;
    const n = (i: number) => parseInt(v.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: v.length === 8 ? n(6) : 1 };
  }
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return p.length >= 3 ? { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p[3] ?? 1 } : null;
}
export function formatColor({ r, g, b, a }: RGBA): string {
  const c = (n: number) => Math.round(n * 255);
  return a >= 1 ? `rgb(${c(r)}, ${c(g)}, ${c(b)})` : `rgba(${c(r)}, ${c(g)}, ${c(b)}, ${+a.toFixed(3)})`;
}
export function hexString({ r, g, b, a }: RGBA): string {
  const h = (n: number) => Math.round(n * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}${a < 1 ? h(a) : ''}`.toUpperCase();
}

// ── UIColorPickerViewController ──

export interface UIColorPickerViewControllerDelegate {
  /** colorPickerViewController(_:didSelect:continuously:) */
  colorPickerViewControllerDidSelectColor?(picker: UIColorPickerViewController, color: string, continuously: boolean): void;
  colorPickerViewControllerDidFinish?(picker: UIColorPickerViewController): void;
}

export class UIColorPickerViewController {
  /** UIViewController.title: the header; en-GB regions say "Colours" like the system picker. */
  title = typeof navigator !== 'undefined' && /^en-(GB|AU|NZ|IE|ZA|IN)/i.test(navigator.language) ? 'Colours' : 'Colors';
  supportsAlpha = true;
  delegate: UIColorPickerViewControllerDelegate | null = null;
  private _selected: RGBA = { r: 0, g: 122 / 255, b: 1, a: 1 };

  /** selectedColor: a CSS colour string. */
  get selectedColor(): string { return formatColor(this._selected); }
  set selectedColor(css: string) {
    const c = parseColor(css);
    if (c) { this._selected = this.supportsAlpha ? c : { ...c, a: 1 }; this._view?.requestUpdate(); }
  }
  get selectedRGBA(): RGBA { return { ...this._selected }; }

  /** The picker UI changed the colour. */
  select(color: RGBA, continuously: boolean) {
    this._selected = this.supportsAlpha ? color : { ...color, a: 1 };
    this.delegate?.colorPickerViewControllerDidSelectColor?.(this, this.selectedColor, continuously);
    this._view?.requestUpdate();
  }
  finish() { this.delegate?.colorPickerViewControllerDidFinish?.(this); }

  private _view?: UIColorPickerView;
  get view(): UIColorPickerView {
    if (!this._view) { this._view = document.createElement('ui-color-picker') as UIColorPickerView; this._view.controller = this; }
    return this._view;
  }
}

/**
 * The grid UIKit's picker opens on: 10 rows by 12 columns, grayscale first. These are the swatches the system picker
 * draws (sampled from UIColorPickerViewController's Grid page, sRGB), not a formula.
 */
const GRID_HEX = [
  ['#ffffff', '#ebebeb', '#d6d6d6', '#c2c2c2', '#adadad', '#999999', '#858585', '#707070', '#5c5c5c', '#474747', '#333333', '#000000'],
  ['#00374a', '#011d57', '#11053b', '#2e063d', '#3c071b', '#5c0701', '#5a1c00', '#583300', '#563d00', '#666100', '#4f5504', '#263e0f'],
  ['#004d65', '#012f7b', '#1a0a52', '#450d59', '#551029', '#831100', '#7b2900', '#7a4a00', '#785800', '#8d8602', '#6f760a', '#38571a'],
  ['#016e8f', '#0042a9', '#2c0977', '#61187c', '#791a3d', '#b51a00', '#ad3e00', '#a96800', '#a67b01', '#c4bc00', '#9ba50e', '#4e7a27'],
  ['#008cb4', '#0056d6', '#371a94', '#7a219e', '#99244f', '#e22400', '#da5100', '#d38301', '#d19d01', '#f5ec00', '#c3d117', '#669d34'],
  ['#00a1d8', '#0061fe', '#4d22b2', '#982abc', '#b92d5d', '#ff4015', '#ff6a00', '#ffab01', '#fdc700', '#fefb41', '#d9ec37', '#76bb40'],
  ['#01c7fc', '#3a87fe', '#5e30eb', '#be38f3', '#e63b7a', '#ff6250', '#ff8648', '#feb43f', '#fecb3e', '#fff76b', '#e4ef65', '#96d35f'],
  ['#52d6fc', '#74a7ff', '#864ffe', '#d357fe', '#ee719e', '#ff8c82', '#ffa57d', '#ffc777', '#ffd977', '#fff994', '#eaf28f', '#b1dd8b'],
  ['#93e3fd', '#a7c6ff', '#b18cfe', '#e292fe', '#f4a4c0', '#ffb5af', '#ffc5ab', '#ffd9a8', '#fee4a8', '#fffbb9', '#f2f7b7', '#cde8b5'],
  ['#cbf0ff', '#d3e2ff', '#d9c9fe', '#efcaff', '#f9d3e0', '#ffdbd8', '#ffe2d6', '#ffecd4', '#fff2d5', '#fefcdd', '#f7fadb', '#dfeed4'],
];
export function colorGrid(): RGBA[][] {
  return GRID_HEX.map((row) => row.map((h) => parseColor(h)!));
}

/** The recent-colours strip under the opacity slider: the selected colour as a pill, then these system swatches. */
const RECENT_SWATCHES = ['#000000', '#0061fd', '#32c759', '#ffcc02', '#ff3a30', '#d9d9d9'];

type ColorPickerPage = 'grid' | 'spectrum' | 'sliders';

export class UIColorPickerView extends LitElement {
  static override properties = { controller: { attribute: false }, page: { state: true } };
  controller: UIColorPickerViewController = new UIColorPickerViewController();
  /** The segmented control's selection: Grid, Spectrum or Sliders. */
  page: ColorPickerPage = 'grid';

  static override styles = css`
    :host { display: block; position: relative; overflow: hidden; font: var(--ui-font-body, 17px/22px system-ui); color: var(--ui-color-label); background: var(--ui-color-system-background); box-sizing: border-box; padding-inline: 16px 14px; }
    .header { position: relative; height: 58px; width: 400.67px; margin-left: -16px; display: flex; align-items: center; justify-content: center; }
    .header h1 { position: relative; top: 1.4px; margin: 0; font: 600 17px/22px var(--ui-font-family, system-ui); }
    .eyedropper { position: absolute; left: 18.7px; top: 19px; width: 23px; height: 23px; display: block; color: var(--ui-color-tint-color); }
    ui-segmented-control { width: 370px; }
    .grid { display: grid; grid-template-columns: repeat(12, 31px); grid-template-rows: 31px 30.6667px 31px 30.6667px 31px 30.6667px 31px 30.6667px 31px 30.6667px; margin-top: 15px; width: 372px; border-radius: 10px; overflow: hidden; }
    .grid button { appearance: none; border: 0; padding: 0; margin: 0; cursor: pointer; }
    .grid button[aria-pressed='true'] { box-shadow: inset 0 0 0 2px var(--ui-color-label); }
    .spectrum { margin-top: 15px; width: 372px; height: 310px; border-radius: 10px;
      background: linear-gradient(to bottom, transparent, #fff), linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00); }
    .section { margin-top: 16px; font: 600 13px/18px var(--ui-font-family, system-ui); letter-spacing: 0; text-transform: uppercase; color: var(--ui-color-secondary-label); }
    .opacity { display: flex; align-items: center; height: 36px; margin-top: 4.67px; width: 370px; }
    .track { position: relative; flex: none; width: 278px; height: 36px; border-radius: 18px; overflow: hidden; box-shadow: inset 0 0 0 0.33px var(--ui-color-separator);
      background-image: linear-gradient(to right, transparent, var(--_c)),
        conic-gradient(var(--ui-color-system-background) 25%, #d0d4dc 0 50%, var(--ui-color-system-background) 0 75%, #d0d4dc 0);
      background-size: 100% 100%, 24px 24px; }
    .opacity input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
    .thumb { position: absolute; top: 2px; width: 32px; height: 32px; border-radius: 16px; background: var(--ui-color-system-background); pointer-events: none; }
    .thumb::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--_c); box-shadow: 0 0 3px rgba(0, 0, 0, 0.3); }
    .opacity output { flex: 1; padding-left: 14.67px; text-align: center; font-variant-numeric: tabular-nums; }
    hr { border: 0; height: 0.33px; margin: 22px 0 0; width: 370px; background: var(--ui-color-separator); }
    .recents { position: relative; display: flex; align-items: flex-start; height: 31px; margin-top: 22.33px; width: 372px; }
    .recents .selected { width: 77.33px; height: 31px; border-radius: 8px; flex: none; }
    .recents .swatch { position: absolute; top: 0; width: 31px; height: 31px; border-radius: 15.5px; margin: 0; padding: 0; border: 0; cursor: pointer; }
    .row { display: flex; align-items: center; gap: 12px; margin-top: 16px; }
    .row label { width: 72px; color: var(--ui-color-secondary-label); }
    .row input[type='range'] { flex: 1; }
    .row output { width: 40px; text-align: right; font-variant-numeric: tabular-nums; }
    input.hex { flex: 1; font: inherit; color: inherit; background: var(--ui-color-secondary-system-fill); border: 0; border-radius: 8px; padding: 8px 12px; }
  `;

  protected override render() {
    const c = this.controller.selectedRGBA;
    const hex = hexString({ ...c, a: 1 });
    const solid = formatColor({ ...c, a: 1 });
    const chan = (name: string, key: 'r' | 'g' | 'b') => html`<div class="row"><label>${name}</label>
      <input type="range" min="0" max="255" .value=${String(Math.round(c[key] * 255))} aria-label=${name}
        @input=${(e: Event) => this.controller.select({ ...c, [key]: Number((e.target as HTMLInputElement).value) / 255 }, true)}
        @change=${(e: Event) => this.controller.select({ ...c, [key]: Number((e.target as HTMLInputElement).value) / 255 }, false)}>
      <output>${Math.round(c[key] * 255)}</output></div>`;
    const page = this.page;
    return html`
      <div class="header"><svg class="eyedropper" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.2 3.4a2.4 2.4 0 0 1 3.4 0l1.9 1.9a2.4 2.4 0 0 1 0 3.4l-2.6 2.5-5.3-5.3z" fill="currentColor"/><path d="M12.4 7.1l5.3 5.3M13.3 9.8L5.1 18 4 21l3-1.1 8.2-8.2"/><path d="M11 6l7 7" stroke-width="2.6"/></svg><h1>${this.controller.title}</h1></div>
      <ui-segmented-control items="Grid,Spectrum,Sliders" selected-segment-index=${['grid', 'spectrum', 'sliders'].indexOf(page)}
        @valueChanged=${(e: Event) => { this.page = (['grid', 'spectrum', 'sliders'] as const)[(e.target as unknown as { selectedSegmentIndex: number }).selectedSegmentIndex]; }}></ui-segmented-control>
      ${page === 'grid' ? html`<div class="grid" role="group" aria-label="Colors">${colorGrid().flat().map((sw) => html`
        <button aria-label=${hexString(sw)} aria-pressed=${hexString(sw) === hex}
          style="background:${formatColor(sw)}" @click=${() => this.controller.select({ ...sw, a: c.a }, false)}></button>`)}</div>`
        : page === 'spectrum' ? html`<div class="spectrum" role="img" aria-label="Spectrum"></div>`
        : html`<div style="width:370px">${chan('Red', 'r')}${chan('Green', 'g')}${chan('Blue', 'b')}
          <div class="row"><label>Hex</label><input class="hex" aria-label="Hex color" .value=${hexString(c)}
            @change=${(e: Event) => { const p = parseColor((e.target as HTMLInputElement).value); if (p) this.controller.select(p, false); }}></div></div>`}
      ${this.controller.supportsAlpha ? html`
        <div class="section">Opacity</div>
        <div class="opacity"><div class="track" style="--_c:${solid}">
          <input type="range" min="0" max="100" .value=${String(Math.round(c.a * 100))} aria-label="Opacity"
            @input=${(e: Event) => this.controller.select({ ...c, a: Number((e.target as HTMLInputElement).value) / 100 }, true)}
            @change=${(e: Event) => this.controller.select({ ...c, a: Number((e.target as HTMLInputElement).value) / 100 }, false)}>
          <div class="thumb" style="left:${c.a * 244}px;--_c:${formatColor(c)}"></div></div>
          <output>${Math.round(c.a * 100)}%</output></div>` : nothing}
      <hr>
      <div class="recents"><div class="selected" style="background:${formatColor(c)}" role="img" aria-label="Selected color"></div>
        ${RECENT_SWATCHES.map((h, i) => html`<button class="swatch" style="left:${96.5 + 48 * i}px;background:${h}" aria-label=${h}
          @click=${() => this.controller.select({ ...parseColor(h)!, a: c.a }, false)}></button>`)}</div>`;
  }
}
define('ui-color-picker', UIColorPickerView);

// ── UIFontPickerViewController ──

export interface UIFontPickerViewControllerConfiguration {
  includeFaces: boolean;
  displayUsingSystemFont: boolean;
  /** UIFontDescriptor.SymbolicTraits names, e.g. 'traitMonoSpace'. */
  filteredTraits: string[];
  filteredLanguages: string[];
}
export interface UIFontPickerViewControllerDelegate {
  fontPickerViewControllerDidPickFont?(picker: UIFontPickerViewController, font: { family: string; face?: string }): void;
  fontPickerViewControllerDidCancel?(picker: UIFontPickerViewController): void;
}

/** UIFont.familyNames on iOS 18 (the families UIFontPickerViewController lists on a stock device). */
const defaultFamilies = [
  'Academy Engraved LET', 'Al Nile', 'American Typewriter', 'Apple Color Emoji', 'Apple SD Gothic Neo', 'Apple Symbols',
  'Arial', 'Arial Hebrew', 'Arial Rounded MT Bold', 'Avenir', 'Avenir Next', 'Avenir Next Condensed',
  'Baskerville', 'Bodoni 72', 'Bodoni 72 Oldstyle', 'Bodoni 72 Smallcaps', 'Bodoni Ornaments', 'Bradley Hand',
  'Chalkboard SE', 'Chalkduster', 'Charter', 'Cochin', 'Copperplate', 'Courier New',
  'Damascus', 'Devanagari Sangam MN', 'Didot', 'DIN Alternate', 'DIN Condensed', 'Euphemia UCAS',
  'Farah', 'Futura', 'Galvji', 'Geeza Pro', 'Georgia', 'Gill Sans',
  'Grantha Sangam MN', 'Helvetica', 'Helvetica Neue', 'Hiragino Maru Gothic ProN', 'Hiragino Mincho ProN', 'Hiragino Sans',
  'Hoefler Text', 'Impact', 'Kailasa', 'Kefa', 'Khmer Sangam MN', 'Kohinoor Bangla',
  'Kohinoor Devanagari', 'Kohinoor Gujarati', 'Kohinoor Telugu', 'Lao Sangam MN', 'Malayalam Sangam MN', 'Marker Felt',
  'Menlo', 'Mishafi', 'Mukta Mahee', 'Myanmar Sangam MN', 'Noteworthy', 'Noto Nastaliq Urdu',
  'Noto Sans Kannada', 'Noto Sans Myanmar', 'Noto Sans Oriya', 'Noto Sans Syriac', 'Optima', 'Palatino',
  'Papyrus', 'Party LET', 'PingFang HK', 'PingFang MO', 'PingFang SC', 'PingFang TC',
  'Rockwell', 'Savoye LET', 'Sinhala Sangam MN', 'Snell Roundhand', 'STIX Two Math', 'STIX Two Text',
  'Symbol', 'Tamil Sangam MN', 'Thonburi', 'Times New Roman', 'Trebuchet MS', 'Verdana',
  'Zapf Dingbats', 'Zapfino',
];
/** Families whose macOS faces sit on a different baseline than the iOS builds UIKit draws (pt, positive moves down). */
const baselineShift: Record<string, number> = { 'Al Nile': 4, 'Arial Hebrew': 3 };
/** Families with no Latin glyphs: UIKit draws the name in the system font, but WebKit would spread it with the emoji space glyph. */
const noLatin = new Set(['Apple Color Emoji']);
const monospaced = new Set(['Courier New', 'Menlo']);

export class UIFontPickerViewController {
  configuration: UIFontPickerViewControllerConfiguration;
  selectedFontDescriptor: { family: string; face?: string } | null = null;
  delegate: UIFontPickerViewControllerDelegate | null = null;
  /** Families offered: the web cannot enumerate installed fonts, so apps may pass their own list. */
  families: string[] = defaultFamilies;

  constructor(configuration: Partial<UIFontPickerViewControllerConfiguration> = {}) {
    this.configuration = { includeFaces: false, displayUsingSystemFont: false, filteredTraits: [], filteredLanguages: [], ...configuration };
  }

  /** The families that pass the configuration's filters, filtered by a search term. */
  visibleFamilies(search = ''): string[] {
    const q = search.trim().toLowerCase();
    return this.families.filter((f) => (!this.configuration.filteredTraits.includes('traitMonoSpace') || monospaced.has(f)) && f.toLowerCase().includes(q));
  }
  pick(family: string, face?: string) {
    this.selectedFontDescriptor = { family, face };
    this.delegate?.fontPickerViewControllerDidPickFont?.(this, this.selectedFontDescriptor);
  }
  cancel() { this.delegate?.fontPickerViewControllerDidCancel?.(this); }

  private _view?: UIFontPickerView;
  get view(): UIFontPickerView {
    if (!this._view) { this._view = document.createElement('ui-font-picker') as UIFontPickerView; this._view.controller = this; }
    return this._view;
  }
}

export class UIFontPickerView extends LitElement {
  static override properties = { controller: { attribute: false }, search: { state: true } };
  controller: UIFontPickerViewController = new UIFontPickerViewController();
  search = '';

  static override styles = css`
    :host { display: block; position: relative; overflow: hidden; font: var(--ui-font-body, 17px/22px system-ui); color: var(--ui-color-label); background: var(--ui-color-system-grouped-background); }
    .search { position: relative; margin: 13px 16px 0; height: 36px; }
    .search ui-search-text-field { width: 100%; height: 36px; }
    .search ui-image-view { position: absolute; right: 8px; top: 8px; }
    .section h2 { margin: 0; padding: 1px 40.33px 0; font: 400 13px/18px var(--ui-font-family, system-ui); text-transform: uppercase; color: var(--ui-color-secondary-label); }
    ul { list-style: none; margin: 6.33px 20px 21px; padding: 0; border-radius: 10px; overflow: hidden; background: var(--ui-color-secondary-system-grouped-background); }
    li button { appearance: none; display: flex; align-items: center; justify-content: space-between; width: 100%; box-sizing: border-box; height: 44px; padding: 0 20.33px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
    li + li::before { content: ''; display: block; height: 0.33px; margin-left: 20.33px; background: var(--ui-color-separator); }
    li button span { position: relative; }
    li button[aria-current='true']::after { content: '✓'; color: var(--ui-color-tint-color); }
  `;

  protected override render() {
    const c = this.controller;
    const sections = new Map<string, string[]>();
    for (const f of c.visibleFamilies(this.search)) { const k = f[0].toUpperCase(); sections.set(k, [...(sections.get(k) ?? []), f]); }
    return html`
      <div class="search"><ui-search-text-field placeholder="Search" aria-label="Search fonts" .value=${this.search}
          @input=${(e: Event) => { this.search = (e.target as HTMLInputElement).value ?? ''; }}></ui-search-text-field>
        <ui-image-view image="mic.fill" point-size="17" tint-color="var(--ui-color-secondary-label)" aria-hidden="true"></ui-image-view></div>
      <div style="margin-top:${this.search ? 20 : 40}px">${[...sections].map(([letter, fs]) => html`
        <div class="section"><h2>${letter}</h2>
          <ul>${fs.map((f) => html`<li><button aria-current=${c.selectedFontDescriptor?.family === f}
            style=${c.configuration.displayUsingSystemFont || noLatin.has(f) ? (noLatin.has(f) && !c.configuration.displayUsingSystemFont ? 'letter-spacing:-0.41px' : '') : `font-family:'${f}', system-ui`}
            @click=${() => { c.pick(f); this.requestUpdate(); }}><span style=${baselineShift[f] && !c.configuration.displayUsingSystemFont ? `top:${baselineShift[f]}px` : ''}>${f}</span></button></li>`)}</ul></div>`)}</div>`;
  }
}
define('ui-font-picker', UIFontPickerView);
