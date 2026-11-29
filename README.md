# uikit-lit

A mechanical port of **UIKit for iOS / iPadOS 18** to [Lit](https://lit.dev) web components, organised as atoms → molecules → organisms → templates (layouts).

"Mechanical" here means two things, and both are enforced by tooling rather than by eye:

1. **The API is UIKit's.** Class, property and enum-case names are taken from the iOS 18.6 SDK UIKit headers. `UIButton.Configuration.filled()` with `buttonSize = .large` is `<ui-button configuration="filled" button-size="large">`; `UICollectionLayoutListConfiguration(appearance: .insetGrouped)` is `<ui-collection-view list-appearance="insetGrouped">`; `UISplitViewController(style: .tripleColumn)` is `<ui-split-view-controller split-style="tripleColumn">`. Events use `UIControl.Event` and delegate method names (`valueChanged`, `primaryActionTriggered`, `didSelectItem`, `textDidChange`…).
2. **The values are UIKit's.** A Swift probe app (`probe/`) runs the real UIKit components in iOS 18 simulators on GitHub's macOS runners and dumps their view/layer trees, resolved colors, fonts, materials and bezier paths. `harness/generate-tokens.ts` turns that dump into `src/tokens/generated/*`, which overrides every provisional value. Each metric carries its provenance — call `metricsProvenance('pad')` to see which numbers came from the probe and which are still estimates.

UIKit's implementation is closed source, so nothing here is a line-by-line translation of Apple's code; what is ported mechanically is the public API surface and the measured output.

**Storybook:** [flying-dice.github.io/uikit-lit](https://flying-dice.github.io/uikit-lit/) — components in a simulated
iPhone / iPad (switch device, appearance, Dynamic Type and contrast from the toolbar), every UIKit probe fixture, the
local simulator and its apps, including *Projects*, an app built twice (Swift / UIKit and TypeScript / uikit-lit) to
compare the two.

## Install & use

```bash
npm install uikit-lit lit
```

```html
<script type="module">import 'uikit-lit';</script>

<ui-window device="iPad Pro 13-inch (M4)" orientation="landscape">
  <ui-split-view-controller split-style="doubleColumn">
    <ui-navigation-controller slot="primary" prefers-large-titles>
      <ui-view-controller title="Settings">
        <ui-collection-view list-appearance="sidebar">
          <ui-list-section>
            <ui-collection-view-list-cell text="General" image="gear" selected></ui-collection-view-list-cell>
          </ui-list-section>
        </ui-collection-view>
      </ui-view-controller>
    </ui-navigation-controller>
    <ui-navigation-controller slot="secondary">
      <ui-view-controller title="General" view-background-color="systemGroupedBackground">
        <ui-bar-button-item slot="trailing-items" system-item="add"></ui-bar-button-item>
        <ui-collection-view list-appearance="insetGrouped">
          <ui-list-section header="Storage">
            <ui-collection-view-list-cell configuration="valueCell" text="iPad Storage"
              secondary-text="128 GB" accessories="disclosureIndicator"></ui-collection-view-list-cell>
          </ui-list-section>
        </ui-collection-view>
      </ui-view-controller>
    </ui-navigation-controller>
  </ui-split-view-controller>
</ui-window>
```

`<ui-window>` is the root of a trait hierarchy. It derives `userInterfaceIdiom`, size classes, display scale and safe areas from the device, renders the status bar and home indicator, and scopes presentations. Components also work without it; they then follow `prefers-color-scheme`.

## Component map

| Layer | Element | UIKit |
|---|---|---|
| foundation | `UITraitCollection`, `UIColor`, `UIFont`, `UIFontMetrics`, `UIImage`, `UIImage.SymbolConfiguration`, `UIMenu`/`UIAction`, spring/cubic timing, `UIBezierPath(roundedRect:)` continuous corners | same names |
| atom | `ui-view` | UIView |
| atom | `ui-label` | UILabel |
| atom | `ui-image-view` | UIImageView |
| atom | `ui-button` | UIButton + UIButton.Configuration (+ legacy `ButtonType`s) |
| atom | `ui-switch`, `ui-slider`, `ui-stepper`, `ui-segmented-control` | UISwitch, UISlider, UIStepper, UISegmentedControl |
| atom | `ui-progress-view`, `ui-activity-indicator-view`, `ui-page-control` | UIProgressView, UIActivityIndicatorView, UIPageControl |
| atom | `ui-text-field`, `ui-search-text-field` | UITextField, UISearchTextField |
| atom | `ui-visual-effect-view` | UIVisualEffectView (UIBlurEffect / UIVibrancyEffect) |
| molecule | `ui-list-content-view` | UIListContentView + UIListContentConfiguration (all 16 configurations) |
| molecule | `ui-collection-view-list-cell` | UICollectionViewListCell + UICellAccessory (all types) |
| molecule | `ui-bar-button-item` | UIBarButtonItem (all `SystemItem`s) |
| molecule | `ui-search-bar` | UISearchBar |
| molecule | `ui-content-unavailable-view` | UIContentUnavailableView |
| organism | `ui-collection-view`, `ui-list-section` | UICollectionView list layout (plain / grouped / insetGrouped / sidebar / sidebarPlain) |
| organism | `ui-navigation-bar` | UINavigationBar + UINavigationItem + UINavigationBarAppearance |
| organism | `ui-toolbar` | UIToolbar |
| organism | `ui-tab-bar`, `ui-tab-bar-item` | UITabBar, UITabBarItem |
| organism | `ui-floating-tab-bar` | the iPadOS 18 floating tab bar of UITabBarController |
| organism | `ui-alert-controller`, `ui-alert-action` | UIAlertController (alert / actionSheet), UIAlertAction |
| organism | `ui-menu` | UIMenu presentation (UIContextMenuInteraction) |
| organism | `ui-popover` | UIPopoverPresentationController |
| organism | `ui-sheet` | UISheetPresentationController (detents, grabber, form/page sheet) |
| template | `ui-window` | UIWindow / UIWindowScene / UIScreen |
| template | `ui-view-controller` | UIViewController + navigationItem + toolbarItems |
| template | `ui-navigation-controller` | UINavigationController (push/pop, edge-swipe back, large-title collapse) |
| template | `ui-split-view-controller` | UISplitViewController (column style, all display modes, collapse) |
| template | `ui-tab-bar-controller`, `ui-tab`, `ui-tab-group`, `ui-search-tab` | UITabBarController with the iOS 18 `UITab` API and sidebar |

### Names that collide with the DOM

A few UIKit members share a name with a built-in `HTMLElement` member and are renamed:

| UIKit | uikit-lit | Why |
|---|---|---|
| `UIButton.role` | `buttonRole` / `button-role` | `role` is the ARIA role |
| `UIActivityIndicatorView.style`, `UIBarButtonItem.style`, `UIAlertAction.style`, `UISplitViewController.style` | `indicatorStyle`, `itemStyle`, `actionStyle`, `splitStyle` | `style` is the CSS attribute |
| `UIScrollView.contentOffset.y` | `contentOffsetY` | `scrollTop` is the DOM scroll offset |
| `UITab.isHidden` | `isTabHidden` (attribute `is-hidden`) | `hidden` is the DOM hidden flag |
| `isEnabled` | `is-enabled="false"` or the `disabled` attribute | HTML boolean attributes default to false |

`title` is kept (UIKit uses it everywhere). The attribute is read once and then removed, so browsers don't show it as a hover tooltip.

## Fidelity pipeline

```
probe/ (Swift, XcodeGen)  ──►  dump.json + snapshots  (real UIKit, iOS 18.6 simulators: iPad Pro 13" M4, iPhone 16 Pro)
harness/capture-web.ts     ──►  geometry.json + snapshots  (uikit-lit in WebKit on macOS, where system-ui is SF Pro)
harness/capture-web.ts --browser chromium ──► the same in Chrome on that runner (materials; see below)
harness/compare.ts         ──►  report/index.html  (label/symbol anchor deltas, root sizes, pixel diffs)
harness/fidelity-summary.ts ──► gallery/fidelity.json (per-fixture score shown in the gallery)
harness/generate-tokens.ts ──►  src/tokens/generated/*  (colors, Dynamic Type, SF tracking, materials, metrics)
```

`.github/workflows/probe.yml` runs all of this on `macos-15` and force-pushes the results to the `probe-results` branch. To refresh the tokens:

```bash
git fetch origin probe-results && git worktree add /tmp/probe origin/probe-results
npx tsx harness/generate-tokens.ts --probe /tmp/probe
npx tsx test/bezier.test.ts        # continuous-corner port vs UIBezierPath control points
```

To iterate on fixtures or generator rules without a 20-minute CI round, `harness/probe-local.sh <out-dir>` runs the same steps on a Mac with Xcode, xcodegen and an iOS 18.x simulator runtime. A local iOS 18.2 run reproduced CI's dumps and snapshots exactly, but tokens should still be regenerated from `probe-results`, so their provenance names the CI run.

### What's been verified against UIKit so far

Latest probe run (iOS 18.6 simulators, scored as described below; per-fixture table in the gallery):

| | fixtures | median pixel mismatch | ≤ 1 % | worst | median text-anchor Δ |
|---|---|---|---|---|---|
| iPad Pro 13" (M4) | 63 | 0.12 % | 56 | 3.1 % (tab bar) | 0.68 pt |
| iPhone 16 Pro | 51 | 0.08 % | 43 | 3.3 % (tab bar) | 0.36 pt |

On the 58 iPad / 48 iPhone fixtures of the previous run, the median text-anchor Δ is unchanged (0.56 / 0.33 pt) and no fixture got worse. The five newer fixtures are deliberately harder and raise the overall median: bars with two items per side, a segmented control at intrinsic size, list accessories, the tab sidebar's collapsed state, and the iPad action-sheet popover.

The remaining outliers are bar materials (UIKit's luminance-curve filter is approximated with CSS filter functions), the large activity indicator's spoke shading, and symbols (stand-in glyphs, see Known limits).

* All 54 UIColors × 8 trait variants (light/dark × normal/high contrast × base/elevated).
* Dynamic Type for 11 text styles × 12 content size categories (point size, weight, `lineHeight`, ascender, descender, emphasized weight). SF tracking comes from the font's `trak` table.
* Materials: UIKit's iOS 13+ materials are a `luminanceCurveMap → colorSaturate → colorBrightness → gaussianBlur` filter chain with no tint layer. The parameters are probed and fitted to CSS `backdrop-filter`.
* `UIBezierPath(roundedRect:cornerRadius:)`: the continuous-corner geometry matches UIKit's path elements in all 12 test cases (Hausdorff ≤ 0.006 pt). Non-clamped cases use UIKit's exact control-point table. The clamped (near-capsule) regime is interpolated bilinearly from a probed per-corner grid of 91 samples.
* List section insets track the list's own width, as UIKit's layout margins do (probed width sweep 320–1032 pt).
* Over 120 layout metrics per idiom, measured from real view trees: bars, controls, buttons by size, list cells/headers/footers, sidebar, the iPadOS 18 floating tab bar, alerts, sheets (including the receded presenting card) and safe areas.
* Symbol image views are sized from the probed `UIImage.size` for each symbol scale and weight. Buttons, bars and cells display symbols at large scale (frame equals the probed box exactly). The configurations bars ask for (UITabBar's 18 pt medium large, the floating tab bar's 17 pt medium) are probed exactly, not scaled.

**Why two engines.** `harness/web/backdrop-lab.html` checks which ancestor setups cut a `backdrop-filter` off from the content behind it, and the capture step writes the result to `web/backdrop-lab.json`. In Chrome it behaves as the Backdrop Root spec says: only `clip-path` and `opacity` cut it off. WebKit behaves the same way, headless or headed, when the lab is read from a composited `page.screencast` frame. However, Playwright's WebKit `page.screenshot()` paints the page in software instead of capturing the compositor, and it leaves `backdrop-filter` elements out entirely: an alert's material platter simply vanishes. The composited frames come only as 1× JPEG, which is not enough to score @2x/@3x fixtures. Text metrics are scored in WebKit. Any fixture whose UIKit tree contains a `_UIVisualEffectBackdropView` (bars, alerts, menus, sheets) is scored in Chrome, which also renders `system-ui` as SF Pro on macOS.

### Known limits

* **SF Pro and SF Symbols are not bundled.** Apple's licences restrict them to Apple platforms. Text uses `system-ui`, which is SF on Apple devices. `UIImage(systemName:)` resolves through `UIImage.registerSymbols()` / `registerSymbolProvider()`; the bundled glyphs are geometric stand-ins sized to the probed symbol boxes.
* Values still marked `EST` in `metricsProvenance()` have not been measured yet. The fixture list in `harness/fixtures.json` is the place to add coverage.
* Interaction physics (springs, rubber-banding) use UIKit's documented spring model, but the exact system transition parameters are not yet probed.

## Symbols

Use Apple's official SF Symbol names, as the HIG lists them for standard actions
([Icons → Standard icons](https://developer.apple.com/design/human-interface-guidelines/icons)): Copy is
`document.on.document`, Share `square.and.arrow.up`, Filter `line.3.horizontal.decrease`, Archive `archivebox`, and so
on. Renamed symbols resolve both ways (`doc.on.doc` ⇄ `document.on.document`).

SF Symbols' licence limits the glyphs to software for Apple platforms, so the kit can't ship them. It draws stand-ins
for the symbols its components use, sized to UIKit's measured boxes, and apps register glyphs for the rest with
`UIImage.registerSymbolProvider()`. The simulator and Storybook map every HIG standard name, and every symbol the Projects
app uses, to [Lucide](https://lucide.dev) icons (ISC).

**Real SF Symbols, locally.** On a Mac with the [SF Symbols app](https://developer.apple.com/sf-symbols/), export
templates (File → Export Template…, one file per symbol, named `<symbol name>.svg`) into
`examples/simulator/sf-symbols/`. That folder is git-ignored, and the simulator and Storybook dev servers load it, never
a build. `UIImage.registerSymbolTemplate(name, svg)` keeps every weight and scale in the template, so a symbol matches
the weight of the text next to it, as the HIG recommends.

## Development

```bash
npm install
npm run storybook        # Storybook on :6006 — components, probe fixtures, the simulator and its apps
npm run build-storybook  # static build (deployed to GitHub Pages by .github/workflows/storybook.yml)
npm run gallery          # component gallery (Vite)
npm run typecheck
npm run build
npm run projects:test    # Projects (web) model and store tests
npm run projects:check-css  # no app CSS in the Projects web app outside its allowlist
```
