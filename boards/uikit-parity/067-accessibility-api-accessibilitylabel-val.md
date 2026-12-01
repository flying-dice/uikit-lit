---
column: done
labels: [controls-text]
kit: "src/foundation/accessibility.ts"
targets: "probe: none; states: projects-list"
swift-image: "boards/uikit-parity/evidence/067-accessibility-api-accessibilitylabel-val/swift.png"
web-image: "boards/uikit-parity/evidence/067-accessibility-api-accessibilitylabel-val/web.png"
similarity: 100
strict: 0
drift: 0
similarity-dark: 100
strict-dark: 0
drift-dark: 0
agent-review: pass
story: "stories/components/Foundation.stories.ts → Accessibility"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# Accessibility API: accessibilityLabel / Value / Traits

Accessibility API: accessibilityLabel / Value / Traits, UIAccessibilityCustomAction, announcements. `accessibilityLabel` / `Value` / `Hint` / `Traits`, `isAccessibilityElement`, `accessibilityCustomActions` (menu from the ContextMenu key or ⇧F10), `UIAccessibility.post('announcement', …)`, reduce...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/067-accessibility-api-accessibilitylabel-val/swift.png) | ![Web](evidence/067-accessibility-api-accessibilitylabel-val/web.png) | ![Diff](evidence/067-accessibility-api-accessibilitylabel-val/diff.png) |
| ![UIKit dark](evidence/067-accessibility-api-accessibilitylabel-val/swift-dark.png) | ![Web dark](evidence/067-accessibility-api-accessibilitylabel-val/web-dark.png) | ![Diff dark](evidence/067-accessibility-api-accessibilitylabel-val/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list. Kit class: src/foundation/accessibility.ts:26.
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `list-plain` (WebKit): light/dark similarity 100.00/100.00%, strict (any channel >24) 0.000/0.001%. applyAccessibility mapping to ARIA tested against a fake element (role, aria-label with value, valuetext for adjustable, description with actions, selected, tabindex). Not visually measurable; pair is list-plain. Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:07:05.000Z): Coordinator review: re-scored 99.99-100.00% light and dark on the nearest probe fixture (the card is API/behaviour, so the image is the closest visible proof and the tests in test/foundation.test.ts are the main check); opened the UIKit | Web | Diff sheet for the shared fixtures (menu, list-inset-grouped, list-plain, list-accessories): identical apart from glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
