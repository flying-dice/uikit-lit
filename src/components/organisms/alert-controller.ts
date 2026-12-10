/**
 * <ui-alert-controller> — UIAlertController (UIAlertController.h)
 * <ui-alert-action>     — UIAlertAction: title, action-style (default | cancel | destructive),
 *                         is-enabled, preferred. (`style` is the CSS attribute, hence action-style.)
 *
 * preferred-style="alert": a Fleet dialog: a flat island card with a hairline ring, left-aligned semibold title and
 *   secondary message, and a full-width button group: two actions share the row 50/50, three or more stack (cancel first;
 *   the preferred action, or the last non-cancel one, is filled with the tint; destructive actions are filled red).
 * preferred-style="actionSheet": phone → bottom sheet with separate cancel group;
 *   pad → popover anchored to `source` (cancel action omitted, as UIKit does).
 * Slot <ui-text-field>s for addTextField(configurationHandler:).
 * Events: actionTriggered { title, style, index }.
 */
import { html, css, nothing, svg, unsafeCSS, type PropertyValues } from 'lit';
import { UIView, define, closestComposed } from '../../foundation/view.js';
import { materialRecipe, fitLuminanceCurve } from '../../tokens/materials.js';
import { transitionCSS } from '../../foundation/timing.js';
import { ContinuousCorners } from '../../foundation/continuous-corners.js';
import { styleFont, sysFont } from '../shared.js';
import { UIPresentedView } from './presentation.js';
import { metric } from '../../tokens/metrics.js';
import { cssWeight, cssTracking } from '../../tokens/typography.js';
import type { UITraitCollection } from '../../foundation/trait-collection.js';
import type { UITextField } from '../atoms/text-field.js';
import '../atoms/text-field.js';
import { UIPopoverPresentationController } from '../templates/presentation-controller.js';

export type UIAlertActionStyle = 'default' | 'cancel' | 'destructive';
export type UIAlertControllerStyle = 'alert' | 'actionSheet';

export class UIAlertAction extends UIView {
  static override properties = {
    ...UIView.properties,
    title: {},
    actionStyle: { attribute: 'action-style' },
    isEnabled: { type: Boolean, attribute: 'is-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    preferred: { type: Boolean },
  };
  override title = '';
  /** UIAlertAction.style */
  actionStyle: UIAlertActionStyle = 'default';
  isEnabled = true;
  /** UIAlertController.preferredAction === this */
  preferred = false;
  handler: ((action: UIAlertAction) => void) | null = null;

  /** UIAlertAction(title:style:handler:) — `style` is UIAlertAction.style, stored as actionStyle (style is the DOM's). */
  constructor(init: { title?: string; style?: UIAlertActionStyle; handler?: ((action: UIAlertAction) => void) | null } = {}) {
    super();
    if (init.title !== undefined) this.title = init.title;
    if (init.style) this.actionStyle = init.style;
    if (init.handler) this.handler = init.handler;
  }
  static override styles = [UIView.baseStyles, css`:host { display: none; }`];
  protected override updated(c: PropertyValues) { super.updated(c); (this.closest('ui-alert-controller') as UIView | null)?.requestUpdate(); }
  protected override render() { return nothing; }
}
define('ui-alert-action', UIAlertAction);

export class UIAlertController extends UIPresentedView {
  static override properties = {
    ...UIPresentedView.properties,
    title: {},
    message: {},
    preferredStyle: { attribute: 'preferred-style' },
    severity: {},
    source: { attribute: false },
  };
  override title = '';
  message: string | null = null;
  preferredStyle: UIAlertControllerStyle = 'alert';
  severity: 'default' | 'critical' = 'default';
  /** popoverPresentationController.sourceView (pad action sheets) */
  source: HTMLElement | null = null;
  private corners: ContinuousCorners[] = [];

  get actions(): UIAlertAction[] { return Array.from(this.querySelectorAll(':scope > ui-alert-action')); }
  get textFields(): UITextField[] { return Array.from(this.querySelectorAll(':scope > ui-text-field')); }

