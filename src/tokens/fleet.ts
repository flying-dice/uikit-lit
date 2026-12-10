/**
 * Fleet: the kit's look. UIKit's components and API, drawn after JetBrains Fleet's Islands UI.
 *
 * This is the layer on top of the measured UIKit tokens: `colors.ts` and `metrics.ts` apply it last, so every consumer
 * (CSS custom properties, components that read `metric()` in TypeScript) sees one set of values. The probe's UIKit
 * output (`generated/*`) stays as the reference it was measured to be; it no longer decides the look.
 *
 * Sources: Fleet's Islands UI announcement (islands on one canvas, transparent controls, Inter) and its published dark
 * palette (Gray 10 #181818, 15 #1F1F1F, 20 #292929, 30 #2D2D2D, 40 #333333; Blue 70 #0273EB … Blue 110 #6DAAF7). The darker
 * canvas, the light theme and the semantic hues are derived to sit with those, not read from Fleet's theme files.
 */
import type { DynamicColorSpec } from './colors.js';

const f = (light: string, dark: string, extra: Partial<DynamicColorSpec> = {}): DynamicColorSpec => ({ light, dark, source: 'Fleet', ...extra });

/** Colour overrides, by UIColor name. Anything not listed keeps its UIKit value (e.g. the fixed UIColor.red constants). */
export const fleetColors: Record<string, DynamicColorSpec> = {
  // System colours (semantic hues, tuned for a white island / a #181818 island)
  systemRed: f('#D93A55', '#F26B7B'),
  systemGreen: f('#1E9E6B', '#5FCB95'),
  systemBlue: f('#0273EB', '#4D9BF8'),
  systemOrange: f('#D9822B', '#F0A24A'),
  systemYellow: f('#C79A12', '#E9C75A'),
  systemPink: f('#CC3D86', '#E873B2'),
  systemPurple: f('#7C4DDC', '#A78BFA'),
  systemTeal: f('#138F9B', '#3FC1C9'),
  systemIndigo: f('#4F5BD5', '#7C8BFF'),
  systemBrown: f('#8E6A4A', '#B08968'),
  systemMint: f('#1AAE8C', '#6FD9B8'),
  systemCyan: f('#1B8FBE', '#56C8E8'),
  systemGray: f('#8A8A8A', '#8A8A8A'),
  systemGray2: f('#A8A8A8', '#6B6B6B'),
  systemGray3: f('#C4C4C4', '#4D4D4D'),
  systemGray4: f('#DADADA', '#333333'),   // dark: Gray 40
  systemGray5: f('#E6E6E6', '#2D2D2D'),   // dark: Gray 30
  systemGray6: f('#F0F0F0', '#292929'),   // dark: Gray 20
  tintColor: f('#0273EB', '#4D9BF8'),      // dark: Blue 100
  link: f('#0273EB', '#4D9BF8'),

  // Text
  label: f('#1A1A1A', 'rgba(255,255,255,0.88)'),
  secondaryLabel: f('rgba(26,26,26,0.62)', 'rgba(255,255,255,0.56)'),
  tertiaryLabel: f('rgba(26,26,26,0.38)', 'rgba(255,255,255,0.34)'),
  quaternaryLabel: f('rgba(26,26,26,0.2)', 'rgba(255,255,255,0.18)'),
  placeholderText: f('rgba(26,26,26,0.38)', 'rgba(255,255,255,0.34)'),
  separator: f('rgba(0,0,0,0.1)', 'rgba(255,255,255,0.09)'),
  opaqueSeparator: f('#E0E0E0', '#2D2D2D'),

  // Islands and canvas. An island is systemBackground / secondarySystemGroupedBackground; the canvas behind is grouped.
  systemBackground: f('#FFFFFF', '#181818', { darkElevated: '#1F1F1F', lightElevated: '#FFFFFF' }),
  secondarySystemBackground: f('#F7F7F7', '#1F1F1F', { darkElevated: '#292929', lightElevated: '#F7F7F7' }),
  tertiarySystemBackground: f('#F0F0F0', '#292929', { darkElevated: '#2D2D2D', lightElevated: '#F0F0F0' }),
  systemGroupedBackground: f('#EBEBEB', '#101010', { darkElevated: '#181818', lightElevated: '#EBEBEB' }),
  secondarySystemGroupedBackground: f('#FFFFFF', '#181818', { darkElevated: '#292929', lightElevated: '#FFFFFF' }),
  tertiarySystemGroupedBackground: f('#F7F7F7', '#1F1F1F', { darkElevated: '#2D2D2D', lightElevated: '#F7F7F7' }),

  // Transparent style: controls sit on translucent ink rather than opaque plates.
  systemFill: f('rgba(0,0,0,0.1)', 'rgba(255,255,255,0.12)'),
  secondarySystemFill: f('rgba(0,0,0,0.07)', 'rgba(255,255,255,0.09)'),
  tertiarySystemFill: f('rgba(0,0,0,0.05)', 'rgba(255,255,255,0.07)'),
  quaternarySystemFill: f('rgba(0,0,0,0.035)', 'rgba(255,255,255,0.05)'),
};

