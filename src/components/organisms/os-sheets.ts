/**
 * The kit-drawn twins of three iOS system sheets: the share sheet (UIActivityViewController), the document browser
 * (UIDocumentPickerViewController) and the print options sheet (UIPrintInteractionController). Each is the content of a
 * <ui-sheet>; `presentOSSheet` wraps one in a sheet and presents it. The browser APIs (Web Share, <input type=file>,
 * window.print) stay the mechanism where they exist: these sheets are the visual layer shown first.
 *
 * Geometry, colours and fonts are fitted to UIKit snapshots on iOS 18.2 (harness fixtures activity-sheet,
 * document-picker, print-sheet). The app icons are plain approximations drawn with kit symbols and shapes.
 */
import { html, svg, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { fontDeclarations } from '../shared.js';
import '../atoms/image-view.js';
import '../atoms/stepper.js';
import '../atoms/search-text-field.js';
import './sheet.js';

export type ShareAppIcon = 'messages' | 'mail' | 'reminders' | 'more' | 'notes' | 'airdrop';
export interface ShareApp { title: string; icon: ShareAppIcon; activityType?: string }
export interface ShareRow { title: string; image?: string | null; activityType?: string | null }

const sym = (name: string, size: number, weight = 'regular', color: string | null = 'var(--ui-color-label)') =>
  html`<ui-image-view image=${name} point-size=${size} symbol-weight=${weight} tint-color=${color ?? nothing}></ui-image-view>`;

/** Plain approximations of the app icons in the share sheet's app row (60 pt tiles). */
function appIcon(kind: ShareAppIcon) {
  switch (kind) {
    case 'reminders': return html`<div class="tile white"><div class="rem">${[['#007aff'], ['#ff3b30'], ['#ff9500']].map(([c]) => html`<div class="rr"><i style="border-color:${c}"><u style="background:${c}"></u></i><b></b></div>`)}</div></div>`;
    case 'more': return html`<div class="tile white"><div class="dots"><i></i><i></i><i></i></div></div>`;
    case 'messages': return html`<div class="tile" style="background:linear-gradient(#5bf675,#0cbd2a)">${sym('message.fill', 30, 'regular', '#fff')}</div>`;
    case 'mail': return html`<div class="tile" style="background:linear-gradient(#1a82fb,#1b6bf0)">${sym('envelope.fill', 28, 'regular', '#fff')}</div>`;
    case 'notes': return html`<div class="tile" style="background:linear-gradient(#ffe45c,#ffcc00)">${sym('note.text', 28, 'regular', '#fff')}</div>`;
    case 'airdrop': return html`<div class="tile" style="background:linear-gradient(#5bbcff,#1b7df0)">${sym('wifi', 28, 'regular', '#fff')}</div>`;
  }
}

const baseText = css`
  :host { display: block; position: relative; width: 100%; height: 100%; overflow: hidden; box-sizing: border-box; }
  .abs { position: absolute; }
  .t { position: absolute; white-space: nowrap; line-height: 1; }
`;

/** Share sheet content: link-preview header, app row, action rows, Edit Actions. */
export class UIActivitySheetView extends UIView {
  static override properties = {
    ...UIView.properties,
    heading: {}, subheading: {}, apps: { attribute: false }, rows: { attribute: false }, headerImage: { attribute: 'header-image' },
  };
  heading = 'Share';
  subheading = '';
  headerImage: string | null = 'safari';
  apps: ShareApp[] = [];
  rows: ShareRow[] = [];

  static override styles = [UIView.baseStyles, baseText, css`
    :host { background: var(--_bg); }
    .head { position: absolute; left: 0; right: 0; top: 0; height: 72px; }
    .thumb { position: absolute; left: 16px; top: 16px; width: 40px; height: 40px; background: #fff; display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .close { position: absolute; right: 13.1px; top: 13.6px; width: 30px; height: 30px; border-radius: 50%; background: var(--_close); display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .sep { position: absolute; left: 0; right: 0; top: 72px; height: 0.333px; background: var(--_sep); }
    .app { position: absolute; top: 94px; width: 60px; text-align: center; }
    .app .lbl { position: absolute; left: -14px; width: 88px; top: 64.5px; text-align: center; color: var(--ui-color-label); }
    .tile { position: relative; width: 60px; height: 60px; border-radius: 13.5px; display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .tile.white { background: var(--_tile); }
    .rem { position: absolute; left: 0; top: 0; width: 60px; height: 60px; }
    .rr { position: absolute; left: 7.5px; display: flex; align-items: center; height: 10px; width: 45px; }
    .rr:nth-child(1) { top: 11.5px; } .rr:nth-child(2) { top: 25.5px; } .rr:nth-child(3) { top: 39.5px; }
    .rr i { display: flex; align-items: center; justify-content: center; padding-top: 1.3px; } .rr u { width: 5px; height: 5px; border-radius: 50%; }
    .rr i { width: 10px; height: 10px; box-sizing: border-box; border: 1.6px solid; border-radius: 50%; flex: none; }
    .rr b { margin-left: 8px; flex: 1; height: 1.5px; background: #d1d1d6; }
    .dots { display: flex; gap: 3.6px; } .dots i { width: 7.6px; height: 7.6px; border-radius: 50%; background: #636366; }
    .group { position: absolute; left: 16px; right: 16px; top: 200px; border-radius: 12px; background: var(--_row); overflow: hidden; }
    .row { position: relative; height: 50px; display: flex; align-items: center; justify-content: space-between; padding: 0 13px 0 20px; cursor: pointer; }
    .row + .row::before { content: ''; position: absolute; left: 20px; right: 0; top: 0; height: 1px; background: var(--_sep); }
    .edit { position: absolute; left: 36px; color: var(--ui-color-tint, #007aff); cursor: pointer; }
  `];

  protected override render() {
    const dark = this.traitCollection.isDark;
    this.style.setProperty('--_bg', dark ? '#202020' : '#f6f6f6');
    this.style.setProperty('--_sep', dark ? '#3f3f42' : '#c0c0c2');
    this.style.setProperty('--_close', dark ? 'rgba(120,120,128,0.36)' : 'rgba(120,120,128,0.16)');
    this.style.setProperty('--_tile', dark ? '#fff' : '#fff');
    this.style.setProperty('--_row', dark ? '#3e3e40' : '#fff');
    const groupTop = 200, rowH = 50;
    return html`<div class="head">
        ${this.headerImage ? html`<div class="thumb">${sym(this.headerImage, 18, 'regular', '#8e8e93')}</div>` : nothing}
        <div class="t" style="left:${this.headerImage ? 64 : 16}px;top:${this.subheading ? 17.6 : 27}px;${fontDeclarations('system:15:semibold')};color:var(--ui-color-label)">${this.heading}</div>
        ${this.subheading ? html`<div class="t" style="left:64px;top:37.8px;${fontDeclarations('system:13:regular')};color:var(--ui-color-secondary-label)">${this.subheading}</div>` : nothing}
        <div class="close" part="close" @click=${() => this.dispatchEvent(new CustomEvent('close'))}>${sym('xmark', 13, 'bold', 'var(--ui-color-secondary-label)')}</div>
      </div><div class="sep"></div>
      ${this.apps.map((a, i) => html`<div class="app" style="left:${15 + i * 92.6}px" @click=${() => this.dispatchEvent(new CustomEvent('app', { detail: a }))}>${appIcon(a.icon)}<div class="lbl" style="${fontDeclarations('system:11:regular')}">${a.title}</div></div>`)}
      <div class="group" style="top:${groupTop}px">${this.rows.map((r) => html`<div class="row" @click=${() => this.dispatchEvent(new CustomEvent('row', { detail: r }))}>
        <span style="${fontDeclarations('body')};color:var(--ui-color-label)">${r.title}</span>${r.image ? sym(r.image, 22, 'regular') : nothing}</div>`)}</div>
      <div class="t edit" style="top:${groupTop + this.rows.length * rowH + 17}px;${fontDeclarations('body')}" @click=${() => this.dispatchEvent(new CustomEvent('editActions'))}>Edit Actions...</div>`;
  }
}
define('ui-activity-sheet-view', UIActivitySheetView);

/** Document browser content (UIDocumentBrowserViewController-style picker): title bar, search, empty state, tab bar. */
export class UIDocumentPickerView extends UIView {
  static override properties = { ...UIView.properties, heading: {}, tabs: { attribute: false }, selectedTab: { type: Number, attribute: 'selected-tab' } };
  heading = 'Recents';
  tabs: { title: string; image: string }[] = [
    { title: 'Recents', image: 'clock.fill' }, { title: 'Shared', image: 'folder.badge.person.crop' }, { title: 'Browse', image: 'folder.fill' },
  ];
  selectedTab = 0;

  static override styles = [UIView.baseStyles, baseText, css`
    :host { background: var(--ui-color-system-background); }
    .title { left: 0; right: 0; text-align: center; top: 18px; }
    .cancel { left: 286.6px; top: 18px; color: var(--ui-color-tint, #007aff); cursor: pointer; }
    .more { position: absolute; left: 360.6px; top: 17px; width: 22px; height: 22px; display: flex; }
    .search { position: absolute; left: 16px; top: 57px; width: 370px; height: 36px; border-radius: 10px; background: var(--ui-color-tertiary-system-fill); }
    .search ui-image-view { position: absolute; left: 5.7px; top: 7px; }
    .search .ph { position: absolute; left: 31.5px; top: 8.2px; color: var(--ui-color-secondary-label); white-space: nowrap; line-height: 1; }
    .empty { position: absolute; left: 0; right: 0; text-align: center; }
    .disc { position: absolute; left: 50%; top: 358px; width: 48px; height: 48px; margin-left: -24px; display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .tabbar { position: absolute; left: 0; right: 0; bottom: 0; height: 83px; display: flex; }
    .tab { flex: 1; position: relative; text-align: center; color: var(--_tabgray); }
    .tab.sel { color: var(--ui-color-tint, #007aff); }
    .tab ui-image-view { position: absolute; left: 50%; top: 5.6px; transform: translateX(-50%); }
    .tab .badge { position: absolute; left: 50%; top: 6.4px; margin-left: 2.6px; width: 14px; height: 14px; border-radius: 50%; background: var(--ui-color-system-background); display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .tab .badge ui-image-view { position: static; transform: none; }
    .tab .lb { position: absolute; left: 0; right: 0; top: 35px; }
    .tab .ring { position: absolute; left: 50%; top: 6px; width: 23px; height: 23px; margin-left: -11.5px; border-radius: 50%; background: var(--ui-color-tint, #007aff); display:flex; align-items:center; justify-content:center; }
  `];

  protected override render() {
    this.style.setProperty('--_tabgray', this.traitCollection.isDark ? '#828283' : '#999999');
    return html`<div class="t title" style="${fontDeclarations('system:17:semibold')};color:var(--ui-color-label)">${this.heading}</div>
      <div class="t cancel" style="${fontDeclarations('body')}" @click=${() => this.dispatchEvent(new CustomEvent('cancel'))}>Cancel</div>
      <div class="more">${sym('ellipsis.circle', 21, 'regular', null)}</div>
      <div class="search">${sym('magnifyingglass', 17, 'medium', 'var(--ui-color-secondary-label)')}<span class="ph" style="${fontDeclarations('body')}">Search</span></div>
      <div class="disc">${sym('clock.fill', 48, 'regular', 'var(--ui-color-system-gray)')}</div>
      <div class="t empty" style="top:425px;${fontDeclarations('title2.emphasized')};color:var(--ui-color-label)">No ${this.heading}</div>
      <div class="t empty" style="top:454px;${fontDeclarations('subheadline')};color:var(--ui-color-secondary-label)">Recently opened documents will appear here.</div>
      <div class="tabbar">${this.tabs.map((t, i) => html`<div class="tab ${i === this.selectedTab ? 'sel' : ''}" @click=${() => { this.selectedTab = i; this.dispatchEvent(new CustomEvent('tab', { detail: i })); }}>
        ${t.image === 'folder.badge.person.crop' ? html`${sym('folder.fill', 24, 'regular', 'var(--_tabgray)')}<span class="badge">${sym('person.crop.circle.fill', 13, 'regular', 'var(--_tabgray)')}</span>` : sym(t.image, i === this.selectedTab ? 23 : 24, 'regular', i === this.selectedTab ? null : 'var(--_tabgray)')}
        <div class="t lb" style="${fontDeclarations('system:10:medium')}">${t.title}</div></div>`)}</div>`;
  }
}
define('ui-document-picker-view', UIDocumentPickerView);

/** Print options content: Printer, Copies, Paper Size, Orientation, Scaling, Layout. */
export class UIPrintOptionsView extends UIView {
  static override properties = {
    ...UIView.properties, printer: {}, copies: { type: Number }, paperSize: { attribute: 'paper-size' }, orientation: {}, scale: { type: Number }, layout: {},
  };
  printer = 'No Printer Selected';
  copies = 1;
  paperSize = 'A4';
  orientation: 'portrait' | 'landscape' = 'portrait';
  scale = 100;
  layout = '1 page per sheet';
  /** Enabled once a printer is chosen; the browser's print dialog does that on the web, so the button stays available when set. */
  canPrint = false;

  static override styles = [UIView.baseStyles, baseText, css`
    :host { background: var(--_bg); }
    .cancel { left: 16.5px; top: 17.8px; color: var(--ui-color-tint, #007aff); cursor: pointer; }
    .title { left: 0; right: 0; text-align: center; top: 17.8px; }
    .share { left: 304.5px; top: 13px; } .print { right: 16px; top: 18px; }
    .grp { position: absolute; left: 20px; right: 20px; background: var(--_row); border-radius: 13px; overflow: hidden; }
    .row { position: relative; height: 44.333px; }
    .row:not(:last-child)::after { content: ''; position: absolute; left: 20px; right: 0; bottom: 0; height: 0.333px; background: var(--_sep); }
    .row .lb { position: absolute; left: 20px; top: 12.2px; color: var(--ui-color-label); white-space: nowrap; line-height: 1; }
    .row .val { position: absolute; right: 39px; top: 12.2px; color: var(--ui-color-secondary-label); white-space: nowrap; line-height: 1; }
    .row .chev { position: absolute; right: 19.5px; top: 15px; }
    .field { position: absolute; left: 164px; top: 6px; width: 76px; height: 32px; box-sizing: border-box; border: 0.333px solid var(--_fieldb); border-radius: 6px; background: var(--ui-color-tertiary-system-fill); display: flex; align-items: center; justify-content: center; padding-top: 1.3px; color: var(--ui-color-label); }
    ui-stepper { position: absolute; right: 20px; top: 6px; }
    .seg { position: absolute; right: 20px; top: 6px; width: 88px; height: 32px; border-radius: 8px; background: var(--ui-color-tertiary-system-fill); display: flex; padding: 2px; box-sizing: border-box; }
    .seg div { flex: 1; border-radius: 6px; display: flex; align-items: center; justify-content: center; padding-top: 1.3px; }
    .seg .on { background: var(--_thumb); box-shadow: 0 3px 8px rgba(0,0,0,.12), 0 3px 1px rgba(0,0,0,.04); }
    .line { position: absolute; left: 0; right: 0; top: 500px; height: 1px; background: var(--_sep); }
  `];

  protected override render() {
    const dark = this.traitCollection.isDark;
    this.style.setProperty('--_bg', dark ? '#1c1c1e' : '#f2f2f7');
    this.style.setProperty('--_row', dark ? '#2c2c2e' : '#fff');
    this.style.setProperty('--_sep', dark ? 'rgba(84,84,88,0.65)' : 'rgba(60,60,67,0.29)');
    this.style.setProperty('--_fieldb', dark ? 'rgba(84,84,88,0.65)' : 'rgba(60,60,67,0.29)');
    this.style.setProperty('--_thumb', dark ? '#636366' : '#fff');
    const chev = html`<span class="chev">${sym('chevron.forward', 14, 'semibold', 'var(--ui-color-tertiary-label)')}</span>`;
    const orient = (portrait: boolean) => html`<svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="1.6" style="color:var(--ui-color-label)">
      ${portrait ? svg`<rect x="10" y="3" width="13" height="16" rx="2.5"/><circle cx="16.5" cy="9" r="2.2" fill="currentColor" stroke="none"/><path d="M12.5 17c.6-2.4 6.4-2.4 8 0" fill="currentColor" stroke="none"/>` : svg`<rect x="10" y="3" width="13" height="16" rx="2.5"/><path d="M16.5 3v16" /><circle cx="13.2" cy="11" r="1.6" fill="currentColor" stroke="none"/>`}
      <path d="M4.5 15.5V8.5M2.6 10.4l1.9-2.2 1.9 2.2" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return html`<div class="t cancel" style="${fontDeclarations('body')}" @click=${() => this.dispatchEvent(new CustomEvent('cancel'))}>Cancel</div>
      <div class="t title" style="${fontDeclarations('system:17:semibold')};color:var(--ui-color-label)">Options</div>
      <div class="t share">${sym('square.and.arrow.up', 22, 'regular', null)}</div>
      <div class="t print" style="${fontDeclarations('body')};color:${this.canPrint ? 'var(--ui-color-tint)' : 'var(--ui-color-tertiary-label)'};cursor:pointer" @click=${() => this.dispatchEvent(new CustomEvent('print'))}>Print</div>
      <div class="grp" style="top:73.67px"><div class="row"><span class="lb" style="${fontDeclarations('body')}">Printer</span><span class="val" style="${fontDeclarations('body')}">${this.printer}</span>${chev}</div></div>
      <div class="grp" style="top:153px">
        <div class="row"><span class="lb" style="${fontDeclarations('body')}">Copies</span><div class="field" style="${fontDeclarations('body')}">${this.copies}</div>
          <ui-stepper value=${this.copies} minimum-value="1" maximum-value="99" @valueChanged=${(e: CustomEvent) => { this.copies = e.detail?.value ?? this.copies; }}></ui-stepper></div>
        <div class="row"><span class="lb" style="${fontDeclarations('body')}">Paper Size</span><span class="val" style="${fontDeclarations('body')}">${this.paperSize}</span>${chev}</div>
        <div class="row"><span class="lb" style="${fontDeclarations('body')}">Orientation</span><span class="val" style="right:117px;${fontDeclarations('body')}">${this.orientation === 'portrait' ? 'Portrait' : 'Landscape'}</span>
          <div class="seg"><div class=${this.orientation === 'portrait' ? 'on' : ''} @click=${() => { this.orientation = 'portrait'; }}>${orient(true)}</div><div class=${this.orientation === 'landscape' ? 'on' : ''} @click=${() => { this.orientation = 'landscape'; }}>${orient(false)}</div></div></div>
        <div class="row"><span class="lb" style="${fontDeclarations('body')}">Scaling</span><div class="field" style="${fontDeclarations('body')}">${this.scale}%</div>
          <ui-stepper value=${this.scale} minimum-value="10" maximum-value="400" step-value="5"></ui-stepper></div>
      </div>
      <div class="grp" style="top:365.33px;height:60px"><span class="t" style="left:20px;top:12px;${fontDeclarations('body')};color:var(--ui-color-label)">Layout</span>
        <span class="t" style="left:20px;top:34.5px;${fontDeclarations('system:12.3:regular')};color:var(--ui-color-secondary-label)">${this.layout}</span>
        <span class="chev" style="position:absolute;right:19.5px;top:23px">${sym('chevron.forward', 14, 'semibold', 'var(--ui-color-tertiary-label)')}</span></div>
      <div class="line"></div>`;
  }
}
define('ui-print-options-view', UIPrintOptionsView);

declare global {
  interface HTMLElementTagNameMap {
    'ui-activity-sheet-view': UIActivitySheetView; 'ui-document-picker-view': UIDocumentPickerView; 'ui-print-options-view': UIPrintOptionsView;
  }
}

export interface OSSheetOptions {
  detent?: 'large' | number; host?: HTMLElement; grabber?: boolean;
  /** Cast the upward shadow (default: bottom sheets with a numeric detent; the document browser's page sheet also does). */
  shadow?: boolean;
}

/** Wraps `content` in a <ui-sheet> in the window (or body) and presents it; resolves when it is dismissed. */
export function presentOSSheet(content: HTMLElement, options: OSSheetOptions = {}): { sheet: HTMLElement & { dismiss(): void }; dismissed: Promise<void> } {
  const sheet = document.createElement('ui-sheet') as HTMLElement & { present(): void; dismiss(): void };
  sheet.setAttribute('detents', String(options.detent ?? 'large'));
  if (options.grabber) sheet.setAttribute('prefers-grabber-visible', '');
  sheet.append(content);
  // Outside a <ui-window> (a plain page) the sheet gets a full-viewport layer of its own.
  let layer: HTMLElement | null = null;
  let host: HTMLElement | null = options.host ?? document.querySelector('ui-window');
  if (!host) { host = layer = document.createElement('div'); layer.style.cssText = 'position:fixed;inset:0;z-index:2147483000'; document.body.append(layer); }
  host.append(sheet);
  // A bottom sheet casts a soft shadow upward over the dimmed page (UIKit frames: the same faintly green black as the form
  // sheet's halo, 0.073 at the card's top edge and gone within about 110 pt). The card is clipped, so it is a sibling layer.
  let shadow: HTMLElement | null = null;
  if (options.shadow ?? typeof options.detent === 'number') {
    const height = typeof options.detent === 'number' ? `${options.detent}px` : `calc(100% - 72px)`;
    shadow = document.createElement('div');
    shadow.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${height};border-radius:13px 13px 0 0;pointer-events:none;box-shadow:0 0 120px rgba(10,43,0,0.15);opacity:0;transition:opacity 250ms ease-out`;
    host.append(shadow);
    requestAnimationFrame(() => { if (shadow) shadow.style.opacity = '1'; });
  }
  const dismissed = new Promise<void>((resolve) => sheet.addEventListener('didDismiss', () => { sheet.remove(); shadow?.remove(); layer?.remove(); resolve(); }, { once: true }));
  sheet.present();
  return { sheet, dismissed };
}