  /** UIAlertController(title:message:preferredStyle:) */
  constructor(init: { title?: string | null; message?: string | null; preferredStyle?: UIAlertControllerStyle } = {}) {
    super();
    if (init.title) this.title = init.title;
    if (init.message !== undefined) this.message = init.message;
    if (init.preferredStyle) this.preferredStyle = init.preferredStyle;
    // Return in a text field triggers the preferred action, as UIKit's alert does.
    this.addEventListener('primaryActionTriggered', (e) => {
      if (!(e.target instanceof HTMLElement) || e.target.localName !== 'ui-text-field' || e.target.parentElement !== this) return;
      const preferred = this.preferredAction;
      if (preferred?.isEnabled) this.trigger(preferred, this.actions.indexOf(preferred));
    });
  }

  /** addAction(_:) */
  addAction(action: UIAlertAction) { this.append(action); this.requestUpdate(); }
  /** addTextField(configurationHandler:) — the field is configured before the alert shows. */
  addTextField(configurationHandler?: (textField: UITextField) => void) {
    const textField = document.createElement('ui-text-field') as UITextField;
    this.append(textField);
    configurationHandler?.(textField);
    this.requestUpdate();
  }
  /** UIAlertController.preferredAction: bold, and triggered by Return. */
  get preferredAction(): UIAlertAction | null { return this.actions.find((a) => a.preferred) ?? null; }
  set preferredAction(action: UIAlertAction | null) { for (const a of this.actions) a.preferred = a === action; }
  /** UIAlertController.popoverPresentationController: where an action sheet points on iPad (sourceView / sourceItem). */
  readonly popoverPresentationController = new UIPopoverPresentationController();

  override present() {
    this.source ??= this.popoverPresentationController.sourceView;
    super.present();
    // The first text field becomes first responder.
    void this.updateComplete.then(() => requestAnimationFrame(() => this.textFields[0]?.becomeFirstResponder()));
  }

  protected override get dimsPresentingTint() { return true; }

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    .center { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: var(--ui-safe-area-top, 0) 0 max(var(--ui-safe-area-bottom, 0px), var(--ui-keyboard-height, 0px)); }
    /* clip-path and opacity create a CSS Backdrop Root, so they live on the material/body layers, never on an ancestor of the backdrop-filter. */
    .card { width: var(--ui-m-alert-width); position: relative; transform: scale(0.96); }
    :host([phase=shown]) .card, :host([phase=leaving]) .card { transform: scale(1); }
    .material, .body { opacity: 0; transition: opacity 0.25s ease; }
    :host([phase=shown]) .material, :host([phase=shown]) .body { opacity: 1; }
    .material { position: absolute; inset: 0; z-index: -1; }
    .body { position: relative; }
    .header { padding: var(--ui-m-alert-content-inset-top) var(--ui-m-alert-content-inset-h) var(--ui-m-alert-content-inset-bottom); text-align: center; text-wrap: pretty; }
    .title { ${styleFont('headline')}; color: var(--ui-color-label); }
    .message { ${styleFont('footnote')}; color: var(--ui-color-label); margin-top: var(--ui-m-alert-title-message-spacing); }
    /* probe: an alert message's lines are 16 pt apart (lineHeight 15.514 + leading 0.486), and the label is 15.67 for one line, 31.67 for two:
       16 pt lines, with the half-leading pushed out of the margins so one-line text keeps its place and height. */
    /* LayoutUnit truncates each of the header's 1/3 pt terms to 1/64 pt; +0.05 pt keeps the separator from landing a device pixel early */
    .card .header { padding-bottom: calc(var(--ui-m-alert-content-inset-bottom) + 0.05px); }
    .card .message { line-height: 16px; margin-top: calc(var(--ui-m-alert-title-message-spacing) - 0.167px); margin-bottom: -0.167px; }
    .fields { padding: 0 var(--ui-m-alert-content-inset-h) 11.867px; margin-top: -1px; display: flex; flex-direction: column; gap: 0; }
    /* _UIAlertControllerTextFieldView: a 30.67 pt box across the content width; the field inside it is inset 6.33 pt and 17.33 pt tall. */
    .field-box { background: var(--ui-color-system-background); padding: 6.667px 6.333px; }
    ::slotted(ui-text-field) { height: 17.333px; }
    /* probe: each separator is its own 0.33 pt view between the header and the actions and between actions: it takes space, so it is the flex gap and the first one is the padding. */
    .actions { display: flex; flex-direction: column; gap: var(--ui-hairline); padding-top: var(--ui-hairline); }
    .actions.row { flex-direction: row; }
    .actions.no-header { padding-top: 0; }
    .actions.no-header .action:first-child::before, .actions.no-header.row .action::before { display: none; }
    .action { all: unset; flex: 1; min-height: var(--ui-m-alert-button-height); display: flex; align-items: center; justify-content: center; position: relative;
      ${styleFont('body')}; color: var(--ui-tint); padding: 0.375px 8px 0; box-sizing: border-box; text-align: center; /* probe: the label's top sits 12 pt below the button's, not 11.83 (centred) */ cursor: default; }
    .action.bold { ${styleFont('body', true)}; }
    .action.destructive { color: var(--ui-color-system-red); }
    .action[disabled] { color: var(--ui-color-tertiary-label); }
    .action:active:not([disabled]) { background: var(--ui-color-quaternary-system-fill); }
    .action::before { content: ''; position: absolute; left: 0; right: 0; top: calc(-1 * var(--ui-hairline)); height: var(--ui-hairline); background: var(--alert-separator, var(--ui-color-separator)); }
    .actions.row .action + .action::after { content: ''; position: absolute; left: calc(-1 * var(--ui-hairline)); top: 0; bottom: 0; width: var(--ui-hairline); background: var(--alert-separator, var(--ui-color-separator)); }

