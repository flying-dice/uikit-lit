/**
 * UIKit probe dump → src/tokens/generated/*.ts
 *
 *   tsx harness/generate-tokens.ts --probe <dir containing pad/dump.json and phone/dump.json>
 *
 * Colors, Dynamic Type, SF tracking, materials and symbol boxes are copied wholesale.
 * Layout metrics are measured from fixture view trees by the rules below; each value is
 * written with its provenance ("probe:<fixture>:<what was measured>").
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const probeDir = argv[argv.indexOf('--probe') + 1] ?? join(root, 'probe-out');
const outDir = join(root, 'src/tokens/generated');

type Rect = [number, number, number, number];
interface Node {
  class: string; frame: Rect; hidden?: boolean; alpha?: number; cornerRadius?: number; cornerCurve?: string;
  backgroundColor?: { hex: string }; tintColor?: { hex: string }; shadow?: { color: { hex: string }; opacity: number; offset: [number, number]; radius: number };
  label?: { text: string; font: { pointSize: number; weight: number; lineHeight: number }; textColor?: { hex: string } };
  image?: { description: string; size: [number, number]; paintedBounds?: number[] }; filters?: Record<string, unknown>[]; compositingFilter?: string;
  subviews?: Node[];
}

const load = (idiom: string) => {
  const p = join(probeDir, idiom, 'dump.json');
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
};
const dumps = { pad: load('pad'), phone: load('phone') } as const;
if (!dumps.pad && !dumps.phone) throw new Error(`no dumps in ${probeDir}`);
const version = (dumps.pad ?? dumps.phone).environment.systemVersion;
const SRC = `probe iOS ${version}`;

// ── tree helpers ─────────────────────────────────────────────────────────────
function* walk(n: Node, hiddenAncestor = false): Generator<Node> {
  const hidden = hiddenAncestor || !!n.hidden || n.alpha === 0;
  if (!hidden) yield n;
  for (const s of n.subviews ?? []) yield* walk(s, hidden);
}
const tree = (idiom: 'pad' | 'phone', id: string): Node | null => dumps[idiom]?.fixtures?.[id]?.tree ?? null;
const find = (n: Node | null, pred: (n: Node) => boolean) => { if (!n) return null; for (const x of walk(n)) if (pred(x)) return x; return null; };
const findAll = (n: Node | null, pred: (n: Node) => boolean) => (n ? [...walk(n)].filter(pred) : []);
const byClass = (c: string) => (n: Node) => n.class === c || n.class.endsWith(`.${c}`);
const byText = (t: string) => (n: Node) => n.label?.text === t;
const symbol = (n: Node) => /symbol\((?:system|private): ([^)]+)\)/.exec(n.image?.description ?? '')?.[1] ?? null;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const hexToCSS = (hex: string) => {
  const m = /^#([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/i.exec(hex);
  if (!m) return hex;
  const [r, g, b, a] = m.slice(1).map((h) => parseInt(h, 16));
  return a === 255 ? `#${m[1]}${m[2]}${m[3]}`.toUpperCase() : `rgba(${r},${g},${b},${r3(a / 255)})`;
};

// ── colors ───────────────────────────────────────────────────────────────────
const colors: Record<string, Record<string, string>> = {};
for (const [name, variants] of Object.entries<Record<string, string>>((dumps.pad ?? dumps.phone).colors)) {
  // The kit has no Increase Contrast: high-contrast variants aren't emitted.
  colors[name] = Object.fromEntries(Object.entries(variants).filter(([k, v]) => !!v && !k.includes('HighContrast')).map(([k, v]) => [k, hexToCSS(v)]));
  colors[name].source = SRC;
}

// ── typography ───────────────────────────────────────────────────────────────
const weightName = (w: number) => {
  const table: [number, string][] = [[-0.8, 'ultraLight'], [-0.6, 'thin'], [-0.4, 'light'], [0, 'regular'], [0.23, 'medium'], [0.3, 'semibold'], [0.4, 'bold'], [0.56, 'heavy'], [0.62, 'black']];
  return table.reduce((a, b) => (Math.abs(b[0] - w) < Math.abs(a[0] - w) ? b : a))[1];
};
// UIFontDescriptor reports every traitBold face as UIFontWeight.bold (0.4), but the face itself is named: title3's
// emphasized font is .SFUI-Semibold, so the face name decides the weight when it carries one.
const nameWeight = (f: { name?: string; weight: number }) => {
  const face = /^\.SFUI-(Ultralight|Thin|Light|Regular|Medium|Semibold|Bold|Heavy|Black)$/.exec(f.name ?? '')?.[1];
  return face ? ({ Ultralight: 'ultraLight', Thin: 'thin', Light: 'light', Regular: 'regular', Medium: 'medium', Semibold: 'semibold', Bold: 'bold', Heavy: 'heavy', Black: 'black' } as Record<string, string>)[face] : weightName(f.weight);
};
const typo = (dumps.pad ?? dumps.phone).typography;
const styles: Record<string, Record<string, unknown>> = {};
// The kit has no Dynamic Type: only the default content size category (.large) is emitted.
for (const [cat, row] of Object.entries<Record<string, any>>(typo.styles)) {
  if (cat !== 'large') continue;
  styles[cat] = {};
  for (const [style, f] of Object.entries<any>(row)) {
    styles[cat][style] = {
      pointSize: f.pointSize, weight: weightName(f.weight), lineHeight: f.lineHeight, ascender: f.ascender, descender: f.descender,
      leading: f.leading, emphasizedWeight: f.emphasized ? nameWeight(f.emphasized) : undefined, source: SRC,
    };
  }
}
const typography = { styles, tracking: typo.tracking, sampleWidths: typo.sampleWidths, sample: typo.sample, source: SRC };

// ── symbol boxes at 17 pt: UIImage.size per scale (and semibold at medium) ───
// A UIImageView displaying a symbol is sized to the image rendered with its preferredSymbolConfiguration,
// so these are the layout boxes of image views in buttons, bars and cells (probe: frame == box).
// `exact` holds boxes probed at the full configurations bars ask for ("<size>-<weight>-<scale>", e.g. UITabBar's
// 18-medium-large); renderSymbol uses one of those as-is instead of scaling the 17 pt box.
type BoxEntry = Partial<Record<'medium' | 'large' | 'small' | 'semibold', [number, number]>> & { exact?: Record<string, [number, number]> };
const symbolBoxes: Record<string, BoxEntry> = {};
const boxKeys = { medium: '17', large: '17-large', small: '17-small', semibold: '17-semibold' } as const;
const exactKey = /^\d+(\.\d+)?-[a-zA-Z]+-(small|medium|large)$/;
for (const [name, cfgs] of Object.entries<any>((dumps.pad ?? dumps.phone).symbolBoxes)) {
  const entry: BoxEntry = {};
  for (const [k, src] of Object.entries(boxKeys)) if (cfgs[src]) entry[k as keyof typeof boxKeys] = [cfgs[src][0], cfgs[src][1]];
  for (const [k, box] of Object.entries<number[]>(cfgs)) if (exactKey.test(k)) (entry.exact ??= {})[k] = [box[0], box[1]];
  if (entry.medium) symbolBoxes[name] = entry;
}

// ── materials ────────────────────────────────────────────────────────────────
// A UIVisualEffectView renders as: _UIVisualEffectBackdropView (filters: gaussianBlur.inputRadius,
// colorSaturate.inputAmount, …) followed by _UIVisualEffectSubview overlays (backgroundColor + compositingFilter).
const blendFor = (c?: string) => {
  if (!c || c.includes('normal')) return 'normal';
  if (c.includes('plusD') || c.includes('plusDarker')) return 'plus-darker';
  if (c.includes('plusL') || c.includes('plusLighter')) return 'plus-lighter';
  if (c.includes('multiply')) return 'multiply';
  if (c.includes('overlay')) return 'overlay';
  if (c.includes('screen')) return 'screen';
  if (c.includes('softLight')) return 'soft-light';
  return 'normal';
};
const materials: Record<string, Record<string, unknown>> = {};
const parseValues = (v: unknown): number[] => (typeof v === 'string' ? (v.match(/-?\d+(\.\d+)?/g) ?? []).map(Number) : Array.isArray(v) ? v.map(Number) : []);
for (const mode of ['light', 'dark']) {
  for (const [style, t] of Object.entries<Node>((dumps.pad ?? dumps.phone).materials?.[mode] ?? {})) {
    let blur = 0; let sat = 1; let brightness = 0; let curve: number[] = []; let curveAmount = 0;
    const overlays: { color: string; blendMode: string }[] = [];
    const filters: unknown[] = [];
    for (const n of walk(t)) {
      for (const f of n.filters ?? []) {
        const name = String(f.name ?? f.type ?? '');
        filters.push({ name, ...Object.fromEntries(Object.entries(f).filter(([k]) => k.startsWith('input'))) });
        if (name.includes('gaussianBlur') && typeof f.inputRadius === 'number') blur = f.inputRadius as number;
        if (name.includes('colorSaturate') && typeof f.inputAmount === 'number') sat = f.inputAmount as number;
        if (name.includes('colorBrightness') && typeof f.inputAmount === 'number') brightness = f.inputAmount as number;
        if (name.includes('luminanceCurveMap')) { curve = parseValues(f.inputValues); curveAmount = Number(f.inputAmount ?? 1); }
      }
      if (n.class.includes('VisualEffectSubview') && n.backgroundColor) overlays.push({ color: hexToCSS(n.backgroundColor.hex), blendMode: blendFor(n.compositingFilter) });
    }
    materials[style] ??= {};
    materials[style][mode] = { blurRadius: blur, saturation: r3(sat), brightness: r3(brightness), luminanceCurve: curve, luminanceAmount: r3(curveAmount), overlays, filters, source: `${SRC} (${style} ${mode})` };
  }
}

// ── metrics ──────────────────────────────────────────────────────────────────
type M = Record<string, [number, string]>;
const metrics: Record<'pad' | 'phone', M> = { pad: {}, phone: {} };
const set = (idiom: 'pad' | 'phone', name: string, value: number | null | undefined, how: string) => {
  if (value === null || value === undefined || !Number.isFinite(value)) { console.warn(`  ${idiom}.${name}: not measurable (${how})`); return; }
  metrics[idiom][name] = [r3(value), `probe:${how}`];
};

for (const idiom of ['pad', 'phone'] as const) {
  const d = dumps[idiom];
  if (!d) continue;
  const env = d.environment;
  set(idiom, 'layoutMarginHorizontal', env.systemMinimumLayoutMargins?.[1], 'environment:systemMinimumLayoutMargins.leading');
  set(idiom, 'readableContentWidth', env.readableContentWidth, 'environment:readableContentGuide.width');
  set(idiom, 'statusBarHeight', env.statusBarFrame?.[3], 'environment:statusBarFrame.height');
  set(idiom, 'safeAreaBottom', env.windowSafeArea?.[2], 'environment:window.safeAreaInsets.bottom');
  set(idiom, 'safeAreaTop', env.windowSafeArea?.[0], 'environment:window.safeAreaInsets.top');

  // Navigation bar
  const navStd = tree(idiom, 'nav-bar-standard');
  const bar = find(navStd, byClass('UINavigationBar'));
  set(idiom, 'navigationBarHeight', bar?.frame[3], 'nav-bar-standard:UINavigationBar.height');
  const fullNav = find(tree(idiom, 'tab-bar-controller'), byClass('UINavigationBar'));
  set(idiom, 'navigationBarTop', (fullNav ?? bar)?.frame[1], 'tab-bar-controller:full-screen UINavigationBar.minY');
  const tbBtns = findAll(tree(idiom, 'tab-bar'), byClass('UITabBarButton'));
  if (tbBtns.length >= 2) {
    set(idiom, 'tabBarItemMinWidth', Math.min(...tbBtns.map((b) => b.frame[2])), 'tab-bar:narrowest UITabBarButton width');
    set(idiom, 'tabBarItemSpacing', tbBtns[1].frame[0] - tbBtns[0].frame[0] - tbBtns[0].frame[2], 'tab-bar:gap between UITabBarButtons');
  }
  const navLarge = find(tree(idiom, 'nav-bar-large'), byClass('UINavigationBar'));
  if (navLarge && bar) set(idiom, 'navigationBarLargeTitleHeight', navLarge.frame[3] - bar.frame[3], 'nav-bar-large:height − standard');
  const lt = find(tree(idiom, 'nav-bar-large'), byClass('_UINavigationBarLargeTitleView'));
  const ltLabel = find(lt, (n) => !!n.label);
  if (lt && ltLabel) {
    set(idiom, 'navigationBarLargeTitleBottomInset', lt.frame[1] + lt.frame[3] - (ltLabel.frame[1] + ltLabel.frame[3]), 'nav-bar-large:largeTitleView.maxY − label.maxY');
    set(idiom, 'navigationBarLargeTitleLeading', ltLabel.frame[0] - lt.frame[0], 'nav-bar-large:label.minX');
  }
  const navBack = tree(idiom, 'nav-bar-back');
  const backBar = find(navBack, byClass('UINavigationBar'));
  const chevron = find(navBack, (n) => symbol(n) === 'chevron.backward');
  const backLabel = find(navBack, byText('Back'));
  const done = find(navBack, byText('Done'));
  if (chevron && backBar) set(idiom, 'backIndicatorLeading', chevron.frame[0] - backBar.frame[0], 'nav-bar-back:chevron view minX');
  if (chevron) { set(idiom, 'backIndicatorWidth', chevron.frame[2], 'nav-bar-back:chevron view width'); set(idiom, 'backIndicatorHeight', chevron.frame[3], 'nav-bar-back:chevron view height'); }
  if (chevron && backLabel) set(idiom, 'backIndicatorTitleSpacing', backLabel.frame[0] - (chevron.frame[0] + chevron.frame[2]), 'nav-bar-back:label.minX − chevron.maxX');
  if (done && backBar) set(idiom, 'navigationBarEdgeInset', backBar.frame[0] + backBar.frame[2] - (done.frame[0] + done.frame[2]), 'nav-bar-back:bar.maxX − Done.maxX');
  // Bar button items (nav-bar-items: Cancel, Edit leading; add, action trailing). Hit areas are spaced evenly; text items
  // have no padding toward their neighbour, image items have the same padding on both sides of the glyph.
  const navButtons = findAll(tree(idiom, 'nav-bar-items'), byClass('_UIButtonBarButton')).sort((a, b) => a.frame[0] - b.frame[0]);
  if (navButtons.length === 4) {
    const [cancel, edit, share] = navButtons;
    set(idiom, 'navigationBarInterItemSpacing', edit.frame[0] - (cancel.frame[0] + cancel.frame[2]), 'nav-bar-items:Edit button.minX − Cancel button.maxX');
    const shareGlyph = find(share, byClass('_UIModernBarButton'));
    if (shareGlyph) set(idiom, 'barButtonItemImagePaddingH', shareGlyph.frame[0] - share.frame[0], 'nav-bar-items:share glyph.minX − button.minX');
  }

  // Toolbar
  set(idiom, 'toolbarHeight', tree(idiom, 'toolbar')?.frame[3], 'toolbar:UIToolbar.height');
  const tbTrash = find(tree(idiom, 'toolbar'), (n) => symbol(n) === 'trash');
  if (tbTrash) set(idiom, 'toolbarEdgeInset', tbTrash.frame[0], 'toolbar:trash view minX');

  // Tab bar
  const tabBar = tree(idiom, 'tab-bar');
  if (tabBar) {
    // A bar flush with the screen bottom extends under the home indicator; the standalone fixture sits off the edge.
    const f = (d.fixtures?.['tab-bar']?.frame ?? tabBar.frame) as Rect;
    const atBottom = Math.abs(f[1] + f[3] - env.screen[1]) < 0.5;
    set(idiom, 'tabBarHeight', tabBar.frame[3] - (atBottom ? env.windowSafeArea?.[2] ?? 0 : 0),
      atBottom ? 'tab-bar:height − safeArea.bottom' : 'tab-bar:UITabBar.height (off the bottom edge)');
  }
  const tabLabel = find(tabBar, byText('Home'));
  const tabImg = find(tabBar, (n) => symbol(n) === 'house.fill');
  if (tabLabel) set(idiom, 'tabBarItemTitleFontSize', tabLabel.label!.font.pointSize, 'tab-bar:Home label pointSize');
  if (tabImg) set(idiom, 'tabBarItemImageTop', tabImg.frame[1], 'tab-bar:image view minY');
  if (tabLabel) set(idiom, 'tabBarItemTitleTop', tabLabel.frame[1], 'tab-bar:label minY');
  const badge = find(tabBar, byClass('_UIBadgeView'));
  if (badge) set(idiom, 'tabBarBadgeMinSize', badge.frame[3], 'tab-bar:_UIBadgeView height');
  // Badge position relative to its item's image view, and (side-by-side layout) the button's content padding.
  const buttons = findAll(tabBar, byClass('UITabBarButton'));
  for (const b of buttons) {
    const img = find(b, byClass('UITabBarSwappableImageView'));
    const bdg = find(b, byClass('_UIBadgeView'));
    if (img && bdg) {
      set(idiom, 'tabBarBadgeOffsetX', bdg.frame[0] - (img.frame[0] + img.frame[2]), 'tab-bar:_UIBadgeView minX − image view maxX');
      set(idiom, 'tabBarBadgeOffsetY', bdg.frame[1] - img.frame[1], 'tab-bar:_UIBadgeView minY − image view minY');
    }
  }
  if (idiom === 'pad' && buttons.length) {
    const minW = Math.min(...buttons.map((b) => b.frame[2]));
    const pads = buttons.filter((b) => b.frame[2] > minW + 0.5).map((b) => {
      const img = find(b, byClass('UITabBarSwappableImageView')); const lab = find(b, byClass('UITabBarButtonLabel'));
      return img && lab ? (b.frame[2] - (lab.frame[0] + lab.frame[2] - img.frame[0])) / 2 : NaN;
    }).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
    if (pads.length) set(idiom, 'tabBarItemPaddingH', pads[Math.floor(pads.length / 2)], 'tab-bar:(UITabBarButton width − content) / 2, content-sized buttons');
    const img0 = find(buttons[0], byClass('UITabBarSwappableImageView')); const lab0 = find(buttons[0], byClass('UITabBarButtonLabel'));
    if (img0 && lab0) set(idiom, 'tabBarItemImageTitleSpacing', lab0.frame[0] - (img0.frame[0] + img0.frame[2]), 'tab-bar:label minX − image view maxX');
    if (img0) set(idiom, 'tabBarInlineCenterY', img0.frame[1] + img0.frame[3] / 2, 'tab-bar:image view midY (side-by-side layout)');
  }

  // Floating tab bar (iPadOS 18)
  const tbc = tree(idiom, 'tab-bar-controller');
  const floating = find(tbc, byClass('_UIFloatingTabBar'));
  if (floating) {
    const platter = find(floating, (n) => n.class.includes('VisualEffectSubview'));
    const cell = find(floating, byClass('_UIFloatingTabBarItemCell'));
    const sel = find(floating, (n) => !!n.shadow && !!n.backgroundColor);
    const lbl = find(cell, (n) => !!n.label);
    set(idiom, 'floatingTabBarTop', floating.frame[1] - (env.windowSafeArea?.[0] ?? 0), 'tab-bar-controller:_UIFloatingTabBar.minY − safeArea.top');
    if (platter) set(idiom, 'floatingTabBarPlatterHeight', platter.frame[3], 'tab-bar-controller:platter height');
    if (cell) set(idiom, 'floatingTabBarItemHeight', cell.frame[3], 'tab-bar-controller:item cell height');
    if (cell && platter) set(idiom, 'floatingTabBarPlatterPadding', cell.frame[1] - platter.frame[1], 'tab-bar-controller:cell.minY − platter.minY');
    if (cell && lbl) set(idiom, 'floatingTabBarItemPaddingH', lbl.frame[0] - cell.frame[0], 'tab-bar-controller:label.minX − cell.minX');
    if (lbl) set(idiom, 'floatingTabBarItemFontSize', lbl.label!.font.pointSize, 'tab-bar-controller:label pointSize');
    if (sel?.shadow) {
      set(idiom, 'floatingTabBarSelectionShadowRadius', sel.shadow.radius, 'tab-bar-controller:selection shadowRadius');
      set(idiom, 'floatingTabBarSelectionShadowOffsetY', sel.shadow.offset[1], 'tab-bar-controller:selection shadowOffset.y');
      set(idiom, 'floatingTabBarSelectionShadowOpacity', sel.shadow.opacity, 'tab-bar-controller:selection shadowOpacity');
    }
  }
  // tabSidebar mode with the sidebar hidden: the sidebar button is the first item inside the floating platter.
  const sbHidden = find(tree(idiom, 'tab-bar-controller-sidebar-hidden'), byClass('_UIFloatingTabBar'));
  const sbButton = findAll(sbHidden, byClass('UIButton')).find((n) => !!find(n, (m) => symbol(m) === 'sidebar.leading'));
  if (sbButton) set(idiom, 'floatingTabBarSidebarButtonWidth', sbButton.frame[2], 'tab-bar-controller-sidebar-hidden:sidebar UIButton width');

  // Controls
  const sizeOf = (id: string, i: 2 | 3) => tree(idiom, id)?.frame[i];
  set(idiom, 'switchWidth', sizeOf('switch-on', 2), 'switch-on:width');
  set(idiom, 'switchHeight', sizeOf('switch-on', 3), 'switch-on:height');
  set(idiom, 'sliderHeight', sizeOf('slider', 3), 'slider:height');
  const sliderTrack = findAll(tree(idiom, 'slider'), (n) => n.class === 'UIView' && n.frame[3] <= 6 && n.frame[2] > 20)[0];
  if (sliderTrack) set(idiom, 'sliderTrackHeight', sliderTrack.frame[3], 'slider:track height');
  const thumb = find(tree(idiom, 'slider'), byClass('UISliderImageView'));
  if (thumb) set(idiom, 'sliderThumbSize', thumb.frame[3], 'slider:UISliderImageView height (incl. shadow inset)');
  set(idiom, 'stepperWidth', sizeOf('stepper', 2), 'stepper:width');
  set(idiom, 'stepperHeight', sizeOf('stepper', 3), 'stepper:height');
  const stepperEl = find(tree(idiom, 'stepper'), (n) => n.cornerRadius !== undefined);
  if (stepperEl) set(idiom, 'stepperCornerRadius', stepperEl.cornerRadius, 'stepper:visual element cornerRadius');
  set(idiom, 'segmentedControlHeight', sizeOf('segmented', 3), 'segmented:height');
  const seg = tree(idiom, 'segmented');
  if (seg?.cornerRadius !== undefined) set(idiom, 'segmentedControlCornerRadius', seg.cornerRadius, 'segmented:cornerRadius');
  const segLabel = find(seg, (n) => !!n.label);
  if (segLabel) set(idiom, 'segmentedControlFontSize', segLabel.label!.font.pointSize, 'segmented:UISegmentLabel pointSize');
  // At its intrinsic size every segment is as wide as the widest label plus padding on both sides.
  const fitSegs = findAll(tree(idiom, 'segmented-fit'), byClass('UISegment'));
  const widest = fitSegs.map((sg) => ({ sg, l: find(sg, (n) => !!n.label) })).filter((x) => x.l).sort((a, b) => b.l!.frame[2] - a.l!.frame[2])[0];
  if (widest) set(idiom, 'segmentedControlSegmentPaddingH', (widest.sg.frame[2] - widest.l!.frame[2]) / 2, 'segmented-fit:(segment width − widest label width) / 2');
  // Dividers are 1 pt resizable images stretched to the control's height; only the painted part is visible.
  const dividerHeights = findAll(seg, (n) => n.class === 'UIImageView' && n.frame[2] <= 1 && (n.image?.paintedBounds?.length ?? 0) === 4)
    .map((n) => n.image!.paintedBounds![3]).filter((h) => h > 0 && seg && h < seg.frame[3]);
  if (dividerHeights.length) set(idiom, 'segmentedControlDividerHeight', Math.min(...dividerHeights), 'segmented:divider image painted height');
  set(idiom, 'progressViewHeight', sizeOf('progress-default', 3), 'progress-default:height');
  set(idiom, 'progressViewBarHeight', sizeOf('progress-bar', 3), 'progress-bar:height');
  set(idiom, 'activityIndicatorMedium', sizeOf('activity-medium', 3), 'activity-medium:height');
  set(idiom, 'activityIndicatorLarge', sizeOf('activity-large', 3), 'activity-large:height');
  set(idiom, 'pageControlHeight', sizeOf('page-control', 3), 'page-control:height');
  const dots = findAll(tree(idiom, 'page-control'), byClass('_UIPageIndicatorView'));
  if (dots.length >= 2) {
    set(idiom, 'pageControlDot', dots[0].frame[2], 'page-control:_UIPageIndicatorView width');
    set(idiom, 'pageControlSpacing', dots[1].frame[0] - dots[0].frame[0] - dots[0].frame[2], 'page-control:indicator gap');
    set(idiom, 'pageControlProminentPaddingH', dots[0].frame[0], 'page-control:first indicator minX');
  }
  set(idiom, 'textFieldRoundedRectHeight', sizeOf('text-field-rounded', 3), 'text-field-rounded:height');
  const tfBg = find(tree(idiom, 'text-field-rounded'), (n) => n.cornerRadius !== undefined);
  if (tfBg) set(idiom, 'textFieldRoundedRectCornerRadius', tfBg.cornerRadius, 'text-field-rounded:background cornerRadius');
  const tfPh = find(tree(idiom, 'text-field-rounded'), byText('Placeholder'));
  if (tfPh) set(idiom, 'textFieldRoundedRectInsetH', tfPh.frame[0], 'text-field-rounded:placeholder minX');
  set(idiom, 'searchFieldHeight', sizeOf('search-text-field', 3), 'search-text-field:height');
  const sfBg = find(tree(idiom, 'search-text-field'), (n) => n.cornerRadius !== undefined);
  if (sfBg) set(idiom, 'searchFieldCornerRadius', sfBg.cornerRadius, 'search-text-field:background cornerRadius');
  const glass = find(tree(idiom, 'search-text-field'), (n) => symbol(n) === 'magnifyingglass');
  const sfPh = find(tree(idiom, 'search-text-field'), byText('Search'));
  if (glass) { set(idiom, 'searchFieldIconLeading', glass.frame[0], 'search-text-field:glass minX'); set(idiom, 'searchFieldIconSize', glass.frame[2], 'search-text-field:glass view width'); }
  if (glass && sfPh) set(idiom, 'searchFieldIconTextSpacing', sfPh.frame[0] - glass.frame[0] - glass.frame[2], 'search-text-field:placeholder.minX − glass.maxX');
  const sb = tree(idiom, 'search-bar');
  set(idiom, 'searchBarHeight', sb?.frame[3], 'search-bar:height');
  const sbField = find(sb, byClass('UISearchBarTextField')) ?? find(sb, byClass('UISearchTextField'));
  if (sbField) { set(idiom, 'searchBarFieldInsetV', sbField.frame[1], 'search-bar:field minY'); set(idiom, 'searchBarFieldInsetH', sbField.frame[0], 'search-bar:field minX'); }

  // Buttons (UIButton.Configuration buttonSize)
  for (const size of ['mini', 'small', 'medium', 'large'] as const) {
    const b = tree(idiom, `button-filled-${size}`);
    const lbl = find(b, byText('Button'));
    const bg = find(b, (n) => n.cornerRadius !== undefined && !!n.backgroundColor);
    const K = size[0].toUpperCase() + size.slice(1);
    if (b && lbl) {
      set(idiom, `button${K}InsetV`, lbl.frame[1], `button-filled-${size}:label minY`);
      set(idiom, `button${K}InsetH`, lbl.frame[0], `button-filled-${size}:label minX`);
      set(idiom, `button${K}FontSize`, lbl.label!.font.pointSize, `button-filled-${size}:label pointSize`);
    }
    if (bg) set(idiom, `button${K}CornerRadius`, bg.cornerRadius, `button-filled-${size}:background cornerRadius`);
  }
  const imgBtn = tree(idiom, 'button-filled-image');
  const imgBtnImg = find(imgBtn, (n) => symbol(n) === 'star.fill');
  const imgBtnLbl = find(imgBtn, byText('Button'));
  if (imgBtnImg && imgBtnLbl) set(idiom, 'buttonImagePadding', imgBtnLbl.frame[0] - imgBtnImg.frame[0] - imgBtnImg.frame[2], 'button-filled-image:label.minX − image.maxX');
  const subBtn = tree(idiom, 'button-filled-subtitle');
  const t = find(subBtn, byText('Title')); const s = find(subBtn, byText('Subtitle'));
  if (t && s) set(idiom, 'buttonTitlePadding', s.frame[1] - t.frame[1] - t.frame[3], 'button-filled-subtitle:subtitle.minY − title.maxY');

  // Lists
  const ig = tree(idiom, 'list-inset-grouped');
  const cells = findAll(ig, byClass('UICollectionViewListCell')).filter((c) => c.cornerRadius !== undefined);
  if (cells[0]) {
    set(idiom, 'listCellMinHeight', cells[0].frame[3], 'list-inset-grouped:cell height');
    set(idiom, 'listInsetGroupedCornerRadius', cells[0].cornerRadius, 'list-inset-grouped:cell cornerRadius');
    set(idiom, 'listInsetGroupedInset', cells[0].frame[0], 'list-inset-grouped:cell minX (list width 390)');
  }
  const head = find(ig, byText('HEADER'));
  const headCell = findAll(ig, byClass('UICollectionViewListCell')).find((c) => !!find(c, byText('HEADER')));
  if (head && headCell) {
    set(idiom, 'listGroupedHeaderTopPadding', head.frame[1] - headCell.frame[1], 'list-inset-grouped:header label minY');
    set(idiom, 'listGroupedHeaderBottomPadding', headCell.frame[1] + headCell.frame[3] - head.frame[1] - head.frame[3], 'list-inset-grouped:header bottom');
  }
  const foot = findAll(ig, (n) => !!n.label?.text.startsWith('Footer'))[0];
  const footCell = findAll(ig, byClass('UICollectionViewListCell')).find((c) => !!find(c, (n) => !!n.label?.text.startsWith('Footer')));
  if (foot && footCell) {
    set(idiom, 'listGroupedFooterTopPadding', foot.frame[1] - footCell.frame[1], 'list-inset-grouped:footer label minY');
    set(idiom, 'listGroupedFooterBottomPadding', footCell.frame[1] + footCell.frame[3] - foot.frame[1] - foot.frame[3], 'list-inset-grouped:footer bottom');
  }
  const imgCell = cells.find((c) => !!find(c, (n) => symbol(n) === 'star.fill'));
  const cellImg = find(imgCell ?? null, (n) => symbol(n) === 'star.fill');
  const cellImgText = find(imgCell ?? null, byText('Title'));
  if (imgCell && cellImg && cellImgText) {
    set(idiom, 'listImageCenterX', cellImg.frame[0] + cellImg.frame[2] / 2 - imgCell.frame[0], 'list-inset-grouped:image center − cell.minX');
    set(idiom, 'listTextLeadingWithImage', cellImgText.frame[0] - imgCell.frame[0], 'list-inset-grouped:text minX − cell.minX (with image)');
  }
  const disc = find(ig, byClass('_UICollectionViewListAccessoryDisclosure'));
  const discImg = find(disc, (n) => symbol(n) === 'chevron.forward');
  if (discImg) { set(idiom, 'disclosureIndicatorWidth', discImg.frame[2], 'list:chevron width'); set(idiom, 'disclosureIndicatorHeight', discImg.frame[3], 'list:chevron height'); }
  const check = find(ig, byClass('_UICollectionViewListAccessoryCheckmark'));
  if (check) { set(idiom, 'checkmarkWidth', check.frame[2], 'list:checkmark width'); set(idiom, 'checkmarkHeight', check.frame[3], 'list:checkmark height'); }
  const accDetail = find(tree(idiom, 'list-accessories'), byClass('_UICollectionViewListAccessoryControl'));
  const accDisc = find(tree(idiom, 'list-accessories'), byClass('_UICollectionViewListAccessoryDisclosure'));
  if (accDetail && accDisc) set(idiom, 'listAccessorySpacing', accDisc.frame[0] - (accDetail.frame[0] + accDetail.frame[2]), 'list-accessories:disclosure.minX − detail.maxX');
  if (accDisc) set(idiom, 'disclosureAccessoryWidth', accDisc.frame[2], 'list-accessories:_UICollectionViewListAccessoryDisclosure width');
  if (accDetail) set(idiom, 'detailAccessorySize', accDetail.frame[2], 'list-accessories:_UICollectionViewListAccessoryControl width');
  const plain = tree(idiom, 'list-plain');
  const plainHeadCell = findAll(plain, byClass('UICollectionViewListCell')).find((c) => !!find(c, byText('Header')));
  if (plainHeadCell) { set(idiom, 'listPlainHeaderHeight', plainHeadCell.frame[3], 'list-plain:header height'); set(idiom, 'listPlainHeaderTopPadding', plainHeadCell.frame[1], 'list-plain:first header minY'); }
  const prom = tree(idiom, 'list-prominent-header');
  const promLabel = find(prom, byText('Prominent'));
  const promCell = findAll(prom, byClass('UICollectionViewListCell')).find((c) => !!find(c, byText('Prominent')));
  if (promLabel && promCell) {
    set(idiom, 'listProminentHeaderTopPadding', promLabel.frame[1] - promCell.frame[1], 'list-prominent-header:label minY');
    set(idiom, 'listProminentHeaderBottomPadding', promCell.frame[3] - (promLabel.frame[1] - promCell.frame[1]) - promLabel.frame[3], 'list-prominent-header:label bottom');
    set(idiom, 'listProminentHeaderLeading', promLabel.frame[0] - promCell.frame[0], 'list-prominent-header:label minX − cell.minX');
  }
  const side = tree(idiom, 'list-sidebar');
  const sideCells = findAll(side, byClass('UICollectionViewListCell'));
  const sideCell = sideCells.find((c) => !!find(c, byText('Artists')));
  if (sideCell && side) {
    set(idiom, 'sidebarCellMinHeight', sideCell.frame[3], 'list-sidebar:cell height');
    set(idiom, 'sidebarCellHorizontalInset', sideCell.frame[0], 'list-sidebar:cell minX');
    const im = find(sideCell, (n) => n.class.includes('ListContentImageView'));
    const tx = find(sideCell, byText('Artists'));
    if (im && tx) {
      set(idiom, 'sidebarImageCenterX', im.frame[0] + im.frame[2] / 2 - sideCell.frame[0], 'list-sidebar:image center − cell.minX');
      set(idiom, 'sidebarTextLeading', tx.frame[0] - sideCell.frame[0], 'list-sidebar:text minX − cell.minX');
    }
  }
  const selBg = find(side, (n) => !!n.shadow && n.cornerRadius !== undefined);
  if (selBg?.shadow) {
    set(idiom, 'sidebarCellCornerRadius', selBg.cornerRadius, 'list-sidebar:selected background cornerRadius');
    set(idiom, 'sidebarSelectionShadowRadius', selBg.shadow.radius, 'list-sidebar:selection shadowRadius');
    set(idiom, 'sidebarSelectionShadowOffsetY', selBg.shadow.offset[1], 'list-sidebar:selection shadowOffset.y');
    set(idiom, 'sidebarSelectionShadowOpacity', selBg.shadow.opacity, 'list-sidebar:selection shadowOpacity');
  }
  const sideHead = find(side, byText('Library'));
  const sideHeadCell = sideCells.find((c) => !!find(c, byText('Library')));
  if (sideHead && sideHeadCell) set(idiom, 'sidebarHeaderTextLeading', sideHead.frame[0] - sideHeadCell.frame[0], 'list-sidebar:header text minX − cell.minX');
  // The dump flags the sidebar's _UITabOutlineView hidden although the snapshot shows it, so search hidden subtrees too.
  const everything = function* (n: Node): Generator<Node> { yield n; for (const c of n.subviews ?? []) yield* everything(c); };
  const tbcSide = tree(idiom, 'tab-bar-controller-sidebar');
  const tabSidebar = tbcSide ? [...everything(tbcSide)].find((n) => n.class === 'UICollectionView' && n.frame[0] === 0 && [...everything(n)].some(byClass('_UITabSidebarCell'))) : undefined;
  if (tabSidebar) set(idiom, 'sidebarWidth', tabSidebar.frame[2], 'tab-bar-controller-sidebar:sidebar UICollectionView width');

  // Sheets (UISheetPresentationController, medium detent)
  const sheetFx = d.fixtures?.['sheet-medium'];
  if (sheetFx?.frame && sheetFx.tree) {
    const [, y, w, h] = sheetFx.frame as Rect;
    set(idiom, 'sheetMediumHeight', h, 'sheet-medium:presented view height');
    set(idiom, 'sheetBottomInset', env.screen[1] - (y + h), 'sheet-medium:screen.height − sheet.maxY');
    if (idiom === 'pad') set(idiom, 'formSheetWidth', w, 'sheet-medium:presented view width');
    const dims = findAll(sheetFx.tree, byClass('UIDimmingView')).map((n) => n.backgroundColor?.hex).filter(Boolean) as string[];
    const alpha = Math.max(0, ...dims.map((hx) => parseInt(hx.slice(7, 9), 16) / 255));
    set(idiom, 'sheetDimmingAlpha', alpha, 'sheet-medium:UIDimmingView alpha');
    const grab = find(sheetFx.tree, byClass('_UIGrabber'));
    if (grab) { set(idiom, 'sheetGrabberWidth', grab.frame[2], 'sheet-medium:_UIGrabber width'); set(idiom, 'sheetGrabberTop', grab.frame[1] - y, 'sheet-medium:_UIGrabber minY − sheet.minY'); }
  }
  const sheetLarge = d.fixtures?.['sheet-large'];
  if (sheetLarge?.frame) set(idiom, 'sheetLargeHeight', sheetLarge.frame[3], 'sheet-large:presented view height');
  if (sheetLarge?.tree && idiom === 'phone') {
    // At the large detent the presenting view recedes into its own UIDropShadowView "card".
    const card = findAll(sheetLarge.tree, byClass('UIDropShadowView')).find((n: Node) => n.frame[1] !== sheetLarge.frame[1]);
    if (card) {
      set(idiom, 'sheetRecededInsetH', card.frame[0], 'sheet-large:presenting UIDropShadowView minX');
      set(idiom, 'sheetRecededTop', card.frame[1] - env.windowSafeArea[0], 'sheet-large:presenting UIDropShadowView minY − safeArea.top');
      if (card.cornerRadius !== undefined) set(idiom, 'sheetRecededCornerRadius', card.cornerRadius, 'sheet-large:presenting UIDropShadowView cornerRadius');
    }
  }

  // List layout margin as a function of list width (UIKit derives it from the collection view's layout margins)
  const widths: [number, number][] = [];
  for (const [id, fx] of Object.entries<any>(d.fixtures ?? {})) {
    if (!id.startsWith('list-width-') || !fx.tree) continue;
    const c = findAll(fx.tree, byClass('UICollectionViewListCell')).find((x: Node) => x.cornerRadius !== undefined);
    if (c) widths.push([fx.tree.frame[2], c.frame[0]]);
  }
  if (widths.length) (metrics[idiom] as Record<string, unknown>).listInsetByWidth = widths.sort((a, b) => a[0] - b[0]);

  // Menu (UIContextMenu): row label inset from the platter edge
  const menuFx = tree(idiom, 'menu');
  const menuList = find(menuFx, byClass('_UIContextMenuListView'));
  const menuLabel = find(menuList, byText('Copy'));
  if (menuList && menuLabel) set(idiom, 'menuRowInsetH', menuLabel.frame[0] - menuList.frame[0], 'menu:row label minX − platter minX');

  // iPad action sheet: popover width
  const sheetPop = find(tree(idiom, 'action-sheet-popover'), byClass('_UIPopoverView'));
  if (sheetPop) set(idiom, 'actionSheetPopoverWidth', sheetPop.frame[2], 'action-sheet-popover:_UIPopoverView width');

  // Alerts
  const alert = tree(idiom, 'alert-two-actions');
  const aTitle = find(alert, byText('Title'));
  if (alert && aTitle) {
    // Walk up: the alert card is the smallest ancestor with a corner radius that contains the title.
    const containers = findAll(alert, (n) => n.cornerRadius !== undefined && n.frame[2] < 400 && n.frame[0] <= aTitle.frame[0] && n.frame[1] <= aTitle.frame[1]
      && n.frame[0] + n.frame[2] >= aTitle.frame[0] + aTitle.frame[2]);
    const card = containers.sort((a, b) => b.frame[2] * b.frame[3] - a.frame[2] * a.frame[3])[0];
    if (card) {
      set(idiom, 'alertWidth', card.frame[2], 'alert-two-actions:card width');
      set(idiom, 'alertCornerRadius', card.cornerRadius, 'alert-two-actions:card cornerRadius');
      set(idiom, 'alertContentInsetTop', aTitle.frame[1] - card.frame[1], 'alert-two-actions:title minY − card.minY');
      const msg = find(alert, (n) => !!n.label?.text.startsWith('A message'));
      if (msg) set(idiom, 'alertTitleMessageSpacing', msg.frame[1] - aTitle.frame[1] - aTitle.frame[3], 'alert-two-actions:message.minY − title.maxY');
      const action = find(alert, byClass('_UIAlertControllerActionView'));
      if (action) set(idiom, 'alertButtonHeight', action.frame[3], 'alert-two-actions:_UIAlertControllerActionView height');
      const header = find(alert, byClass('_UIInterfaceActionGroupHeaderScrollView'));
      const msgB = find(alert, (n) => !!n.label?.text.startsWith('A message'));
      if (header && msgB) set(idiom, 'alertContentInsetBottom', header.frame[1] + header.frame[3] - (msgB.frame[1] + msgB.frame[3]), 'alert-two-actions:header.maxY − message.maxY');
      const msg2 = find(alert, (n) => !!n.label?.text.startsWith('A message'));
      if (msg2) set(idiom, 'alertContentInsetH', msg2.frame[0] - card.frame[0], 'alert-two-actions:message.minX − card.minX (centered text, lower bound)');
    }
  }
}

// Bezier verification data (consumed by tests).
const bezier = (dumps.pad ?? dumps.phone).bezier;
// Each grid path's four corners, in UIKit's element order, normalised to the corner's own frame:
// X = distance from the corner vertex along the horizontal edge (inwards), Y likewise vertically, in units of r.
const grid = (dumps.pad ?? dumps.phone).bezierGrid;
const bezierGrid = grid ? {
  ks: grid.ks,
  corners: (grid.paths as any[]).map((p) => {
    const w = p.width; const h = p.height; const r = grid.radius;
    const els = p.elements as any[];
    const norm = (slice: any[], fx: (x: number) => number, fy: (y: number) => number) =>
      slice.map((e) => [e[0], ...e.slice(1).map((v: number, i: number) => r3((i % 2 === 0 ? fx(v) : fy(v)) / r))]);
    return {
      kx: p.kx, ky: p.ky,
      tr: norm(els.slice(1, 6), (x) => w - x, (y) => y),
      br: norm(els.slice(6, 11), (x) => w - x, (y) => h - y),
      bl: norm(els.slice(11, 16), (x) => x, (y) => h - y),
      tl: norm(els.slice(16, 21), (x) => x, (y) => y),
    };
  }),
} : undefined;

const header = `// AUTO-GENERATED by harness/generate-tokens.ts from a UIKit probe dump (${SRC}). Do not edit.\n`;
const emit = (name: string, value: unknown) =>
  writeFileSync(join(outDir, `${name}.ts`), `${header}const generated: Record<string, unknown> = ${JSON.stringify(value, null, 2)};\nexport default generated;\n`);
emit('colors', colors);
emit('typography', typography);
emit('materials', materials);
emit('metrics', { ...metrics, symbolBoxes, bezier, bezierGrid });
console.log(`tokens generated from ${SRC}: ${Object.keys(colors).length} colors, ${Object.keys(materials).length} materials, pad ${Object.keys(metrics.pad).length} / phone ${Object.keys(metrics.phone).length} metrics`);
