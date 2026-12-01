/**
 * <ui-window> — UIWindow + UIWindowScene + UIScreen.
 *
 * The root of a trait hierarchy. Derives traits the way UIKit does for the device:
 *   device="iPad Pro 13-inch (M4)" | "iPhone 16 Pro" | … (see tokens/metrics.ts `devices`)
 *   orientation="portrait|landscape"
 *   user-interface-style and layout-direction override the system values.
 * Without `device` it fills its container and uses user-interface-idiom + its own size. A window without `device` that is
 * a child of <body> is the page's own window, as an app's UIWindow fills its screen: it takes the whole viewport, its
 * safe areas are the page's (`env(safe-area-inset-*)`), and the system draws the status bar, home indicator and keyboard,
 * not the kit (no keyboard height is reserved). That is how an app that is a web page (not a device frame in the simulator) shows its root view controller.
 *
 * Exposes safe-area insets as --ui-safe-area-{top,bottom,left,right}, renders the status
 * bar and home indicator, and is the containing block for presentations.
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import type { UITraitValues, UIUserInterfaceIdiom, UIUserInterfaceSizeClass } from '../../foundation/trait-collection.js';
import { devices, type DeviceName } from '../../tokens/metrics.js';
import { sysFont } from '../shared.js';
import '../atoms/image-view.js';
import { UndoManager } from '../../foundation/undo-manager.js';
import { UIKeyCommand } from '../../foundation/key-command.js';
import { registerFirstResponderLookup } from '../../foundation/application.js';
import { materialCSS } from '../../tokens/materials.js';
import { NotificationCenter, UIResponder } from '../../foundation/notification-center.js';
import { invalidateKeyboardGuides } from '../../foundation/auto-layout.js';
import type { CGRect } from '../../foundation/geometry.js';

/** A text system shortcut: ⌘Z, ⇧⌘Z, ⌘X, ⌘C, ⌘V or ⌘A with no other modifiers. */
function isTextEditingShortcut(cmd: UIKeyCommand): boolean {
  const flags = cmd.modifierFlags.filter((f) => f !== 'command');
  const key = cmd.input.toLowerCase();
  if (flags.length === 0) return ['z', 'x', 'c', 'v', 'a'].includes(key);
  return key === 'z' && flags.length === 1 && flags[0] === 'shift';
}

/**
 * The height the window reserves for the software keyboard (the keyboardLayoutGuide's frame while a text input is first
 * responder). 336 pt on iPhone 16 Pro portrait and 405.5 pt on iPad Pro 13" portrait are measured on UIKit (card 119: the keyboard's
 * top edge in the UIKit parity shots, harness/behaviour-keyboard.json); landscape reserves nothing here (estimate: not measured).
 */
export const keyboardHeights = { phone: 336, pad: 405.5 } as const;
export function keyboardReservedHeight(typing: boolean, orientation: 'portrait' | 'landscape' | string, idiom: string): number {
  if (!typing || orientation !== 'portrait') return 0;
  return idiom === 'phone' ? keyboardHeights.phone : idiom === 'pad' ? keyboardHeights.pad : 0;
}
/** UIResponder.keyboardFrameEndUserInfoKey: the keyboard docked to the screen's bottom edge. */
export function keyboardFrame(screen: { width: number; height: number }, height: number) {
  return { x: 0, y: screen.height - height, width: screen.width, height };
}

