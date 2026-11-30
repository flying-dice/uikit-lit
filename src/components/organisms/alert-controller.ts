/**
 * <ui-alert-controller> — UIAlertController (UIAlertController.h)
 * <ui-alert-action>     — UIAlertAction: title, action-style (default | cancel | destructive),
 *                         is-enabled, preferred. (`style` is the CSS attribute, hence action-style.)
 *
 * preferred-style="alert": 270 pt centered card, continuous 14 pt corners, headline title,
 *   footnote message; 2 actions side by side, ≥3 stacked; cancel/preferred action semibold.
 * preferred-style="actionSheet": phone → bottom sheet with separate cancel group;
 *   pad → popover anchored to `source` (cancel action omitted, as UIKit does).
 * Slot <ui-text-field>s for addTextField(configurationHandler:).
 * Events: actionTriggered { title, style, index }.
 */
import { html, css, nothing, unsafeCSS, type PropertyValues } from 'lit';
import { UIView, define, closestComposed } from '../../foundation/view.js';
import { materialCSS } from '../../tokens/materials.js';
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
    .card { width: var(--ui-m-alert-width); position: relative; transform: scale(1.2); }
    :host([phase=shown]) .card, :host([phase=leaving]) .card { transform: scale(1); }
    .material, .body { opacity: 0; transition: opacity 0.25s ease; }
    :host([phase=shown]) .material, :host([phase=shown]) .body { opacity: 1; }
    .material { position: absolute; inset: 0; z-index: -1; }
    .body { position: relative; }
    .header { padding: var(--ui-m-alert-content-inset-top) var(--ui-m-alert-content-inset-h) var(--ui-m-alert-content-inset-bottom); text-align: center; text-wrap: pretty; }
    .title { ${styleFont('headline')}; color: var(--ui-color-label); }
    .message { ${styleFont('footnote')}; color: var(--ui-color-label); margin-top: var(--ui-m-alert-title-message-spacing); }
    .fields { padding: 0 var(--ui-m-alert-content-inset-h) 11.867px; margin-top: -1px; display: flex; flex-direction: column; gap: 0; }
    /* _UIAlertControllerTextFieldView: a 30.67 pt box across the content width; the field inside it is inset 6.33 pt and 17.33 pt tall. */
    .field-box { background: var(--ui-color-system-background); padding: 6.667px 6.333px; }
    ::slotted(ui-text-field) { height: 17.333px; }
    .actions { display: flex; flex-direction: column; }
    .actions.row { flex-direction: row; }
    .action { all: unset; flex: 1; min-height: var(--ui-m-alert-button-height); display: flex; align-items: center; justify-content: center; position: relative;
      ${styleFont('body')}; color: var(--ui-tint); padding: 0 8px; text-align: center; cursor: default; }
    .action.bold { ${styleFont('body', true)}; }
    .action.destructive { color: var(--ui-color-system-red); }
    .action[disabled] { color: var(--ui-color-tertiary-label); }
    .action:active:not([disabled]) { background: var(--ui-color-quaternary-system-fill); }
    .action::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: var(--ui-hairline); background: var(--ui-color-separator); }
    .actions.row .action + .action::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: var(--ui-hairline); background: var(--ui-color-separator); }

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
    .group .title { ${sysFont(13, 'semibold')}; color: var(--ui-color-secondary-label); }
    .group .message { ${sysFont(13)}; color: var(--ui-color-secondary-label); }
    /* probe: a title with no message sets as a single regular 13 pt line (15.67 pt) with 14 pt below it */
    .group .header.title-only { padding-bottom: 14px; }
    .group .header.title-only .title { ${sysFont(13)}; line-height: 15.667px; }
    .cancel-group .action { font-weight: ${unsafeCSS(String(cssWeight.semibold))}; }
    .popover { position: absolute; width: var(--ui-m-action-sheet-popover-width); filter: drop-shadow(0 4px 24px rgba(0,0,0,0.18)); opacity: 0; transition: opacity 0.2s; }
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
    this.corners.forEach((c) => c.detach());
    this.corners = [];
    const radius = this.preferredStyle === 'alert' ? metric('alertCornerRadius', this.traitCollection.metricIdiom) : metric('actionSheetCornerRadius', this.traitCollection.metricIdiom);
    this.renderRoot.querySelectorAll<HTMLElement>('.card > .material, .card > .body, .group > .material, .group > .body').forEach((el) => {
      const cc = new ContinuousCorners(el, radius, 'continuous');
      cc.attach();
      this.corners.push(cc);
    });
  }

  /** probe: UIAlertController / action sheets use .systemMaterial (luminanceCurveMap 0.9, 0.83, 0.925, 0.815). */
  private materialBg(style = 'systemMaterial') {
    const m = materialCSS(style as never, this.traitCollection.isDark);
    return `-webkit-backdrop-filter:${m.backdrop};backdrop-filter:${m.backdrop};background:${m.background};`;
  }

  private renderButton(a: UIAlertAction, i: number, opts: { bold: boolean }) {
    return html`<button class="action ${opts.bold ? 'bold' : ''} ${a.actionStyle === 'destructive' ? 'destructive' : ''}" ?disabled=${!a.isEnabled}
      @click=${() => this.trigger(a, i)}>${a.title}</button>`;
  }

  protected override render() {
    if (!this.isPresented && this.phase === 'hidden') return nothing;
    const actions = this.actions;
    const hasPreferred = actions.some((a) => a.preferred);
    const bold = (a: UIAlertAction) => a.preferred || (!hasPreferred && a.actionStyle === 'cancel');
    const t = transitionCSS('alert', 'opacity, transform');
    const header = (this.title || this.message) ? html`<div class="header ${this.title && !this.message ? 'title-only' : ''}" part="header">
        ${this.title ? html`<div class="title" part="title">${this.title}</div>` : nothing}
        ${this.message ? html`<div class="message" part="message">${this.message}</div>` : nothing}</div>` : nothing;

    if (this.preferredStyle === 'alert') {
      // UIKit order: in a 2-button row the cancel action goes on the leading side; stacked → cancel last.
      const row = actions.length === 2;
      const ordered = row
        ? [...actions].sort((a, b) => Number(b.actionStyle === 'cancel') - Number(a.actionStyle === 'cancel'))
        : [...actions.filter((a) => a.actionStyle !== 'cancel'), ...actions.filter((a) => a.actionStyle === 'cancel')];
      return html`<div class="dim instant" part="dimming-view"></div>
        <div class="center"><div class="card" part="alert" style="transition:${t}">
          <div class="material" style=${this.materialBg()}></div>
          <div class="body">${header}
          ${this.textFields.length ? html`<div class="fields"><div class="field-box"><slot></slot></div></div>` : html`<slot hidden></slot>`}
          <div class="actions ${row ? 'row' : ''}" part="actions">${ordered.map((a) => this.renderButton(a, actions.indexOf(a), { bold: bold(a) }))}</div></div>
        </div></div>`;
    }

    const pad = this.traitCollection.userInterfaceIdiom === 'pad' && this.traitCollection.horizontalSizeClass === 'regular';
    const main = actions.filter((a) => a.actionStyle !== 'cancel');
    const cancel = actions.find((a) => a.actionStyle === 'cancel');
    const group = html`<div class="group" part="group">
        <div class="material" style=${this.materialBg()}></div>
        <div class="body">${header}
        <div class="actions">${main.map((a, i) => html`${i === 0 && !header ? html`<style>.group .action:first-child::before{display:none}</style>` : nothing}${this.renderButton(a, actions.indexOf(a), { bold: a.preferred })}`)}</div></div>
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
      return html`<div class="popover" style="left:${left}px;${vertical}">${group}</div>`;
    }
    return html`<div class="dim instant" part="dimming-view" @click=${() => cancel && this.trigger(cancel, actions.indexOf(cancel))}></div>
      <div class="sheet" part="action-sheet" style="transition:transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1)">
        ${group}
        ${cancel ? html`<div class="group cancel-group"><!-- probe: _UIAlertControlleriOSActionSheetCancelBackgroundView is opaque secondarySystemGroupedBackground (white / elevated #2C2C2E) --><div class="material" style="background:var(--ui-color-secondary-system-grouped-background)"></div>
          <div class="body"><div class="actions">${this.renderButton(cancel, actions.indexOf(cancel), { bold: true })}</div></div></div>` : nothing}
      </div>`;
  }
}
define('ui-alert-controller', UIAlertController);

declare global {
  interface HTMLElementTagNameMap { 'ui-alert-controller': UIAlertController; 'ui-alert-action': UIAlertAction }
}
