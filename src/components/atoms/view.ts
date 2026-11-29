/**
 * <ui-view> — a plain UIView container (`new UIView()`, as UIView() in UIKit). Useful as a trait boundary:
 *   <ui-view override-user-interface-style="dark" .traitOverrides=${{ userInterfaceIdiom: 'phone' }}>
 */
import { UIView } from '../../foundation/view.js';

/** The plain view element: UIView itself is registered as <ui-view> (foundation/view.ts). */
export const UIViewElement = UIView;
export type UIViewElement = UIView;
declare global { interface HTMLElementTagNameMap { 'ui-view': UIView } }
