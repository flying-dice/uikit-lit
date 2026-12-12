# uikit-lit

A mechanical port of **UIKit for iOS / iPadOS 18** to [Lit](https://lit.dev) web components, organised as atoms → molecules → organisms → templates (layouts).

"Mechanical" here means two things, and both are enforced by tooling rather than by eye:

1. **The API is UIKit's.** Class, property and enum-case names are taken from the iOS 18.6 SDK UIKit headers. `UIButton.Configuration.filled()` with `buttonSize = .large` is `<ui-button configuration="filled" button-size="large">`; `UICollectionLayoutListConfiguration(appearance: .insetGrouped)` is `<ui-collection-view list-appearance="insetGrouped">`; `UISplitViewController(style: .tripleColumn)` is `<ui-split-view-controller split-style="tripleColumn">`. Events use `UIControl.Event` and delegate method names (`valueChanged`, `primaryActionTriggered`, `didSelectItem`, `textDidChange`…).
2. **The values were UIKit's, and the look is now Fleet's.** The kit ships JetBrains Fleet's *Islands* look by default (see
   [Look: Fleet](#look-fleet)); the UIKit values below are what it was measured against and remain the structural reference. A Swift probe app (`probe/`) runs the real UIKit components in iOS 18 simulators on GitHub's macOS runners and dumps their view/layer trees, resolved colors, fonts, materials and bezier paths. `harness/generate-tokens.ts` turns that dump into `src/tokens/generated/*`, which overrides every provisional value. Each metric carries its provenance — call `metricsProvenance('pad')` to see which numbers came from the probe and which are still estimates.

UIKit's implementation is closed source, so nothing here is a line-by-line translation of Apple's code; what is ported mechanically is the public API surface and the measured output.

**Storybook:** [flying-dice.github.io/uikit-lit](https://flying-dice.github.io/uikit-lit/) — components in a simulated
iPhone / iPad (switch device, appearance and contrast from the toolbar), every UIKit probe fixture, the
local simulator and its apps, including *Projects*, an app built twice (Swift / UIKit and TypeScript / uikit-lit) to
compare the two.

## Install & use

```bash
npm install uikit-lit lit
```

`dist/` is not committed. A git install (`bun add github:flying-dice/uikit-lit`) has no `dist/`, so resolve the
TypeScript sources through the `source` export condition and let the bundler compile them (the shipped `tsconfig.json`
sets the `useDefineForClassFields: false` they need):

```ts
// vite.config.ts
resolve: { conditions: ['source', 'module', 'browser', 'development|production'] }
// tsconfig.json: "moduleResolution": "bundler", "customConditions": ["source"]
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

## Look: Fleet

The components, API and layout model are UIKit's; the styling is [JetBrains Fleet](https://www.jetbrains.com/fleet/)'s Islands UI:
a near-black canvas with flat surfaces, hairline separators, translucent controls, accent-blue toggles, tight corners and a
compact 14 pt body size. It is baked into the tokens, so geometry computed in TypeScript follows it too:

- `src/tokens/fleet.ts` holds the Fleet palette (light and dark) and metrics (radii, row heights, control sizes). They are applied
  over the probe-generated UIKit tokens in `colors.ts` and `metrics.ts`.
- Type is [Geist](https://vercel.com/font) (variable) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/), both SIL OFL, shipped in
  `src/assets/fonts/`. Icons are [Phosphor](https://phosphoricons.com) (MIT), mapped onto SF Symbol names by
  `scripts/sf-symbols/phosphor-map.ts`; `npm run symbols:refit` is not needed unless you change that map.
- This is a breaking change from the UIKit look. The probe and `npm run regress` still run, but their baseline measures UIKit
  parity and no longer applies.

Palette values come from Fleet's published dark theme; the light theme, the canvas shade and the semantic hues are close
approximations, not extracted values.

![Fleet look: settings and list, light and dark](docs/fleet/settings.png)

## Component map

| Layer | Element | UIKit |
|---|---|---|
| foundation | `UITraitCollection`, `UIColor`, `UIFont`, `UIImage`, `UIImage.SymbolConfiguration`, `UIMenu`/`UIAction`, spring/cubic timing, `UIBezierPath(roundedRect:)` continuous corners | same names |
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
harness/generate-tokens.ts ──►  src/tokens/generated/*  (colors, text styles, SF tracking, materials, metrics)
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

* All 54 UIColors × 4 trait variants (light/dark × base/elevated). The kit has no Increase Contrast or Bold Text: it renders iOS at its default settings.
* The 11 text styles at UIKit's default text size (point size, weight, `lineHeight`, ascender, descender, leading, emphasized weight). The kit has no Dynamic Type: text doesn't scale with a text-size setting. SF tracking comes from the font's `trak` table.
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

`UIImage(systemName:)` draws SF Symbols at UIKit's exact geometry. For every weight (ultralight to black) and scale
(small, medium, large), `UIImage.size`, the alignment rect and `baselineOffsetFromBottom` round to the display's pixels
as CoreUI rounds them. They match the UIKit probe for every symbol and configuration it measures (714 measurements on
iPhone and iPad), and `npm test` checks them.

What gets drawn inside that geometry depends on where the kit runs:

- **On a machine with the Apple assets** (below), Apple's own outlines, as the probe's iOS 18 runtime draws them. That
  includes eraser layers (gaps cut around overlapping shapes) and right-to-left mirroring.
- **Everywhere else** (a fresh clone, CI, the published Storybook), the closest open glyph. That's Framework7 Icons,
  drawn after SF Symbols, or Phosphor where Framework7 has none (`scripts/sf-symbols/open-map.ts`; MIT, see
  THIRD_PARTY_NOTICES.md). Each glyph is fitted to the real symbol's alignment rect. Outline glyphs are thickened or
  thinned to Apple's stem width for the weight, measured from `minus`; filled glyphs keep their own weight. Layout is
  identical either way; only the drawing differs.

Storybook's **Foundations → Symbols** page shows every symbol at any weight, scale and size, in whichever mode is active.

Use the official names, as the HIG lists them for standard actions
([Icons → Standard icons](https://developer.apple.com/design/human-interface-guidelines/icons)): Copy is
`document.on.document`, Share `square.and.arrow.up`, Filter `line.3.horizontal.decrease`. Former names
(`doc.on.doc`) resolve too.

The kit carries every symbol the repo uses, plus those in `scripts/sf-symbols/names.txt`. A name it doesn't carry
logs a warning saying how to add it: add the name to `names.txt` (or use it in the sources) and run
`npm run symbols:extract`.

**Custom symbols** register like an asset catalog's:
- `UIImage.registerSymbolTemplate(name, svg)` takes an SF Symbols template (SF Symbols app → File → Export Template),
  with every weight and scale;
- `UIImage.registerSymbols()` takes inner SVG markup and a viewBox.
- `UIImage.registerBundledSvgSymbols(sources)` takes trusted bundled monochrome SVG drawings imported as text.
  The renderer uses the viewBox and child markup and supplies inherited `currentColor` for fill. Place
  per-symbol presentation attributes on the SVG child elements. Pass an eager Vite SVG import map to
  register by filename, or use an object keyed by the desired aliases.
- `UIImage.registerSymbolProvider()` takes a function.

## Fonts

Text renders in the system fonts at UIKit's exact settings:
- **Weights:** each `UIFont.Weight` maps to the `wght` coordinate CoreText uses, per design (SF, SF Rounded, SF Mono,
  New York), verified with a probe dump.
- **Optical size:** `opsz` follows the point size, as CoreText sets it.
- **Tracking:** tracking comes from each font's own `trak` table, with CoreText's rounding, and is applied as
  letter-spacing in every engine.

Like the symbols, the fonts depend on where the kit runs:

- **With the Apple assets**, Apple's iOS 18 fonts. Text widths match UIKit to within 1/6 pt in WebKit and Chromium.
- **Everywhere else**, the kit's open fallback: Inter, Nunito, Roboto Mono and Source Serif 4 (SIL OFL, in
  `src/assets/fonts/`). They're renamed and fitted to SF by measurement:
  - remapped weight axes;
  - a per-face `size-adjust`;
  - ascent and descent overrides that put the line box and baseline where SF's are;
  - a per-size letter-spacing correction.

  They're within about 1% of SF's text widths (heavy and black run narrower). `npm run fonts:fallback` re-runs the fit,
  and `npm run harness:font-widths -- --uikit <probe dump>` checks either set against UIKit's own string widths.

## Apple assets (local only)

Pixel work needs Apple's real symbols and fonts, but they can't be published, so they stay on your machine.
`npm run symbols:extract` and `npm run fonts:extract` read them from an installed iOS 18.x simulator runtime into
`apple-assets/`. Git ignores that folder. `fonts:extract` needs `pip install fonttools brotli`.

- The simulator, Storybook and the fidelity harness load every `apple-assets/*.register.ts` they find. Locally you see
  and measure against the real thing; a checkout without the folder runs on the open alternatives.
- Requirements: macOS with Xcode and an iOS 18.x simulator runtime (Xcode → Settings → Components). The probe uses
  the same runtime.
- `npm run symbols:extract` also regenerates the committed geometry and open glyphs
  (`src/foundation/generated/symbols.ts`). That file holds measured numbers and the open glyphs, not Apple's artwork.
  `npm run symbols:extract -- --reuse` rebuilds it from an existing `apple-assets/` without the runtime, which is
  handy when editing `open-map.ts`.
- The gallery loads them too, and so does a local `npm run build-storybook`, so never deploy a locally built
  `storybook-static/`. Pages builds on GitHub, where the folder doesn't exist.
- The probe workflow extracts both sets from its runner's own simulator runtime for that job only, measures with them,
  and deletes them before it checks the fallback. It publishes results, never the assets.
- Never commit anything from `apple-assets/`, and don't paste its contents into issues or published builds.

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

### Styling native lists and dialogs

For framework-owned native links, buttons and forms, import `dist/assets/styles/fleet-list.css` or
`dist/assets/styles/fleet-dialog.css` from the kit build. The opt-in `ui-list-*` and `ui-sheet-*`
classes use UIKit's tint and semantic colors and leave native semantics intact.
Use `ui-list-row` on a link or button inside `ul.ui-list`, with `ui-list-content` for its text stack,
`ui-list-media` for a leading glyph, and `ui-list-accessory` for a trailing accessory.
Use `aria-current="true"` for the selected row. Optional layout modifiers are
`ui-list--grouped`, `ui-list--spaced`, `ui-list-row--sidebar`, `ui-list-row--card` and
`ui-list-row--media`. For state messaging use `ui-content-unavailable-view`.

Import `uikit-lit/styles/fleet-workspace` for a responsive browser workspace.
Use `ui-workspace` with `ui-workspace-pane` on the primary, list and detail children
and `ui-workspace-scroll` on their scroll regions. The caller sets `show-primary`
and `show-detail` to select the visible pane at narrower widths. Configure the
column sizes through the `--ui-workspace-*-width` properties. Set
`--ui-workspace-medium-list-width` for a separate intermediate width. Use
`ui-workspace--two-pane` with list and detail only, `ui-workspace--hide-primary`
to hide a docked primary pane, `ui-workspace--no-detail` for list-only routes,
and `ui-workspace--compact-drawer` when the primary pane overlays the phone layout. Use
`title-layout="between-items"` on a navigation bar to fit its title between
the actions as the panes resize. The `ui-sheet--form` variant moves a form
near the top on compact layouts, and `ui-sheet--top` places a quick picker
near the top at every size.

Use `observeWorkspaceBreakpointFocus(workspace, { breakpoints, onChange, fallback })`
with your existing media queries. Update navigation state in `onChange` and return a
visible focus target, such as the docked pane heading, from `fallback`. The observer
repairs lost workspace focus after the layout changes and returns a stop function.

For a centered 44px icon target, import `uikit-lit/styles/fleet-toolbar`
and apply `ui-toolbar-icon` to a native button or `ui-button` (a native button draws only its
glyph; prefer it for an action that opens a sheet or pane, since `ui-button` acts on pointer up and
the tap's click would land on what opened). Add
`ui-toolbar-icon--glass` for the glass surface. The list and modal recipes
are available at `uikit-lit/styles/fleet-list` and
`uikit-lit/styles/fleet-dialog`. Search fields also accept
`appearance="capsule"` for the rounded grouped variant.

### The Fleet app layer

A browser app imports `uikit-lit/styles/fleet-base` before the other recipes and writes no
reset, focus ring, window sizing, form-control defaults or colour tokens of its own. The base
publishes the look the product owner's approved NeoCloud cards share (`src/tokens/fleet-app.ts`,
measured on the Services, Containers, DNS, Processes, Notebooks, Todos and Notes cards; dark values
from the reviewed dark Fleet builds): the canvas and islands (`--fleet-background-grouped`,
`--fleet-background-grouped-row`), labels, separators, the state tones (`--fleet-green`, `--fleet-red`,
`--fleet-orange`, `--fleet-purple`, and `--fleet-blue`, `--fleet-teal`, `--fleet-mint` and `--fleet-violet` for kinds told apart by colour, as `data-tone` values too), marked text (`--fleet-highlight`), the console island (`--fleet-console`) and the type ramp (`--fleet-font-*`, from Large Title to Caption, with monospaced steps such as `--fleet-font-mono-large-title`). It sets the recipes' hooks from
them: a 12 % tint wash for selection with the labels unchanged, white search fields, the cards' 63 × 28
switch in the tint (a 37 × 24 capsule thumb, a 44 pt target; without fleet-base `ui-switch` stays UIKit's 51 × 31), the capsule segmented control, 44 pt targets for controls drawn smaller (every segmented control, capsule buttons, one-line text fields, links in `.ui-prose`), 44 pt bar-item targets, the iPad cards' 56 pt pane bars from 700, and the workspace, sheet and toolbar surfaces.

What differs between cards is a one-line app setting: a hook, a custom property whose default is the look most cards
share. An app sets it on an ancestor such as `.ui-workspace` (or on the element itself) to its card's measurement; it
never restyles the recipes. Each hook is listed once, under the recipe that reads it.

**Window and panes** (`fleet-base`, `fleet-workspace`)
- The accent: `<ui-window tint-color="light-dark(#00636c, #87d7d9)">`.
- `--ui-workspace-primary-width`: the sidebar's width from 900 (280 of a 1032 window, scaling with it: `calc(100vw * 280 / 1032)`, capped only past a 1600 window).
- `--ui-workspace-list-width`: the list pane's width from 900 (300 of 1032, scaling the same way).
- Set a card's widths as its proportions at 1032, with no maximum, so wider and narrower windows scale from the card (the 12 December decision): `--ui-workspace-primary-width: calc(100vw * 222 / 1032)`. A `clamp()` whose maximum stops the pane at 1280 or 1376 does not scale.
- `--ui-workspace-medium-list-width`: the list pane's width from 700 to 899 (the list width).
- `--ui-workspace-overlay-width`: the overlay sidebar's width below 900 (280).
- `--ui-workspace-detail-back-inset`: the detail Back's inset from the pane's edge below 700 (0; Pages 8).
- `--ui-workspace-pane-foot-padding`: a pane foot's inset (8px 16px).
- `--ui-workspace-pane-foot-height`: a pane foot's band, set on the pane or an ancestor (its controls and padding; the Todos cards' 43). The block padding gives way to it, and the controls stay 44 pt targets, centred, reaching past a shorter band.
- `--ui-sidebar-padding`: `.ui-sidebar-content`'s inset (4px 12px 12px).
- `--ui-detail-inset`: an inspector's side inset: `.ui-detail-stack`'s sides and, from 700, the sides of the detail pane's large-title bar, so the title, its round More, the tile and the islands line up (16; 22 in the detail pane from 700, the Containers, Processes, Services, DNS and Keychain cards).
- `--ui-detail-stack-gap`: the space between an inspector's groups in `.ui-detail-stack` (16).
- `--ui-detail-stack-padding-top`, `--ui-detail-stack-padding-bottom`: its space under the bar and clear of the end (4, 24).
- `--ui-detail-stack-padding`: `.ui-detail-stack`'s whole inset, top, sides and bottom, in place of the three hooks above (unset). Prefer the three: a card that writes its sides here moves its islands but not its title.

**Title bars** (`fleet-toolbar`)
- `--ui-title-bar-height`: the bar's height (52 below 700, 56 from 700, the iPad cards'). A `ui-navigation-bar` takes it too (50 by default).
- `--ui-title-bar-padding-top`: how far the bar's contents sit below its centre line (0 below 700; from 700, 61 minus the bar's height, so they stay centred 30.5 down: 5 on the 56 pt bar).
- `--ui-title-bar-large-title-offset`: how much lower a pane's top large title sits than a bar's contents (14).
- An inspector's large-title bar (`.ui-workspace-detail > .ui-title-bar` with a large title) takes `--ui-detail-inset` for its sides from 700 (22).
- `--ui-navigation-bar-title-alignment`: where a navigation bar puts a title between its items (`start` for the iPad cards' leading pane titles).

**Rows and islands** (`fleet-list`)
- `--ui-list-selection`: the selected row's wash (a 12 % tint).
- `--ui-list-island-radius`: an island's corners (10 grouped, 12 inset-grouped).
- `--ui-list-row-padding`: a plain row's inset (8px 12px).
- `--ui-list-media-row-padding`: a media row's inset (10px 16px).
- `--ui-list-media-row-min-height`: a media row's height (62).
- `--ui-list-inset-grouped-row-padding`: an island row's inset (10px 16px).
- `--ui-list-inset-grouped-row-min-height`: an island row's and a value row's height (44; Todos' detail 52, Keychain's credentials 57.5).
- `--ui-list-separator-inset`: where a separator starts (16 on an island; the text column in a media list).
- `--ui-list-separator-inset-end`: where a separator stops short of the trailing edge (0).
- `--ui-list-subtitle-lines`: a subtitle's lines (2).
- `--ui-list-subtitle-font-size`, `--ui-list-subtitle-line-height`: a subtitle's type (15/20; Skills 13/18).
- `--ui-list-plain-font-size`, `--ui-list-plain-line-height`: a plain list's row text (15/20; Notebooks 17/22).
- `--ui-list-card-radius`: a card row's corners (10).
- `--ui-list-check-radius`: the task box's corners (round).
- `--ui-list-key-width`: a value row's key column (auto).
- `--ui-mono-value-font`: a monospaced value's type, on a value row's `.ui-list-value--mono` and on `.ui-mono-value` (fleet-base: `--fleet-font-mono`, 15/20, the row's size, as the Processes, Services, DNS and Pages cards draw them). The face stays monospaced whatever `font` an app's class sets on the element. Monospaced text in a footnote or a command line (`.ui-list-value--mono` elsewhere) stays 13/18.
- `--ui-list-trailing-inset`, `--ui-list-trailing-width`, `--ui-list-trailing-gap`: a row's trailing control, its column and the space before it (16; the switch's 63, otherwise 44; 4).
- `--ui-masked-value-count`, `--ui-masked-value-dot`, `--ui-masked-value-pitch`: a hidden secret's dots (8, 7, 10.5: the Keychain card's 80.5 pt).
- `--ui-list-footnote-glyph-width`: the column a footnote's glyph is centred in (auto; Todos 24).
- `--ui-list-footnote-gap`: the space between a footnote's items (5).
- `--ui-list-footnote-glyph-gap`: the space from a footnote's glyph to its words (the footnote gap).

**Sidebar rows** (`fleet-list`)
- `--ui-list-sidebar-row-min-height`: a sidebar row's height (44).
- `--ui-list-sidebar-row-padding`: a sidebar row's inset (7px 12px 7px 8px: with the glyph column, the glyph's centre 20 and the title 42 from the row's leading edge, the count 12 from its end; the Containers, Processes, Services, Pages, Skills, Notebooks and Projects cards draw 19-20, 40.5-41 and 11.5).
- `--ui-list-sidebar-row-gap`: the space between its glyph, title and count (10).
- `--ui-list-sidebar-glyph-width`: the glyph's column (24; `auto` for each glyph's own width, as the DNS and Keychain cards set their titles after the glyph).
- `--ui-list-sidebar-glyph-gap`: from the glyph's column to the title (the row's gap).
- `--ui-sidebar-header-inset`: a group heading's inset in `.ui-sidebar-content` (10 from where the rows' washes start, the Keychain, Skills, Notebooks and Agents cards; the Telemetry card's Activity 21). A `--ui-section-header-inset` the app sets still applies there.
- `--ui-list-spaced-gap`: the space between rows of a `ui-list--spaced` list (2; the Containers, Processes, DNS and Services sidebars leave 11–12 between their washes).
- `--ui-inspector-header-align`: the tile against the name (top; the Skills card centres it).
- `--ui-workspace-pane-foot-fill`: a bar behind a pane foot (none; the Todos and Agents cards fill it).
- `.ui-workspace-pane-header--always`: the pane header's rule on a phone too.
- `--ui-list-media-color`: a row glyph's colour, on the open row too (the tint; the DNS sidebar draws its glyphs in the label colour). `--ui-list-selection-media` overrides it on the open row only.
- `.ui-list-row--media-first-line`: a row whose text wraps keeps its glyph on the first line.
- `--ui-list-sidebar-font-size`: its title's size (15).
- `--ui-list-sidebar-count-font-size`: its count's size (the row's).
- `--ui-list-sidebar-count-color`: its count's colour (secondary).

**A list pane's head and column** (`fleet-list`)
- `--ui-list-header-padding`: `.ui-list-header`'s inset (0 16px 8px).
- `--ui-list-header-gap`: the space between its count and its search field (8).
- `--ui-list-stack-gap`: the space between the groups in `.ui-list-stack` (8).
- `--ui-list-stack-padding`: `.ui-list-stack`'s inset (0 16px 24px).

**Tiles and an inspector's header** (`fleet-list`, `ui-icon-tile`)
- `--ui-icon-tile-size`: a tile's size (29; also where media-row separators start).
- `--ui-icon-tile-radius`: a tile's corners (10 tinted, 6 plain).
- `--ui-inspector-tile-size`: the tile's size in `.ui-inspector-header` (52; Containers 54, Processes 48).
- `--ui-inspector-tile-radius`: its corners (12; Containers 14).
- `--ui-inspector-title-font`: the item's name (Title 2, `--fleet-font-title2`; stacked, Title 1).
- `--ui-inspector-header-gap`: the space between the tile, the name and the pill (12; stacked, 8).

**Sections and callouts** (`fleet-list`)
- `--ui-section-gap`: the space inside a section, between its heading, rows and footnote (8).
- `--ui-section-header-inset`: a section heading's inset (0).
- `--ui-section-header-font-size`, `--ui-section-header-line-height`: a section heading's type (15/20; Headline 17/22 on Notebooks and Skills).
- `--ui-callout-secondary`: a callout's detail colour (secondary; Telemetry its tone).
- `--ui-callout-font-size`: a callout's detail size (13; Telemetry 15), its line 5 taller.

**Reading** (`fleet-prose`)
- `--ui-prose-line-height`: the paragraphs' leading (22; Notebooks 25).
- `--ui-prose-heading-gap`: the space over a subheading (16; Skills 10).

**Controls** (`fleet-base`, `fleet-toolbar`)
- `--ui-focus-ring`: every focus ring's colour (the window's accent at no more than oklch lightness 0.55 in light and no less than 0.72 in dark: at least 3:1 against the canvas, islands, a selected row's wash and a tinted capsule for every Fleet accent). A Kit button with a tint of its own (a grey glyph) rings in the window's accent; a filled capsule's ring stands outside it.
- `--ui-segmented-control-touch-outset`: a segmented control's touch area above and below its drawing (reaching 44 pt by default).
- `--ui-text-field-height`: a rounded-rect field's drawn height inside its 44 pt target (28; Todos 35 on the iPhone, 32 on the iPad).
- `--ui-text-field-touch-height`: a field's touch area, centred on its text (44).
- `--ui-switch-touch-outset`: the switch's touch area above and below its drawing (8, so 44).
- `--ui-action-button-height`: a tinted action's drawn height (34; `--large` 52); its hit area stays at least 44 tall.
- `--ui-action-button-font-size`, `--ui-action-button-line-height`: its type (15/20; `--large` 17/22).
- `--ui-action-button-padding`: its inset (12; `--large` 20).
- `--ui-action-bar-gap`: the space between actions (8).

**Program output and touch keys** (`fleet-list`, `fleet-toolbar`)
- `--ui-console-surface`: the console island's colour (`--fleet-console`).
- `--ui-console-border`: its rim (none; Terminal a hairline).
- `--ui-console-font`: its type (`--fleet-font-mono-small`).
- `--ui-console-padding`: its inset (12 × 16; the Containers card draws about 8).
- `--ui-key-fill`: a touch key's fill (`--fleet-fill`).

**Sheets** (`fleet-dialog`)
- `--ui-sheet-surface`: a sheet's colour (`--fleet-background-elevated`).
- `--ui-sheet-max-width`: a sheet's width (420).
- `--ui-sheet-padding`: a sheet's inset (16).
- `--ui-sheet-header-offset`: the space above a sheet's navigation bar (0; Terminal 8).
- `--ui-sheet-header-gap`: the space under it (0; Terminal 4).

**A conversation** (`fleet-chat`)
- `--ui-chat-inset`, `--ui-chat-gap`: the transcript's inset and the space between its items.
- `--ui-chat-card-title-font`: a plan's or request's title.
- `--ui-chat-card-wash`, `--ui-chat-card-wash-border`: a toned card's wash and hairline (Agents `#fff5ec`, `#ffe5ce`).
- `--ui-chat-action-height`, `--ui-chat-action-font-size`, `--ui-chat-action-line-height`, `--ui-chat-action-gap`: a card's actions (Agents 29, 13/18, 6).
- `--ui-chat-step-font`: a plan step's type (Agents 13/18).
- `--ui-chat-step-done`: a done step's colour.

**Loading skeletons** (`fleet-skeleton`)

While a pane's data is on its way, draw the rows it will show instead of a "Loading …" line, so nothing moves when the
data lands. Import `uikit-lit/styles/fleet-skeleton` after the other recipes. A skeleton row is the real row recipe (the
same classes and the same hooks, on a `div`, not a button) with a placeholder where each text, glyph or tile will be: its
geometry is the recipe's, so the real row takes the same box. The region that is loading carries `aria-busy="true"` and one
visually hidden status naming what is loading; the placeholders are `aria-hidden="true"`. Draw about as many rows as the
pane usually shows. Error and empty states stay `ui-content-unavailable-view`: a skeleton is only for loading.

```html
<!-- A plain media list (Agents, DNS, Skills): a tile, a title and a footnote -->
<div class="ui-skeleton" aria-busy="true">
  <p class="ui-visually-hidden" role="status">Loading agents</p>
  <ul class="ui-list ui-list--plain" aria-hidden="true">
    <li><div class="ui-list-row ui-list-row--media"><span class="ui-list-icon-tile ui-skeleton-tile"></span>
      <span class="ui-list-content"><span class="ui-list-title"><span class="ui-skeleton-text" style="--ui-skeleton-width: 60%"></span></span>
        <span class="ui-list-footnote"><span class="ui-skeleton-text" style="--ui-skeleton-width: 80%"></span></span></span></div></li>
  </ul>
</div>
<!-- A two-line subtitle: one placeholder per line -->
<span class="ui-list-subtitle"><span class="ui-skeleton-text"></span><span class="ui-skeleton-text" style="--ui-skeleton-width: 70%"></span></span>
<!-- Island rows (settings, values) -->
<ul class="ui-list ui-list--inset-grouped" aria-hidden="true">
  <li class="ui-list-row"><span class="ui-list-content ui-skeleton-text" style="--ui-skeleton-width: 50%"></span></li>
</ul>
<!-- Sidebar rows: the glyph's column and the title -->
<li><div class="ui-list-row ui-list-row--sidebar"><span class="ui-list-media ui-skeleton-glyph"></span>
  <span class="ui-list-title"><span class="ui-skeleton-text" style="--ui-skeleton-width: 55%"></span></span></div></li>
<!-- An inspector: the bar's title, then the stack itself busy (a grid: the status is out of its flow) -->
<header class="ui-title-bar"><h2 class="ui-title-bar-title" aria-hidden="true"><span class="ui-skeleton-text" style="--ui-skeleton-width: 4em"></span></h2></header>
<div class="ui-detail-stack ui-skeleton" aria-busy="true">
  <p class="ui-visually-hidden" role="status">Loading the container</p>
  <header class="ui-inspector-header" aria-hidden="true"><span class="ui-list-icon-tile ui-skeleton-tile"></span>
    <div class="ui-list-content"><p class="ui-inspector-header-title"><span class="ui-skeleton-text" style="--ui-skeleton-width: 50%"></span></p>
      <p class="ui-list-footnote"><span class="ui-skeleton-text" style="--ui-skeleton-width: 30%"></span></p></div></header>
  <section class="ui-section" aria-hidden="true"><p class="ui-section-header"><span class="ui-skeleton-text" style="--ui-skeleton-width: 25%"></span></p>
    <div class="ui-list ui-list--inset-grouped"><div class="ui-list-row"><span class="ui-list-content ui-skeleton-text"></span></div></div></section>
</div>
<!-- Anything else of a known size (a bubble, a card) -->
<span class="ui-skeleton-block" style="--ui-skeleton-height: 36px; --ui-skeleton-width: 12em"></span>
```

- `.ui-skeleton`: the busy region (on the element the content goes in, such as a scroll region, `.ui-detail-stack` or
  `.ui-list-stack`, or a block wrapper there). It fades in after `--ui-skeleton-delay` (150 ms), so a fast answer never
  flashes it.
- `.ui-skeleton-text`: one line of the text it replaces, as tall as that text's line, with a rounded bar centred in it.
  Put it inside the text's own element (`.ui-list-title`, `.ui-list-footnote`, `.ui-section-header`, `.ui-title-bar-title`)
  or on it; one per line. `--ui-skeleton-width`: the bar's length, a percentage of the line (100%), or a length where the
  text sizes its container (a bubble, a bar title).
- `.ui-skeleton-glyph`: a glyph's place (a sidebar row's `.ui-list-media`), a round mark `--ui-skeleton-glyph-size` (20) across.
- `.ui-skeleton-tile`: a tile's place (`.ui-list-icon-tile`), at `--ui-icon-tile-size` with `--ui-icon-tile-radius` (10, a tinted tile's).
- `.ui-skeleton-block`: `--ui-skeleton-height` (44) by `--ui-skeleton-width` (100%), corners `--ui-skeleton-block-radius` (10).
- `--ui-skeleton-fill`: the placeholders' colour (`--fleet-fill`, the system fill, light and dark).
- `--ui-skeleton-shine`: the faint highlight that passes across them (white at 55 % in light, 8 % in dark); under
  `prefers-reduced-motion: reduce` there is no shine and no fade, only the still fill.
- `--ui-skeleton-radius`, `--ui-skeleton-bar-height`, `--ui-skeleton-duration`: a bar's corners (4), height (0.75 em) and
  one pass of the shine (1.6 s).

Symbols the cards draw that the kit's measured set lacks (state circles, `point.3.connected.trianglepath.dotted`,
`macwindow`, `cube`, `desktopcomputer`, `externaldrive`, `internaldrive`, `circle.dashed`, `waveform`, `bookmark`):
call `registerFleetSymbols()` from `uikit-lit/foundation` once; it registers the shared Phosphor drawings for the names
`hasSFSymbol` does not know (an app's own registration wins). Register only what remains in the app.

| On the cards | Recipe |
| --- | --- |
| A pane's large title with round actions | `header.ui-title-bar` > `.ui-title-bar-title[--inline]` + `.ui-title-bar-actions` with `ui-toolbar-icon--glass` |
| A navigation bar's inline title centred between leading items and actions | `header.ui-title-bar.ui-title-bar--centered` (leading children first, then the title, then `.ui-title-bar-actions`) |
| A short status in the round glass (a count at a pane's foot) | `.ui-toolbar-capsule.ui-toolbar-icon--glass` |
| A pane's actions under its list, at its corners or centred; floating over the list's end on a phone (Notes) | `footer.ui-workspace-pane-foot[--centered \| --compact-floating]` after the pane's `.ui-workspace-scroll` |
| Bar buttons sharing one round glass capsule (the iPhone Notebooks card's Bookmark and More) | `.ui-toolbar-capsule.ui-toolbar-icon--glass` > `ui-button` (no padding: as wide as its 44 pt buttons) |
| A reading pane on white beside grouped panes | `.ui-workspace-detail.ui-workspace-detail--plain` |
| Text typed straight onto the page (a note, a Markdown source) | `textarea.ui-editor` (borderless, transparent, the surrounding type; the container shows focus); `.ui-editor--mono` for a source in the monospaced type |
| A sheet that covers the window (Skills' full-screen editor) | `dialog.ui-sheet.ui-sheet--full-screen` (its title bar on the sheet's 20 pt inset) |
| A pane's head ending in a hairline beside the other panes (from 700) | `.ui-workspace-pane-header` on the title bar, or on the block of the bar and the count or search under it |
| A state capsule with its glyph | `.ui-pill[data-tone]` (in `.ui-list-headline` it sits at the trailing edge) |
| A state word in a reading | `.ui-list-state[data-tone]` |
| A pill or state word in the accent (a tag, an issue type) | `data-tone="tint"` |
| A blue tile or pill beside the accent (Notebooks' research tag) | `data-tone="blue"` |
| A sidebar's group label in footnote capitals (TAGS) | `.ui-section-header.ui-section-header--caps` |
| Task items in rendered Markdown, `==marked==` text | `li` > `label.ui-list-check` inside `.ui-prose` (no bullet, 44 pt rows, the box in line with the text); `mark` |
| A capsule segmented control (Projects, Notebooks, Skills) | `<ui-segmented-control class="ui-segmented-control--capsule">` (drawn 32 pt; every segmented control is a 44 pt target and one Tab stop, its selected segment) |
| A pale tile with a glyph in a tone | `<ui-icon-tile image="cube.fill" point-size="28" data-tone="green">` (`import 'uikit-lit/components/atoms/icon-tile'`; size and corners from `--ui-icon-tile-size` and `--ui-icon-tile-radius` on it or an ancestor), or the markup `.ui-list-icon-tile.ui-list-icon-tile--tinted[data-tone]` > `ui-image-view[tint-color=currentColor]` |
| An inspector's header: the tile, the name in Title 2 with a reading line, the state pill at the trailing edge (Containers, Processes, Services) | `header.ui-inspector-header` > `ui-icon-tile` + `.ui-list-content` > `.ui-inspector-header-title` + `.ui-list-footnote` + `.ui-pill[data-tone]`; `--stacked` puts the tile over a Title 1 name (DNS, Keychain) |
| An inspector's groups in one column, 16 apart, its title, tile and islands 22 in from 700 (Containers, Processes, Services, DNS, Keychain) | `.ui-workspace-detail` > `header.ui-title-bar` + `.ui-detail-stack` (`--ui-detail-inset`) |
| A list pane's count or summary and its search field, under its title | `.ui-list-header` > `p.ui-list-header-summary` + `ui-search-text-field` (either order) |
| The list's groups and captions in its scroll region, 8 apart and 16 in | `.ui-workspace-scroll.ui-list-stack` |
| A sidebar's rows 12 in from its pane | `.ui-sidebar-content` around the sidebar's lists |
| A large capsule action under an inspector; destructive (DNS's Delete Name, Keychain's Delete Item, 52 tall) | `button.ui-action-button.ui-action-button--large[.ui-action-button--danger]` > `ui-image-view` + words |
| Text in the monospaced face at its own size (an image name, an issue key, a path) | `.ui-mono` (fleet-base); `--fleet-font-mono*` where the card sets the size too |
| A pane's large title at its top edge, its round actions in the row (Containers, Processes, Services) | `.ui-workspace-pane` > `header.ui-title-bar:first-child` > `.ui-title-bar-title` (14 lower than a bar's contents: `--ui-title-bar-large-title-offset`) |
| A section heading over an island | `section.ui-section` > `.ui-section-header`, `ul.ui-list.ui-list--inset-grouped`, `.ui-section-footer[--error]` |
| A key with its value at the trailing edge | `.ui-list-row.ui-list-row--value` > `.ui-list-key` + `.ui-list-value[.ui-list-value--mono]` |
| A menu picker as a row's value (the iOS Form picker: a choice in the tint with a chevron) | `.ui-list-row--value` > `label.ui-list-key` + `span.ui-list-picker` > native `select` |
| Two-line subtitle, one-line footnote with a glyph | `.ui-list-subtitle`, `.ui-list-footnote` |
| A task row: a leading completion control (a 44 pt target) beside the row that opens the task (Todos, any task list) | `li.ui-list-task` > `button.ui-list-task-check[role=checkbox]` + `button.ui-list-row` |
| A row with its own trailing control beside the row that opens it (Containers' run switch, Pages' serve switch): the row's wash under the control, its text clear of it, the control next in Tab order and a 44 pt target | `li.ui-list-trailing` > `.ui-list-row` + `.ui-list-trailing-control` (a `ui-switch`, a button, a spinner) |
| A hidden password, as dots at the card's size whatever the face | `span.ui-masked-value[role=img][aria-label="Password hidden"]` |
| A monospaced value at its row's size (an address as an island row's text, a folder) | `.ui-mono-value` (a value row's own value: `.ui-list-value.ui-list-value--mono`) |
| Hairlines over a list's first row and under its last, at the separators' inset (the Todos card's Today list) | `.ui-list--grouped-media.ui-list--separator-above`, `.ui-list--separator-below` |
| A rounded-rect field (a composer) drawn at the card's height, all 44 pt of it a target | `<ui-text-field border-style="roundedRect">` with `--ui-text-field-height` |
| Tinted actions, the main one filled | `.ui-action-bar` > `button.ui-action-button[--prominent \| --danger]` |
| A named Back button | `button.ui-toolbar-back` (`--footnote` for a small action at a sidebar's foot; dimmed when disabled) |
| Program output (logs, a terminal) on a dark island | `pre.ui-console`, with `span[data-tone]` for a level or a gray timestamp |
| Keys a touch screen lacks under a terminal (Esc, Tab, Ctrl, arrows), a held modifier in the tint | `.ui-key-row` > `button.ui-key[aria-pressed]` (always below 700 pt; from 700 only where the device reports a coarse pointer, so a desktop with a mouse hides them) |
| A sheet's navigation bar (Cancel, title, Done) across its top edge, kept in view as it scrolls | `header.ui-title-bar.ui-sheet-header` as the sheet's (or its form's) first child |
| A window an on-screen keyboard shortens instead of covering (a terminal, a composer) | call `followVisualViewport()` (`uikit-lit/foundation`) once; `.ui-workspace` takes its height from `--ui-window-height`, `100dvh` until the keyboard first resizes the view |
| Panes that fill the phone's screen under the status bar and home indicator | nothing: each `.ui-workspace` pane reaches the window's top and bottom edges with its own surface, its content padded clear of the safe areas; `--ui-safe-area-top`/`--ui-safe-area-bottom` stand in for the device's insets where a host knows better (and in tests) |
| A list pane on white between grouped panes, its search on the canvas | `.ui-workspace-list.ui-workspace-list--plain` |
| Rows straight on that pane, the open one a rounded wash | `ul.ui-list.ui-list--plain.ui-list--grouped-media` > `.ui-list-row--media` |
| A reading pane on white, its islands and code on the canvas | `.ui-workspace-detail.ui-workspace-detail--plain` |
| Rendered Markdown: Title 2 heading, Body, Headline subheadings, Subheadline lists, code and tables scrolling sideways | `.ui-prose` (`uikit-lit/styles/fleet-prose`) |
| A tag in the accent, which may be a button, cut with an ellipsis | `button.ui-pill[data-tone=tint]` > `span` (drawn 24 pt, a 44 pt target) |
| A status or problem on a pale wash of its tone | `.ui-callout[data-tone]` > `.ui-callout-title` (glyph and heading in the tone) + details |
| Any pane on white with its cards, islands and search on the canvas fill (a white sidebar, a reading pane, a board) | `.ui-workspace-pane.ui-workspace-pane--plain` |
| Search on an island | `<ui-search-text-field appearance="grouped">` (44 pt) |
| An empty or failed pane | `<ui-content-unavailable-view layout="compact">`; slot an app button to give it a test id |
| A pane whose data is loading: the rows it will show, as placeholders that take the real rows' boxes | `.ui-skeleton[aria-busy=true]` > `.ui-visually-hidden[role=status]` + the row recipes `[aria-hidden=true]` with `.ui-skeleton-text`, `.ui-skeleton-glyph`, `.ui-skeleton-tile`, `.ui-skeleton-block` (`uikit-lit/styles/fleet-skeleton`; see Loading skeletons) |
| Media-row separators from the text column at any tile size | `--ui-icon-tile-size` on the `.ui-list--grouped-media` list (or an ancestor) |
| A passing confirmation, optionally with Undo | `.ui-toast` (fleet-dialog) in a `role="status"` region, with `button.ui-toast-action`; `.ui-toast--top` when the window's foot holds controls still in use (Calculator's keypad) |
| Words for assistive technology only ("Site is" before a state) | `.ui-visually-hidden` (fleet-base) |
| A refusal beside tinted actions, without a capsule (Agents' Decline) | `button.ui-action-button.ui-action-button--plain` |
| A conversation with an agent (Agents): opt in with `uikit-lit/styles/fleet-chat` on a plain detail pane | `.ui-chat` transcript (`--ui-chat-inset`, `--ui-chat-gap`, and the card, action and step hooks above) |
| A person's message at the trailing edge on the tint's wash | `p.ui-chat-bubble` |
| The agent's tile and name over its reply, and its words | `.ui-chat-author` > `.ui-list-icon-tile--tinted` + `span`; `.ui-chat-text` |
| A plan or a request as a card in the transcript; a request on a wash of its tone with a hairline | `section.ui-chat-card[data-tone]` > `.ui-chat-card-title`, `pre.ui-chat-command` (scrolls sideways), `.ui-action-bar` (kept in the tint) |
| A plan's steps with done / in progress / to do glyphs | `ul.ui-chat-steps` > `li[data-state=done\|active\|todo]` > `ui-image-view[tint-color=currentColor]` + `span` |
| Working…, a note, a quiet row of tool calls | `.ui-chat-status` (`ui-activity-indicator-view color="currentColor"`), `.ui-chat-note`, `.ui-chat-tools` |
| The composer: a band, a capsule field and the round send or stop button | `.ui-composer` > `textarea.ui-composer-field` + `button.ui-composer-send` (a `.ui-section-footer` in it sits above) |

`npm run test:fleet-app` measures the base and the recipes in Chromium and WebKit
(`harness/web/fleet-app.html`); `test/fleet-base.test.ts` keeps the stylesheet equal to the token data.
