/**
 * Projects a UITraitCollection onto CSS custom properties:
 *   --ui-color-*            every UIColor, resolved for style × contrast × level
 *   --ui-font-<style>[-emphasized], --ui-tracking-<style>   Dynamic Type for the content size category
 *   --ui-m-*                idiom-dependent metrics
 *   --ui-hairline           1 physical pixel
 */
import { colors, colorNames, colorVar, resolveColorSpec } from '../tokens/colors.js';
import { textStyles, preferredFontMetrics, cssWeight, SYSTEM_FONT_STACK, textStyleVar, pixelCeil, fallbackTrackingDelta } from '../tokens/typography.js';
import { metricNames, metricVar, metricsFor } from '../tokens/metrics.js';
import type { UITraitCollection } from './trait-collection.js';

const r = (n: number) => Math.round(n * 1000) / 1000;

export function traitVariables(tc: UITraitCollection): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of colorNames) {
    out[colorVar(name)] = resolveColorSpec(colors[name], tc.isDark, tc.isHighContrast, tc.isElevated);
  }
  const bold = tc.legibilityWeight === 'bold';
  for (const s of textStyles) {
    const m = preferredFontMetrics(s, tc.preferredContentSizeCategory, bold);
    const e = preferredFontMetrics(s, tc.preferredContentSizeCategory, true);
    const v = textStyleVar(s);
    const lh = pixelCeil(m.lineHeight, tc.displayScale);
    out[`--ui-font-${v}`] = `${cssWeight[m.weight]} ${m.pointSize}px/${r(lh)}px ${SYSTEM_FONT_STACK}`;
    out[`--ui-font-${v}-emphasized`] = `${cssWeight[e.weight]} ${e.pointSize}px/${r(pixelCeil(e.lineHeight, tc.displayScale))}px ${SYSTEM_FONT_STACK}`;
    out[`--ui-font-size-${v}`] = `${m.pointSize}px`;
    out[`--ui-line-height-${v}`] = `${r(lh)}px`;
    const d = fallbackTrackingDelta(m.pointSize);
    out[`--ui-tracking-${v}`] = d ? `calc(${r(m.tracking)}px + ${d}px * var(--ui-font-fallback, 1))` : `${r(m.tracking)}px`;
  }
  const metrics = metricsFor(tc.metricIdiom);
  for (const name of metricNames) out[metricVar(name)] = `${metrics[name]}px`;
  out['--ui-hairline'] = `${r(1 / tc.displayScale)}px`;
  out['--ui-display-scale'] = String(tc.displayScale);
  // CoreText applies each font's 'trak' table; WebKit does too for a web font that has one, Chromium doesn't. The
  // bundled fonts leave 'trak' out (scripts/fonts/extract.py) and the kit applies it as letter-spacing everywhere.
  out['--ui-tracking-scale'] = '1';
  out['--ui-scale-factor-body'] = String(r(preferredFontMetrics('body', tc.preferredContentSizeCategory).pointSize / 17));
  // readableContentGuide width: 672 pt at the default text size (EST), scaling with the body font.
  out['--ui-readable-width'] = `${Math.round(672 * preferredFontMetrics('body', tc.preferredContentSizeCategory).pointSize / 17)}px`;
  out['color-scheme'] = tc.isDark ? 'dark' : 'light';
  return out;
}

export function applyTraitVariables(el: HTMLElement, tc: UITraitCollection) {
  const vars = traitVariables(tc);
  for (const [k, v] of Object.entries(vars)) {
    if (k === 'color-scheme') el.style.colorScheme = v;
    else el.style.setProperty(k, v);
  }
  el.dir = tc.isRTL ? 'rtl' : 'ltr';
}
