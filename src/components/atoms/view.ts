/**
 * <ui-view> — a plain UIView container. Useful as a trait boundary:
 *   <ui-view override-user-interface-style="dark" .traitOverrides=${{ userInterfaceIdiom: 'phone' }}>
 */
import { html } from 'lit';
import { UIView, define } from '../../foundation/view.js';

export class UIViewElement extends UIView {
  protected override render() { return html`<slot></slot>`; }
}
define('ui-view', UIViewElement);
declare global { interface HTMLElementTagNameMap { 'ui-view': UIViewElement } }
