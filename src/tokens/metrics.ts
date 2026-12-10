/**
 * Layout metrics, per UIUserInterfaceIdiom.
 *
 * Each leaf is [value, provenance]. Provenance codes:
 *   RT   – a widely reproduced UIKit runtime measurement (e.g. UISwitch.intrinsicContentSize = 51×31)
 *   HIG  – stated in Apple's Human Interface Guidelines / design resources
 *   EST  – estimate; exists only so components render before the first probe run
 *
 * `generated/metrics.json` (written by harness/generate-tokens.ts from a UIKit probe dump)
 * overrides any leaf it contains, per idiom. After a probe run every value used by a
 * component should read `probe:<fixture>` in `metricsProvenance()`.
 */
import generated from './generated/metrics.js';
import { fleetMetrics } from './fleet.js';

export type Idiom = 'phone' | 'pad';
type V = readonly [number, string];
const v = (n: number, src: string): V => [n, src];

const shared = {
  hairlineScale: v(1, 'RT: 1 physical pixel = 1/displayScale'),

  // UIView.systemMinimumLayoutMargins / UIViewController.view.layoutMargins
  layoutMarginHorizontal: { phone: v(16, 'RT'), pad: v(20, 'RT') },
  layoutMarginVertical: { phone: v(8, 'RT'), pad: v(8, 'RT') },
  readableContentWidth: v(672, 'RT @ large content size'),

  // ── UINavigationBar ───────────────────────────────────────────────────────
  navigationBarHeight: { phone: v(44, 'RT'), pad: v(50, 'RT') },
  navigationBarTop: { phone: v(56.333, 'EST'), pad: v(24, 'EST') },
  tabBarItemMinWidth: { phone: v(0, 'EST'), pad: v(215, 'EST') },
  tabBarItemSpacing: { phone: v(4, 'EST'), pad: v(4, 'EST') },
  tabBarItemPaddingH: { phone: v(0, 'EST'), pad: v(69.5, 'EST') },
  tabBarInlineCenterY: { phone: v(25, 'EST'), pad: v(26, 'EST') },
  tabBarItemImageTitleSpacing: { phone: v(0, 'EST'), pad: v(6, 'EST') },
  tabBarBadgeOffsetX: { phone: v(-5, 'EST'), pad: v(-13, 'EST') },
  tabBarBadgeOffsetY: { phone: v(-3, 'EST'), pad: v(-9.5, 'EST') },
  navigationBarCompactHeight: { phone: v(32, 'RT (landscape phone)'), pad: v(50, 'RT') },
  navigationBarLargeTitleHeight: { phone: v(52, 'RT'), pad: v(52, 'EST') },
  navigationBarLargeTitleBottomInset: v(8, 'EST'),
  navigationBarTitleFontSize: v(17, 'RT'),
  navigationBarItemFontSize: v(17, 'RT'),
  navigationBarEdgeInset: { phone: v(16, 'RT'), pad: v(20, 'EST') },
  navigationBarInterItemSpacing: { phone: v(8, 'EST'), pad: v(16, 'EST') },
  barButtonItemImagePaddingH: v(11, 'EST: navigation bar image items pad their glyph on both sides'),
  navigationBarImageItemSize: v(44, 'HIG: 44pt hit target'),
  backIndicatorLeading: { phone: v(8, 'RT'), pad: v(8, 'EST') },
  backIndicatorWidth: v(13, 'EST: chevron.backward 17pt semibold'),
  backIndicatorHeight: v(21, 'EST'),
  backIndicatorTitleSpacing: v(6, 'EST'),

  // ── UIToolbar ──────────────────────────────────────────────────────────────
  toolbarHeight: { phone: v(44, 'RT'), pad: v(50, 'RT') },
  /** XCUITest frames (Projects parity, iPad Pro 13", Backlog edit toolbar): the bar sits 5 pt lower than the 25 pt home-indicator inset (its bottom edge 20 pt above the screen's). */
  toolbarSafeAreaDelta: { phone: v(0, 'RT'), pad: v(5, 'RT') },
  toolbarEdgeInset: { phone: v(16, 'EST'), pad: v(20, 'EST') },

  // ── UITabBar (bottom, phone) ──────────────────────────────────────────────
  tabBarHeight: { phone: v(49, 'RT'), pad: v(50, 'RT (pre-iPadOS 18 bottom bar)') },
  tabBarCompactHeight: { phone: v(32, 'RT'), pad: v(50, 'RT') },
  tabBarItemTitleFontSize: { phone: v(10, 'RT'), pad: v(13, 'EST') },
  tabBarItemImageSize: { phone: v(25, 'HIG: 25×25 regular tab bar glyph'), pad: v(25, 'HIG') },
  tabBarItemImageTop: v(7, 'EST'),
  tabBarItemTitleBaseline: v(37, 'EST'),
  tabBarBadgeMinSize: v(18, 'EST'),

  // ── iPadOS 18 floating tab bar (UITabBarController.mode = .tabBar on regular width) ──
  floatingTabBarTop: v(6, 'EST'),
  /* parity (iPad portrait, sidebar hidden): a pushed screen's inline title sits in its own row under the tab bar row (XCUITest: title at y 91.5, bar 24 + 50 + 54.5). */
  floatingTabBarTitleRow: v(54.5, 'RT'),
  /* parity (iPad portrait): a large-title bar under the floating tab bar is 116 = 50 + 52 + 14 (XCUITest projects-list). */
  floatingTabBarLargeTitleExtra: v(14, 'RT'),
  floatingTabBarPlatterHeight: v(38, 'EST'),
  floatingTabBarItemHeight: v(30, 'EST'),
  floatingTabBarItemPaddingH: v(14, 'EST'),
  floatingTabBarPlatterPadding: v(4, 'EST'),
  floatingTabBarItemFontSize: v(15, 'EST'),
  floatingTabBarSidebarButtonWidth: v(56, 'EST: first item inside the platter in tabSidebar mode'),

  // ── Sidebar (UICollectionLayoutListConfiguration.Appearance.sidebar / UITabBarController sidebar) ──
  sidebarWidth: v(320, 'EST: UISplitViewController automatic primary width on 13" iPad'),
  sidebarCellMinHeight: v(44, 'EST'),
  sidebarCellCornerRadius: v(10, 'EST'),
  sidebarCellHorizontalInset: v(16, 'EST'),
  sidebarImageReservedWidth: v(26, 'EST'),

  // ── UICollectionView list / UITableView ───────────────────────────────────
  listCellMinHeight: { phone: v(44, 'RT'), pad: v(44, 'RT') },
  listCellVerticalMargin: v(11, 'RT'),
  listImageToTextPadding: v(16, 'EST'),
  listImageReservedWidth: v(29, 'EST: Settings-style 29pt icon slot'),
  listTextToSecondaryHorizontalPadding: v(8, 'EST'),
  listTextToSecondaryVerticalPadding: v(3, 'EST'),
  listInsetGroupedCornerRadius: v(10, 'RT'),
  listGroupedSectionSpacing: v(35, 'RT'),
  // probe (list-inset-grouped-sections): a (inset-)grouped section with a header, after another section, starts 17.5 pt
  // below it (rounded up to device pixels); the first section's header starts at the top.
  listGroupedHeaderSectionSpacing: { phone: v(17.667, 'probe iOS 18.2 (17.5 pt at 3x)'), pad: v(17.5, 'probe iOS 18.2') },
  listGroupedHeaderTopPadding: v(17, 'EST'),
  listGroupedHeaderBottomPadding: v(6, 'EST'),
  listGroupedFooterTopPadding: v(6, 'EST'),
  listPlainHeaderHeight: v(28, 'EST'),
  listProminentHeaderTopPadding: v(21, 'EST'),
  listProminentHeaderBottomPadding: v(10, 'EST'),
  listAccessorySpacing: v(8, 'EST'),
  disclosureIndicatorWidth: v(8, 'EST: chevron.forward, footnote semibold'),
  disclosureIndicatorHeight: v(14, 'EST'),
  disclosureAccessoryWidth: v(14, 'EST: _UICollectionViewListAccessoryDisclosure box, chevron centred'),
  detailAccessorySize: v(26, 'EST: _UICollectionViewListAccessoryControl box'),
  checkmarkWidth: v(15, 'EST'),
  checkmarkHeight: v(14, 'EST'),
  editAccessorySize: v(22, 'EST: minus.circle.fill / plus.circle.fill'),

  // ── UIButton.Configuration (buttonSize) ───────────────────────────────────
  buttonMiniInsetV: v(3, 'EST'), buttonMiniInsetH: v(8, 'EST'), buttonMiniCornerRadius: v(6, 'EST'),
  buttonSmallInsetV: v(5, 'EST'), buttonSmallInsetH: v(10, 'EST'), buttonSmallCornerRadius: v(6, 'EST'),
  buttonMediumInsetV: v(7, 'EST'), buttonMediumInsetH: v(12, 'EST'), buttonMediumCornerRadius: v(8, 'EST'),
  buttonLargeInsetV: v(14, 'EST'), buttonLargeInsetH: v(20, 'EST'), buttonLargeCornerRadius: v(12, 'EST'),
  buttonImagePadding: v(4, 'EST'),
  buttonTitlePadding: v(2, 'EST'),

  // ── Controls ───────────────────────────────────────────────────────────────
  switchWidth: v(51, 'RT'), switchHeight: v(31, 'RT'), switchThumbInset: v(2, 'RT'),
  sliderHeight: v(34, 'EST'), sliderTrackHeight: v(4, 'EST'), sliderThumbSize: v(28, 'RT'),
  stepperWidth: v(94, 'RT'), stepperHeight: v(32, 'RT'), stepperCornerRadius: v(8, 'EST'), stepperDividerHeight: v(18, 'EST'),
  segmentedControlHeight: v(32, 'RT'), segmentedControlCornerRadius: v(9, 'EST'),
  segmentedControlSelectedCornerRadius: v(7, 'EST'), segmentedControlInset: v(2, 'RT'),
  segmentedControlFontSize: v(13, 'RT'), segmentedControlDividerHeight: v(12, 'EST'),
  segmentedControlSegmentPaddingH: v(12, 'EST'),
  progressViewHeight: v(4, 'EST'), progressViewBarHeight: v(2.5, 'EST'),
  activityIndicatorMedium: v(20, 'RT'), activityIndicatorLarge: v(37, 'RT'),
  pageControlDot: v(7, 'EST'), pageControlSpacing: v(9, 'EST'), pageControlHeight: v(26, 'EST'),
  pageControlProminentPaddingH: v(12, 'EST'),
  textFieldRoundedRectHeight: v(34, 'RT @ body'), textFieldRoundedRectCornerRadius: v(5, 'RT'),
  textFieldRoundedRectInsetH: v(7, 'EST'),
  searchFieldHeight: v(36, 'RT'), searchFieldCornerRadius: v(10, 'RT'), searchFieldIconLeading: v(8, 'EST'),
  searchFieldIconSize: v(17, 'EST'), searchFieldIconTextSpacing: v(6, 'EST'),
  searchBarHeight: v(56, 'RT'), searchBarFieldInsetV: v(10, 'RT'),
  searchBarScopeBarHeight: v(44, 'EST'),

  // ── UIAlertController ─────────────────────────────────────────────────────
  alertWidth: v(270, 'RT'), alertCornerRadius: v(14, 'RT'),
  alertContentInsetTop: v(19, 'EST'), alertContentInsetH: v(16, 'EST'), alertContentInsetBottom: v(19, 'EST'),
  alertTitleMessageSpacing: v(2, 'EST'),
  alertButtonHeight: v(44, 'RT'),
  actionSheetEdgeInset: v(8, 'RT'), actionSheetCornerRadius: v(13, 'RT'),
  actionSheetButtonHeight: v(57, 'RT'), actionSheetCancelSpacing: v(8, 'RT'),
  actionSheetButtonFontSize: v(20, 'RT'), actionSheetHeaderInsetV: v(14, 'EST'),
  actionSheetPopoverWidth: v(304, 'EST'),

  // ── Menus / popovers / sheets ─────────────────────────────────────────────
  menuWidth: v(250, 'RT'), menuCornerRadius: v(13, 'EST'), menuRowMinHeight: v(44, 'RT'),
  menuRowInsetH: v(16, 'EST'), menuGroupSeparatorHeight: v(8, 'RT'), menuIconSize: v(18, 'EST'),
  popoverCornerRadius: v(13, 'EST'), popoverArrowHeight: v(13, 'EST'), popoverArrowBase: v(36, 'EST'),
  popoverDefaultWidth: v(320, 'EST'),
  sheetCornerRadius: v(10, 'RT'),
  sheetMediumHeight: { phone: v(464, 'EST'), pad: v(358.5, 'EST') },
  sheetLargeHeight: { phone: v(802, 'EST'), pad: v(717, 'EST') },
  sheetBottomInset: { phone: v(0, 'EST'), pad: v(368, 'EST') },
  sheetRecededInsetH: v(16, 'EST'), sheetRecededTop: v(0, 'EST'), sheetRecededCornerRadius: v(10, 'EST'),
  sheetDimmingAlpha: { phone: v(0.12, 'EST'), pad: v(0.2, 'EST') }, sheetGrabberWidth: v(36, 'RT'), sheetGrabberHeight: v(5, 'RT'),
  sheetGrabberTop: v(5, 'RT'),
  sheetPhoneTopInset: v(10, 'EST: gap between status bar and stacked large sheet'),
  formSheetWidth: v(580, 'RT'), formSheetHeight: v(620, 'EST'),
  pageSheetWidth: v(704, 'EST'),

  // ── Window chrome ─────────────────────────────────────────────────────────
  statusBarHeight: { phone: v(54, 'EST: iPhone 16 Pro'), pad: v(24, 'RT') },
  safeAreaBottom: { phone: v(34, 'RT'), pad: v(20, 'RT') },
  homeIndicatorWidth: { phone: v(134, 'RT'), pad: v(315, 'EST') },
  homeIndicatorHeight: v(5, 'RT'),
  homeIndicatorBottom: v(8, 'RT'),
  // ── Measured-only metrics introduced by the probe (values below are pre-probe EST) ──
  safeAreaTop: { phone: v(62, 'EST'), pad: v(24, 'EST') },
  navigationBarLargeTitleLeading: { phone: v(16, 'EST'), pad: v(20, 'EST') },
  tabBarItemTitleTop: v(35, 'EST'),
  floatingTabBarSelectionShadowRadius: v(16, 'EST'),
  floatingTabBarSelectionShadowOffsetY: v(2, 'EST'),
  floatingTabBarSelectionShadowOpacity: v(0.08, 'EST'),
  buttonMiniFontSize: v(15, 'EST'), buttonSmallFontSize: v(15, 'EST'), buttonMediumFontSize: v(17, 'EST'), buttonLargeFontSize: v(17, 'EST'),
  listInsetGroupedInset: { phone: v(20, 'EST'), pad: v(20, 'EST') },
  listGroupedFooterBottomPadding: v(12, 'EST'),
  listImageCenterX: { phone: v(32, 'EST'), pad: v(28, 'EST') },
  listTextLeadingWithImage: { phone: v(60, 'EST'), pad: v(56, 'EST') },
  listPlainHeaderTopPadding: v(22, 'probe iOS 18.2 (list-plain-sections: above every header)'),
  listProminentHeaderLeading: v(3, 'EST'),
  sidebarImageCenterX: v(22, 'EST'),
  sidebarTextLeading: v(46, 'EST'),
  sidebarSelectionShadowRadius: v(12, 'EST'),
  sidebarSelectionShadowOffsetY: v(4, 'EST'),
  sidebarSelectionShadowOpacity: v(0.08, 'EST'),
  sidebarHeaderTextLeading: v(8, 'EST'),
  searchBarFieldInsetH: v(8, 'EST'),
  contentUnavailableImageSize: v(44, 'EST'),
  contentUnavailableImageToText: v(14.5, 'probe:content-unavailable:text.minY − image.maxY'),
  contentUnavailableTextToSecondary: v(2.5, 'probe:content-unavailable:secondary.minY − text.maxY'),
  contentUnavailableTextToButton: v(12.5, 'probe:content-unavailable:button.minY − secondary.maxY'),
  /** a filled / tinted / gray button: UIKit leaves 20 pt above it (app empty states), against 12.5 for a plain one */
  contentUnavailableTextToFilledButton: v(20, 'app:backlog-empty,projects-list-empty:button.minY − secondary.maxY'),
} as const;

