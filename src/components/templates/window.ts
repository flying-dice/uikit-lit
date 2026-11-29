/**
 * <ui-window> — UIWindow + UIWindowScene + UIScreen.
 *
 * The root of a trait hierarchy. Derives traits the way UIKit does for the device:
 *   device="iPad Pro 13-inch (M4)" | "iPhone 16 Pro" | … (see tokens/metrics.ts `devices`)
 *   orientation="portrait|landscape"
 *   user-interface-style, preferred-content-size-category, accessibility-contrast,
 *   layout-direction, legibility-weight override the system values.
 * Without `device` it fills its container and uses user-interface-idiom + its own size.
 *
 * Exposes safe-area insets as --ui-safe-area-{top,bottom,left,right}, renders the status
 * bar and home indicator, and is the containing block for presentations.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { UITraitValues, UIUserInterfaceIdiom, UIUserInterfaceSizeClass } from '../../foundation/trait-collection.js';
import { devices, type DeviceName } from '../../tokens/metrics.js';
import type { UIContentSizeCategory } from '../../tokens/typography.js';
import { sysFont } from '../shared.js';
import '../atoms/image-view.js';

export class UIWindow extends UIView {
  static override properties = {
    ...UIView.properties,
    device: {},
    orientation: {},
    userInterfaceIdiom: { attribute: 'user-interface-idiom' },
    userInterfaceStyle: { attribute: 'user-interface-style' },
    preferredContentSizeCategory: { attribute: 'preferred-content-size-category' },
    accessibilityContrast: { attribute: 'accessibility-contrast' },
    layoutDirection: { attribute: 'layout-direction' },
    legibilityWeight: { attribute: 'legibility-weight' },
    showsStatusBar: { type: Boolean, attribute: 'shows-status-bar', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    showsHomeIndicator: { type: Boolean, attribute: 'shows-home-indicator', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    bezel: { type: Boolean },
    statusBarStyle: { attribute: 'status-bar-style' },
    drawsSystemChrome: { type: Boolean, attribute: 'draws-system-chrome', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    measured: { state: true },
  };
  device: DeviceName | null = null;
  orientation: 'portrait' | 'landscape' = 'portrait';
  userInterfaceIdiom: UIUserInterfaceIdiom = 'pad';
  userInterfaceStyle: 'light' | 'dark' | 'unspecified' = 'unspecified';
  preferredContentSizeCategory: UIContentSizeCategory = 'large';
  accessibilityContrast: 'normal' | 'high' = 'normal';
  layoutDirection: 'leftToRight' | 'rightToLeft' = 'leftToRight';
  legibilityWeight: 'regular' | 'bold' = 'regular';
  showsStatusBar = true;
  showsHomeIndicator = true;
  /** Draw a device bezel around the screen. */
  bezel = false;
  /** UIStatusBarStyle */
  statusBarStyle: 'default' | 'lightContent' | 'darkContent' = 'default';
  /** Draw the status bar and home indicator (system UI outside the app's window in UIKit). Safe areas apply either way. */
  drawsSystemChrome = true;
  measured = { width: 0, height: 0 };
  private ro?: ResizeObserver;

  constructor() { super(); this.isTraitRoot = true; }

  get screenSize(): { width: number; height: number } {
    if (this.device) {
      const d = devices[this.device];
      return this.orientation === 'landscape' ? { width: d.height, height: d.width } : { width: d.width, height: d.height };
    }
    return this.measured;
  }

  get idiom(): UIUserInterfaceIdiom { return this.device ? devices[this.device].idiom : this.userInterfaceIdiom; }

  /** Size classes per UIKit's rules for full-screen windows. */
  get sizeClasses(): { h: UIUserInterfaceSizeClass; v: UIUserInterfaceSizeClass } {
    const { width, height } = this.screenSize;
    if (this.idiom === 'pad') return { h: width >= 678 ? 'regular' : 'compact', v: height >= 500 ? 'regular' : 'compact' };
    const landscape = width > height;
    return { h: landscape && width >= 896 ? 'regular' : 'compact', v: landscape ? 'compact' : 'regular' };
  }

  get safeAreaInsets(): { top: number; bottom: number; left: number; right: number } {
    const { width, height } = this.screenSize;
    const landscape = width > height;
    if (this.device) {
      const d = devices[this.device];
      if (d.idiom === 'phone' && landscape) return { top: 0, bottom: d.safeBottom ? 21 : 0, left: d.safeBottom ? 62 : 0, right: d.safeBottom ? 62 : 0 };
      return { top: this.showsStatusBar ? d.safeTop : 0, bottom: d.safeBottom, left: 0, right: 0 };
    }
    return { top: this.showsStatusBar ? (this.idiom === 'phone' ? 54 : 24) : 0, bottom: this.idiom === 'phone' ? 34 : 20, left: 0, right: 0 };
  }

  protected override ownTraitOverrides(): Partial<UITraitValues> {
    const { h, v } = this.sizeClasses;
    const scale = this.device ? devices[this.device].scale : (typeof devicePixelRatio !== 'undefined' ? Math.max(1, Math.round(devicePixelRatio)) : 2);
    const prefersDark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
    return {
      ...super.ownTraitOverrides(),
      userInterfaceIdiom: this.idiom,
      userInterfaceStyle: this.userInterfaceStyle === 'unspecified' ? (this.overrideUserInterfaceStyle !== 'unspecified' ? this.overrideUserInterfaceStyle : prefersDark ? 'dark' : 'light') : this.userInterfaceStyle,
      horizontalSizeClass: h,
      verticalSizeClass: v,
      preferredContentSizeCategory: this.preferredContentSizeCategory,
      accessibilityContrast: this.accessibilityContrast,
      layoutDirection: this.layoutDirection,
      legibilityWeight: this.legibilityWeight,
      displayScale: scale,
      userInterfaceLevel: 'base',
    };
  }

  override connectedCallback() {
    super.connectedCallback();
    this.ro = new ResizeObserver((e) => {
      const b = e[0].contentRect;
      if (!this.device && (Math.abs(b.width - this.measured.width) > 0.5 || Math.abs(b.height - this.measured.height) > 0.5)) this.measured = { width: b.width, height: b.height };
    });
    this.ro.observe(this);
  }
  override disconnectedCallback() { super.disconnectedCallback(); this.ro?.disconnect(); }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    const keys = ['device', 'orientation', 'userInterfaceIdiom', 'userInterfaceStyle', 'preferredContentSizeCategory', 'accessibilityContrast', 'layoutDirection', 'legibilityWeight', 'measured', 'showsStatusBar'];
    if (keys.some((k) => changed.has(k))) this.recomputeTraits();
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; overflow: hidden; contain: layout; background: var(--ui-color-system-background); }
    :host([bezel]) { box-shadow: 0 0 0 10px #1a1a1c, 0 0 0 11px #3a3a3c, 0 20px 60px rgba(0,0,0,0.35); }
    .content { position: absolute; inset: 0; }
    .status { position: absolute; top: 0; left: 0; right: 0; z-index: 900; display: flex; align-items: center; justify-content: space-between; pointer-events: none;
      padding: 0 var(--_sb-pad); ${sysFont(15, 'semibold')}; }
    :host([idiom=pad]) .status { ${sysFont(13, 'semibold')}; }
    .status .right { display: flex; gap: 5px; align-items: center; }
    .island { position: absolute; left: 50%; top: 11px; transform: translateX(-50%); width: 126px; height: 37px; border-radius: 20px; background: #000; }
    .home { position: absolute; bottom: var(--ui-m-home-indicator-bottom); left: 50%; transform: translateX(-50%); width: var(--ui-m-home-indicator-width);
      height: var(--ui-m-home-indicator-height); border-radius: 100px; z-index: 900; pointer-events: none; }
  `];

  protected override render() {
    const { width, height } = this.screenSize;
    const s = this.safeAreaInsets;
    if (this.device) { this.style.width = `${width}px`; this.style.height = `${height}px`; }
    if (this.device) this.style.borderRadius = `${devices[this.device].cornerRadius}px`;
    this.style.setProperty('--ui-safe-area-top', `${s.top}px`);
    this.style.setProperty('--ui-safe-area-bottom', `${s.bottom}px`);
    this.style.setProperty('--ui-safe-area-left', `${s.left}px`);
    this.style.setProperty('--ui-safe-area-right', `${s.right}px`);
    this.setAttribute('idiom', this.idiom);
    const dark = this.traitCollection.isDark;
    const sbColor = this.statusBarStyle === 'lightContent' ? '#fff' : this.statusBarStyle === 'darkContent' ? '#000' : (dark ? '#fff' : '#000');
    const phone = this.idiom === 'phone';
    const hasIsland = phone && this.device && devices[this.device].safeTop >= 59 && this.orientation === 'portrait';
    const sbH = this.device ? devices[this.device].statusBar : s.top;
    const status = this.drawsSystemChrome && this.showsStatusBar && s.top > 0 ? html`<div class="status" part="status-bar" style="height:${sbH}px;color:${sbColor};--_sb-pad:${phone ? '32px' : '20px'}">
        <span>${phone ? '9:41' : html`9:41&nbsp;&nbsp;Mon Jun 10`}</span>
        ${hasIsland ? html`<span class="island"></span>` : nothing}
        <span class="right">${phone ? html`<ui-image-view image="cellularbars" point-size="17" tint-color=${sbColor}></ui-image-view>` : nothing}
          <ui-image-view image="wifi" point-size="15" tint-color=${sbColor}></ui-image-view>
          ${phone ? nothing : html`<span>100%</span>`}
          <ui-image-view image="battery.100" point-size="17" tint-color=${sbColor}></ui-image-view></span></div>` : nothing;
    const home = this.drawsSystemChrome && this.showsHomeIndicator && s.bottom > 0
      ? html`<div class="home" part="home-indicator" style="background:${dark ? '#fff' : '#000'}"></div>` : nothing;
    return html`<div class="content" part="content"><slot></slot></div>${status}${home}`;
  }
}
define('ui-window', UIWindow);
declare global { interface HTMLElementTagNameMap { 'ui-window': UIWindow } }
