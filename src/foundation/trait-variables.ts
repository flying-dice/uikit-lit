/**
 * Projects a UITraitCollection onto CSS custom properties:
 *   --ui-color-*            every UIColor, resolved for style × contrast × level
 *   --ui-font-<style>[-emphasized], --ui-tracking-<style>   text styles at the default text size
 *   --ui-m-*                idiom-dependent metrics
 *   --ui-hairline           1 physical pixel
 */
import { colors, colorNames, colorVar, resolveColorSpec } from '../tokens/colors.js';
import { textStyles, preferredFontMetrics, cssWeight, SYSTEM_FONT_STACK, textStyleVar, pixelCeil, fallbackTrackingDelta, setTextStyleScale } from '../tokens/typography.js';
import { metricNames, metricVar, metricsFor } from '../tokens/metrics.js';
import type { UITraitCollection } from './trait-collection.js';

const r = (n: number) => Math.round(n * 1000) / 1000;
/** A device-pixel line height (40.667 pt) is not a multiple of WebKit's 1/64 pt layout unit and would be floored short, so take the next unit up. */
const lu = (n: number) => Math.round(n * 64) / 64;

export function traitVariables(tc: UITraitCollection): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of colorNames) {
    out[colorVar(name)] = resolveColorSpec(colors[name], tc.isDark, tc.isElevated);
  }
  for (const s of textStyles) {
    const m = preferredFontMetrics(s);
    const e = preferredFontMetrics(s, true);
    const v = textStyleVar(s);
    const lh = pixelCeil(m.lineHeight, tc.displayScale);
    out[`--ui-font-${v}`] = `${cssWeight[m.weight]} ${m.pointSize}px/${r(lu(lh))}px ${SYSTEM_FONT_STACK}`;
    out[`--ui-font-${v}-emphasized`] = `${cssWeight[e.weight]} ${e.pointSize}px/${r(lu(pixelCeil(e.lineHeight, tc.displayScale)))}px ${SYSTEM_FONT_STACK}`;
    out[`--ui-font-size-${v}`] = `${m.pointSize}px`;
    out[`--ui-line-height-${v}`] = `${r(lu(lh))}px`;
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
  // readableContentGuide width: the probed iPad column (664 pt at the default text size). The phone probe is just its
  // content width (370 = 402 - 2 x 16), so a phone keeps the wide default and the guide never narrows below its margins.
  out['--ui-readable-width'] = tc.metricIdiom === 'pad' ? `${metrics.readableContentWidth}px` : '672px';
  out['color-scheme'] = tc.isDark ? 'dark' : 'light';
  return out;
}

export function applyTraitVariables(el: HTMLElement, tc: UITraitCollection) {
  // A page opts its text styles into a scale with --ui-text-scale (fleet-base sets ios for NeoCloud apps).
  const scale = el.isConnected ? getComputedStyle(el).getPropertyValue('--ui-text-scale').trim() : '';
  if (scale === 'ios' || scale === 'fleet') setTextStyleScale(scale);
  const vars = traitVariables(tc);
  for (const [k, v] of Object.entries(vars)) {
    if (k === 'color-scheme') el.style.colorScheme = v;
    else el.style.setProperty(k, v);
  }
  el.dir = tc.isRTL ? 'rtl' : 'ltr';
}
