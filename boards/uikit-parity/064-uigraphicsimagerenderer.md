---
column: done
labels: [controls-text]
kit: "src/foundation/graphics.ts"
targets: "probe: none; states: projects-list, project-home"
swift-image: "boards/uikit-parity/evidence/064-uigraphicsimagerenderer/swift.png"
web-image: "boards/uikit-parity/evidence/064-uigraphicsimagerenderer/web.png"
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
# UIGraphicsImageRenderer

UIGraphicsImageRenderer, UIBezierPath, UIColor.setFill(), UIImage.draw(in:) / withTintColor / size. Records vector drawing into an SVG image (symbols draw synchronously); colours resolve against the format's traits; `UITraitCollection { traits in … }` mutations closure


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/064-uigraphicsimagerenderer/swift.png) | ![Web](evidence/064-uigraphicsimagerenderer/web.png) | ![Diff](evidence/064-uigraphicsimagerenderer/diff.png) |
| ![UIKit dark](evidence/064-uigraphicsimagerenderer/swift-dark.png) | ![Web dark](evidence/064-uigraphicsimagerenderer/web-dark.png) | ![Diff dark](evidence/064-uigraphicsimagerenderer/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list. Kit class: src/foundation/graphics.ts:107.
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `list-accessories` (WebKit): light/dark similarity 100.00/100.00%, strict (any channel >24) 0.095/0.091%. UIGraphicsImageRenderer/UIBezierPath: no behaviour change; the DOM-free path is untestable without UIImage. Pair is list-accessories (symbol and drawn images). Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:07:05.000Z): Coordinator review: re-scored 99.99-100.00% light and dark on the nearest probe fixture (the card is API/behaviour, so the image is the closest visible proof and the tests in test/foundation.test.ts are the main check); opened the UIKit | Web | Diff sheet for the shared fixtures (menu, list-inset-grouped, list-plain, list-accessories): identical apart from glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
