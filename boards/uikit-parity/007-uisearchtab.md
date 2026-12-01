---
column: done
labels: [containers]
kit: "src/components/templates/tab-bar-controller.ts"
targets: "probe: none; states: search-empty, search-results"
swift-image: "boards/uikit-parity/evidence/007-uisearchtab/swift.png"
web-image: "boards/uikit-parity/evidence/007-uisearchtab/web.png"
similarity: 99.98
strict: 0.12
drift: 0.17
similarity-dark: 99.98
strict-dark: 0.13
drift-dark: 0.18
agent-review: pass
commit: "ba85b81"
story: "stories/components/Navigation.stories.ts → TabsAndSidebar"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UISearchTab

UISearchTab. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/007-uisearchtab/swift.png) | ![Web](evidence/007-uisearchtab/web.png) | ![Diff](evidence/007-uisearchtab/diff.png) |
| ![UIKit dark](evidence/007-uisearchtab/swift-dark.png) | ![Web dark](evidence/007-uisearchtab/web-dark.png) | ![Diff dark](evidence/007-uisearchtab/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state search-empty. Kit class: src/components/templates/tab-bar-controller.ts:121.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 74.26% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:50:46.000Z): Cause found and fixed: with a search controller presenting (isActive, hidesNavigationBarDuringPresentation) the floating bar stayed over the search field; UIKit hides it. tab-bar-controller.ts now hides the floating bar while the selected tab's top view controller's search controller is active (re-renders on textDidBeginEditing / cancelButtonClicked). Evidence: iPad app state search-empty, WebKit, crop 0,60,2064,700 px (search field and scope bar; status bar excluded, keyboard excluded as a logged gap). 99.98% light and dark, strict 0.12%. The empty-state block below (UIKit centres it above the keyboard) sits about 11 px lower in the kit: keyboard-up gap, not scored. Before 85.8 light on the full screen. Story added.
- **claude** (2026-11-30T22:16:34.000Z): Round 2. Scored crop now includes the empty-state block (y 60-1920 px, keyboard rows excluded): 99.98/99.98, strict 0.12/0.13%. Cause of the block sitting 7 px (3.5 pt) low: content-unavailable-view's +7 px top padding (card 051/052) is right for standalone and popover-hosted views, but not for a view inside a view controller whose navigation-bar search controller is presenting full screen. First attempt keyed it to ui-popover and regressed the probe fixture; now `in-search-presentation` is set only in that case (vc host with an active, hidesNavigationBarDuringPresentation search controller, not in a popover); the probe content-unavailable stays at pad 0.08/0.08 and phone 0.00/0.00 (final-report baseline 0.09 and 0.08).
- **claude** (2026-11-30T22:17:42.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark); the content-unavailable probe fixture is back to 0.00 (phone) and 0.08 (pad) mismatch after the in-search-presentation fix; diff is glyph fringes (007 also differs only by the focused search field's caret phase). Moved to Done under the standing auto-Done rule; approved-by left empty.
