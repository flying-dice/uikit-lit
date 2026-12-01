---
column: done
labels: [bars-menus]
kit: "src/components/molecules/bar-button-item.ts"
targets: "probe: nav-bar-items; states: backlog-editing, page-read"
story: "stories/components/Toolbars.stories.ts → BarButtonItemTitleOnly"
swift-image: "boards/uikit-parity/evidence/025-title-only-items-flexiblespace/swift.png"
web-image: "boards/uikit-parity/evidence/025-title-only-items-flexiblespace/web.png"
similarity: 100
strict: 0.23
drift: 0.41
similarity-dark: 100
strict-dark: 0.19
drift-dark: 0.41
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# Title-only items, flexibleSpace

Title-only items, flexibleSpace. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/025-title-only-items-flexiblespace/swift.png) | ![Web](evidence/025-title-only-items-flexiblespace/web.png) | ![Diff](evidence/025-title-only-items-flexiblespace/diff.png) |
| ![UIKit dark](evidence/025-title-only-items-flexiblespace/swift-dark.png) | ![Web dark](evidence/025-title-only-items-flexiblespace/web-dark.png) | ![Diff dark](evidence/025-title-only-items-flexiblespace/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture nav-bar-items. Kit class: src/components/molecules/bar-button-item.ts:39.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 77.2% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:39:34.000Z): Light 97.71%, dark 97.26%, strict diff 3.96% / 4.51% (nav band 0.66% both). Pair = backlog-editing, the navigation bar band (Select All, Done) stacked over the toolbar's title items and trash (y 2360..2470 px, 1206 px wide), light and dark. Nav title items: ink positions equal, 1 px high bar origin only (dy -1.00 px). Toolbar: Priority and Assignee sit 1.0 and 1.67 pt left of UIKit because the kit's trailing toolbar item (trash) is 47 pt wide where UIKit's is 45 (frames: UIKit Delete 357..402, web 355..402), so the flexible gaps are 0.67 pt short each; the trash image box (24 pt) is wider than its alignment rect, but making bar-button-item lay out by alignment rect broke the nav bars (New Issue 42 -> 36.7 pt), so I reverted it: the 2 pt belongs to toolbar.ts padding (7 + 16 + glyph). The toolbar items are also 41 pt tall in the kit vs UIKit's 44, and WebKit shows the toolbar hairline/fill that UIKit's capture lacks. Not reaching target; the blockers are toolbar.ts and the bar origin, not bar-button-item.ts. Story: Components/Toolbar 'Title-only items and flexibleSpace'. Evidence is WebKit (a scratch copy of examples/projects/parity/web/capture.ts with webkit.launch, since the repo script only drives Chrome), UIKit crop vs web crop of the same rect, light and dark. Regression (WebKit harness, 86 fixture/appearance pairs, before -> after): nothing in nav-bar-*, toolbar, menu or tab-bar moved; the only rises are list-plain-sections (+0.08 pad, +0.01 phone), list-inset-grouped-sections (+0.04/+0.01) and list-subtitle-lines (+0.03), and alert-two-actions (+0.05), none of which render a bar item (other workers' concurrent edits to list/alert files). typecheck, projects:test (75 pass), projects:check-css pass. Not run: Storybook in a browser, Chromium app capture after the change. Edited only src/components/molecules/bar-button-item.ts, stories/components/Toolbars.stories.ts, this card and its evidence.
- **claude** (2026-11-30T20:50:17.000Z):  Light 99.08, dark 98.26 (strict 2.29% / 3.22%; nav band 0.59%). Two more fixes: (1) UIKit's bottom toolbar over content that ends above it is drawn in its scroll-edge (transparent) appearance, the kit always drew the material fill and hairline: view-controller.ts now sets at-scroll-edge on its ui-toolbar from the content scroll view (scrollTop + clientHeight >= scrollHeight - 1), tracked on scroll and in updated(); (2) toolbar.ts: the 3 px lift of the items (a bare bar's) is dropped for bar-position=bottom, where items centre in their full 44 pt (toolbar text was 4 px high, now 1 px low like the nav text). Left: the trailing trash item is 47 pt wide against UIKit's 45 (trash image box 24 pt; a per-glyph width in the symbol data, since nav-bar plus/filter match and compose calibrated the 7 px padding), which puts Priority/Assignee 0.9/1.5 pt left; item height 41 vs 44 is invisible. Alignment-rect layout would break the nav bar widths, tried and reverted. Follow-up after the coordinator's capture.ts change. The 1 px high shots were partly a capture artefact: the app window sits at y 385.59 css px in the page, so any clip rounds the content by up to 1 px, and WebKit clips fractionally in a way that moved it +2/+3 px. My scratch WebKit capture now translates the page so ui-window starts on an integer css px and clips there (same as the probe's window at 0,0); with that the bar band of 022 is 0.001% strict light (glyphs and ... button dim match), no nav bar edit was needed. Regression (WebKit, 248 pairs vs the earlier baseline): phone toolbar 0.86/0.85 -> 0.77/0.77; max rise 0.05 (pad alert-three-actions light, other worker's alert-controller), list fixtures no longer rise. typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-11-30T20:50:37.000Z): Coordinator: parked, not Done. Light/dark WebKit 022 99.84/97.19, 023 99.47/99.47, 025 99.08/98.26. Open: nav title text +1 px low in the app (56.33 pt bar origin rounding; probe bar is exact), trash image item 47 vs 45 pt wide (025), menu row residuals and the WebKit backdrop-blur capture gap (022 dark, see 028/029). Kit changes this round: toolbar transparent at scroll edge (view-controller.ts), bottom-toolbar item centring (toolbar.ts), trailing title padding and glyph snap (bar-button-item.ts).
- **claude** (2026-11-30T21:50:22.000Z): Coordinator measurement (no card edit): backlog-editing nav band (y 150..330 px) is 0.000% mismatch light and dark at vertical shift 0; the title/Select All/Done ink positions are exact with the whole-pixel WebKit capture. The nav title 1 px low seen earlier was capture alignment, no kit change needed.
- **claude** (2026-11-30T22:11:41.000Z):  Light 100.00%, dark 100.00%; strict 0.228% / 0.193%. Fixes: toolbar.ts, in a screen the trailing trash item is 45 pt (padding-inline-start 5px for bar-position=bottom; the bare bar's 7px stays for the fixture, where 5 raised toolbar 0.17), which puts Priority and Assignee on UIKit's x; bar-button-item.ts, a disabled item in dark is 46,46,46 over black (0.196 alpha, not tertiaryLabel's 0.3; light already matched). Earlier this session: scroll-edge toolbar from view-controller.ts, no 3 px lift for bottom toolbars, glyph snap, trailing title padding. Capture: examples/projects/parity/web/capture-wk.ts with VH=1599 ALIGN=1 (WebKit; the nav bar's 1 px was the window origin, not the kit), same crops, retried until the state was right. Regression (WebKit, 248 pairs, zero capture errors, vs scratchpad/final-report/summary.json): phone toolbar and pad toolbar unchanged or better, tab-bar/list-prominent-header/search-bar-cancel improved (other workers); rises: content-unavailable +0.83 pad / +0.98 phone and button-filled-image +0.11 phone, both fixtures that render no bar item, toolbar, menu or view controller, so not from these edits (content-unavailable-view.ts and button.ts are being edited by others); phone tab-bar-controller dark +0.03; nothing I touched rose. typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-11-30T22:12:13.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, aligned WebKit capture): items, menu row, glyphs and toolbar titles line up; diff is 1 px glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
