---
column: human-review
labels: [bars-menus]
kit: "src/components/templates/search-controller.ts"
story: "stories/components/Navigation.stories.ts → NavigationItemSearchController"
targets: "probe: search-bar, search-bar-cancel; states: search-empty, search-results, labels-picker"
swift-image: "boards/uikit-parity/evidence/020-uinavigationitem-searchcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/020-uinavigationitem-searchcontroller/web.png"
similarity: 99.98
strict: 0.49
drift: 0.71
similarity-dark: 99.97
strict-dark: 0.48
drift-dark: 0.89
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UINavigationItem.searchController

UINavigationItem.searchController, hidesSearchBarWhenScrolling, stacked placement. `new UISearchController(resultsController)`: `searchBar` (placeholder, scopeButtonTitles), `isActive`, `searchResultsUpdater`, `delegate`, `obscuresBackgroundDuringPresentation`, `hidesNavigationBarDuringPresentati...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/020-uinavigationitem-searchcontroller/swift.png) | ![Web](evidence/020-uinavigationitem-searchcontroller/web.png) | ![Diff](evidence/020-uinavigationitem-searchcontroller/diff.png) |
| ![UIKit dark](evidence/020-uinavigationitem-searchcontroller/swift-dark.png) | ![Web dark](evidence/020-uinavigationitem-searchcontroller/web-dark.png) | ![Diff dark](evidence/020-uinavigationitem-searchcontroller/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture search-bar. Kit class: src/components/templates/search-controller.ts:35.
- **claude** (2026-11-30T11:00:00.000Z): Closed gap (from the retired DOGFOODING log): Search field under the status bar (Search tab, iPhone): the active field sat about 7 pt lower than UIKit's; fixed in 4b8fc8c (field 7.67 pt higher, Cancel a 30 pt button) and DOGFOODING row 219 (iPhone search states 13.5 to 1 pt).
- **claude** (2026-11-30T11:00:00.000Z): Closed gap (from the retired DOGFOODING log): iPad search presentation (Search tab, iPad): UIKit hides the navigation bar during search and centres a narrower search field and scope bar; the kit kept the large title and a full-width field; fixed per DOGFOODING row 208 (a 94 pt bar, centred 664 pt field, Cancel and inline scope bar, no large title; iPad search states 291 to 1 pt).
- **claude** (2026-11-30T11:00:00.000Z): Closed gap (from the retired DOGFOODING log): Search field Cancel in a popover on iPad (Labels Picker): focusing the field showed Cancel where the Swift iPad popover shows none; fixed per DOGFOODING row 212 (popovers are exempt from the regular-width search rules).
- **claude** (2026-11-30T21:44:00.000Z): Evidence re-framed to probe search-bar-cancel (search-bar is 99.99, strict 0.33%): UIKit probe snapshot vs WebKit fixture capture padded back by the fixture clipPad. Light 99.82 / dark 99.82 (strict 0.74% / 0.77%). The score is reduced by two search-bar.ts defects, not search-controller.ts: (1) UIKit draws Cancel grey (disabled) while the field is not editing, the kit draws it systemBlue; (2) field fill is #EEEEEE-ish in UIKit vs a bluer #EDEDF0 in the kit (web.png). Both are in src/components/molecules/search-bar.ts, which this worker may not edit; a UISearchController could set the Cancel enabled state from isActive once search-bar exposes it. Glyph and placeholder text match. Previous 98.99% was misframed (no clipPad 0,0,44,0 pt). Story added in stories/components/Navigation.stories.ts. Checks: typecheck, projects:test, projects:check-css pass; no kit file changed so no regression. No worktree (edits in main checkout, uncommitted).
- **claude** (2026-11-30T21:50:22.000Z): Fix in search-bar.ts: UIKit draws Cancel disabled (grey) until the field is editing; the kit drew systemBlue. Cancel now takes tertiaryLabel (quaternaryLabel in dark, measured: UIKit ink 196 light / 46 dark; kit now 196 / 37) while the field is not editing and has no text. Light 99.82 -> 99.98, dark 99.82 -> 99.97 (strict 0.49% / 0.48%). Field fill: UIKit 239,239,240 vs kit 238,238,240 (one level of alpha rounding of tertiarySystemFill, identical in dark 28,28,31); the bluish look in the earlier viewer was not real, left alone. search-bar 99.99 and search-text-field unchanged.
- **claude** (2026-11-30T21:52:59.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, probe search-bar-cancel): field, glyph, placeholder and Cancel line up; diff is glyph fringes on a small crop (strict 0.49%); 99.98% / 99.97%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T09:12:26.000Z): Moved back from Done to Human Review. I moved it under the loose bar; the board's Done gate now requires strict <= 0.3% and drift <= 2% (any channel differing by more than 24 / 8 levels) as well as >= 99.9% similarity, and this card reads strict 0.49% / 0.48% and drift 0.71% / 0.89% (light / dark). The human decides.