/**
 * Metric overrides (points), by metric name. A number applies to every idiom; `{ phone, pad }` splits them.
 * Fleet is an IDE: controls are 24-28 pt, rows 28-32 pt, corners circular and tight (6 for controls, 8-12 for islands).
 */
export const fleetMetrics: Record<string, number | { phone: number; pad: number }> = {
  // Corners
  sidebarCellCornerRadius: 6,
  listInsetGroupedCornerRadius: 10,
  buttonMiniCornerRadius: 6, buttonSmallCornerRadius: 6, buttonMediumCornerRadius: 6, buttonLargeCornerRadius: 8,
  stepperCornerRadius: 6,
  segmentedControlCornerRadius: 6, segmentedControlSelectedCornerRadius: 5,
  textFieldRoundedRectCornerRadius: 6, searchFieldCornerRadius: 6,
  alertCornerRadius: 10, actionSheetCornerRadius: 10, menuCornerRadius: 10, popoverCornerRadius: 10,
  sheetCornerRadius: 12, sheetRecededCornerRadius: 12,

  // Rows and lists
  listCellMinHeight: 32, listCellVerticalMargin: 6, listPlainHeaderHeight: 24, listInsetGroupedInset: 12,
  sidebarCellMinHeight: 28, sidebarCellHorizontalInset: 10,
  menuRowMinHeight: 28, menuRowInsetH: 12, menuGroupSeparatorHeight: 6,

  // Buttons
  buttonMiniInsetV: 3, buttonMiniInsetH: 8, buttonSmallInsetV: 4, buttonSmallInsetH: 10,
  buttonMediumInsetV: 6, buttonMediumInsetH: 12, buttonLargeInsetV: 10, buttonLargeInsetH: 16,
  buttonMiniFontSize: 11, buttonSmallFontSize: 12, buttonMediumFontSize: 13, buttonLargeFontSize: 14,

  // Controls
  switchWidth: 34, switchHeight: 20, switchThumbInset: 2,
  sliderHeight: 24, sliderTrackHeight: 3, sliderThumbSize: 16,
  stepperWidth: 68, stepperHeight: 24, stepperDividerHeight: 12,
  segmentedControlHeight: 26, segmentedControlFontSize: 12, segmentedControlDividerHeight: 12, segmentedControlSegmentPaddingH: 8,
  textFieldRoundedRectHeight: 28, searchFieldHeight: 28, searchBarHeight: 48, searchBarScopeBarHeight: 36,

  // Alerts and sheets
  alertButtonHeight: 36, alertContentInsetTop: 16, alertContentInsetBottom: 16, alertWidth: 320,
  actionSheetButtonHeight: 44, actionSheetButtonFontSize: 15,
};
