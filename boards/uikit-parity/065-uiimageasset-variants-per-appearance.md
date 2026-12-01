---
column: done
labels: [controls-text]
kit: "src/foundation/graphics.ts"
targets: "probe: none; states: projects-list"
swift-image: "boards/uikit-parity/evidence/065-uiimageasset-variants-per-appearance/swift.png"
web-image: "boards/uikit-parity/evidence/065-uiimageasset-variants-per-appearance/web.png"
similarity: 100
strict: 0.09
drift: 0.13
similarity-dark: 100
strict-dark: 0.09
drift-dark: 0.13
agent-review: pass
story: "stories/components/Foundation.stories.ts → Drawing"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIImageAsset (variants per appearance)

UIImageAsset (variants per appearance). `register(_:with:)`, `image(with:)`; image views and list content switch variants when their appearance changes


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/065-uiimageasset-variants-per-appearance/swift.png) | ![Web](evidence/065-uiimageasset-variants-per-appearance/web.png) | ![Diff](evidence/065-uiimageasset-variants-per-appearance/diff.png) |
| ![UIKit dark](evidence/065-uiimageasset-variants-per-appearance/swift-dark.png) | ![Web dark](evidence/065-uiimageasset-variants-per-appearance/web-dark.png) | ![Diff dark](evidence/065-uiimageasset-variants-per-appearance/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list. Kit class: src/foundation/graphics.ts:31.
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `list-accessories` (WebKit): light/dark similarity 100.00/100.00%, strict (any channel >24) 0.095/0.091%. UIImageAsset variant selection: no change; story shows per-appearance variants. Pair is list-accessories. Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:07:05.000Z): Coordinator review: re-scored 99.99-100.00% light and dark on the nearest probe fixture (the card is API/behaviour, so the image is the closest visible proof and the tests in test/foundation.test.ts are the main check); opened the UIKit | Web | Diff sheet for the shared fixtures (menu, list-inset-grouped, list-plain, list-accessories): identical apart from glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
