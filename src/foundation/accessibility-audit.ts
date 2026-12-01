/**
 * performAccessibilityAudit (XCUIApplication.performAccessibilityAudit): walks the kit's accessibility tree and reports
 * issues, as the Swift M6 does on each screen.
 *
 *   const issues = performAccessibilityAudit(window, { auditTypes: ['elementDescription', 'hitRegion'] });
 *   issues.forEach((i) => console.warn(i.auditType, i.compactDescription, i.element));
 *
 * Checks: elementDescription (an interactive or accessibility element without a name), hitRegion (a control smaller
 * than 44 x 44 pt, the HIG minimum), trait (a role that contradicts the traits), parentChild (an accessibility element
 * hidden inside another), contrast (WCAG AA 4.5:1 for text against its own background, when both resolve).
 */
export type AccessibilityAuditType = 'elementDescription' | 'hitRegion' | 'trait' | 'parentChild' | 'contrast';

export interface AccessibilityIssue {
  auditType: AccessibilityAuditType;
  compactDescription: string;
  detailedDescription: string;
  element: Element;
}

export interface AccessibilityAuditOptions {
  auditTypes?: AccessibilityAuditType[];
  /** Per-issue filter: return true to ignore (XCUIAccessibilityAuditIssue handler returns handled). */
  ignore?: (issue: AccessibilityIssue) => boolean;
  minimumHitRegion?: number;
}

const interactiveRoles = new Set(['button', 'link', 'switch', 'slider', 'checkbox', 'radio', 'tab', 'menuitem', 'searchbox', 'textbox', 'combobox']);
const interactiveTags = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA']);

/** Elements and their ancestors/descendants, crossing shadow roots. */
export function* walkAccessibilityTree(root: Element | ShadowRoot): Generator<Element> {
  const start = root instanceof Element ? [root] : [...root.children];
  const stack = [...start].reverse();
  while (stack.length) {
    const el = stack.pop()!;
    yield el;
    const kids: Element[] = [...el.children];
    if (el.shadowRoot) kids.unshift(...el.shadowRoot.children);
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
}

function isHidden(el: Element): boolean {
  if (el.closest?.('[aria-hidden="true"]')) return true;
  const style = typeof getComputedStyle !== 'undefined' ? getComputedStyle(el) : null;
  return !!style && (style.display === 'none' || style.visibility === 'hidden');
}

/** The accessible name: aria-label, aria-labelledby text, title, alt, or text content. */
export function accessibleName(el: Element): string {
  const label = el.getAttribute('aria-label');
  if (label?.trim()) return label.trim();
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const root = el.getRootNode() as Document | ShadowRoot;
    const text = by.split(/\s+/).map((id) => root.getElementById?.(id)?.textContent ?? '').join(' ').trim();
    if (text) return text;
  }
  const alt = el.getAttribute('alt') ?? el.getAttribute('title');
  if (alt?.trim()) return alt.trim();
  const text = el.textContent?.trim();
  if (text) return text;
  // A shadow host's own label lives in its shadow tree (e.g. a button's title).
  if (el.shadowRoot) return [...el.shadowRoot.querySelectorAll('*')].map((c) => c.textContent?.trim() ?? '').find(Boolean) ?? '';
  return '';
}

export function isAccessibilityInteractive(el: Element): boolean {
  const role = el.getAttribute('role');
  if (role && interactiveRoles.has(role)) return true;
  if (interactiveTags.has(el.tagName) && !(el instanceof HTMLInputElement && el.type === 'hidden')) return true;
  return el.tagName === 'UI-BUTTON' || el.tagName === 'UI-SWITCH' || el.tagName === 'UI-SEGMENTED-CONTROL';
}

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio of two [r,g,b] colours. */
export function contrastRatio(a: number[], b: number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const parseRGB = (css: string): number[] | null => {
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  return p.length >= 3 && (p[3] === undefined || p[3] > 0.99) && p.slice(0, 3).every((n) => !Number.isNaN(n)) ? p.slice(0, 3) : null;
};

export function performAccessibilityAudit(root: Element | ShadowRoot, options: AccessibilityAuditOptions = {}): AccessibilityIssue[] {
  const types = new Set(options.auditTypes ?? ['elementDescription', 'hitRegion', 'trait', 'parentChild', 'contrast']);
  const min = options.minimumHitRegion ?? 44;
  const issues: AccessibilityIssue[] = [];
  const report = (auditType: AccessibilityAuditType, element: Element, compactDescription: string, detailedDescription: string) => {
    const issue = { auditType, element, compactDescription, detailedDescription };
    if (!options.ignore?.(issue)) issues.push(issue);
  };
  for (const el of walkAccessibilityTree(root)) {
    if (isHidden(el)) continue;
    const interactive = isAccessibilityInteractive(el);
    const role = el.getAttribute('role');
    const isElement = interactive || role === 'img' || role === 'heading' || role === 'group' && el.getAttribute('tabindex') !== null;
    if (types.has('elementDescription') && isElement && !accessibleName(el)) {
      report('elementDescription', el, 'Element has no description', `<${el.tagName.toLowerCase()}> is ${interactive ? 'interactive' : 'an accessibility element'} but has no accessibilityLabel.`);
    }
    if (types.has('hitRegion') && interactive && typeof el.getBoundingClientRect === 'function') {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.width < min || r.height < min)) {
        report('hitRegion', el, 'Hit area is too small', `${Math.round(r.width)} x ${Math.round(r.height)} pt; controls should be at least ${min} x ${min} pt.`);
      }
    }
    if (types.has('trait') && role === 'button' && el.hasAttribute('aria-disabled') && el.getAttribute('aria-disabled') !== 'true' && el.getAttribute('aria-disabled') !== 'false') {
      report('trait', el, 'Trait is inconsistent', 'aria-disabled must be true or false.');
    }
    if (types.has('parentChild') && el.getAttribute('tabindex') !== null && el.parentElement?.closest('[role="button"],[role="link"]') && interactive) {
      report('parentChild', el, 'Interactive element inside another', 'An accessibility element is nested in a button or link, so VoiceOver cannot reach it.');
    }
    if (types.has('contrast') && typeof getComputedStyle !== 'undefined' && el.children.length === 0 && el.textContent?.trim()) {
      const s = getComputedStyle(el);
      const fg = parseRGB(s.color);
      let bg: number[] | null = null;
      for (let p: Element | null = el; p && !bg; p = p.parentElement) bg = parseRGB(getComputedStyle(p).backgroundColor);
      if (fg && bg) {
        const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
        const ratio = contrastRatio(fg, bg);
        if (ratio < (large ? 3 : 4.5)) report('contrast', el, 'Contrast failed', `Contrast ratio ${ratio.toFixed(2)}:1 is below ${large ? 3 : 4.5}:1.`);
      }
    }
  }
  return issues;
}
