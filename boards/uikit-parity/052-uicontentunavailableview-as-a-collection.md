---
column: done
labels: [controls-text]
kit: "src/components/molecules/content-unavailable-view.ts"
story: "stories/components/Lists.stories.ts → ContentUnavailable"
targets: "probe: content-unavailable; states: board-empty"
swift-image: "boards/uikit-parity/evidence/052-uicontentunavailableview-as-a-collection/swift.png"
web-image: "boards/uikit-parity/evidence/052-uicontentunavailableview-as-a-collection/web.png"
similarity: 100
strict: 0.13
drift: 0.16
similarity-dark: 100
strict-dark: 0.14
drift-dark: 0.17
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIContentUnavailableView as a collection view's backgroundView

UIContentUnavailableView as a collection view's backgroundView. `collectionView.backgroundView = new UIContentUnavailableView(config)`; `UIContentUnavailableView.configuration` takes a `UIContentUnavailableConfiguration` (`.empty()`, `.loading()`, `.search()`)


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/052-uicontentunavailableview-as-a-collection/swift.png) | ![Web](evidence/052-uicontentunavailableview-as-a-collection/web.png) | ![Diff](evidence/052-uicontentunavailableview-as-a-collection/diff.png) |
| ![UIKit dark](evidence/052-uicontentunavailableview-as-a-collection/swift-dark.png) | ![Web dark](evidence/052-uicontentunavailableview-as-a-collection/web-dark.png) | ![Diff dark](evidence/052-uicontentunavailableview-as-a-collection/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture content-unavailable. Kit class: src/components/molecules/content-unavailable-view.ts:19.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.88% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:47:49.000Z): Evidence was misframed (web 1134 px wide vs UIKit probe 1266 px with its clipPad); re-made from probe fixture content-unavailable, web padded by clipPad. Measured on the images: star 2.5 px (0.8 pt) too low, secondary text 1 px and button 2 px too high, title exact; UIKit's measured token gaps are the probe's, but the web stack centred 1.7 pt short once card 051's +7 px top padding applied. Fix: image-to-text +0.83 pt, text-to-secondary +0.33 pt, text-to-button +0.33 pt in content-unavailable-view.ts (051's padding kept). Result: light 100.00% / dark 100.00% (was 99.92 with the same-size framing; 98.88 misframed), strict 0.13% / 0.14%; remaining ink is glyph fringes on F and 'rowse'. Phone probe mismatch 0.08 -> 0.00, pad 0.09 -> 0.08; full compare: 98 fixtures comparable, none >0.05 pt worse (26 not capturable while other workers were editing). typecheck, projects:test, projects:check-css pass. Worktree: main checkout (uncommitted).
- **claude** (2026-11-30T21:48:25.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, probe content-unavailable): star, title, secondary text and button line up; diff is glyph fringes; 100.00% / 100.00%, strict 0.13%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-11-30T22:09:51.000Z): Coordinator: moved back to In Progress. After 007's change to content-unavailable-view.ts (the +7 px top padding now applies only when inside ui-popover), the probe fixture content-unavailable regressed: phone 0.00 -> 1.06 mismatch, pad 0.08 -> 0.92. Needs a rule that keeps this probe at 100% and the Projects search-empty state correct.
- **claude** (2026-11-30T22:16:34.000Z): Regression from card 007 fixed: the probe content-unavailable fixture was 0.92 (pad) / 1.06 (phone) mismatch after the +7 px top padding became popover-only. Now `in-search-presentation` (a view controller with an active full-screen search controller) is the only case without it. Re-measured with a WebKit capture: pad 0.08/0.08, phone 0.00/0.00 (baseline 0.09, 0.08). Card 052 Done values stand.
- **claude** (2026-11-30T22:17:42.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark); the content-unavailable probe fixture is back to 0.00 (phone) and 0.08 (pad) mismatch after the in-search-presentation fix; diff is glyph fringes (007 also differs only by the focused search field's caret phase). Moved to Done under the standing auto-Done rule; approved-by left empty.