export class UIWindow extends UIView {
  static override properties = {
    ...UIView.properties,
    device: {},
    orientation: {},
    userInterfaceIdiom: { attribute: 'user-interface-idiom' },
    userInterfaceStyle: { attribute: 'user-interface-style' },
    layoutDirection: { attribute: 'layout-direction' },
    showsStatusBar: { type: Boolean, attribute: 'shows-status-bar', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    showsHomeIndicator: { type: Boolean, attribute: 'shows-home-indicator', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    bezel: { type: Boolean },
    statusBarStyle: { attribute: 'status-bar-style' },
    drawsSystemChrome: { type: Boolean, attribute: 'draws-system-chrome', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    recededByPresentation: { state: true },
    measured: { state: true },
    hudCommands: { state: true },
  };
  device: DeviceName | null = null;
  orientation: 'portrait' | 'landscape' = 'portrait';
  userInterfaceIdiom: UIUserInterfaceIdiom = 'pad';
  userInterfaceStyle: 'light' | 'dark' | 'unspecified' = 'unspecified';
  layoutDirection: 'leftToRight' | 'rightToLeft' = 'leftToRight';
  showsStatusBar = true;
  showsHomeIndicator = true;
  /** Draw a device bezel around the screen. */
  bezel = false;
  /** UIStatusBarStyle */
  statusBarStyle: 'default' | 'lightContent' | 'darkContent' = 'default';
  /** Draw the status bar and home indicator (system UI outside the app's window in UIKit). Safe areas apply either way. */
  drawsSystemChrome = true;
  /** @internal A large sheet on a phone has scaled the content back over the bare window: the status bar is light. */
  recededByPresentation = false;
  measured = { width: 0, height: 0 };
  private ro?: ResizeObserver;

  /** The window's undo manager (UIResponder.undoManager resolves to it). */
  readonly windowUndoManager = new UndoManager();
  /** UIApplication's key window: the window that last took a pointer or focus event receives key commands. */
  static keyWindow: UIWindow | null = null;
  /** Commands listed in the shortcuts HUD while ⌘ is held. */
  hudCommands: UIKeyCommand[] | null = null;
  private hudTimer = 0;

  private makeKey = () => { UIWindow.keyWindow = this; };

  /** The deepest focused element inside this window, following shadow roots. */
  private focusedElement(): Element | null {
    let el: Element | null = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    return el && this.contains(el.getRootNode() instanceof ShadowRoot ? this.composedHost(el) : el) ? el : null;
  }
  private composedHost(el: Element): Element {
    let n: Node = el;
    while (n.getRootNode() instanceof ShadowRoot && !this.contains(n)) n = (n.getRootNode() as ShadowRoot).host;
    return n as Element;
  }

  /** Key commands of the responder chain: from the focused element outward, else the visible view controllers. */
  private responderChainCommands(): UIKeyCommand[] {
    const out: UIKeyCommand[] = [];
    const seen = new Set<Element>();
    const collect = (el: Element | null) => {
      for (let n: Node | null = el; n && n !== this; n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null)) {
        if (n instanceof Element && !seen.has(n) && 'keyCommands' in n) {
          seen.add(n);
          out.push(...((n as unknown as { keyCommands: UIKeyCommand[] }).keyCommands ?? []));
        }
      }
    };
    const focused = this.focusedElement();
    if (focused) collect(focused);
    // Visible view controllers, innermost first (the content the user is looking at).
    const vcs = [...this.querySelectorAll<HTMLElement>('*')].filter((e) => 'viewDidLoad' in e && e.checkVisibility?.() !== false).reverse();
    for (const vc of vcs) collect(vc);
    return out.filter((c) => c.isEnabled);
  }

  /** The first responder, from the focused element outward (else the visible view controllers), that can perform an action. */
  responderFor(action: string): Element | null {
    const can = (n: Element) => typeof (n as unknown as { canPerformAction?: (a: string, s: unknown) => boolean }).canPerformAction === 'function'
      && (n as unknown as { canPerformAction: (a: string, s: unknown) => boolean }).canPerformAction(action, this)
      && typeof (n as unknown as Record<string, unknown>)[action] === 'function';
    const walk = (el: Element | null): Element | null => {
      for (let n: Node | null = el; n && n !== this; n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null)) {
        if (n instanceof Element && can(n)) return n;
      }
      return null;
    };
    const focused = this.focusedElement();
    if (focused) { const r = walk(focused); if (r) return r; }
    const vcs = [...this.querySelectorAll<HTMLElement>('*')].filter((e) => 'viewDidLoad' in e && e.checkVisibility?.() !== false).reverse();
    for (const vc of vcs) { const r = walk(vc); if (r) return r; }
    return null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (UIWindow.keyWindow !== this || e.defaultPrevented) return;
    if (e.key === 'Meta') {
      clearTimeout(this.hudTimer);
      this.hudTimer = window.setTimeout(() => {
        const cmds = this.responderChainCommands().filter((c) => c.discoverabilityTitle && c.modifierFlags.includes('command'));
        if (cmds.length) this.hudCommands = cmds;
      }, 700);
      return;
    }
    clearTimeout(this.hudTimer);
    this.hudCommands = null;
    const focused = this.focusedElement();
    const typing = !!focused && (focused.tagName === 'INPUT' || focused.tagName === 'TEXTAREA' || (focused as HTMLElement).isContentEditable);
    for (const cmd of this.responderChainCommands()) {
      if (!cmd.matches(e)) continue;
      // While typing, the text input keeps plain keys and the standard editing shortcuts (⌘Z ⇧⌘Z ⌘X ⌘C ⌘V ⌘A): the
      // system's text behaviour comes first unless a command wants priority over it, as in UIKit.
      if (typing && !cmd.wantsPriorityOverSystemBehavior && (!cmd.modifierFlags.includes('command') || isTextEditingShortcut(cmd))) continue;
      e.preventDefault();
      cmd.action(cmd);
      return;
    }
    // Standard Undo / Redo (text inputs keep their own undo): the first responder in the chain that can perform
    // undo: / redo: (UIResponder actions), else the window's undo manager.
    if (!typing && e.metaKey && !e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const action = e.shiftKey ? 'redo' : 'undo';
      const responder = this.responderFor(action);
      if (responder) (responder as unknown as Record<string, (sender: unknown) => void>)[action](this);
      else if (e.shiftKey) this.windowUndoManager.redo(); else this.windowUndoManager.undo();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'Meta') { clearTimeout(this.hudTimer); this.hudCommands = null; }
  };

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

  /** The page's own window: no device, a child of <body> (see the header). */
  get isScreenWindow(): boolean {
    return !this.device && typeof document !== 'undefined' && this.parentElement === document.body;
  }

  get safeAreaInsets(): { top: number; bottom: number; left: number; right: number } {
    // The page's own window: the browser's safe areas apply through env() in CSS, and there are none to lay out here.
    if (this.isScreenWindow) return { top: 0, bottom: 0, left: 0, right: 0 };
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
      layoutDirection: this.layoutDirection,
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
    this.addEventListener('pointerdown', this.makeKey, true);
    this.addEventListener('focusin', this.makeKey);
    this.addEventListener('mousedown', this.keepFirstResponder);
    this.addEventListener('focusin', this.syncKeyboard);
    this.addEventListener('focusout', this.syncKeyboard);
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    UIWindow.keyWindow ??= this;
    this.toggleAttribute('screen', this.isScreenWindow);
    // The page's own window is an app's screen, not a document: iOS must not inflate its text ("text autosizing", which
    // Safari applies inside an iframe and on rotation). UIKit text is the size its font says; Dynamic Type is not this.
    if (this.isScreenWindow) {
      document.documentElement.style.setProperty('-webkit-text-size-adjust', '100%');
      document.documentElement.style.setProperty('text-size-adjust', '100%');
    }
    // The status bar clock follows the device time.
    this.#clockTimer = setInterval(() => this.requestUpdate(), 15_000);
  }
  /**
   * The on-screen keyboard's height while a text input is first responder. The space is reserved, never drawn: it drives
   * keyboardLayoutGuide (--ui-keyboard-height) and where alerts centre. iPhone 16 Pro portrait measures 336 pt (keys plus
   * the home indicator's safe area); iPad Pro 13" portrait 405.5 pt; landscape reserves nothing yet.
   */
  keyboardHeight = 0;
  /** A tap on a button or empty space never resigns UIKit's first responder; the browser would blur the field, so it is kept. */
  private keepFirstResponder = (e: MouseEvent) => {
    if (!this.keyboardHeight) return;
    const t = e.composedPath()[0];
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    e.preventDefault();
  };
  private syncKeyboard = () => queueMicrotask(() => {
    let el: Element | null = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    // The field may sit in nested shadow roots (a search bar's text field): is it inside this window in the composed tree?
    let inside = false;
    // UIKit shows no keyboard for a field in an iPad popover (measured from the labels picker), so it reserves nothing.
    let inPopover = false;
    for (let n: Node | null = el; n && !inside; n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null)) { inside = n === this; if ((n as Element).localName === 'ui-popover') inPopover = true; }
    const typing = !!el && inside && !inPopover
      && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'range', 'color', 'file', 'submit'].includes(el.type)));
    // Tapping a button never resigns the first responder in UIKit: browser focus moving to a non-text control keeps the keyboard.
    if (!typing && inside && this.keyboardHeight && el instanceof HTMLElement && el.tagName !== 'BODY' && !(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
    // The page's own window reserves nothing: the browser's keyboard (if any) resizes the page itself.
    const h = this.isScreenWindow ? 0 : keyboardReservedHeight(typing, this.orientation, this.idiom);
    if (h === this.keyboardHeight) return;
    const was = this.keyboardHeight;
    this.keyboardHeight = h;
    this.style.setProperty('--ui-keyboard-height', `${h}px`);
    invalidateKeyboardGuides();
    const frame = keyboardFrame(this.screenSize, h || was);
    const userInfo = { [UIResponder.keyboardFrameEndUserInfoKey]: frame };
    const center = NotificationCenter.default;
    const [will, did] = h ? [UIResponder.keyboardWillShowNotification, UIResponder.keyboardDidShowNotification] : [UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidHideNotification];
    center.post({ name: will, object: null, userInfo });
    // Layout runs before the next frame; "did" follows it, as UIKit's does after the keyboard settles.
    requestAnimationFrame(() => requestAnimationFrame(() => center.post({ name: did, object: null, userInfo })));
  });
  #clockTimer: ReturnType<typeof setInterval> | undefined;
  override disconnectedCallback() {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.removeEventListener('pointerdown', this.makeKey, true);
    this.removeEventListener('focusin', this.makeKey);
    this.removeEventListener('mousedown', this.keepFirstResponder);
    this.removeEventListener('focusin', this.syncKeyboard);
    this.removeEventListener('focusout', this.syncKeyboard);
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    if (UIWindow.keyWindow === this) UIWindow.keyWindow = null;
    clearInterval(this.#clockTimer);
  }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    const keys = ['device', 'orientation', 'userInterfaceIdiom', 'userInterfaceStyle', 'layoutDirection', 'measured', 'showsStatusBar'];
    if (keys.some((k) => changed.has(k))) this.recomputeTraits();
  }

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; overflow: hidden; contain: layout; background: var(--ui-color-system-background); }
    /* The page's own window fills the viewport, as a UIWindow fills its screen. */
    :host([screen]) { position: fixed; inset: 0; }
    :host([bezel]) { box-shadow: 0 0 0 10px #1a1a1c, 0 0 0 11px #3a3a3c, 0 20px 60px rgba(0,0,0,0.35); }
    .content { position: absolute; inset: 0; }
    /* System UI: the status bar and home indicator stay sharp above presentations, their dimming and context-menu blur. */
    .status { position: absolute; top: 0; left: 0; right: 0; z-index: 1060; display: flex; align-items: center; justify-content: space-between; pointer-events: none;
      padding: 0 var(--_sb-pad-r, var(--_sb-pad)) 0 var(--_sb-pad); ${sysFont(15, 'semibold')}; }
    :host([idiom=pad]) .status { ${sysFont(13, 'semibold')}; }
    /* iPhone 16 Pro status bar, measured on the UIKit shots (pt): clock glyphs x 52.3-94.7, y 26.3-38.7 (17 pt semibold), cellular 288-307, wifi 315-332, battery 339-366. */
    :host([idiom=phone]) .status { ${sysFont(17, 'semibold')}; padding-top: 11px; box-sizing: border-box; }
    /* iPhone indicator: x 387-818 px (144 pt) on the 3x UIKit shots; the probe's 134 pt is the iPad-style token. */
    :host([idiom=phone]) .home { width: 144px; }
    :host([idiom=phone]) .status .right { gap: 3.8px; }
    .status .right { display: flex; gap: 5px; align-items: center; }
    .island { position: absolute; left: 50%; top: 11px; transform: translateX(-50%); width: 126px; height: 37px; border-radius: 20px; background: #000; }
    .hud { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 1100; min-width: 320px; max-width: 80%; padding: 14px 18px;
      border-radius: 18px; box-shadow: 0 10px 40px rgba(0,0,0,0.25); display: grid; gap: 8px; ${sysFont(15)}; color: var(--ui-color-label); pointer-events: none; }
    .hud-row { display: flex; justify-content: space-between; gap: 32px; }
    .hud-key { color: var(--ui-color-secondary-label); font-variant-numeric: tabular-nums; }
    .home { position: absolute; bottom: var(--ui-m-home-indicator-bottom); left: 50%; transform: translateX(-50%); width: var(--ui-m-home-indicator-width);
      height: var(--ui-m-home-indicator-height); border-radius: 100px; z-index: 1060; pointer-events: none; }
  `];

  protected override render() {
    const { width, height } = this.screenSize;
    const s = this.safeAreaInsets;
    if (this.device) { this.style.width = `${width}px`; this.style.height = `${height}px`; }
    // The display's rounded corners belong to the device frame; a window drawn without system chrome (the harness, like
    // UIKit's drawHierarchy snapshots) is square.
    this.style.borderRadius = this.device && this.drawsSystemChrome ? `${devices[this.device].cornerRadius}px` : '';
    const screen = this.isScreenWindow;
    for (const edge of ['top', 'bottom', 'left', 'right'] as const) {
      this.style.setProperty(`--ui-safe-area-${edge}`, screen ? `env(safe-area-inset-${edge}, 0px)` : `${s[edge]}px`);
    }
    this.setAttribute('idiom', this.idiom);
    const dark = this.traitCollection.isDark;
    const sbColor = this.statusBarStyle === 'lightContent' || this.recededByPresentation ? '#fff' : this.statusBarStyle === 'darkContent' ? '#000' : (dark ? '#fff' : '#000');
    const phone = this.idiom === 'phone';
    const hasIsland = phone && this.device && devices[this.device].safeTop >= 59 && this.orientation === 'portrait';
    const sbH = this.device ? devices[this.device].statusBar : s.top;
    const status = this.drawsSystemChrome && this.showsStatusBar && s.top > 0 ? html`<div class="status" part="status-bar" style="height:${sbH}px;color:${sbColor};--_sb-pad:${phone ? '51px' : '20px'};--_sb-pad-r:${phone ? '33px' : '20px'}">
        <span>${phone ? statusBarTime(new Date()) : html`${statusBarTime(new Date())}&nbsp;&nbsp;${statusBarDate(new Date())}`}</span>
        ${hasIsland ? html`<span class="island"></span>` : nothing}
        <span class="right">${phone ? html`<ui-image-view image="cellularbars" point-size="14.7" tint-color=${sbColor}></ui-image-view>` : nothing}
          <ui-image-view image="wifi" point-size="15" tint-color=${sbColor}></ui-image-view>
          ${phone ? nothing : html`<span>100%</span>`}
          <ui-image-view image="battery.100" point-size="${phone ? 19 : 17}" tint-color=${sbColor}></ui-image-view></span></div>` : nothing;
    const home = this.drawsSystemChrome && this.showsHomeIndicator && s.bottom > 0
      // UIKit's indicator is a translucent grey that darkens its backdrop: measured at the pill's centre on the full-screen shots, 99 on white and 94 on grouped (light), 47 on black (dark).
      ? html`<div class="home" part="home-indicator" style="-webkit-mask-image:linear-gradient(90deg,#000 88%,rgba(0,0,0,.4) 100%);mask-image:linear-gradient(90deg,#000 88%,rgba(0,0,0,.4) 100%);background:${dark ? 'linear-gradient(rgba(255,255,255,.13),rgba(255,255,255,.10))' : 'linear-gradient(rgba(0,0,0,.69),rgba(0,0,0,.52))'}"></div>` : nothing;
    const m = materialCSS('systemThickMaterial', dark);
    const hud = this.hudCommands ? html`<div class="hud" part="shortcuts-hud" role="dialog" aria-label="Keyboard Shortcuts"
        style="background:${m.background};-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop}">
        ${this.hudCommands.map((c) => html`<div class="hud-row"><span>${c.discoverabilityTitle}</span><span class="hud-key">${c.shortcutDisplay}</span></div>`)}</div>` : nothing;
    return html`<div class="content" part="content"><slot></slot></div>${status}${home}${hud}`;
  }
}
/**
 * The status bar clock: the device time in the locale's hour cycle with no AM/PM ("09:41" in en-GB, "9:41" in en-US),
 * as iOS draws it.
 */
export function statusBarTime(date: Date, locale?: string): string {
  const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
  const twentyFour = cycle === 'h23' || cycle === 'h24';
  return new Intl.DateTimeFormat(locale, { hour: twentyFour ? '2-digit' : 'numeric', minute: '2-digit' })
    .formatToParts(date).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim();
}
/** The iPad status bar date: short weekday, day and month in the locale's order ("Sun 29 Nov" in en-GB). */
export function statusBarDate(date: Date, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(date).replace(/,/g, '');
}

define('ui-window', UIWindow);
// UIApplication.sendAction(_:to:from:for:) with no target goes up the key window's responder chain.
registerFirstResponderLookup((action) => {
  const win = UIWindow.keyWindow?.isConnected ? UIWindow.keyWindow : (typeof document !== 'undefined' ? document.querySelector('ui-window') : null);
  return win?.responderFor(action) ?? null;
});

/**
 * UIDevice (UIDevice.h): the device the app runs on. On the web that's the window's device: the key window's, else
 * the first <ui-window> in the page (the simulator's device frame).
 *
 *   const device = UIDevice.current.userInterfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
 */
export class UIDevice {
  /** UIDevice.current */
  static readonly current = new UIDevice();
  private get window(): UIWindow | null {
    return UIWindow.keyWindow?.isConnected ? UIWindow.keyWindow : (typeof document !== 'undefined' && typeof document.querySelector === 'function' ? document.querySelector('ui-window') : null);
  }
  /** UIDevice.userInterfaceIdiom ('phone' when there is no window). */
  get userInterfaceIdiom(): UIUserInterfaceIdiom { return this.window?.idiom ?? 'phone'; }
  /** UIDevice.model: "iPhone" or "iPad". */
  get model(): string { return this.userInterfaceIdiom === 'pad' ? 'iPad' : 'iPhone'; }
  /** UIDevice.name: the device's name, e.g. "iPad Pro 13-inch (M4)". */
  get name(): string { return this.window?.device ?? this.model; }
  /** UIDevice.systemName */
  readonly systemName = 'iOS';
  /** UIDevice.systemVersion (the SDK the kit ports). */
  readonly systemVersion = '18.6';
}
/**
 * UIScreen (UIScreen.h): the device's screen. On the web that's the window's device screen: the key window's, else the
 * first <ui-window> in the page (the simulator's device frame).
 *
 *   const width = this.view.window?.bounds.size.width ?? UIScreen.main.bounds.size.width;
 */
export class UIScreen {
  /** UIScreen.main */
  static readonly main = new UIScreen();
  private get window(): UIWindow | null {
    return UIWindow.keyWindow?.isConnected ? UIWindow.keyWindow : (typeof document !== 'undefined' && typeof document.querySelector === 'function' ? document.querySelector('ui-window') : null);
  }
  /** UIScreen.bounds: the screen's size in points, in the current orientation (zero when there is no window). */
  get bounds(): CGRect {
    const size = this.window?.screenSize ?? { width: 0, height: 0 };
    return { origin: { x: 0, y: 0 }, size: { width: size.width, height: size.height } };
  }
  /** UIScreen.scale: points to pixels (the device's, else the display's). */
  get scale(): number {
    const device = this.window?.device;
    return device ? devices[device].scale : (typeof devicePixelRatio !== 'undefined' ? Math.max(1, Math.round(devicePixelRatio)) : 2);
  }
}
declare global { interface HTMLElementTagNameMap { 'ui-window': UIWindow } }