    /* Fleet alert: a flat island surface, left-aligned text, a right-aligned row of compact buttons. */
    .card .material.surface { background: var(--ui-color-secondary-system-grouped-background); border-radius: var(--ui-m-alert-corner-radius);
      box-shadow: 0 0 0 1px var(--ui-color-separator), 0 12px 32px rgba(0,0,0,0.28); }
    .card .header { padding: 16px 16px 12px; text-align: left; }
    .card .title { ${sysFont(14, 'semibold')}; line-height: 20px; }
    .card .message { ${sysFont(13)}; line-height: 18px; color: var(--ui-color-secondary-label); margin: 4px 0 0; }
    .card .fields { padding: 0 16px 12px; margin-top: 0; }
    .card .field-box { padding: 4px 8px; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--ui-color-separator); }
    .card ::slotted(ui-text-field) { height: 20px; }
    .card .actions { flex-direction: row; gap: 8px; padding: 4px 16px 16px; }
    .card .actions.stack { flex-direction: column; }
    .card .action { flex: 1 1 0; min-width: 0; min-height: var(--ui-m-alert-button-height); padding: 0 14px; border-radius: 6px; ${sysFont(13, 'medium')};
      color: var(--ui-color-label); background: var(--ui-color-quaternary-system-fill); box-shadow: inset 0 0 0 1px var(--ui-color-separator); }
    .card .action::before, .card .action::after { display: none; }
    .card .action.primary { color: #fff; background: var(--ui-tint); box-shadow: none; }
    .card .action.destructive { color: #fff; background: var(--ui-color-system-red); box-shadow: none; }
    .card .action:active:not([disabled]) { filter: brightness(0.92); }
    .card .action[disabled] { color: var(--ui-color-tertiary-label); background: var(--ui-color-quaternary-system-fill); box-shadow: inset 0 0 0 1px var(--ui-color-separator); }

    /* Action sheet (phone) */
    /* probe: the sheet sits directly on the bottom safe area (8 pt margin only without one) */
    .sheet { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 var(--ui-m-action-sheet-edge-inset) max(var(--ui-safe-area-bottom, 0px), var(--ui-m-action-sheet-edge-inset));
      display: flex; flex-direction: column; gap: var(--ui-m-action-sheet-cancel-spacing); transform: translateY(100%); }
    :host([phase=shown]) .sheet { transform: translateY(0); }
    .group { position: relative; }
    /* UIKit's action sheet buttons: 20 pt with the font's own tracking for that size (probe label widths) */
    .group .action { min-height: var(--ui-m-action-sheet-button-height); font-size: var(--ui-m-action-sheet-button-font-size); letter-spacing: ${unsafeCSS(cssTracking(metric('actionSheetButtonFontSize', 'phone')))}; }
    /* probe: title 14.67 below the group top, message 6.33 below the title, 24.67 above the first action */
    .group .header { padding: 14.667px 16px 24.667px; }
    .group .message { margin-top: 6.333px; }
    .group .title { ${sysFont(13, 'semibold')}; color: var(--alert-secondary-label, var(--ui-color-secondary-label)); }
    .group .message { ${sysFont(13)}; color: var(--alert-secondary-label, var(--ui-color-secondary-label)); }
    /* probe: a title with no message sets as a single regular 13 pt line (15.67 pt) with 14 pt below it */
    .group .header.title-only { padding-bottom: 14px; }
    .group .header.title-only .title { ${sysFont(13)}; line-height: 15.667px; }
    .cancel-group .action { font-weight: ${unsafeCSS(String(cssWeight.semibold))}; }
    /* probe (pad popover): a soft centred halo outside the group (black at 0.2, 170 px blur; a box-shadow, so it is not drawn under the translucent material); the header sits 0.5 pt higher
       and the message 0.5 pt closer to the title than a phone action sheet's. */
    .popover { position: absolute; width: var(--ui-m-action-sheet-popover-width); opacity: 0; transition: opacity 0.2s; }
    .popover .halo { position: absolute; inset: 0; border-radius: 13px; box-shadow: 0 0 170px rgba(0,0,0,0.2); pointer-events: none; }
    .popover .group .header { padding-top: 14.167px; }
    .popover .group .message { margin-top: 5.833px; }
    .popover .arrow { position: absolute; width: 32px; height: 13px; overflow: visible; fill: var(--alert-arrow-fill); }
    .popover .arrow.up { top: -12.5px; }
    .popover .arrow.down { bottom: -12.5px; transform: scaleY(-1); }
    :host([phase=shown]) .popover { opacity: 1; }
  `];

  protected override traitCollectionDidChange(_p: UITraitCollection) { this.requestUpdate(); }

  private async trigger(a: UIAlertAction, index: number) {
    if (!a.isEnabled) return;
    // UIKit dismisses the alert, then runs the action's handler: by then the presenter's presentedViewController is
    // nil, so a handler that calls dismiss(animated:) on its controller dismisses that controller, not the alert, and
    // a handler can present something else.
    this.dismiss();
    await this.updateComplete;
    a.handler?.(a);
    this.dispatchEvent(new CustomEvent('actionTriggered', { bubbles: true, composed: true, detail: { title: a.title, style: a.actionStyle, index } }));
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('role', 'alertdialog');
    this.snapCardToPixels();
    requestAnimationFrame(() => this.snapCardToPixels()); // after the window's safe area / keyboard variables settle
    this.corners.forEach((c) => c.detach());
    this.corners = [];
    const radius = metric('actionSheetCornerRadius', this.traitCollection.metricIdiom);
    this.renderRoot.querySelectorAll<HTMLElement>('.group > .material, .group > .body').forEach((el) => {
      const cc = new ContinuousCorners(el, radius, 'continuous');
      cc.attach();
      this.corners.push(cc);
    });
  }

  /** probe: UIKit lays the centred alert out at a pixel-aligned origin (a card 213 pt tall in an 840 pt content height sits at
   *  y 344.67, not 344.5), so text and hairlines land on the same device pixels. Nudge the card to the nearest device pixel. */
  private snapCardToPixels() {
    const center = this.renderRoot.querySelector<HTMLElement>('.center');
    const card = center?.querySelector<HTMLElement>('.card');
    if (!center || !card) return;
    // the nudge lives on .center (its inset), not on the card, whose style attribute the template rewrites
    const scale = this.traitCollection.displayScale || 1;
    center.style.top = center.style.bottom = '0px';
    // Measure the untransformed layout top without touching the card's style (toggling `transform` would start or retarget the
    // presentation transition). The scale is about the card's centre, so top0 = rect.top + h0 * (s - 1) / 2 with s the card's own,
    // possibly mid-transition, scale and h0 = rect.height / s; at rest s is 1 and this is rect.top exactly.
    const r = card.getBoundingClientRect();
    const tf = getComputedStyle(card).transform;
    const s = tf && tf !== 'none' ? new DOMMatrix(tf).a || 1 : 1;
    const top = r.top + (r.height / s) * (s - 1) / 2;
    // A top measured mid-transition is only approximate (and varies with timing), so measure again once the card has settled:
    // the resting position is what is snapped, and it no longer depends on when the first snap ran.
    if (card.getAnimations().length) card.addEventListener('transitionend', () => this.snapCardToPixels(), { once: true });
    // UIKit rounds a half pixel up (the +0.25 px bias absorbs the web layout running up to a fifth of a device pixel above UIKit's, since its
    // card is 1/64-truncated shorter and centres lower); lay the origin out on LayoutUnit's 1/64 grid rounding up, so text never snaps to the row above
    const delta = Math.ceil((Math.round(top * scale + 0.25) / scale) * 64) / 64 - top;
    center.style.top = `${delta}px`;
    center.style.bottom = `${-delta}px`;
  }

  /**
   * probe: UIAlertController / action sheets use .systemMaterial (luminanceCurveMap 0.9, 0.83, 0.925, 0.815 at 0.75, colorSaturate 1.5,
   * colorBrightness 0.1, gaussianBlur 29.5). The luminance remap, fitted as the affine map c' = a·c + b (materials.ts), is exactly
   * a normal-blend overlay of grey K at alpha 1 - a (K = b / (1 - a)), the same maths as CSS contrast()·brightness() but painted as
   * an ordinary layer. So the backdrop layer keeps blur and saturate (chroma restored by S / a, as materialCSS does) and the tint
   * layer carries the remap: identical in a browser, and the tint still paints in engines whose screenshot path leaves
   * backdrop-filter elements out (WebKit's, which the harness scores).
   */
  private materialLayers() {
    const dark = this.traitCollection.isDark;
    const m = materialRecipe('systemMaterial', dark);
    const fit = fitLuminanceCurve(m.luminanceCurve ?? [], m.luminanceAmount ?? 1, m.brightness ?? 0, dark ? 0 : 1);
    const a = fit.a;
    // probe: the card over the dimmed backdrop (0.8 grey in light, black in dark) is 240 (light) and 32 (dark); the affine fit alone
    // gives 243 and 34, so keep its slope and set the offset to the measured fill.
    const [ref, measured] = dark ? [0, 32 / 255] : [0.8, 240 / 255];
    const b = measured - a * ref;
    const alpha = 1 - a;
    const grey = Math.round((b / alpha) * 255);
    const f = (x: number) => Math.round(x * 1000) / 1000;
    const filter = `blur(${m.blurRadius}px) saturate(${f(Math.min(12, m.saturation / a))})`;
    return html`<div class="material" style="-webkit-backdrop-filter:${filter};backdrop-filter:${filter}"></div>
      <div class="material" style="background:rgba(${grey},${grey},${grey},${f(alpha)})"></div>`;
  }

  /** probe: the vibrant separator over the material draws 178 on a 240 card (light) and 98 on a 32 card (dark), a stronger line than separator (187, 63). */
  private get separatorStyle() { return `--alert-separator:${this.traitCollection.isDark ? 'rgba(235,235,245,0.325)' : 'rgba(60,60,67,0.348)'}`; }

  private renderButton(a: UIAlertAction, i: number, opts: { bold: boolean; primary?: boolean }) {
    // probe: in a dark action sheet UIKit re-maps the tint inside the material (systemBlue 10,132,255 draws 70,147,255; red is unchanged)
    const tint = this.preferredStyle !== 'alert' && this.traitCollection.isDark && a.actionStyle !== 'destructive' && a.isEnabled ? 'color:color-mix(in srgb, var(--ui-tint) 67%, rgb(190,178,255))' : nothing;
    return html`<button class="action ${opts.bold ? 'bold' : ''} ${opts.primary ? 'primary' : ''} ${a.actionStyle === 'destructive' ? 'destructive' : ''}" ?disabled=${!a.isEnabled} style=${tint}
      @click=${() => this.trigger(a, i)}>${a.title}</button>`;
  }

  protected override render() {
    if (!this.isPresented && this.phase === 'hidden') return nothing;
    const actions = this.actions;
    const t = transitionCSS('alert', 'opacity, transform');
    const header = (this.title || this.message) ? html`<div class="header ${this.title && !this.message ? 'title-only' : ''}" part="header">
        ${this.title ? html`<div class="title" part="title">${this.title}</div>` : nothing}
        ${this.message ? html`<div class="message" part="message">${this.message}</div>` : nothing}</div>` : nothing;

    if (this.preferredStyle === 'alert') {
      // Fleet order: in a row, cancel first so the primary button ends up on the trailing edge; stacked, cancel last.
      const cancels = actions.filter((a) => a.actionStyle === 'cancel');
      const others = actions.filter((a) => a.actionStyle !== 'cancel');
      const ordered = actions.length > 2 ? [...others, ...cancels] : [...cancels, ...others];
      const primary = this.preferredAction ?? [...ordered].reverse().find((a) => a.actionStyle === 'default') ?? null;
      return html`<div class="dim instant" part="dimming-view"></div>
        <div class="center"><div class="card" part="alert" style="transition:${t}">
          <div class="material surface"></div>
          <div class="body">${header}
          ${this.textFields.length ? html`<div class="fields"><div class="field-box"><slot></slot></div></div>` : html`<slot hidden></slot>`}
          <div class="actions no-header ${actions.length > 2 ? 'stack' : ''}" part="actions">${ordered.map((a) => this.renderButton(a, actions.indexOf(a), { bold: false, primary: a === primary }))}</div></div>
        </div></div>`;
    }

    const pad = this.traitCollection.userInterfaceIdiom === 'pad' && this.traitCollection.horizontalSizeClass === 'regular';
    const main = actions.filter((a) => a.actionStyle !== 'cancel');
    const cancel = actions.find((a) => a.actionStyle === 'cancel');
    const group = html`<div class="group" part="group" style="--alert-secondary-label:${this.traitCollection.isDark ? 'rgb(156,154,155)' : 'rgb(130,132,130)'}">
        ${this.materialLayers()}
        <div class="body">${header}
        <div class="actions ${header === nothing ? 'no-header' : ''}" style=${this.separatorStyle}>${main.map((a) => this.renderButton(a, actions.indexOf(a), { bold: a.preferred }))}</div></div>
      </div>`;
    if (pad) {
      const r = this.source?.getBoundingClientRect();
      const win = (closestComposed(this, 'ui-window') as HTMLElement | null)?.getBoundingClientRect();
      // XCUIElement frames: the popover centres 3.7 pt leading of the source (19 pt margins both sides) and its arrow (13 pt)
      // points at the source rect; a bar button's rect is its 44 pt frame inset 11.5 pt top and bottom (the arrow overlaps
      // the button), a 1 pt sourceRect has no inset. It goes above when it and its arrow fit there, else below.
      const inset = r && r.height >= 44 ? 11.5 : 0;
      const left = r && win ? Math.min(Math.max(19, r.left - win.left + r.width / 2 - 152 + (inset ? 3.7 : 0)), win.width - 19 - 304) : 40;
      const height = (this.title || this.message ? 39.3 + (this.title ? 16 : 0) + (this.message ? 22.3 : 0) : 0) + main.length * 57;
      const above = !!r && !!win && r.top - win.top + inset >= height + 13;
      const vertical = !r || !win ? 'top:80px' : above ? `bottom:${win.bottom - r.top - inset + 13}px` : `top:${r.bottom - win.top - inset + 13}px`;
      // The arrow: a 32 pt wide, 12.5 pt high 45-degree triangle with rounded tip and shoulders (UIKit frames), centred on the
      // source and filled with the group's resting colour (240 over the page in light, 32 in dark); it points down when the popover is above.
      const ax = r && win ? Math.min(Math.max(r.left - win.left + r.width / 2 - left, 13 + 16), 304 - 13 - 16) : 152;
      const arrow = svg`<svg class="arrow ${above ? 'down' : 'up'}" style="left:${ax - 16}px" viewBox="0 0 32 13"><path d="M0 13V12.5Q3.5 12.5 6 10L13.6 2.4Q16 0 18.4 2.4L26 10Q28.5 12.5 32 12.5V13Z"/></svg>`;
      return html`<div class="popover" style="left:${left}px;${vertical};--alert-arrow-fill:${this.traitCollection.isDark ? 'rgb(31,32,32)' : 'rgb(244,245,245)'}"><div class="halo"></div>${r ? arrow : nothing}${group}</div>`;
    }
    return html`<div class="dim instant" part="dimming-view" @click=${() => cancel && this.trigger(cancel, actions.indexOf(cancel))}></div>
      <div class="sheet" part="action-sheet" style="transition:transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1)">
        ${group}
        ${cancel ? html`<div class="group cancel-group"><!-- probe: _UIAlertControlleriOSActionSheetCancelBackgroundView is opaque secondarySystemGroupedBackground (white / elevated #2C2C2E) --><div class="material" style="background:var(--ui-color-secondary-system-grouped-background)"></div>
          <div class="body"><div class="actions no-header" style=${this.separatorStyle}>${this.renderButton(cancel, actions.indexOf(cancel), { bold: true })}</div></div></div>` : nothing}
      </div>`;
  }
}
define('ui-alert-controller', UIAlertController);

declare global {
  interface HTMLElementTagNameMap { 'ui-alert-controller': UIAlertController; 'ui-alert-action': UIAlertAction }
}
