/**
 * UIAccessibility (UIAccessibility.h): the accessibility properties views expose, mapped onto ARIA, plus custom
 * actions and announcements.
 *
 *   card.isAccessibilityElement = true;
 *   card.accessibilityLabel = 'MOB-12, Fix login crash';
 *   card.accessibilityValue = 'High priority';
 *   card.accessibilityTraits = ['button'];
 *   card.accessibilityCustomActions = [new UIAccessibilityCustomAction('Move to In Progress', () => { move(); return true; })];
 *   UIAccessibility.post('announcement', 'Moved to In Progress');
 *
 * Custom actions (VoiceOver's Actions rotor) open as a menu from the ContextMenu key or ⇧F10 on the focused view.
 */
export type UIAccessibilityTrait =
  | 'button' | 'link' | 'header' | 'image' | 'staticText' | 'searchField' | 'selected' | 'notEnabled'
  | 'adjustable' | 'updatesFrequently' | 'summaryElement' | 'tabBar' | 'toggleButton';

/** UIAccessibilityCustomAction(name:actionHandler:) — the handler returns whether it succeeded. */
export class UIAccessibilityCustomAction {
  image: string | null = null;
  constructor(public name: string, readonly actionHandler: (action: UIAccessibilityCustomAction) => boolean) {}
}

let liveRegion: HTMLElement | null = null;

export const UIAccessibility = {
  /** UIAccessibility.post(notification:argument:) — 'announcement' speaks the string through a live region. */
  post(notification: 'announcement' | 'layoutChanged' | 'screenChanged', argument?: string | HTMLElement | null) {
    if (notification === 'announcement' && typeof argument === 'string') {
      if (!liveRegion) {
        liveRegion = document.createElement('div');
        liveRegion.setAttribute('aria-live', 'polite');
        liveRegion.setAttribute('role', 'status');
        liveRegion.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;';
        document.body.append(liveRegion);
      }
      liveRegion.textContent = '';
      requestAnimationFrame(() => { liveRegion!.textContent = argument; });
    } else if (argument instanceof HTMLElement) {
      argument.focus?.();
    }
  },
  get isReduceMotionEnabled() { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; },
  get isReduceTransparencyEnabled() { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-transparency: reduce)').matches; },
  get isDarkerSystemColorsEnabled() { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-contrast: more)').matches; },
};

const roleFor: Partial<Record<UIAccessibilityTrait, string>> = {
  button: 'button', link: 'link', header: 'heading', image: 'img', searchField: 'searchbox', adjustable: 'slider', tabBar: 'tablist', toggleButton: 'switch',
};

/** Apply UIKit accessibility properties to an element as ARIA. */
export function applyAccessibility(el: HTMLElement, a: {
  isAccessibilityElement: boolean | null; accessibilityLabel: string | null; accessibilityValue: string | null;
  accessibilityHint: string | null; accessibilityTraits: UIAccessibilityTrait[]; accessibilityCustomActions: UIAccessibilityCustomAction[];
}) {
  const set = (name: string, value: string | null) => { if (value === null || value === '') el.removeAttribute(name); else el.setAttribute(name, value); };
  const traits = a.accessibilityTraits;
  const role = traits.map((t) => roleFor[t]).find(Boolean) ?? (a.isAccessibilityElement ? 'group' : null);
  if (role) el.setAttribute('role', role);
  if (role === 'heading') el.setAttribute('aria-level', el.getAttribute('aria-level') ?? '2');
  const adjustable = traits.includes('adjustable');
  set('aria-label', a.accessibilityLabel ? (adjustable || !a.accessibilityValue ? a.accessibilityLabel : `${a.accessibilityLabel}, ${a.accessibilityValue}`) : null);
  set('aria-valuetext', adjustable ? a.accessibilityValue : null);
  set('aria-description', [a.accessibilityHint, a.accessibilityCustomActions.length ? 'Actions available' : null].filter(Boolean).join('. ') || null);
  set('aria-selected', traits.includes('selected') ? 'true' : null);
  set('aria-disabled', traits.includes('notEnabled') ? 'true' : null);
  if (a.isAccessibilityElement && !el.hasAttribute('tabindex')) el.tabIndex = 0;
}