type Shared = typeof shared;
export type MetricName = keyof Shared;

type GenMetrics = Partial<Record<Idiom, Partial<Record<MetricName, [number, string] | number>>>>;
const gen = generated as GenMetrics;

function leaf(name: MetricName, idiom: Idiom): V {
  const fl = fleetMetrics[name];
  if (fl !== undefined) return [typeof fl === 'number' ? fl : fl[idiom], 'Fleet'];
  const g = gen[idiom]?.[name];
  if (g !== undefined) return Array.isArray(g) ? [g[0], g[1]] : [g, 'probe'];
  const entry = shared[name] as V | Record<Idiom, V>;
  return Array.isArray(entry) ? (entry as V) : (entry as Record<Idiom, V>)[idiom];
}

export function metric(name: MetricName, idiom: Idiom): number {
  return leaf(name, idiom)[0];
}

export function metricsFor(idiom: Idiom): Record<MetricName, number> {
  return Object.fromEntries((Object.keys(shared) as MetricName[]).map((k) => [k, metric(k, idiom)])) as Record<MetricName, number>;
}

/** Every metric with where its value came from — the audit trail for "mechanical". */
export function metricsProvenance(idiom: Idiom): Record<MetricName, { value: number; source: string }> {
  return Object.fromEntries(
    (Object.keys(shared) as MetricName[]).map((k) => {
      const [value, source] = leaf(k, idiom);
      return [k, { value, source }];
    }),
  ) as Record<MetricName, { value: number; source: string }>;
}

