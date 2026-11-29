/**
 * Shared presentation machinery (UIPresentationController equivalents).
 *
 * Presented elements use `position: fixed; inset: 0`. <ui-window> sets `contain: layout`,
 * which makes it the containing block for fixed descendants — so presentations are scoped
 * to their window exactly like UIKit presentations are scoped to a UIWindow.
 * While presented they override userInterfaceLevel = .elevated (UIKit does this for
 * sheets, popovers, alerts and menus) and dim the presenting window's tint.
 */
import { css, type PropertyValues } from 'lit';
import { UIView, closestComposed } from '../../foundation/view.js';
import type { UITraitValues } from '../../foundation/trait-collection.js';

export class UIPresentedView extends UIView {
  static override properties = {
    ...UIView.properties,
    isPresented: { type: Boolean, attribute: 'presented', reflect: true },
    dimsBackground: { type: Boolean, attribute: 'dims-background' },
    phase: { state: true },
  };
  isPresented = false;
  dimsBackground = true;
  /** 'hidden' → 'entering' → 'shown' → 'leaving' */
  phase: 'hidden' | 'entering' | 'shown' | 'leaving' = 'hidden';

  static presentationStyles = css`
    :host { position: fixed; inset: 0; z-index: 1000; display: none; }
    :host([presented]), :host([leaving]) { display: block; }
    .dim { position: absolute; inset: 0; background: rgba(0,0,0,0.2); opacity: 0; transition: opacity 0.3s ease; }
    :host([phase=shown]) .dim, :host([phase=entering]) .dim.instant { opacity: 1; }
  `;

  protected override ownTraitOverrides(): Partial<UITraitValues> {
    return { ...super.ownTraitOverrides(), userInterfaceLevel: 'elevated' };
  }

  /** Whether Esc on a hardware keyboard dismisses this presentation (menus and context menus do). */
  protected get dismissesOnEscape() { return false; }
  #onEscape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !this.isPresented) return;
    e.preventDefault(); e.stopPropagation();
    this.dismiss();
  };
  /** -[UIViewController presentViewController:animated:completion:] */
  present() {
    this.isPresented = true;
    if (this.dismissesOnEscape) window.addEventListener('keydown', this.#onEscape, true);
  }
  /** -[UIViewController dismissViewControllerAnimated:completion:] */
  dismiss() {
    this.isPresented = false;
    window.removeEventListener('keydown', this.#onEscape, true);
  }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (changed.has('isPresented')) {
      if (this.isPresented) {
        this.phase = 'entering';
        requestAnimationFrame(() => requestAnimationFrame(() => { if (this.isPresented) this.phase = 'shown'; }));
        this.setPresentingTintDimmed(true);
      } else if (changed.get('isPresented')) {
        this.phase = 'leaving';
        this.toggleAttribute('leaving', true);
        setTimeout(() => { if (!this.isPresented) { this.phase = 'hidden'; this.toggleAttribute('leaving', false); } }, 300);
        this.setPresentingTintDimmed(false);
        this.dispatchEvent(new CustomEvent('didDismiss', { bubbles: true, composed: true }));
      }
    }
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.setAttribute('phase', this.phase);
  }

  /** UIKit dims the tint of everything behind a modal alert/sheet (tintAdjustmentMode = .dimmed). */
  protected get dimsPresentingTint() { return false; }
  private setPresentingTintDimmed(dim: boolean) {
    if (!this.dimsPresentingTint) return;
    const win = closestComposed(this, 'ui-window') as UIView | null;
    const content = win?.querySelector(':scope > :not(ui-alert-controller):not(ui-sheet):not(ui-menu):not(ui-popover)') as UIView | null;
    if (content && 'tintAdjustmentMode' in content) content.tintAdjustmentMode = dim ? 'dimmed' : 'automatic';
  }
}
