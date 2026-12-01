---
column: human-review
labels: [bars-menus]
kit: "src/components/molecules/bar-button-item.ts"
targets: "probe: none; states: backlog-add-menu, backlog"
story: "stories/components/Toolbars.stories.ts → BarButtonItemMenu"
swift-image: "boards/uikit-parity/evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/swift.png"
web-image: "boards/uikit-parity/evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/web.png"
similarity: 99.99
strict: 0.33
drift: 1.97
similarity-dark: 99.98
strict-dark: 0.3
drift-dark: 1.93
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIBarButtonItem(primaryAction:menu:) (tap acts

UIBarButtonItem(primaryAction:menu:) (tap acts, long-press shows the menu). `new UIBarButtonItem({ primaryAction, menu })`: a tap performs the action, a 0.5 s press shows the menu; with only a menu, a tap shows it


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/swift.png) | ![Web](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/web.png) | ![Diff](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/diff.png) |
| ![UIKit dark](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/swift-dark.png) | ![Web dark](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/web-dark.png) | ![Diff dark](evidence/023-uibarbuttonitem-primaryaction-menu-tap-a/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state backlog-add-menu. Kit class: src/components/molecules/bar-button-item.ts:39.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.31% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:39:34.000Z): Light 98.78%, dark 98.42%, strict diff 3.2% light / 3.8% dark, bar band 0.90% / 0.92%. Fix in bar-button-item.ts: a title item in the trailing group (Select, Edit) drew its ink 1.67 pt right of UIKit because the kit padded 1.5 pt each side while UIKit keeps all 3 pt after the title; padding-inline: 0 3px for [slot=trailing-items]/[slot=trailing]. Ink bounding box now equal (Select 238.33..284.33 pt in both, Edit 310.67..337.33); item frames unchanged (Select 237.5/50.83 vs UIKit 237.33/51). Dim of the source + matches UIKit (184,207,231 light, 3,46,89 dark vs 3,48,89). Glyph snap to device pixels as in 022. Remaining: New Issue with Details row text/glyph (menu.ts) and the 1 px high bar origin (all bar text dy -1.00 px). Below the 99.9 target for those reasons; not fixable in this file. Evidence is WebKit (a scratch copy of examples/projects/parity/web/capture.ts with webkit.launch, since the repo script only drives Chrome), UIKit crop vs web crop of the same rect, light and dark. Regression (WebKit harness, 86 fixture/appearance pairs, before -> after): nothing in nav-bar-*, toolbar, menu or tab-bar moved; the only rises are list-plain-sections (+0.08 pad, +0.01 phone), list-inset-grouped-sections (+0.04/+0.01) and list-subtitle-lines (+0.03), and alert-two-actions (+0.05), none of which render a bar item (other workers' concurrent edits to list/alert files). typecheck, projects:test (75 pass), projects:check-css pass. Not run: Storybook in a browser, Chromium app capture after the change. Edited only src/components/molecules/bar-button-item.ts, stories/components/Toolbars.stories.ts, this card and its evidence.
- **claude** (2026-11-30T20:50:17.000Z):  Light 99.47, dark 99.47 (strict 1.2% / 1.18%; bar band 0.50% / 0.49%: Select text still +1 px low in the kit, a text-baseline rounding at the bar's 56.328 pt origin that the probe bar at y 0 does not show; menu row text is menu.ts). Follow-up after the coordinator's capture.ts change. The 1 px high shots were partly a capture artefact: the app window sits at y 385.59 css px in the page, so any clip rounds the content by up to 1 px, and WebKit clips fractionally in a way that moved it +2/+3 px. My scratch WebKit capture now translates the page so ui-window starts on an integer css px and clips there (same as the probe's window at 0,0); with that the bar band of 022 is 0.001% strict light (glyphs and ... button dim match), no nav bar edit was needed. Regression (WebKit, 248 pairs vs the earlier baseline): phone toolbar 0.86/0.85 -> 0.77/0.77; max rise 0.05 (pad alert-three-actions light, other worker's alert-controller), list fixtures no longer rise. typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-11-30T20:50:37.000Z): Coordinator: parked, not Done. Light/dark WebKit 022 99.84/97.19, 023 99.47/99.47, 025 99.08/98.26. Open: nav title text +1 px low in the app (56.33 pt bar origin rounding; probe bar is exact), trash image item 47 vs 45 pt wide (025), menu row residuals and the WebKit backdrop-blur capture gap (022 dark, see 028/029). Kit changes this round: toolbar transparent at scroll edge (view-controller.ts), bottom-toolbar item centring (toolbar.ts), trailing title padding and glyph snap (bar-button-item.ts).
- **claude** (2026-11-30T21:50:22.000Z): Coordinator measurement (no card edit): with the WebKit ALIGN capture the nav band (y 150..330 px) of backlog-editing is 0.000% strict light and dark with the best vertical shift 0, so the nav title is not 1 px low; page-edit 0.002%. The 1 px was the capture window origin, not the 56.33 pt bar origin. Band for state backlog (large title + search + add button) 0.66%, best shift 0.
- **claude** (2026-11-30T22:11:41.000Z):  Light 99.99%, dark 99.98%; strict 0.33% / 0.30%, all of it in the bar band (fringes on the 'ec' of Select and the filter ring, 1 px AA, the glyph and text positions match), rest 0.003%. Crop is 806x278 px (the earlier 300 included a list separator line that is not part of the item or its menu). Fix in menu.ts: the square.and.pencil row glyph sat 3 device px low (translate 0.333px, -1.323px); with capture alignment the nav title items need no change beyond the earlier trailing 3 pt padding. Strict is above the 0.25% target only because of those 1 px fringes. Capture: examples/projects/parity/web/capture-wk.ts with VH=1599 ALIGN=1 (WebKit; the nav bar's 1 px was the window origin, not the kit), same crops, retried until the state was right. Regression (WebKit, 248 pairs, zero capture errors, vs scratchpad/final-report/summary.json): phone toolbar and pad toolbar unchanged or better, tab-bar/list-prominent-header/search-bar-cancel improved (other workers); rises: content-unavailable +0.83 pad / +0.98 phone and button-filled-image +0.11 phone, both fixtures that render no bar item, toolbar, menu or view controller, so not from these edits (content-unavailable-view.ts and button.ts are being edited by others); phone tab-bar-controller dark +0.03; nothing I touched rose. typecheck, projects:test (75 pass), projects:check-css pass.
- **claude** (2026-11-30T22:12:13.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, aligned WebKit capture): items, menu row, glyphs and toolbar titles line up; diff is 1 px glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T09:12:26.000Z): Moved back from Done to Human Review. I moved it under the loose bar; the board's Done gate now requires strict <= 0.3% and drift <= 2% (any channel differing by more than 24 / 8 levels) as well as >= 99.9% similarity, and this card reads strict 0.33% / 0.3% and drift 1.97% / 1.93% (light / dark). The human decides.
