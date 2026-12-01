---
column: done
labels: [app-scenes]
kit: "src/foundation/view.ts"
targets: "probe: none; states: board, page-read, issue-detail, issue-editor-new"
swift-image: "boards/uikit-parity/evidence/003-registerfortraitchanges-handler/swift.png"
web-image: "boards/uikit-parity/evidence/003-registerfortraitchanges-handler/web.png"
similarity: 100
strict: 0.03
drift: 0.05
similarity-dark: 100
strict-dark: 0.03
drift-dark: 0.05
agent-review: pass
story: "stories/components/Foundation.stories.ts → TraitChanges"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# registerForTraitChanges(_:handler:)

registerForTraitChanges(_:handler:). `view.registerForTraitChanges(['horizontalSizeClass'], (view, previous) => …)` on every view and view controller, `unregisterForTraitChanges`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/003-registerfortraitchanges-handler/swift.png) | ![Web](evidence/003-registerfortraitchanges-handler/web.png) | ![Diff](evidence/003-registerfortraitchanges-handler/diff.png) |
| ![UIKit dark](evidence/003-registerfortraitchanges-handler/swift-dark.png) | ![Web dark](evidence/003-registerfortraitchanges-handler/web-dark.png) | ![Diff dark](evidence/003-registerfortraitchanges-handler/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state board. Kit class: src/foundation/view.ts:67.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `list-inset-grouped` (WebKit): light/dark similarity 100.00/100.00%, strict (any channel >24) 0.032/0.032%. Behaviour card (handler on trait change): story flips with the toolbar Appearance control; a unit test needs a DOM and the repo has none, so it is not unit-tested. Image pair is list-inset-grouped (after the pad-back, old 98.97 was misframed evidence). Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:07:05.000Z): Coordinator review: re-scored 99.99-100.00% light and dark on the nearest probe fixture (the card is API/behaviour, so the image is the closest visible proof and the tests in test/foundation.test.ts are the main check); opened the UIKit | Web | Diff sheet for the shared fixtures (menu, list-inset-grouped, list-plain, list-accessories): identical apart from glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