/**
 * Inset-grouped section inset as a function of the list's own width. UIKit derives it from
 * the list's layout margins, which step with width (probe: list-width-* fixtures). Step
 * lookup: the entry with the largest width ≤ the list width; below the table, the first entry.
 */
export function listInsetForWidth(idiom: Idiom, width: number): number {
  // Fleet: a fixed island inset, not UIKit's width-stepped layout margins.
  const table = undefined as [number, number][] | undefined;
  if (!table?.length) return metric('listInsetGroupedInset', idiom);
  let inset = table[0][1];
  for (const [w, v] of table) if (width + 0.5 >= w) inset = v;
  return inset;
}

export const metricNames = Object.keys(shared) as MetricName[];
export const metricVar = (name: MetricName) =>
  `--ui-m-${name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;

/** Device screen sizes in points (portrait) used by UIWindow fixtures. */
export const devices = {
  // probe (iOS 18.6 simulator): status bar 24, safe area 24 / 25, window corner radius 30
  'iPad Pro 13-inch (M4)': { idiom: 'pad', width: 1032, height: 1376, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 25, cornerRadius: 30 },
  'iPad Pro 11-inch (M4)': { idiom: 'pad', width: 834, height: 1210, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 25, cornerRadius: 30 },
  'iPad Air 13-inch (M2)': { idiom: 'pad', width: 1024, height: 1366, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 20, cornerRadius: 18 },
  'iPad Air 11-inch (M2)': { idiom: 'pad', width: 820, height: 1180, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 20, cornerRadius: 18 },
  'iPad mini (A17 Pro)': { idiom: 'pad', width: 744, height: 1133, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 20, cornerRadius: 21.5 },
  'iPad (10th generation)': { idiom: 'pad', width: 820, height: 1180, scale: 2, statusBar: 24, safeTop: 24, safeBottom: 20, cornerRadius: 18 },
  // probe: status bar frame 54, safe area 62 / 34, window corner radius 62
  'iPhone 16 Pro': { idiom: 'phone', width: 402, height: 874, scale: 3, statusBar: 54, safeTop: 62, safeBottom: 34, cornerRadius: 62 },
  'iPhone 16 Pro Max': { idiom: 'phone', width: 440, height: 956, scale: 3, statusBar: 62, safeTop: 62, safeBottom: 34, cornerRadius: 55 },
  'iPhone 16': { idiom: 'phone', width: 393, height: 852, scale: 3, statusBar: 59, safeTop: 59, safeBottom: 34, cornerRadius: 55 },
  'iPhone 16 Plus': { idiom: 'phone', width: 430, height: 932, scale: 3, statusBar: 59, safeTop: 59, safeBottom: 34, cornerRadius: 55 },
  'iPhone SE (3rd generation)': { idiom: 'phone', width: 375, height: 667, scale: 2, statusBar: 20, safeTop: 20, safeBottom: 0, cornerRadius: 0 },
} as const;
export type DeviceName = keyof typeof devices;
